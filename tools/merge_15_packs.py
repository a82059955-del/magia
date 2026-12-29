#!/usr/bin/env python3
# 15 包合并解压：只留 madomagi 一个文件夹。
# 保留: madomagi/**（资源+db+清单）、magica/resource/image_web/**（网页图→madomagi/magica/resource/image_web/）
# 跳过: magica 的 css/js/html/template（安卓网页层）、engine_i18n.tsv、repair_manifest.json、font-licenses
# 顺序: 基础包在前、更新包在后（同名文件后者覆盖）。
import zipfile, glob, os, sys, shutil

OUT = sys.argv[1] if len(sys.argv) > 1 else '/Users/limin/Downloads/madomagi-merged'
OUT_M = os.path.join(OUT, 'madomagi')

PACKS = [
    'cn_base_00_db.zip', 'cn_base_01_json.zip', 'cn_base_02.zip', 'cn_base_03.zip',
    'cn_base_04.zip', 'cn_base_05.zip', 'cn_base_06.zip', 'cn_magica_resource.zip',
    'cn_scenario_img.zip', 'cn_scenario_update.zip', 'cn_voice_01.zip',
    'cn_voice_02_done.zip', 'movie.zip', 'movie2.zip', 'cn_js_update_v2.zip',
]

def wanted(name):
    if name.endswith('/'):
        return None
    if name.startswith('madomagi/'):
        return os.path.join(OUT_M, name[len('madomagi/'):])
    if name.startswith('magica/resource/image_web/'):
        return os.path.join(OUT_M, 'magica', name[len('magica/'):])
    return None  # magica 的 css/js/html 及其他一律跳过

def main():
    os.makedirs(OUT_M, exist_ok=True)
    stats = {'files': 0, 'bytes': 0, 'skipped': 0}
    for p in PACKS:
        zp = os.path.join('/Users/limin/Downloads', p)
        if not os.path.exists(zp):
            print('缺失', zp)
            continue
        with zipfile.ZipFile(zp) as z:
            for info in z.infolist():
                dest = wanted(info.filename)
                if dest is None:
                    stats['skipped'] += 1
                    continue
                if info.is_dir():
                    os.makedirs(dest, exist_ok=True)
                    continue
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                with z.open(info) as src, open(dest, 'wb') as f:
                    shutil.copyfileobj(src, f, 1 << 20)
                stats['files'] += 1
                stats['bytes'] += info.file_size
        print(f'{p}: 完成')
    print(f'\n合并完成: {stats["files"]} 个文件, {stats["bytes"]/1073741824:.2f} GB, 跳过 {stats["skipped"]} 个')

if __name__ == '__main__':
    main()
