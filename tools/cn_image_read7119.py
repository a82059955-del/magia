# SPDX-License-Identifier: GPL-3.0-only
"""Keep short CN92 FileUtils reads out of both Cocos texture loaders."""
from struct import pack_into

from cn_draws60 import _branch
from cn_layout66 import check_area

CODE, CHECK, END = 0x2780, 0x27d4, 0x27ec
READ, RESULT = 0x9736e0, 0x973278
FREAD, CLEARERR, FSEEK, CLEAR_DATA = 0xce5894, 0xce55b8, 0xce58d0, 0xa16a04
REGIONS = (
    (0x9735e4, 0x973770, '0172cd02143b81f87717c188332fbe314e56d7e93afe0dc65b1583ad9276aa41'),
    (0x97322c, 0x97328c, '1ba3a0ac59cd77a404a2c991b118f71f6e82111672cb8ad162dd003e715dc2d6'),
    (0xa0ca00, 0xa0ca64, '7df2f6e398df376a21fb6f71d7d601479f3ed5092145ccfe2620eab9353e2f71'),
    (0xa1691c, 0xa16ac0, '29a1ae6e2f32ac84aa900a92a2256edc55e8c6ea5da815aa653e2dcd0b0075a7'),
    (FREAD, FREAD+12, 'c5fe55e7fe4fcb387fd88f35e2d425feb8cafca57a89ee9e4a88263081bed5d6'),
    (CLEARERR, CLEARERR+12, '4ebf81b98483ea028cb102858c54e89900190f3fb321111f4ff119299ea67c1a'),
    (FSEEK, FSEEK+12, '0023421ce41ec7d3d159aab317b770c782706e772e288728c6597e263bf9fdf4'),
)


def apply_image_read(image):
    check_area(image, CODE, END, REGIONS, 'Cocos resource read')
    # getContents has already saved x22 and LR. It owns this FILE* (x20),
    # requested size (x21) and buffer. Rewind the same open file only once
    # on a short read. Leave close, size comparison and error status to CN.
    pack_into('<21I', image, CODE,
              0xb4000280,                       # cbz x0, done (allocation failed)
              0xaa0003f6,                       # mov x22,x0
              _branch(CODE+8, FREAD, True),
              0xeb15001f, 0x54000202,           # cmp x0,x21 / b.hs done
              0xaa1403e0, _branch(CODE+24, CLEARERR, True),
              0xaa1403e0, 0xaa1f03e1, 0x2a1f03e2,
              _branch(CODE+40, FSEEK, True),    # fseek(file,0,SEEK_SET)
              0x35000100,                       # cbnz w0, failed
              0xaa1603e0, 0x52800021, 0xaa1503e2, 0xaa1403e3,
              _branch(CODE+64, FREAD, True),
              0xeb15001f, 0x54000042,           # cmp x0,x21 / b.hs done
              0xaa1f03e0,                       # failed: return zero bytes
              _branch(CODE+80, READ+4))
    # ResizableBufferAdapter<Data>::resize only grows. On READ_FAILED the
    # old code returned the full allocation including the unread tail to
    # Image::initWithImageData. Return CN's normal empty Data instead.
    pack_into('<6I', image, CHECK,
              0x71000c1f, 0x54000061,           # cmp w0,#3 / b.ne restore
              0xaa1303e0, _branch(CHECK+12, CLEAR_DATA, True),
              0xa9437bfd, _branch(CHECK+20, RESULT+4))
    pack_into('<I', image, READ, _branch(READ, CODE))
    pack_into('<I', image, RESULT, _branch(RESULT, CHECK))
