#!/usr/bin/env python3
"""重打包国服 IPA：替换主二进制（注入版）+ 放入 MagiaOffline.dylib + 可选离线网页目录。

用法: repack_cn_ipa.py <解压目录> <补丁二进制> <dylib路径> <输出IPA> [离线网页目录]
离线网页目录（如 offline-web）会整体复制为 app/offline-web/。
解压目录需含 Payload/<app>.app/。主二进制 = Info.plist 中的 CFBundleExecutable。
"""
import os
from pathlib import Path
import sys
import tempfile
import shutil
import zipfile

def native_backgrounds24(z,root,app,skip=()):
    # Only fill absent backgrounds from this package. Never change the extracted source.
    from pathlib import Path
    base=Path(app)/"offline-web/www/magica"
    for group in ("story","web","quest_top","quest"):
        folder=base/"resource/image_native/bg"/group
        for image in sorted(folder.glob("*")):
            if image.suffix.lower() not in (".jpg",".png",".jpeg") or not image.is_file():continue
            if image.is_symlink() or base.resolve() not in image.resolve().parents:continue
            dest=(Path(app)/image.relative_to(base)).relative_to(root).as_posix()
            if dest not in z.NameToInfo and dest not in skip:z.write(image,dest)

def stage_pages(web):
    """Apply the ordered page patches to the staged copy of www/magica."""
    from cn_gallery50 import stage_gallery50
    from cn_frontend50 import stage_frontend50
    stage_gallery50(web)
    stage_frontend50(web)
    from cn_quest57 import stage_quest57
    from cn_subquest57 import stage_subquest57
    from cn_text57 import stage_text57
    stage_quest57(web)
    stage_subquest57(web)
    stage_text57(web)
    from cn_scene58 import stage_scene58
    stage_scene58(web)
    from cn_arena59 import patch_arena59
    from cn_arena_ui59 import stage_arena_ui59
    patch_arena59(web)
    stage_arena_ui59(web)
    from cn_replay60 import stage_replay60
    from cn_replay_ui60 import stage_replay_ui60
    stage_replay60(web)
    stage_replay_ui60(web)
    from cn_battle_text61 import stage_battle_text61
    stage_battle_text61(web)
    from cn_result62 import stage_result62
    from cn_result_pages62 import stage_result_pages62
    from cn_locale62 import stage_locale62
    stage_result62(web)
    stage_result_pages62(web)
    stage_locale62(web)
    from cn_ranking64 import stage_ranking64
    from cn_mission64 import stage_mission64
    from cn_mirrors64 import stage_mirrors64
    stage_ranking64(web)
    stage_mission64(web)
    stage_mirrors64(web)
    from cn_mirror_assets64 import map_styles64, stage_images64
    map_styles64(web)
    stage_images64(web)
    # Keep the original engine/catalog pair intact until the V50 and CN
    # service patches have run. These hooks share one profile and session.
    from cn_tutorial68 import stage_tutorial68
    from cn_slots69 import stage_slots69
    from cn_special70 import stage_special70
    from cn_history71 import stage_history71
    stage_tutorial68(web)
    stage_slots69(web)
    stage_special70(web)
    stage_history71(web)
    from cn_raids713 import stage_raids713
    from cn_finale712 import stage_finale712
    from cn_editor711 import stage_editor711
    stage_raids713(web)
    stage_finale712(web)
    stage_editor711(web)
    from cn_accomplish715 import stage_accomplish715
    from cn_assets715 import stage_result_art715
    from cn_dailytower715 import stage_dailytower715
    from cn_map715 import stage_map715
    from cn_navigation715 import stage_navigation715
    from cn_openings716 import stage_openings716
    from cn_dialogue717 import stage_dialogue717
    from cn_mission717 import stage_mission717
    from cn_story717 import stage_story717
    from cn_raid719 import stage_raid719
    from cn_gacha7110 import stage_gacha7110
    from cn_rewards715 import stage_rewards715
    stage_accomplish715(web)
    stage_dailytower715(web)
    stage_map715(web)
    stage_navigation715(web)
    stage_rewards715(web)
    stage_result_art715(web)
    stage_openings716(web)
    stage_dialogue717(web)
    stage_mission717(web)
    stage_story717(web)
    stage_raid719(web)
    stage_gacha7110(web)
    from cn_announce7112 import stage_announce7112
    stage_announce7112(web)
    from cn_viewport7113 import stage_viewport7113
    from cn_actors7113 import stage_actors7113
    from cn_movies7113 import stage_movies7113
    from cn_locale7113 import stage_locale7113
    stage_viewport7113(web)
    stage_actors7113(web)
    stage_movies7113(web)
    stage_locale7113(web)
    from cn_character7116 import stage_character7116
    from cn_group_guide7116 import stage_group_guide7116
    stage_character7116(web)
    stage_group_guide7116(web)
    from cn_result_pages62 import stage_retry7118
    stage_retry7118(web)
    from cn_shop7118 import stage_shop7118
    stage_shop7118(web)
    from cn_launcher7119 import stage_launcher7119
    stage_launcher7119(web)


