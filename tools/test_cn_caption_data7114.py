# SPDX-License-Identifier: GPL-3.0-only
"""Run with python3 tools/test_cn_caption_data7114.py, no IPA or device required."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import unittest

from audit_cn_captions7114 import export_path, master_messages, table
from cn_caption_data7114 import (DUPLICATES, EXTRA, NATIVE, add_home, adventure_rows, episode_pairs,
                                 group_modes, recorded, stage_native_groups, verified,
                                 verify_episode_recordings, verify_recordings)
from cn_general42 import stage_general42


class CaptionData(unittest.TestCase):
    def test_final_groups(self):
        with TemporaryDirectory() as d:
            web = Path(d)
            talk = web / 'talk'
            talk.mkdir()
            path = talk / 'lines.js'
            path.write_text('window.mgLines={};')
            stage_general42(web)
            stage_native_groups(talk)
            raw = path.read_text('utf8')
            lines = table(raw, 'window.mgLines=')
            extra = table(raw, EXTRA)
            modes = table(raw, NATIVE)
            self.assertEqual(len(modes), 310)
            missing = {'101402': (24, 25, 26, 34, 41), '101152': (25, 32, 37, 38),
                       '305950': range(24, 42), '120100': range(63, 67)}
            for model, gaps in missing.items():
                story = json.loads((talk / 'general42' / (model + '.json')).read_bytes())['story']
                actors = {a.get('voice'): a for rows in story.values() for row in rows
                          for a in row.get('chara', []) if str(a.get('id')) == model}
                for n in gaps if model == '120100' else range(24, 42):
                    key = f'vo_char_{model[:4]}_{model[4:]}_{n}'
                    actor = actors[key]
                    if n in gaps:
                        self.assertFalse(actor.get('textHome'))
                        self.assertNotIn(key, lines)
                        self.assertNotIn(key, extra)
                        self.assertEqual(modes[model][key], 1)
                    else:
                        self.assertEqual(lines[key], [actor['textHome'], actor['face'], actor['motion']])
                        self.assertEqual(modes[model][key], 2)
            for n in (85, 88, 91):
                self.assertNotIn(f'vo_char_1201_00_{n}', extra)
            self.assertNotIn('vo_char_1014_50_24', modes['101402'])
            self.assertNotIn('vo_char_1014_02_24', modes['101400'])
            self.assertIn('vo_char_1014_00_01', modes['101402'])

    def test_export_stays_outside_package(self):
        with TemporaryDirectory() as d:
            root = Path(d).resolve()
            web = root / 'Payload/Magia.app/offline-web/www/magica'
            web.mkdir(parents=True)
            outside = root / 'reports/missing.tsv'
            self.assertEqual(export_path(web, outside), outside)
            (root / 'linked').symlink_to(web, target_is_directory=True)
            for name in ('Payload/Magia.app/report.tsv', 'offline-web/report.tsv',
                         'linked/report.tsv', 'output.ipa'):
                with self.assertRaises(ValueError):
                    export_path(web, root / name)

    def test_same_recording_requires_source_text_and_preserves_target_pose(self):
        source, key = 'vo_char_1008_00_24', 'vo_char_1008_51_24'
        with TemporaryDirectory() as d:
            physical = recorded()
            lines = {source: ['同录音', 'other', 1], key: ['原词', 'face', 7]}
            add_home(Path(d), lines, [], physical)
            self.assertEqual(lines[key], ['原词', 'face', 7])
            lines[key][0] = '（空）'
            add_home(Path(d), lines, [], physical - {source})
            self.assertEqual(lines[key][0], '（空）')
            add_home(Path(d), lines, [], physical)
            self.assertEqual(lines[key], ['同录音', 'face', 7])
            with self.assertRaises(ValueError):
                add_home(Path(d), lines, [], physical - {key})
        with self.assertRaises(ValueError):
            verify_recordings(lambda name: name.encode() * 50)

    def test_native_modes_are_conservative(self):
        cue = 'vo_char_1014_02_33'
        line = {cue: ['甲@乙']}
        actor = dict(id=101402, voice=cue, textHome='甲＠乙')
        group = {'group_1': [{'chara': [actor, dict(id=101400, voice=cue, lipSynch=0)]}]}
        self.assertEqual(group_modes('101402', group, line), {cue: 2})
        self.assertEqual(group_modes('101502', group, line), {})
        group['group_2'] = [{'chara': [dict(actor, textHome='甲丙')]}]
        self.assertEqual(group_modes('101402', group, line), {cue: 1})
        group['group_2'] = [{'chara': [dict(actor, textHome='（空）')]}]
        self.assertEqual(group_modes('101402', group, line), {cue: 1})

    def test_battle_story_and_master_ids(self):
        with TemporaryDirectory() as d:
            web = Path(d)
            (web / 'js/libs').mkdir(parents=True)
            (web / 'adv').mkdir()
            (web / 'talk').mkdir()
            path = web / 'talk/lines.js'
            path.write_text('window.mgLines={};')
            messages = [dict(charaNo=1001, messageId=n, message=t)
                        for n, t in [(47, '选择'), (48, '（空）'), (49, '甲'), (49, '乙'), (50, '未定')]]
            (web / 'js/libs/charaMessageList.json').write_text(json.dumps(messages))
            rows = [['鹤乃', '对白', None, 100301, 1, ['vo_char_1003_00_94']],
                    ['鹤乃', '声优不明', None, None, 1, ['vo_char_1003_00_93']],
                    ['鹤乃', '角色不符', None, 100401, 1, ['vo_char_1003_00_92']]]
            (web / 'adv/34.json').write_text(json.dumps({'311031-4': {'group_1': rows}}))
            stage_general42(web)
            raw = path.read_text('utf8')
            extra = table(raw, EXTRA)
            lines = table(raw, 'window.mgLines=')
            additions = json.loads(DUPLICATES.read_bytes())
            copied = {k: lines[s][0] for k, (s, _) in additions.items() if s in lines}
            self.assertEqual(extra, {'vo_char_1001_00_47': '选择', 'vo_char_1003_00_94': '对白', **copied})
            self.assertFalse(extra.keys() & lines.keys())
        msgs = [dict(charaNo=1014, messageId=n, message='原文') for n in (12, 24, 24)]
        self.assertEqual(master_messages({'1014': dict(charaMessageList=msgs)}, verified()),
                         {'vo_char_1014_00_12'})

    def test_episode_requires_matching_scene_speaker_and_recording(self):
        target, source = 'vo_char_1133_00_03', 'vo_char_1033_00_81'
        self.assertEqual(episode_pairs()[target][:4], [source, '311331-4', '拉比', None])
        with TemporaryDirectory() as d:
            folder = Path(d)
            def pairs(scene='311331-4', name='拉比', actor=None, voices=(source,)):
                row = [name, '对白', None, actor, 1, voices]
                (folder / '34.json').write_text(json.dumps({scene: {'group_1': [row]}}))
                return dict(adventure_rows(folder))
            self.assertEqual(pairs(), {target: '对白', source: '对白'})
            self.assertFalse(pairs(name='其他人'))
            self.assertFalse(pairs(actor=100101))
            self.assertFalse(pairs(scene='311332-4'))
            self.assertFalse(pairs(voices=(source, source)))
            self.assertFalse(pairs(voices=('vo_char_1033_00_82',)))
        with self.assertRaises(ValueError):
            verify_episode_recordings(lambda _: b'unrelated' * 256)

    def test_episode_last_narration_is_specific(self):
        with TemporaryDirectory() as d:
            folder = Path(d)
            def pairs(actor=220201, another=False):
                row = ['焰', '呵呵', 'black', None, None, [], [[[1, actor]]]]
                story = {'group_1': [row] + ([['焰', '下一句']] if another else [])}
                (folder / '42.json').write_text(json.dumps({'322023-6': story}))
                return dict(adventure_rows(folder))
            self.assertEqual(pairs(), {'vo_char_2202_00_05': '呵呵'})
            self.assertFalse(pairs(actor=100101))
            self.assertFalse(pairs(another=True))


if __name__ == '__main__':
    unittest.main()
