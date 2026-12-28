#!/usr/bin/env python3
# 国服 iOS 资源全量对账（六清单版）：asset_main + asset_fullvoice + asset_voice
# + asset_movieall_high + asset_char_list × 实际文件树，逐条报告。
# 用法: python3 audit_ios_assets.py <madomagi根目录> [报告输出]
#   python3 audit_ios_assets.py build/madomagi-full/madomagi
#   真机: 把 madomagi 目录（含全部 asset_*.json）拷到电脑后同法运行。
import json, os, sys, collections

def main():
    tree_root = sys.argv[1] if len(sys.argv) > 1 else '.'
    out_path = sys.argv[2] if len(sys.argv) > 2 else '/tmp/asset-audit-report.txt'
    roots = [os.path.join(tree_root, 'resource'),
             os.path.join(tree_root, 'resource', 'image_native'),
             os.path.join(tree_root, 'resource', 'sound_native'),
             os.path.join(tree_root, 'resource', 'movie'),
             os.path.join(tree_root, 'resource', 'scenario')]
    # 清单路径形态：清单里是 image_native/… 之类相对 resource/ 的路径
    def exists(path):
        for r in roots:
            p = os.path.join(r, path)
            if os.path.exists(p):
                return p
        # 直接相对 madomagi 根
        p = os.path.join(tree_root, path)
        return p if os.path.exists(p) else None

    manifests = sorted(f for f in os.listdir(tree_root)
                       if f.startswith('asset_') and f.endswith('.json')
                       and f != 'asset_config.json')
    lines = []
    grand = {'entries': 0, 'found': 0, 'missing': 0, 'size_bad': 0}
    all_missing = []
    for m in manifests:
        try:
            data = json.load(open(os.path.join(tree_root, m), encoding='utf-8'))
        except Exception as e:
            lines.append(f'{m}: 解析失败 {e}')
            continue
        if not isinstance(data, list):
            lines.append(f'{m}: 非清单格式（{type(data).__name__}）跳过')
            continue
        missing, size_bad, found = [], [], 0
        for e in data:
            path = e.get('path') or (e.get('file_list') or [{}])[0].get('url')
            if not path:
                continue
            p = exists(path)
            if p is None:
                missing.append(path)
                continue
            found += 1
            fl = (e.get('file_list') or [{}])[0]
            if fl.get('size') is not None:
                try:
                    if os.path.getsize(p) != fl['size']:
                        size_bad.append(path)
                except OSError:
                    pass
        lines.append(f'\n=== {m}: {len(data)} 条 | 命中 {found} | 缺失 {len(missing)} | 大小不符 {len(size_bad)} ===')
        c = collections.Counter('/'.join(p.split('/')[:2]) for p in missing)
        for k, v in sorted(c.items(), key=lambda x: -x[1])[:15]:
            lines.append(f'   {k:40s} {v}')
        grand['entries'] += len(data)
        grand['found'] += found
        grand['missing'] += len(missing)
        grand['size_bad'] += len(size_bad)
        all_missing += missing

    lines.insert(0, f'六清单合计: {grand["entries"]} 条 | 命中 {grand["found"]} | '
                    f'缺失 {grand["missing"]} | 大小不符 {grand["size_bad"]}')
    lines.append('\n=== 全部缺失清单（去重） ===')
    lines += sorted(set(all_missing))
    open(out_path, 'w', encoding='utf-8').write('\n'.join(lines))
    print('\n'.join(lines[:24]))
    print(f'\n完整报告: {out_path}')

if __name__ == '__main__':
    main()
