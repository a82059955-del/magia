#!/usr/bin/env python3
# 国服 iOS 资源对账脚本：asset_main.json 的 74,995 条 × 实际文件树 → 逐条报告。
# 用法: python3 audit_ios_assets.py <asset_main.json路径> <madomagi根目录> [报告输出]
#   python3 audit_ios_assets.py build/madomagi-full/madomagi/asset_main.json build/madomagi-full/madomagi
# 真机: 把 asset_main.json 和 madomagi 树拷到电脑后同法运行。
import json, os, sys, collections

def main():
    manifest_path = sys.argv[1] if len(sys.argv) > 1 else 'asset_main.json'
    tree_root = sys.argv[2] if len(sys.argv) > 2 else '.'
    out_path = sys.argv[3] if len(sys.argv) > 3 else '/tmp/asset-audit-report.txt'
    entries = json.load(open(manifest_path, encoding='utf-8'))
    # 清单路径的两种实际落点：<root>/<path> 与 <root>/resource/<path>
    roots = [tree_root, os.path.join(tree_root, 'resource')]
    missing, size_mismatch, md5_mismatch, found = [], [], [], 0
    for e in entries:
        path = e['path']
        hit = None
        for r in roots:
            p = os.path.join(r, path)
            if os.path.exists(p):
                hit = p
                break
        if hit is None:
            missing.append(path)
            continue
        found += 1
        fl = (e.get('file_list') or [{}])[0]
        if fl.get('size') is not None and os.path.getsize(hit) != fl['size']:
            size_mismatch.append(path)
        # md5 校验可选：大文件慢，设 AUDIT_MD5=1 开启
        if os.environ.get('AUDIT_MD5') == '1' and e.get('md5'):
            import hashlib
            h = hashlib.md5()
            with open(hit, 'rb') as f:
                for chunk in iter(lambda: f.read(1 << 20), b''):
                    h.update(chunk)
            if h.hexdigest() != e['md5']:
                md5_mismatch.append(path)
    lines = []
    lines.append(f'清单条目: {len(entries)}  命中: {found}  缺失: {len(missing)}  '
                 f'大小不符: {len(size_mismatch)}  md5不符: {len(md5_mismatch)}')
    def cat_stats(paths):
        c1 = collections.Counter(p.split('/')[0] for p in paths)
        c2 = collections.Counter('/'.join(p.split('/')[:2]) for p in paths)
        return '\n'.join('   %-32s %d' % (k, v) for k, v in
                         sorted(c2.items(), key=lambda x: -x[1])[:30])
    lines.append('\n== 缺失文件的二级目录分布 ==')
    lines.append(cat_stats(missing))
    if size_mismatch:
        lines.append('\n== 大小不符（前 30） ==')
        lines += ['   ' + p for p in size_mismatch[:30]]
    if md5_mismatch:
        lines.append('\n== md5 不符（前 30） ==')
        lines += ['   ' + p for p in md5_mismatch[:30]]
    lines.append('\n== 缺失文件全量清单 ==')
    lines += missing
    open(out_path, 'w', encoding='utf-8').write('\n'.join(lines))
    print('\n'.join(lines[:8]))
    print(f'\n完整报告已写: {out_path}')

if __name__ == '__main__':
    main()
