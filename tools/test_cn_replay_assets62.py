# SPDX-License-Identifier: GPL-3.0-only
"""Check the native action, sprite references and archive path without the IPA."""
from io import BytesIO
import json
import plistlib
from zipfile import ZipFile

from cn_replay_assets62 import replay_assets62, verify_replay_assets62

prefix = 'Payload/Test.app/'
base = prefix + 'package/quest/ui_replaybattle/'
assets = replay_assets62(prefix)
action = json.loads(assets[base+'ui_replaybattle.ExportJson'])
assert [a['name'] for a in action['armature_data']] == ['ui_replaybattle']
assert 'action' in [m['name'] for m in action['animation_data'][0]['mov_data']]
caption = next(b for b in action['armature_data'][0]['bone_data'] if b['name']=='replaytxt')
assert [slot['name'] for slot in caption['display_data']] == ['replaybattle_01.png']*2
frames = plistlib.loads(assets[base+action['config_file_path'][0]])['frames']
assert {'replaybattle_01.png','replaybattle_00.png'} <= frames.keys()
assert assets[base+action['config_png_path'][0]].startswith(b'\x89PNG\r\n\x1a\n')
for corrupt in (False,True):
    with ZipFile(BytesIO(),'w') as z:
        for path, data in assets.items():
            z.writestr(path, data[:-1] if corrupt and path.endswith('.png') else data)
        try:
            verify_replay_assets62(z, prefix)
        except ValueError:
            assert corrupt
        else:
            assert not corrupt
print("V62 replay action, frames, native paths and archive integrity passed")
