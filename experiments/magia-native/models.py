"""Verify base mini-character atlases in the supplied CN 2.2.1 IPA."""
import json, plistlib, sys
from zipfile import ZipFile

# (allies, enemies), unique IDs within each group. No Magia/Doppel variants.
samples = {
    "formation": ([100100,100200,100300,100400,100500],[710500,600100]),
    "prologue": ([200100,200500,200300],[740000,640000,699999]),
    "1011011": ([210100,200100,100101,400101],[710300]),
}

def inspect(z, prefix, stem):
    path = prefix + stem + ".ExportJson"
    if path not in z.NameToInfo:
        return {"missing": [stem + ".ExportJson"]}
    obj = json.loads(z.read(path))
    frames, missing = set(), []
    for atlas in obj["config_file_path"]:
        if prefix+atlas not in z.NameToInfo:
            missing.append(atlas)
            continue
        data = plistlib.loads(z.read(prefix+atlas))
        frames.update(data["frames"])
        png = data["metadata"].get("textureFileName") or atlas[:-6]+".png"
        if prefix+png not in z.NameToInfo or z.read(prefix+png)[:8] != b"\x89PNG\r\n\x1a\n":
            missing.append(png)
    animations = [m for arm in obj["animation_data"] for m in arm["mov_data"]]
    refs = set()
    for arm in obj["armature_data"]:
        for bone in arm["bone_data"]:
            for d in bone.get("display_data",[]):
                if d.get("name","").endswith(".png"):
                    refs.add(d["name"])
    explicit=set()
    for arm,animation in zip(obj['armature_data'],obj['animation_data']):
        bones={b['name']:b.get('display_data',[]) for b in arm['bone_data']}
        for motion in animation['mov_data']:
            for track in motion['mov_bone_data']:
                items=bones.get(track['name'],[])
                for frame in track['frame_data']:
                    idx=frame.get('dI',-1)
                    if 0<=idx<len(items):
                        explicit.add(items[idx].get('name',''))
    return dict(explicitUnmatched=sorted((refs-frames)&explicit),motions=len(animations),atlases=len(obj["config_file_path"]),
                pngNames=len(refs),unmatched=sorted(refs-frames),missing=missing)

with ZipFile(sys.argv[1]) as z:
    root, = [n[:-10] for n in z.namelist() if n.endswith(".app/Info.plist") and n.count("/")==2]
    results={}
    for label,groups in samples.items():
        results[label]=[f"mini_{key}_{side}" for group,side in zip(groups,("r","l")) for key in group]
    keys=sorted(set().union(*results.values()))
    print(json.dumps(dict(samples=results,models={k:inspect(z,root+"resource/image_native/mini/anime/",k)
                                              for k in keys}),indent=2))
