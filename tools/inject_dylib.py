#!/usr/bin/env python3
"""往 Mach-O arm64 可执行文件追加 LC_LOAD_DYLIB 载入命令。

只修改指定的输出副本，绝不触碰输入文件。
头部可增长空间 = 第一个非零 section 的 fileoff - (64 字节头 + sizeofcmds)；
不足时报告缺口。dylib 路径默认 @executable_path/MagiaOffline.dylib。
"""
import struct
import sys
import os

LC_LOAD_DYLIB = 0xC
MH_MAGIC_64 = 0xFEEDFACF
LC_SEGMENT_64 = 0x19


def patch(src: str, dst: str, dylib: str) -> None:
    data = bytearray(open(src, 'rb').read())
    magic, cputype, cpusubtype, filetype, ncmds, sizeofcmds, flags, reserved = struct.unpack_from(
        '<IIIIIIII', data, 0)
    if magic != MH_MAGIC_64:
        raise SystemExit(f'非 64 位 Mach-O: magic=0x{magic:08x}')
    if filetype != 2:
        raise SystemExit(f'不是 MH_EXECUTE: filetype={filetype}')

    # 找到第一个非零 fileoff 的 section，作为头部可增长边界
    boundary = None
    pos = 32
    for _ in range(ncmds):
        cmd, cmdsize = struct.unpack_from('<II', data, pos)
        if cmd == LC_SEGMENT_64:
            nsects = struct.unpack_from('<I', data, pos + 64)[0]
            for i in range(nsects):
                s_off = pos + 72 + i * 80
                # section_64 布局: name16 seg16 addr8 size8 offset4 align4 reloff4 nreloc4 flags4 res1 res2 res3
                fileoff = struct.unpack_from('<I', data, s_off + 48)[0]
                if fileoff > 0 and (boundary is None or fileoff < boundary):
                    boundary = fileoff
        pos += cmdsize
    if boundary is None:
        raise SystemExit('找不到 section，无法判断头部空间')
    used = 32 + sizeofcmds
    free = boundary - used
    name = dylib.encode('utf-8') + b'\x00'
    cmdsize = (24 + len(name) + 7) & ~7  # 8 字节对齐
    if free < cmdsize:
        raise SystemExit(
            f'头部空间不足: 需要 {cmdsize}, 只有 {free}'
            f'（boundary={boundary:#x}, sizeofcmds={sizeofcmds}, ncmds={ncmds}）')
    entry = struct.pack('<IIIIII', LC_LOAD_DYLIB, cmdsize, 24, 2, 0x10000, 0x10000) + name
    entry += b'\x00' * (cmdsize - len(entry))
    data[used:used + cmdsize] = entry
    struct.pack_into('<II', data, 16, ncmds + 1, sizeofcmds + cmdsize)
    d = os.path.dirname(dst)
    if d:
        os.makedirs(d, exist_ok=True)
    open(dst, 'wb').write(data)
    print(f'已注入 LC_LOAD_DYLIB: {dylib}（cmdsize={cmdsize}, 空闲 {free} 字节, ncmds {ncmds}→{ncmds + 1}）')
    print(f'输出: {dst}')


if __name__ == '__main__':
    if len(sys.argv) < 3:
        raise SystemExit('用法: inject_dylib.py <输入二进制> <输出二进制> [dylib路径]')
    patch(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else '@executable_path/MagiaOffline.dylib')
