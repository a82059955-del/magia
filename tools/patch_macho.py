#!/usr/bin/env python3
"""Mach-O 通用补丁器：按 (VA或文件偏移, 期望原字节, 新字节) 清单打补丁。

用法: patch_macho.py <输入> <输出> <补丁清单json>
补丁清单 json 示例:
[
  {"va": "0x100267b5c", "len": 68, "nop": true},
  {"va": "0x100257bec", "expect": "33020034", "new": "35020034"},
  {"va": "0x100e06aef", "expect": "resource/standalone_collection/index.html", "new": "/magica/index.html"}
]
- va 支持 0x 前缀十六进制或十进制；VA → 文件偏移假定 __TEXT fileoff=0（即 off=va-0x100000000），
  或直接给 "off" 字段指定文件偏移。
- "nop": true 时把 len 字节全部写为 0x1f2003d5（arm64 NOP）。
- 字符串模式（expect/new 为非 hex 字符串）：new 长度必须 <= expect，尾部 NUL 填充。
- 每处写入前校验原字节 == expect（或 nop 时无需）。
"""
import json
import sys


def to_bytes(spec):
    if spec.startswith('0x'):
        return bytes.fromhex(spec[2:])
    return spec.encode('utf-8')


def main():
    src, dst, manifest = sys.argv[1:4]
    data = bytearray(open(src, 'rb').read())
    patches = json.load(open(manifest, encoding='utf-8'))
    for p in patches:
        if 'off' in p:
            off = p['off']
        else:
            va = int(p['va'], 16) if isinstance(p['va'], str) and p['va'].startswith('0x') else int(p['va'])
            off = va - 0x100000000 if va >= 0x100000000 else va
        if p.get('nop'):
            n = p['len']
            assert n % 4 == 0, 'NOP 区必须 4 字节对齐'
            new = b'\x1f\x20\x03\xd5' * (n // 4)
            data[off:off + n] = new
            print(f'NOP 0x{off:x}..0x{off+n:x} ({n} 字节)')
            continue
        expect = to_bytes(p['expect'])
        new = to_bytes(p['new'])
        assert len(new) <= len(expect), f'新字节({len(new)})长于原字节({len(expect)})'
        actual = bytes(data[off:off + len(expect)])
        assert actual == expect, f'0x{off:x} 原字节不符: 期望 {expect.hex()} 实际 {actual.hex()}'
        data[off:off + len(expect)] = new + b'\x00' * (len(expect) - len(new))
        print(f'0x{off:x}: {expect.hex()} -> {(new + b"\\x00"*(len(expect)-len(new))).hex()}')
    open(dst, 'wb').write(data)
    print(f'输出: {dst}（共 {len(patches)} 处）')


if __name__ == '__main__':
    main()
