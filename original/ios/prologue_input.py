"""Read the Android v1.8.5 prologue 3 repair into memory, never modify saves."""
import hashlib
from pathlib import Path
from zipfile import ZipFile

BEFORE = '4583da10e3a3b1363c6829a9a6a2be490169770cb16d27bf9c9ac514514c2680'
AFTER = '02a34341bb589983c802f76244662cf5f506b680b5743c939e5ebe2ce9f2aa2c'
MEMBER = 'offline/prologue-repair/files/madomagi/resource/image_native/scene/quest/prologueBattle3.json'


def reviewed_input(raw, source_zip):
    """Match raw bytes before JSON parsing. Preserve missing or unrecognized data."""
    if raw is None or hashlib.sha256(raw).hexdigest() != BEFORE:
        return raw
    with ZipFile(source_zip) as archive:
        if archive.getinfo(MEMBER).file_size != 15320:
            raise ValueError('unexpected prologue repair size')
        replacement = archive.read(MEMBER)
    if hashlib.sha256(replacement).hexdigest() != AFTER:
        raise ValueError('unexpected prologue repair digest')
    return replacement


if __name__ == '__main__':
    import argparse
    import json
    import subprocess
    from tempfile import TemporaryDirectory

    parser = argparse.ArgumentParser(description='Replay the reviewed scene alongside local scenes 1 and 2')
    parser.add_argument('source_zip', type=Path)
    parser.add_argument('scenes_json', type=Path)
    args = parser.parse_args()
    with ZipFile(args.source_zip) as archive:
        original = archive.read('offline/prologue-repair/baseline/prologueBattle3.json')
    repaired = reviewed_input(original, args.source_zip)
    assert hashlib.sha256(repaired).hexdigest() == AFTER
    for other in (None, repaired, original + b' '):
        assert reviewed_input(other, args.source_zip) is other
    expected = json.loads(original)
    roots = [unit for wave in expected['waveList'] for unit in wave['enemyList'] if not unit.get('posBody')]
    assert len(roots) == 6
    for unit in roots:
        assert unit['hpStart'] == 0
        unit['hpStart'] = unit['hp']
    assert json.loads(repaired) == expected
    scenes = json.loads(args.scenes_json.read_text(encoding='utf-8'))
    scenes[2] = json.loads(repaired)
    with TemporaryDirectory() as folder:
        fixture = Path(folder) / 'scenes.json'
        fixture.write_text(json.dumps(scenes), encoding='utf-8')
        for name in ('prologue_runner_test.cjs', 'turn_queue_test.cjs', 'prologue_page_test.cjs'):
            subprocess.run(['node', Path(__file__).resolve().parents[1] / name, fixture], check=True)
