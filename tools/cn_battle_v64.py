# SPDX-License-Identifier: GPL-3.0-only
"""CN92: observe game audio starts, CRI pressure, stop requests and recycling.

The caller owns a static, non-blocking callback. The original player, allocation,
refresh and free functions always run, with or without that callback. No change
to the CRI configuration, playback limits, priority or voice stealing policy.
"""
from hashlib import sha256
from pathlib import Path
from struct import pack_into, unpack_from
import sys

from cn_battle_v63 import stage as previous
from cn_draws60 import BASE, _branch

# The last adapter stops immediately before the V63 frame adapters.
CODE, STEP, END, SLOT = 0x3a00, 0x60, 0x3f40, 0x1203058
START, FREE, REFRESH, TO_ID = 0x31a91c, 0x317164, 0x319600, 0x317830
# Each BL has exactly one original target. Inline probes are after the function
# prologue, with LR saved and no live volatile registers except noted inputs.
CALLS = (
    (0x271214, 1, START),  # BGM, string at sp+24
    (0x271394, 2, START),  # SE, cue name in x19
    (0x2713e0, 3, START),  # SE, cue number in w22
    (0x271c68, 4, START),  # SE, string at sp+48
    (0x273664, 5, START),  # voice, string at sp+80
    (0x31aa6c, 7, FREE),   # free records tested by criatomexplayer_Start
    (0x31aa78, 8, REFRESH),
    (0x282d10, 13, 0x2529cc),  # QbScenePlayGame::update -> QbDirector::setTouchEvent
)
INLINE = (
    (0x31b6c8, 9,  0xaa0003f3),  # Stop(player), mov x19,x0
    (0x31b7a0, 9,  0xaa0003f3),  # StopWithoutReleaseTime(player)
    (0x31c2fc, 10, 0xaa0003f3),  # Stop(playback)
    (0x31c384, 10, 0xaa0003f3),  # StopWithoutReleaseTime(playback)
    (0x3175bc, 11, 0xb9403a68),  # FreeInfo, ldr w8,[x19,#56]
    (0x31aadc, 12, 0x12800015),  # AllocateInfo returned null, mov w21,#-1
)

