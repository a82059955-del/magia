# SPDX-License-Identifier: GPL-3.0-only
"""Bundle the three replay indicator files from the supplied Android package."""
from hashlib import sha256
from pathlib import Path

_ROOT = Path(__file__).resolve().parents[1] / "original/cn-offline/Replay62"
_FOLDER = "package/quest/ui_replaybattle/"
_FILES = {
    "ui_replaybattle.ExportJson": "72e491118148f853990383efc8f738b662d59ce95d8a51be3da5d4bb8519091a",
    "ui_replaybattle0.plist": "bc1df9d2353e4d746466909ace6fb0a6c716c125e4c9d94f50c4bba698633edb",
    "ui_replaybattle0.png": "58f399283476691ea0c5416945697861b9acc88227aa5db069025301b6d34468",
}


def replay_assets62(app_prefix):
    files = {}
    for name, digest in _FILES.items():
        raw = (_ROOT / name).read_bytes()
        if sha256(raw).hexdigest() != digest:
            raise ValueError("V62 replay indicator asset changed: " + name)
        files[app_prefix + _FOLDER + name] = raw
    return files


def verify_replay_assets62(archive, app_prefix):
    for path, raw in replay_assets62(app_prefix).items():
        if archive.read(path) != raw:
            raise ValueError("V62 replay indicator differs in IPA: " + path)
