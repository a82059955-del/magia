# SPDX-License-Identifier: GPL-3.0-only
"""Exercise CN92 audio observations with or without a listener. Pass the CN92 game."""
import os
from pathlib import Path
from struct import pack_into, unpack_from
import subprocess
import sys
from tempfile import TemporaryDirectory

from cn_battle_v64 import stage, previous, check_layout

START, FREE, REFRESH, TO_ID = 0x31a91c, 0x317164, 0x319600, 0x317830
TOUCH = 0x2529cc
FIRST, END, SLOT = 0x3a00, 0x3f40, 0x1203058
SITES = (0x271214, 0x271394, 0x2713e0, 0x271c68, 0x273664, 0x31aa6c, 0x31aa78,
         0x282d10, 0x31b6c8, 0x31b7a0, 0x31c2fc, 0x31c384, 0x3175bc, 0x31aadc)
TAGS = (1, 2, 3, 4, 5, 7, 8, 13, 9, 9, 10, 10, 11, 12)


def word(image, pc):
    return unpack_from('<I', image, pc)[0]


def destination(pc, w):
    assert w & 0x7c000000 == 0x14000000
    return pc + (((w & 0x03ffffff) ^ 0x02000000) - 0x02000000) * 4


def probe(image, site, event, listen, result, free):
    # Interpret the small set of A64 instructions emitted here. Model a
    # callback and native callee that both destroy all volatile registers.
    sp = initial_sp = 0x50000000
    player, label, info, cue = 0x70000030, 0x70000230, 0x70000340, 703
    callback = 0x60000000 if listen else 0
    memory = {SLOT: callback, info+112: player, info+56: 65535}
    x = list(range(31))
    x[0] = result if event == 10 else player
    x[19] = label if event == 2 else info if event == 11 else player
    x[22] = cue
    director, scene = 0x70800120, 0x70800440
    if event == 13:
        x[0], x[19] = director, scene
    saved = x[:]
    notifications, calls = [], []
    pc = site
    for _ in range(40):
        if pc == site+4:
            break
        assert pc == site or FIRST <= pc < END
        w = word(image, pc)
        pc += 4
        if w & 0x7c000000 == 0x14000000:
            if w >> 31:
                x[30] = pc
            target = destination(pc-4, w)
            if target not in (START, FREE, REFRESH, TO_ID, TOUCH):
                pc = target
                continue
            if not listen:
                assert sp == initial_sp and x[30] == site+4 and x[:8] == saved[:8]
            calls.append(target)
            if target == START:
                assert x[0] == player
            if target == TO_ID:
                assert x[0] == info
            if target == TOUCH:
                assert x[0] == director and x[:8] == saved[:8]
            x[:18] = [-1]*18
            x[0] = {START: result, FREE: free, REFRESH: 0, TO_ID: 0xeffff, TOUCH: director}[target]
            pc = x[30]
        elif w & 0x9f00001f == 0x90000010:
            pages = ((w >> 29) & 3) | (((w >> 5) & 0x7ffff) << 2)
            x[16] = ((pc-4) & ~4095) + (pages << 12)
        elif w & 0xffc003ff == 0x91000210:
            x[16] += (w >> 10) & 4095
        elif w == 0xc8dffe10:
            x[16] = memory[x[16]]
        elif w & 0xff00001f == 0xb4000010:
            if not x[16]:
                pc += ((w >> 5) & 0x7ffff)*4 - 4
        elif w & 0xffc003ff == 0x910003e2:
            x[2] = sp+((w >> 10) & 4095)
        elif w & 0xffe0ffe0 in (0xaa0003e0, 0x2a0003e0):
            src = (w >> 16) & 31
            x[w & 31] = (0 if src == 31 else x[src]) & ((1 << (64 if w >> 31 else 32))-1)
        elif w & 0xffe00000 == 0x52800000:
            x[w & 31] = (w >> 5) & 65535
        elif w in (0x12800003, 0x12800015):
            x[w & 31] = 0xffffffff
        elif w == 0xa9bf43e0:
            sp -= 16
            memory[sp], memory[sp+8] = x[0], x[16]
        elif w == 0xf94003e0:
            x[0] = memory[sp]
        elif w == 0xa94043e1:
            x[1], x[16] = memory[sp], memory[sp+8]
        elif w == 0xf94007f0:
            x[16] = memory[sp+8]
        elif w == 0xf90003e0:
            memory[sp] = x[0]
        elif w == 0xf84107e0:
            x[0] = memory[sp]
            sp += 16
        elif w == 0xf9403a61:
            x[1] = memory[x[19]+112]
        elif w == 0xb9403a68:
            x[8] = memory[x[19]+56]
        elif w == 0xd63f0200:
            assert x[16] == callback and listen and sp % 16 == 0
            if event == 13:
                assert calls == [TOUCH]
            notifications.append(tuple(x[:4]))
            x[:18] = [-1]*18
            x[30] = pc
        else:
            raise AssertionError(f'unexpected opcode {w:#x}')
    else:
        raise AssertionError('did not resume at native continuation')
    assert sp == initial_sp
    original = {7: [FREE], 8: [REFRESH], 11: [], 13: [TOUCH]}.get(event, [START] if event <= 5 else [])
    if listen and event in (8, 11):
        original.append(FREE if event == 8 else TO_ID)
    assert calls == original
    if event <= 5:
        assert x[0] == result
    elif event == 7:
        assert x[0] == free
    elif event in (9, 10):
        saved[19] = saved[0]
    elif event == 11:
        assert x[8] == 65535
    elif event == 12:
        saved[21] = 0xffffffff
    assert x[18:30] == saved[18:30]
    if not listen:
        assert not notifications
        return
    if event <= 5:
        labels = (0, sp+24, label, 0, sp+48, sp+80)
        assert notifications == [(event, player, labels[event], cue if event == 3 else 0),
                                 (6, player, 0, result)]
    elif event == 13:
        assert notifications == [(13, scene, 0, 0)]
    else:
        arg = {7: free, 8: free, 9: 0, 10: result, 11: 0xeffff, 12: 0xffffffff}[event]
        assert notifications == [(event, 0 if event == 10 else player, 0, arg)]


