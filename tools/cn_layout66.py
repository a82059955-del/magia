# SPDX-License-Identifier: GPL-3.0-only
"""Verify the selected CN92 code, then reserve only unused file-backed padding."""
from hashlib import sha256
from struct import unpack_from
from cn_draws60 import BASE


def check_area(image, start, end, regions, name):
    for lo, hi, expected in regions:
        if sha256(image[lo:hi]).hexdigest() != expected:
            raise ValueError(f'Unexpected CN92 {name} dependency at {lo:#x}')
    count, size = unpack_from('<II', image, 16)
    cursor = 32
    if not cursor+size <= start < end <= len(image) or any(image[start:end]):
        raise ValueError(f'Occupied CN92 {name} area')
    backed = False
    for _ in range(count):
        cmd, length = unpack_from('<II', image, cursor)
        if length < 8 or cursor+length > size+32:
            raise ValueError('Unexpected CN92 load command')
        if cmd == 25:
            address, span, offset, file_size, _, prot, sections = unpack_from('<4Q3I', image, cursor+24)
            if length != 72+sections*80:
                raise ValueError('Unexpected CN92 section count')
            if address == BASE and not offset and end <= min(span, file_size) and prot & 4:
                backed = True
            for p in range(cursor+72, cursor+length, 80):
                addr, width = unpack_from('<QQ', image, p+32)
                if addr < BASE+end and addr+width > BASE+start:
                    raise ValueError(f'Overlapping CN92 {name} section')
        cursor += length
    if cursor != size+32 or not backed:
        raise ValueError('Unexpected CN92 executable segment')
