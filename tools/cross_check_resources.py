#!/usr/bin/env python3
# 四源资源索引交叉核验：硬编码(二进制/源码) × 清单(asset_main) × 树(实际文件) × 网页URL。
# 用法: python3 cross_check_resources.py
#   输入（/tmp 下）: ios-hardcoded-paths-all.txt / android-hardcoded-paths-all.txt
#                   asset_main.json（参数1） 树根（参数2，可多个）
#   输出: /tmp/resource-cross-report.txt
import json, os, sys, collections

def norm(p):
    # 归一：去掉 resource/ 前缀、magica/resource/、引号等，统一斜杠
    p = p.strip().strip('"\'')
    for pre in ('resource/', '/resource/', 'magica/resource/', 'image_native/',
                'sound_native/', 'movie/', 'scenario/'):
        if p.startswith(pre):
            p = p[len(pre):]
            break
    return p.replace('\\', '/')

def load_set(path):
    if not os.path.exists(path):
        print(f'缺输入: {path}')
        return set()
    return {norm(l) for l in open(path, encoding='utf-8', errors='replace')}

def main():
    manifest_path = sys.argv[1] if len(sys.argv) > 1 else \
        'build/madomagi-full/madomagi/asset_main.json'
    tree_roots = sys.argv[2:] or ['build/madomagi-full/madomagi/resource']
    entries = json.load(open(manifest_path, encoding='utf-8'))
    manifest = {e['path'] for e in entries}
    ios = load_set('/tmp/ios-hardcoded-paths-all.txt')
    android = load_set('/tmp/android-hardcoded-paths-all.txt')

    # 树的实际文件（相对 resource/ 的路径）
    tree = set()
    for r in tree_roots:
        base = r if r.endswith('resource') else os.path.join(r, 'resource')
        for dirpath, dirs, files in os.walk(base):
            for f in files:
                tree.add(os.path.relpath(os.path.join(dirpath, f), base).replace('\\', '/'))

    lines = []
    def section(t): lines.append('\n' + '=' * 12 + ' ' + t + ' ' + '=' * 12)
    def show(name, s, limit=60):
        lines.append(f'-- {name}: {len(s)} 条 --')
        for x in sorted(s)[:limit]:
            lines.append('   ' + x)

    section('各方规模')
    lines.append(f'iOS 硬编码: {len(ios)} | 安卓硬编码: {len(android)} | 清单: {len(manifest)} | 树文件: {len(tree)}')

    section('iOS 硬编码 ∩ 清单（代码写死且清单认账）')
    show('两者都在', ios & manifest)
    section('iOS 硬编码 − 清单（代码写死但清单没有 → 首要嫌疑）')
    show('缺清单', ios - manifest, 100)
    section('iOS 硬编码 − 树（代码写死但树里没有 → 必然失败）')
    show('缺树', ios - tree, 100)
    section('清单 − 树（清单有但树缺失 → 导入不全）')
    show('缺树', manifest - tree, 100)
    section('iOS 硬编码 ∩ 安卓硬编码 的差异部分')
    only_ios = ios - android
    only_android = android - ios
    show('仅 iOS 硬编码', only_ios, 40)
    show('仅 安卓硬编码', only_android, 40)
    # v2 类成对差异
    section('版本后缀差异（v2 等）')
    ios_v = {p for p in ios if '_v2' in p or '/v2' in p}
    man_v = {p for p in manifest if '_v2' in p or '/v2' in p}
    lines.append(f'iOS 硬编码含v2: {len(ios_v)} | 清单含v2: {len(man_v)}')
    for p in sorted(ios - manifest):
        base2 = p.replace('_v2', '').replace('/v2', '/')
        if base2 in manifest:
            lines.append(f'  别名候选: 代码找 {p} ↔ 清单/树有 {base2} 或反之')
    open('/tmp/resource-cross-report.txt', 'w', encoding='utf-8').write('\n'.join(lines))
    print('\n'.join(lines[:40]))
    print('\n完整报告: /tmp/resource-cross-report.txt')

if __name__ == '__main__':
    main()