REGIONS = (
    (0x2711e4, 0x271224, '7ba7a4ebb523bfc1f13eb3b0e89837ad1dae0b3fe50a17f1e844b726df3d4f59'),
    (0x271344, 0x2713e8, '862def36571255fd7d236b23d8be8751627193e689c7155c6e6a1b6a6317203f'),
    (0x271c2c, 0x271c7c, '90abc3d2627f25b200b29dd13aed96a43a03729afd04caf77221bf6386f5c31f'),
    (0x273634, 0x27366c, '298a3a4113386f56d28be0a3752d43c5a4cc1659fd5892ad1339b94e3660a451'),
    (0x31a91c, 0x31aae4, 'd433064d0a77b0e5912588231c64f01113b031609314c5d1a97d7fc975b7ce03'),
    (0x317164, 0x3171d8, 'e90c7edfc783eedc6fa215b255810543fe6be766a21653c188e3c07d548eed75'),
    (0x317328, 0x317618, '1dd80666082eca1997c8b5d1083aa58beaab67828fdb10fc80e4906f47fb6f2b'),
    (0x317830, 0x317860, '7acb5cd978ccb1f8dac45708dffb15ab074209a2a27efcabb9220252cf7316fe'),
    (0x31b6b8, 0x31b6dc, '0a510cc7a5817fb98bf1da677fc02e2acb45d29e149b0bb6091e270c73119a4b'),
    (0x31b790, 0x31b7b4, '5d9adbd769ecbb3a9adeff124e7c01fcd8cfe95bb36822b22224ba16f1dc648f'),
    (0x31c2f0, 0x31c324, '93d55427298306c7db79b423d4657ffe066837cebbd962926faec4da9445ce96'),
    (0x31c378, 0x31c3ac, '954b327be03b8b87ff27556a6f16c6b16c60f73139f2a0351018decbeb71979c'),
    (0x315de8, 0x315df4, '0f8861b9d22086a51c652a840a49b070276f4f8af7efaa87c802284dab877f0f'),
    (0x316330, 0x3163a4, '833deb5de00b8620d59b6b50e0cdaa3acde079c743d919fbb1127834a76ddca6'),
    (0x337124, 0x33713c, '8f75f8fc6b8ea6455a539fce1b262c143003db932741445100b47f67d661f00b'),
    (0x319600, 0x31964c, 'f15d2823fecb542f1b30f70151fec2803945b502f29b405f96ccc5e8d77f0bc1'),
    (0x2740e8, 0x274260, '2c1b135e652f417f354405c0f37f2f379bd52b957b955f6fd7fa89e64571bb67'),
    (0xd11500, 0xd11510, '7db85e57d327e6ac644dc78f641dbbd011a3cfdd9fce8d94d7326e29abac1332'),
    # Game frame layout, director and model, wave/turn counters and rapid mode.
    (0x282ce0, 0x282dfc, '3313c70e68999719c6a1b203e7c03e6fc49dcbe2397f8ecf74f6db451cd6ecd8'),
    (0x2529cc, 0x252aa4, '58aadb55cc1acd4e7ee7c4901f9a98d73e9c676eb19b63764c7ce04a79de1014'),
    (0x253b84, 0x253b9c, '4a9a380048b7d12097542aa49916dc1ce8c2b20b35f8c42f62c05ea7c896a432'),
    (0x121724, 0x121860, '0cd73dfe1c0a5e5beb0a9f9c193fd92e3f7dafc926f07303ad8272f6801336ff'),
    (0x122564, 0x1225ec, '7f2409620b576ca518f8529463258222e3c2566c34fb7565422c332d512b49a0'),
    (0x122ac8, 0x122b0c, '7171c264632e9e177906a97d1a3d240f199fa7afe42f436a4cefa31f4f034656'),
    (0x121038, 0x121190, 'bf6604607efa12df6b2e445b1fddb459ab3dce70b02bbc217e86d98d2d18f775'),
)


def check_layout(image):
    for lo, hi, digest in REGIONS:
        if sha256(image[lo:hi]).hexdigest() != digest:
            raise ValueError(f'Unexpected CN92 audio dependency at {lo:#x}')
    count, size = unpack_from('<II', image, 16)
    pos, found = 32, set()
    if pos+size > CODE or any(image[CODE:END]) or len(image) < END:
        raise ValueError('Occupied CN92 audio adapter area')
    for _ in range(count):
        cmd, length = unpack_from('<II', image, pos)
        if length < 8 or pos+length > 32+size:
            raise ValueError('Unexpected CN92 load commands')
        if cmd == 25:
            segment, vm, mem, file, disk, _, flags, n = unpack_from('<16s4Q3I', image, pos+8)
            if length != 72+n*80:
                raise ValueError('Unexpected CN92 segment')
            if segment.rstrip(b'\0') == b'__TEXT' and flags == 5 and vm == BASE and file == 0 and disk >= END:
                found.add('code')
            if segment.rstrip(b'\0') == b'__DATA' and flags == 3 and vm+disk <= BASE+SLOT <= vm+mem-8:
                found.add('slot')
            for p in range(pos+72, pos+length, 80):
                address, span = unpack_from('<QQ', image, p+32)
                for lo, hi in ((CODE, END), (SLOT, SLOT+8)):
                    if address < BASE+hi and address+span > BASE+lo:
                        raise ValueError('Occupied CN92 audio region')
        pos += length
    if pos != 32+size or found != {'code', 'slot'}:
        raise ValueError('Unexpected CN92 audio layout')