BINDINGS = r"""
#include "MagiaAudioBinding64.hpp"
#include <cassert>
#include <fstream>
#include <vector>
using namespace mg64::audio;
static void observe(unsigned,void*,const void*,uint32_t){}
static void replacement(unsigned,void*,const void*,uint32_t){}
int main(int argc,char** argv) {
    assert(argc==2);
    std::vector<unsigned char> image(0x1204000);
    std::ifstream f(argv[1],std::ios::binary);
    assert(f.read(reinterpret_cast<char*>(image.data()),0xf48000));
    const auto base=reinterpret_cast<Address>(image.data());
    Bindings b, other;
    int a=1,c=2,d=3;
    assert(!sample(0,a,c,d)&&!a&&!c&&!d);
    assert(!b.bind(0,observe)&&!b.bind(base,nullptr));
    for(unsigned pos:{0xc50,0x271214,0x271394,0x2713e0,0x271c68,0x273664,0x31aa6c,0x31aa78,
                      0x282d10,0x31b6c8,0x31b7a0,0x31c2fc,0x31c384,0x3175bc,0x31aadc}) {
        image[pos]^=1;
        assert(!b.bind(base,observe));
        image[pos]^=1;
    }
    auto p=reinterpret_cast<Entry*>(base+0x1203058);
    assert(b.bind(base,observe)&&b.base==base&&*p==observe);
    assert(!b.bind(base,observe)&&!other.bind(base,replacement));
    b.unbind(observe);
    assert(!b.base&&!*p&&b.bind(base,observe));
    *p=replacement;
    b.unbind(observe);
    assert(!b.base&&*p==replacement);
}
"""


def main(game):
    raw = Path(game).read_bytes()
    before, after = previous(raw), stage(raw)
    copy = bytearray(after)
    copy[FIRST:END] = before[FIRST:END]
    for idx, (pc, tag) in enumerate(zip(SITES, TAGS)):
        instruction = word(after, pc)
        assert destination(pc, instruction) == FIRST+idx*96
        assert (instruction >> 31) == (idx < 8)
        for on in (False, True):
            for result, free in ((0x320135, 16), (0xffffffff, 0)):
                probe(after, pc, tag, on, result, free)
        copy[pc:pc+4] = before[pc:pc+4]
    assert copy == before  # including every byte of the original CRI config
    for offset in (FIRST, END-1, 0x68+60, 0x470+60, 0x315de8, 0x316330, 0x317164,
                   0x317830, 0x274210, 0xd11508, 0x253b8c, 0x2529cc, 0x121724,
                   0x122564, 0x1225a8, 0x122ac8, 0x121038, *SITES):
        copy[offset] ^= 1
        try:
            check_layout(copy)
        except ValueError:
            pass
        else:
            raise AssertionError(f'accepted changed dependency at {offset:#x}')
        copy[offset] ^= 1
    # Make a declared section intersect the zero-fill slot.
    pack_into('<QQ', copy, 0x470+72+32, 0x100000000+SLOT, 8)
    try:
        check_layout(copy)
    except ValueError:
        pass
    else:
        raise AssertionError('accepted occupied audio observer slot')
    with TemporaryDirectory() as tmp:
        binary, image = Path(tmp)/'layout', Path(tmp)/'CN64'
        image.write_bytes(after)
        subprocess.run([os.getenv('CXX', 'c++'), '-std=c++17', '-Wall', '-Wextra', '-Werror',
                        '-I', Path(__file__).resolve().parents[1]/'original/cn-offline',
                        '-x', 'c++', '-', '-o', binary], input=BINDINGS, text=True, check=True)
        subprocess.run([binary, image], check=True)
    print('V64 audio: 14 CN92 sites, 56 listener/result cases, ABI, slot ownership and unchanged CRI config passed')


if __name__ == '__main__':
    main(sys.argv[1])
