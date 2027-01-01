# SPDX-License-Identifier: GPL-3.0-only
"""CN92 chain and status icons. The hand and selected slots share V66's site."""
from struct import pack_into

from cn_battle_v63 import SLOT
from cn_battle_v65 import adrp
from cn_draws60 import _branch
from cn_layout66 import check_area

CHAIN, DETAIL, END = 0x2e00, 0x2e40, 0x2e80
CHAIN_SITE, DETAIL_SITE = 0x1786e0, 0x1f5168
REGIONS = (
    # V66 label frame, setDiscInfo prologue, QbUiEntry::setup's two
    # callers of setDiscInfo and the ticket inputs from entryAll.
    (0x3600, 0x3630, '618263e240ced58d86dfbfff4f7dc79e4c5e4e44c4530877951b57fe7e0b6509'),
    (0x235edc, 0x235f98, '463d66fc576e242c6fc671445b010d9d7445279d53e00e26d6827ca392292ed4'),
    (0x2a9fb0, 0x2aa150, 'dc3d672591e1e3b7b0dfc7ad2d8d1692018d1c514834823ef21ab7e2ee83a10a'),
    (0x64c0, 0x6548, '1f0a551c6e3572431d4ddbea8068e61c0171b56d5ed8d0e96c9666f4e7236615'),
    (0x68e8, 0x699c, '7d78a75f1854a97fbb93c4d4f0f7b017cd84263e694e6937be47f29a227c7804'),
    (0x23d24, 0x23d94, '8cb0b9e722b2157c226647dd4c51809f3b02db0ea10d634bbaa1ccf88acd2728'),
    (0xf61d90, 0xf61df8, 'fb6f175f7abc84029c031070104aef23099058ccc690dfc6707afc7e155a01ac'),
    # openChainEffect: getEntryTickets, vector iteration and disc label.
    (0x178058, 0x1786fc, '02fff17ca3d0b8efedf44b5dc9a272e68673f54f2af4b00aa6a130d6666a08d0'),
    (0x15be10, 0x15c02c, 'b14b26ab29c40a907b3ad36fe1b6e5135000457617489523faa7a2bc59c26d9b'),
    (0xdffcb5, 0xdffcc5, '22afa6d6464419c1b7466dcb7f24b373a14c72f772a7c0497076e2f2a64cfe0e'),
    # QbUiStatusPlayer::open, setInfoSpec and its H/V/Accele name table.
    (0x1f3348, 0x1f339c, '557d18913dd6e5e39117a3dab6abfb652ff91befc0f0e8e01e04f74b53d0c7b1'),
    (0x1f50d8, 0x1f519c, '3fe676a07ef02107e9d6448f2c5044017718ecc7adf905b2f025717a4ea18f9c'),
    (0xf91ee8, 0xf91f00, '70a790c760e0ccfb2d898461e4ca26497bbe1c327d2f86f10b3840d0ef6f5aa1'),
    (0xe04627, 0xe04657, 'a081da6565c725003936c70d9174510ef29cc456441aa4221c9807525fae9547'),
    # LbUtility::getSpriteCache and the two-string addSpriteFramesWithFile.
    # cn_diagonal66 has already checked getInstance and getSpriteFrameByName.
    (0xc0c90, 0xc0dac, 'd5db91f5b3f38756a6775d4760b06801d0254d0e048ed6783b663c7ce61101bf'),
    (0x9c0888, 0x9c0968, 'c3f89909b8c4c006fadb79f2adefcaea38df8871fcb83b47e95b28769b5eae4c'),
)


def apply(image):
    check_area(image, CHAIN, END, REGIONS, 'diagonal icons')

    def patch(site, start, limit, *words):
        if start + 4*len(words) > limit:
            raise ValueError('CN92 icon adapter overflow')
        pack_into(f'<{len(words)}I', image, start, *words)
        pack_into('<I', image, site, _branch(site, start))

    # x23 iterates QbTicket*. Let CN finish writing its std::string before
    # offering {ticket,&name}, then resume at the native small-string check.
    load = 0xf9400210 | (SLOT & 4095)//8 << 10
    patch(CHAIN_SITE, CHAIN, DETAIL,
          adrp(CHAIN, SLOT, 16), load, 0xb4000110,  # cbz x16,0x2e28
          0xf94002e9, 0x910103ea, 0xa9bf2be9,     # *x23, sp+64, push pair
          0x910003e0, 0x52800b41, 0xd63f0200,     # dispatch(sp,90)
          0x910043ff, 0x39c15fe8,                 # pop, ldrsb w8,[sp,87]
          _branch(0x2e2c, CHAIN_SITE+4))

    # x28 is the displayed QbUnit*. Start with CN's existing C string,
    # skip Accele, and let LbUtility create and position the sprite as usual.
    patch(DETAIL_SITE, DETAIL, END,
          0xf868daa1, 0x7100051f, 0x54000128,     # ldr x1,[x21,w8,sxtw #3], index>1 -> return
          adrp(DETAIL+12, SLOT, 16), load, 0xb40000d0,  # cbz x16,0x2e6c
          0xa9bf07fc, 0x910003e0, 0x52800b61, 0xd63f0200,  # push {unit,name}, dispatch(sp,91)
          0xa8c107e9, _branch(0x2e6c, DETAIL_SITE+4))      # pop into x9,x1 and resume
