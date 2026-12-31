# SPDX-License-Identifier: GPL-3.0-only
"""Reuse CN92 AUTO damage estimates and HP accounting for diagonal Blast."""
from struct import pack_into
from cn_layout66 import check_area
from cn_draws60 import _branch
from cn_battle_v63 import SLOT
from cn_battle_v65 import adrp

CODE, END = 0x3500, 0x35c0
REGIONS = (
    (0xf750c,0xf8ed8,'2395f3a6ce707ab9e87e893093e40abd123a95f857d633b70798ae49c358fd20'),
    (0xf91b0,0xf9710,'9b993b1ac1637819b95c43f371d5ec1e329b81afe4a415aac014d12c9341f41f'),
    (0x174bd0,0x174c88,'296afac21c96aa7c73c466ddedc8ee26208c8dfb261626e1dec621ae2f345c61'),
    (0x71bdc,0x71cf8,'ff819e20a22e268bed6c807dc046b9c4d4010d06330fa947439c26dc13de1789'),
    (0xbc900,0xbc908,'6f1929ee2376e6ada94db6d2aafe012dfc8382613e73b99aea0c7dea270fac13'),
)


def apply(out):
    check_area(out, CODE, END, REGIONS, 'diagonal selection')

    def put(pc,*values):
        pack_into(f'<{len(values)}I',out,pc,*values)

    load=0xf9400210 | (SLOT & 4095)//8 << 10
    # x22 holds the original actor. x25,x26 are the list iterators.
    # Every live value is callee-saved. x30 is already saved by getTarget.
    put(0xf9228,_branch(0xf9228,0x3500))
    put(0x3500,0xaa0103f6,adrp(0x3504,SLOT,16),load,0xb4000090,
        0x910003e0,0x52800881,0xd63f0200,_branch(0x351c,0xf922c))
    # Group the native per-cell estimate w19 by x+y (slash) or
    # y+2-x (backslash). The original code still builds the cell array.
    put(0xf9354,_branch(0xf9354,0x3520))
    put(0x3520,0xb94007e8,0x36400188, # ldr w8,[sp,#4]; tbz w8,8,0x3554
        0x0b170009,0x4b17000a,0x1100094a,  # x+y, y-x, +2
        0x71040d1f,0x1a890148,             # disc==0x103 ? w10 : w9
        0xb8685b89,0x0b130129,0xb8285b89, # w9=score[w8]; add; store
        _branch(0x3548,0xf9374))
    put(0x3554,0x937e7ee8,_branch(0x3558,0xf9358))
    # Select the first occupied cell on the best line. Unbound normal
    # orders keep CN's targeting. A declined tagged order retains its
    # original single-target choice (including the native lostHp call).
    put(0xf9428,_branch(0xf9428,0x3560))
    put(0x3560,0xb94007e9,0x36400169,adrp(0x3568,SLOT,16),load,
        0xb40000f0,0x910003e0,0x528008a1,0xd63f0200,0x34000060,
        0xf94007f4,_branch(0x3588,0xf94e8),_branch(0x358c,0xf94dc),
        _branch(0x3590,0xf942c))
