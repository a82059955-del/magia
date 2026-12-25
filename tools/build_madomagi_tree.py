#!/usr/bin/env python3
"""Mac 侧资源导入准备工具：把 18 个资源包解成一个 madomagi/ 目录树。

用法: build_madomagi_tree.py <包目录> <输出目录> [--skip-existing <已解目录>]
- <包目录>：含 cn_*.zip / movie*.zip / magia-1.8.0-*.zip 的目录
- 每个包解出其中的 madomagi/** 到 <输出目录>/madomagi/**
- 已存在的文件跳过（可先用图鉴版包内资源目录做 --skip-existing 对照）
输出后把 madomagi/ 目录经「文件」App 拷入图鉴版应用的 Documents 即可。
"""
import os
import sys
import zipfile
import shutil


def extract_one(zip_path, out_root, skip_set, stats):
    with zipfile.ZipFile(zip_path) as z:
        names = z.namelist()
        total = len(names)
        done = skipped = written = failed = 0
        for name in names:
            # 只取 madomagi/ 前缀；跳过目录项
            if not name.startswith('madomagi/'):
                continue
            if name.endswith('/'):
                continue
            rel = name[len('madomagi/'):]
            dest = os.path.join(out_root, rel)
            if rel in skip_set or os.path.exists(dest):
                skipped += 1
                continue
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            try:
                with z.open(name) as src, open(dest, 'wb') as fh:
                    shutil.copyfileobj(src, fh)
                written += 1
            except Exception as e:
                failed += 1
                print(f'  失败 {name}: {e}', flush=True)
            done += 1
            if done % 5000 == 0:
                print(f'  {zip_path.split("/")[-1]} {done}/{total}（写 {written} 跳 {skipped} 败 {failed}）', flush=True)
        stats['written'] += written
        stats['skipped'] += skipped
        stats['failed'] += failed
        print(f'{zip_path.split("/")[-1]}: 写 {written} 跳 {skipped} 败 {failed}', flush=True)


def main():
    if len(sys.argv) < 3:
        raise SystemExit('用法: build_madomagi_tree.py <包目录> <输出目录> [--skip-existing <目录>]')
    src_dir, out_root = sys.argv[1], sys.argv[2]
    skip_set = set()
    args = sys.argv[3:]
    if len(args) >= 2 and args[0] == '--skip-existing':
        skip_root = args[1]
        for dirpath, dirnames, filenames in os.walk(skip_root):
            for f in filenames:
                full = os.path.join(dirpath, f)
                skip_set.add(os.path.relpath(full, skip_root))
        print(f'跳过对照集 {len(skip_set)} 项（图鉴版包内已有）')
    madomagi_root = os.path.join(out_root, 'madomagi')
    os.makedirs(madomagi_root, exist_ok=True)
    zips = sorted(f for f in os.listdir(src_dir)
                  if f.endswith('.zip') and (f.startswith('cn_') or f.startswith('movie') or f.startswith('magia-1.8.0')))
    print(f'待处理 {len(zips)} 个包: {", ".join(zips)}')
    stats = {'written': 0, 'skipped': 0, 'failed': 0}
    for f in zips:
        extract_one(os.path.join(src_dir, f), madomagi_root, skip_set, stats)
    print(f'完成：写 {stats["written"]} 跳 {stats["skipped"]} 败 {stats["failed"]}')
    print(f'输出: {madomagi_root}（经「文件」App 拷入应用 Documents）')


if __name__ == '__main__':
    main()