def adapter(pc, site, event, original, call):
    pages = (SLOT >> 12) - (pc >> 12)
    words = [
        0x90000010 | ((pages >> 2) << 5) | ((pages & 3) << 29),  # adrp x16
        0x91000210 | ((SLOT & 4095) << 10),                     # add x16,x16,#slot
        0xc8dffe10, 0,                                         # ldar x16,[x16]; cbz x16
    ]

    def jump(target, link=False):
        words.append(_branch(pc+len(words)*4, target, link))

    def notify(kind):
        words.extend([0x52800000 | (kind << 5), 0xd63f0200])   # mov w0,#kind; blr x16

    # Save player and callback across the call. The caller's original frame,
    # callee-saved registers and the full x0 result survive both notifications.
    save, restore = 0xa9bf43e0, 0xf84107e0   # stp x0,x16,[sp,#-16]!; ldr x0,[sp],#16
    clear2, clear3 = 0xaa1f03e2, 0x2a1f03e3
    if event <= 5:
        labels = {1: 0x910063e2, 2: 0xaa1303e2, 3: clear2, 4: 0x9100c3e2, 5: 0x910143e2}
        words.extend([labels[event], 0x2a1603e3 if event == 3 else clear3, save, 0xaa0003e1])
        notify(event)
        words.append(0xf94003e0)  # ldr x0,[sp]
        jump(START, True)
        words.extend([0xa94043e1, 0xf90003e0, 0x2a0003e3, clear2])  # ldp x1,x16; str x0; mov w3,w0
        notify(6)
        words.append(restore)
    elif event in (7, 8):
        words.append(save)
        jump(original, True)
        if event == 8:
            jump(FREE, True)  # fresh count only after CRI's own ExecuteMain
        words.extend([0xf94007f0, 0xf90003e0, 0x2a0003e3, clear2, 0xaa1303e1])
        notify(event)
        words.append(restore)
    elif event in (9, 10):
        # Stop only requests cancellation. Preserve x0 for the original mov x19,x0.
        words.extend([save, 0xaa0003e1 if event == 9 else 0xaa1f03e1, clear2,
                      clear3 if event == 9 else 0x2a0003e3])
        notify(event)
        words.append(restore)
    elif event == 11:
        # Common FreeInfo tail, including child records. All cleanup is done.
        # Take the old ID immediately before incrementing its generation.
        words.extend([save, 0xaa1303e0])   # mov x0,x19
        jump(TO_ID, True)
        words.extend([0xf94007f0, 0x2a0003e3, clear2, 0xf9403a61])  # ldr x1,[x19,#112]
        notify(event)
        words.append(restore)
    elif event == 12:
        words.extend([0xaa1303e1, clear2, 0x12800003])
        notify(event)
    elif event == 13:
        # Keep the original touch input intact. x19 holds the scene, d8 the
        # time delta, both preserved by the callback under the Darwin ABI.
        words.append(save)
        jump(original, True)
        words.extend([0xf94007f0, 0xaa1303e1, clear2, clear3])
        notify(event)
        words.append(restore)
    else:
        raise ValueError('Unknown CN92 audio observation')
    if call:
        jump(site+4)
    words[3] = 0xb4000010 | ((len(words)-3) << 5)
    if call:
        jump(original)  # no observer: tail call with the original BL's LR
    else:
        words.append(original)
        jump(site+4)
    if len(words)*4 > STEP:
        raise ValueError('Oversize CN92 audio adapter')
    return words


def stage(game):
    image = previous(game)
    check_layout(image)
    for index, (site, event, original) in enumerate(CALLS + INLINE):
        call = index < len(CALLS)
        expected = _branch(site, original, True) if call else original
        if unpack_from('<I', image, site)[0] != expected:
            raise ValueError(f'Unexpected CN92 audio site {site:#x}')
        pc = CODE+index*STEP
        if pc+STEP > END:
            raise ValueError('CN92 audio adapter overlap')
        words = adapter(pc, site, event, original, call)
        pack_into('<I', image, site, _branch(site, pc, call))
        pack_into(f'<{len(words)}I', image, pc, *words)
    return image


if __name__ == '__main__':
    with_image = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(with_image)
    print('V64 verified CN92 audio observation, original playback configuration preserved')
