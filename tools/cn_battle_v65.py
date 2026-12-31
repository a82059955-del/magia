# SPDX-License-Identifier: GPL-3.0-only
"""CN92 turn-end sound coalescing and same-tick camera event delivery."""
from hashlib import sha256
from pathlib import Path
from struct import pack_into, unpack_from
import sys

from cn_battle_v64 import stage as previous, CODE as END
from cn_battle_v63 import SLOT
from cn_draws60 import BASE, _branch

CODE = 0x37c0
PLAY_SE = 0x15c86c
UPDATE, QUEUE, FINISH = 0x9a7f24, 0x9a7f70, 0x9a80e8
REGIONS = (
    # TurnEndHeal::onSubEffect, setApplyEffectsCore, AutoHeal, updateTurnEvent,
    # QbResult unit/sort getters and QbUtility::playSe.
    (0x40e80, 0x40f9c, '3e59708dbcac4fd7b13d0108c9f34b6704fdf12a91d7e69e5893bc9646f0f47e'),
    (0x132938, 0x132b20, '365ed376a8af35aec95521352bcc7765c1157a640f6661d0a12a95f3769c06c7'),
    (0x45c6c, 0x45c74, '022b2cb01c606110c029877df21bd059d7dafee1461a117c2e9ed26f641d9d69'),
    (0x242d00, 0x242f40, 'bcc7159022ac495865708520a7f86ea5f93926cf6cd3a41d56436deaa58b7a74'),
    (0x1bbd8c, 0x1bbe4c, 'ed5e17a8d3566ea217c02208e64d457349ae0c7d1be41a416f597be8a4d3c7f1'),
    (0x15c86c, 0x15c890, '6232e81b8b053bcdb81c07553fa87d1c540152604a76a0f1a68cb53c97473e00'),
    # Armature and ArmatureAnimation updates, frame event, zoom command and anchor.
    (0x94c16c, 0x94c1dc, '5bf468569512515f7ff0ec57de78d4cf7fb9155e5e8c9e999dfe0e76cd615a24'),
    (0x9a7f24, 0x9a8100, '3d9976e51a58a826080f7b2f6b4ed48fc511829edbb8ec37a48b50df6ffc01de'),
    (0x9a850c, 0x9a85b8, '212961f3916b3931efa7b293db7daad12d069ffa922ba9144f1458183c3e4c7b'),
    (0x9a9154, 0x9a91cc, '2d98f2dc8eb41efc1c2693979240910270793c0ab29c28d69e2ddd4ef413ac80'),
    (0x10d17c, 0x10d238, '760f9f3477b5e22acc0ee1bd6e53464f6c67e94398f55549836142a63b3a7675'),
    (0x112a38, 0x112be8, '8e2a4ae8fc764160214e832715de3b2638d927a3f2c5ee9eea65b725a6f16d2e'),
)


def check_layout(image):
    for lo, hi, digest in REGIONS:
        if sha256(image[lo:hi]).hexdigest() != digest:
            raise ValueError(f'Unexpected CN92 timing dependency at {lo:#x}')
    # V64 already verifies the __TEXT segment and V63 callback slot.
    count, size = unpack_from('<II', image, 16)
    cursor = 32
    if cursor+size > CODE or any(image[CODE:END]):
        raise ValueError('Occupied CN92 timing area')
    for _ in range(count):
        cmd, length = unpack_from('<II', image, cursor)
        if length < 8 or cursor+length > size+32:
            raise ValueError('Unexpected CN92 timing load command')
        if cmd == 25:
            for p in range(cursor+72, cursor+length, 80):
                address, span = unpack_from('<QQ', image, p+32)
                if address < BASE+END and address+span > BASE+CODE:
                    raise ValueError('Overlapping CN92 timing section')
        cursor += length
    if cursor != size+32:
        raise ValueError('Unexpected CN92 timing header')


def adrp(pc, target, reg):
    pages = ((target >> 12) - (pc >> 12)) & 0x1fffff
    return 0x90000000 | ((pages & 3) << 29) | ((pages >> 2) << 5) | reg