def main():
    root, patched_bin, dylib, out = sys.argv[1:5]
    if '--web-v31' not in sys.argv[6:]:
        return repack(root,patched_bin,dylib,out)
    incremental = '--slim51' in sys.argv[6:] and '--cache53' in sys.argv[6:]
    refresh = os.environ.get('MG_VERIFY51') == '1'
    if incremental:
        from cn_incremental55 import Rebuild55
    while True:
        with tempfile.TemporaryDirectory(prefix='cn51-',dir=Path(out).resolve().parent) as temp:
            def ignore(directory,names):
                p=Path(directory)
                if p.suffix=='.app' and p.parent==Path(root)/'Payload':
                    return ['offline-web','resource'] if incremental else ['offline-web']
                return []
            copied=Path(temp)/'app'
            shutil.copytree(root,copied,symlinks=True,ignore=ignore)
            if not incremental:
                return repack(str(copied),patched_bin,dylib,out)
            try:
                return repack(str(copied),patched_bin,dylib,out,Path(root).resolve(),refresh)
            except Rebuild55 as error:
                if refresh:
                    raise
                print('V55.1 full split fallback:', error)
                refresh=True


def repack(root,patched_bin,dylib,out,source=None,refresh=False):
    extra = sys.argv[5] if len(sys.argv) > 5 else None
    payload = os.path.join(root, 'Payload')
    apps = [d for d in os.listdir(payload) if d.endswith('.app')]
    if len(apps) != 1:
        raise SystemExit(f'预期唯一 .app，实际: {apps}')
    app = os.path.join(payload, apps[0])
    if os.path.islink(payload) or os.path.islink(app):
        raise ValueError('Linked app input')
    import plistlib
    plist_path = os.path.join(app, 'Info.plist')
    if os.path.islink(plist_path):
        raise ValueError('Linked Info.plist')
    with open(plist_path, 'rb') as fh:
        plist = plistlib.load(fh)
    name = plist.get("CFBundleExecutable")
    if not name or name != os.path.basename(name) or name in (".",".."):
        raise SystemExit("Invalid CFBundleExecutable")
    binary = os.path.join(app, name)
    if not os.path.isfile(binary) or os.path.islink(binary):
        raise SystemExit("Missing or unsafe app executable")
    print(f'主二进制: {os.path.basename(binary)} ({os.path.getsize(binary)} 字节)')
    shutil.copyfile(patched_bin, binary)
    print(f'已替换为: {os.path.basename(patched_bin)}')
    dst = os.path.join(app, os.path.basename(dylib))
    if os.path.islink(dst):
        raise ValueError('Linked library')
    shutil.copyfile(dylib, dst)
    print(f'已放入: {os.path.basename(dst)}')
    # 开启文件共享：资源导入（15 包合并后的 madomagi 目录）经「文件」App 拷入
    plist['UIFileSharingEnabled'] = True
    plist['LSSupportsOpeningDocumentsInPlace'] = True
    with open(plist_path, 'wb') as fh:
        plistlib.dump(plist, fh)
    print('已开启文件共享（UIFileSharingEnabled）')
    native=None
    if source is not None:
        from cn_cache53 import NativeInputs, split_rules
        base=Path(sys.argv[sys.argv.index('--slim51')+1])
        cache=Path(sys.argv[sys.argv.index('--cache53')+1])
        native=NativeInputs(source/'Payload'/apps[0]/'resource',Path(app),base,cache,
                            refresh,os.environ.get('MG_CODE_ONLY51')=='1',split_rules())
    if extra:
        extra_dst = os.path.join(app, 'offline-web')
        if os.path.exists(extra_dst):
            shutil.rmtree(extra_dst)
        shutil.copytree(extra, extra_dst)
        if "--web-v31" in sys.argv[6:]:
            from cn_offline50 import stage_offline50
            from cn_web_v26 import stage
            stage_offline50(extra_dst)
            stage(extra_dst, audit=os.environ.get("MG_RESOURCE_AUDIT24","0")=="1",
                  native_catalog=native.catalog if native else None)
            from cn_resources43 import stage43
            stage43(extra_dst, snapshot=native)
            stage_pages(Path(extra_dst)/'www/magica')
            from cn_disc_assets67 import stage_icons67, verify_icons67
            icons67 = stage_icons67(app)
        elif any(flag.startswith("--web-v") for flag in sys.argv[6:]):
            raise ValueError("Use --web-v31 or check out the matching historical release")
        print(f'已放入离线网页: {extra} -> offline-web/')
    # 打 zip（保留符号链接与压缩）
    if os.path.exists(out):
        os.unlink(out)
    import time
    T1980 = 315532800   # 1980-01-01 00:00:00 UTC
    T2107 = 4102444799  # 2107-12-31 23:59:59 UTC
    overrides={}
    replay_files={}
    opening68=None
    skip=set()
    index=None
    publish=None
    slim=extra and '--web-v31' in sys.argv[6:] and '--slim51' in sys.argv[6:]
    folder=Path(out).resolve().parent
    if extra and "--web-v31" in sys.argv[6:]:
        from cn_sd44 import native44,verify_native44
        app_prefix=os.path.relpath(app,root)+'/'
        opening68=app_prefix+'resource/image_native/scene/quest/prologueBattle3.json'
        overrides=native44(app_prefix)
        # Native package assets are outside the imported 15 packs. Add these
        # directly to both IPA variants, even when reusing a V55 split.
        from cn_replay_assets62 import replay_assets62,verify_replay_assets62
        replay_files=replay_assets62(app_prefix)
        if slim:
            from cn_cache53 import prepare_split,verified_sizes
            proof={}
            base=sys.argv[sys.argv.index('--slim51')+1]
            cache=Path(sys.argv[sys.argv.index('--cache53')+1]) if '--cache53' in sys.argv[6:] else None
            current=(Path(sys.argv[sys.argv.index('--published55')+1])
                     if '--published55' in sys.argv[6:] and native and native.hot else None)
            removed,index,publish=prepare_split(app,base,folder,os.environ.get('MG_PREVIOUS51'),
                                                cache,refresh,verified=proof,native=native,published=current)
            skip={app_prefix+k for k in removed}
            if skip.intersection(overrides):
                raise ValueError('SD44 override selected for removal')
        # Keep the 15-pack split and its incremental key stable. These files
        # ship with the app and are resolved by the original web server.
        from cn_assets715 import stage_assets715, verify_assets715
        assets715 = stage_assets715(Path(extra_dst)/'www/magica')
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for dirpath, dirnames, filenames in os.walk(root):
            for f in sorted(filenames):
                full = os.path.join(dirpath, f)
                arc = os.path.relpath(full, root)
                if arc in overrides or arc in skip or arc in replay_files:continue
                if extra and "--web-v31" in sys.argv[6:]:
                    rel = os.path.relpath(full, os.path.join(extra_dst,"www","magica"))
                    if rel in ("intro.js","adv/index.json") or (
                        os.path.dirname(rel)=="adv" and f.endswith(".json") and f[:-5].isdigit()
                    ):
                        continue
                if os.path.islink(full):
                    z.writestr(arc, os.readlink(full))
                    continue
                st = os.stat(full)
                ts = max(T1980, min(T2107, int(st.st_mtime)))
                zi = zipfile.ZipInfo(arc, time.localtime(ts)[:6])
                zi.compress_type = zipfile.ZIP_DEFLATED
                zi.external_attr = (st.st_mode & 0xFFFF) << 16
                with open(full, 'rb') as fh:
                    if arc==opening68:
                        from cn_tutorial68 import repair_opening68
                        z.writestr(zi, repair_opening68(fh.read()))
                    else:
                        z.writestr(zi, fh.read())
        if extra and "--web-v31" in sys.argv[6:]:
            native_backgrounds24(z,root,app,skip)
            for path,raw in replay_files.items():
                z.writestr(path,raw)
            for path,key in overrides.items():
                z.write(os.path.join(extra_dst,'updates43',key),path)
    if extra and "--web-v31" in sys.argv[6:]:
        with zipfile.ZipFile(out) as staged:
            from cn_resources43 import verify43
            from cn_startup7119 import verify_startup
            verify_startup(staged,app_prefix)
            verify_native44(staged,app_prefix)
            verify_replay_assets62(staged,app_prefix)
            prefix=app_prefix+'offline-web/www/magica/'
            verify_assets715(staged, prefix, assets715)
            if slim:
                from cn_split51 import verify51,dump
                verify51(staged,prefix,folder,index,verified=verified_sizes(
                    proof,proof.get('pack',folder/'MagiaDelta51.mgpack'),(folder/'resources51.json').read_bytes()))
                if 'reuse' in proof:
                    (folder/'reuse55.json').write_bytes(dump(proof['reuse']))
            verify_icons67(staged,app_prefix,icons67,slim)
            verify43(staged,prefix)
        if publish:
            if '--defer-cache53' in sys.argv[6:]:
                publish(folder/'split53.pending')
            else:
                publish()
    print(f'输出: {out} ({os.path.getsize(out)} 字节)')

if __name__ == '__main__':
    main()
