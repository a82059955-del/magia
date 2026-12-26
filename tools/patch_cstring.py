#!/usr/bin/env python3
"""替换 Mach-O 内的 C 字符串（NUL 填充尾部），用于模式切换实验。

用法: patch_cstring.py <输入二进制> <输出二进制> <原字符串> <新字符串>
要求 len(新) <= len(原)；新字符串必须为纯 ASCII 且长度不超过原串。
只写输出副本。
"""
import sys


def main():
    src, dst, old, new = sys.argv[1:5]
    if len(new) > len(old):
        raise SystemExit(f'新串({len(new)})比原串({len(old)})长，不可行')
    data = bytearray(open(src, 'rb').read())
    ob = old.encode('utf-8')
    nb = new.encode('utf-8') + b'\x00' * (len(ob) - len(new))
    count = 0
    pos = 0
    while True:
        i = data.find(ob, pos)
        if i < 0:
            break
        data[i:i + len(ob)] = nb
        count += 1
        pos = i + len(ob)
    if count == 0:
        raise SystemExit('未找到原字符串')
    open(dst, 'wb').write(data)
    print(f'替换 {count} 处: {old!r} -> {new!r}（尾部 NUL 填充）')
    print(f'输出: {dst}')


if __name__ == '__main__':
    main()