class Block:
    """Local forward branches and PC-relative game calls, all in the same image."""
    def __init__(self, start):
        self.start, self.words, self.labels, self.refs = start, [], {}, []

    @property
    def pc(self):
        return self.start+4*len(self.words)

    def emit(self, *words):
        self.words.extend(words)

    def label(self, name):
        self.labels[name] = self.pc

    def cond(self, opcode, name):
        self.refs.append((len(self.words), name))
        self.emit(opcode)

    def jump(self, target, link=False):
        self.emit(_branch(self.pc, target, link))

    def listener(self, fallback):
        self.emit(adrp(self.pc, SLOT, 16), 0xf9400210 | (SLOT & 4095)//8 << 10)
        self.cond(0xb4000010, fallback)  # cbz x16

    def write(self, image, site, limit, link=False):
        if self.pc > limit or self.start < CODE or limit > END:
            raise ValueError('CN92 timing adapter overflow')
        for i, name in self.refs:
            delta = (self.labels[name]-self.start)//4-i
            if not 0 < delta < 8192:
                raise ValueError('Invalid local branch')
            self.words[i] |= delta << 5
        pack_into(f'<{len(self.words)}I', image, self.start, *self.words)
        pack_into('<I', image, site, _branch(site, self.start, link))


def heal(image):
    # w22 is saved/restored but unused by the entire original onSubEffect.
    # A fresh value per native group also covers replay, reentry and rapid mode.
    b = Block(0x3800)
    b.emit(0xaa0003f3, 0x2a1f03f6)  # mov x19,x0; mov w22,wzr
    b.jump(0x40e94)
    b.write(image, 0x40e90, 0x3820)

    for core, site, start, limit in ((True, 0x132af8, 0x3820, 0x3890),
                                      (False, 0x40f48, 0x3890, 0x3900)):
        b = Block(start)
        b.emit(0x7101341f)  # cmp w0,#77
        b.cond(0x54000001, 'play')  # b.ne
        b.listener('play')
        if core:
            # Only suppress the upper effect invoked directly by TurnEndHeal.
            # The same utility is also called by normal status applications.
            b.emit(0xf94007a9, adrp(b.pc+4, 0x40f2c, 10),  # ldr x9,[fp,#8]
                   0x9100014a | (0xf2c << 10), 0xeb0a013f,  # cmp x9,x10
                   0x528000a1, 0x52800109, 0x1a890021)  # w1 = eq ? 5 : 8
        else:
            b.emit(0x110006d6, 0x710006df,  # ++w22; cmp w22,#1
                   0x528000c1, 0x528000e9, 0x1a890021)  # w1 = eq ? 6 : 7
        # Keep the original cue and return address. Only a handled event
        # consumes the request. All unbound, unrelated and first sounds pass.
        b.emit(0xa9bf7be0, 0xaa1403e0 if core else 0xaa1503e0,  # stp x0,lr; result
               0xd63f0200, 0x2a0003e9, 0xa8c17be0)  # blr x16; mov w9,w0; ldp
        b.cond(0x36000009, 'play')  # tbz w9,#0
        b.emit(0xd65f03c0)
        b.label('play')
        b.jump(PLAY_SE)
        b.write(image, site, limit, True)


def camera(image):
    # Capture the actual WorldInfo used by onZoomSelf, before scaling.
    # s8..s12 are callee saved. x0 is overwritten by the displaced load.
    b = Block(CODE)
    b.emit(0xf94007a9, adrp(b.pc+4, 0x10d180, 10),
           0x9100014a | (0x180 << 10), 0xeb0a013f)
    b.cond(0x54000001, 'resume')
    b.listener('resume')
    b.emit(0x52800121, 0xd63f0200)  # dispatch(world,9)
    b.label('resume')
    b.emit(0xf9400680)  # ldr x0,[x20,#8]
    b.jump(0x112b8c)
    b.write(image, 0x112b88, 0x3800)

    # Private handoff between two verified frames. x22 is unused by the
    # armature, saved on entry and restored on exit. No global pending pointer.
    b = Block(0x3900)
    b.emit(0xaa1f03f6, 0xd63f0100)  # mov x22,xzr; blr x8 (animation update)
    origin = b.pc
    b.jump(0x94c198)  # native root bone loop
    b.write(image, 0x94c194, 0x3920)

    b = Block(0x3920)
    b.emit(0xf9407268)  # ldr x8,[x19,#224], frame queue size
    b.cond(0xb4000008, 'continue')
    b.emit(0xf94007a9, adrp(b.pc+4, origin, 10),
           0x9100014a | ((origin & 4095) << 10), 0xeb0a013f)
    b.cond(0x54000001, 'continue')  # not entered from the armature loop
    b.listener('continue')
    b.emit(0xaa1303e0, 0x52800081, 0xd63f0200)  # dispatch(animation,4)
    b.cond(0x36000000, 'reload')
    # The saved x22 belongs to the known armature caller. Return its pending
    # animator there, and skip only the queue drain, never the tween update.
    b.emit(0xf90013f3)  # str x19,[sp,#32]
    b.jump(FINISH)
    b.label('reload')
    b.emit(0xf9407268)
    b.label('continue')
    b.jump(QUEUE+4)
    b.write(image, QUEUE, 0x3980)

    b = Block(0x3980)
    b.cond(0xb4000016, 'done')  # cbz x22
    b.emit(0xf9419a60, 0xeb16001f)  # ldr x0,[x19,#816]; cmp x0,x22
    b.cond(0x54000001, 'done')
    b.jump(0x39b0, True)
    b.label('done')
    b.emit(0x390b527f)  # original strb wzr,[x19,#724]
    b.jump(0x94c1c8)
    b.write(image, 0x94c1c4, 0x39b0)
    # Reuse the native stack frame and both queues, in frame/movement order.
    # Do not call ProcessBase::update or advance tweens a second time.
    image[0x39b0:0x39d0] = image[UPDATE:UPDATE+32]
    pack_into('<II', image, 0x39d0, 0xf9407268, _branch(0x39d4, QUEUE+4))


def stage(game):
    image = previous(game)
    check_layout(image)
    heal(image)
    camera(image)
    return image


if __name__ == '__main__':
    result = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(result)
    print('V65 verified CN92 turn-end audio and camera timing, CRI limits preserved')
