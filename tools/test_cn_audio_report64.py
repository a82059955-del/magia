# SPDX-License-Identifier: GPL-3.0-only
"""Run with python3 tools/test_cn_audio_report64.py."""
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from analyze_cn_audio64 import report


def event(name, text, run='AAA', battle=2):
    return f'2026 +0000 run={run} build=64 t_ms=3456 thread=bg stage=audio event=audio{name}64 ok=1 battle={battle} {text}\n'


def pressure(at=1082, point='denied', requests=15):
    return event('_pressure', f'at={at} phase=2 point={point} frame=9 wave=2 turn=3 rapid=1 step=9 '
                 'cast=1 action=mini_123_d_r type=se cue=blast number=0 used=16 limit=16 free=0 '
                 f'before=0 after={int(point=="refresh")} requests={requests} sameCueLive=14 '
                 'live50ms=14 tracked=2 carry=1 stopping=1 samePlayer=16 gaps=0')


def playback(point, at, ident=0, since=1, origin=0, **kwargs):
    return event('_id', f'at={at} point={point} id={ident} type=bgm cue=bgm_01 number=0 '
                 f'since={since} ageMs={at-since} origin={origin} frame=0 stopMs=3', **kwargs)


def snapshot(point, at):
    return event('', f'at={at} point={point} phase=0 frame=9 used=0 limit=16 free=16 peak=16 '
                 'maxRequests=16 starts=16 played=14 failed=2 refresh=2 denied=2 stops=1 '
                 'recycled=16 unmatched=0 tracked=0 carry=0 stopping=0 pending=0 gaps=0')


class Report(unittest.TestCase):
    def test_v65(self):
        lines = [
            'run=AAA stage=audio event=heal65 battle=2 hp=5 mp=0 upper=5 results=5 requested=10 '
            'emitted=1 merged=9 peakAt=60472 maxGroup=5 targets=5 paired=5 peakHp=5 peakMp=0 otherUpper=2',
            'run=AAA stage=battle event=camera65 battle=2 cast=1 deferred=3 samples=2 p1=1973,1130 p2=0,150',
            event('_cast', 'at=500 cast=1 action=mini_150200_m_r point=begin'),
        ]
        output = '\n'.join(report(lines+lines))
        self.assertEqual(output.count('请求 10 次，送出 1 次，合并 9 次'), 1)
        self.assertIn('5 个目标', output)
        self.assertIn('mini_150200_m_r 同帧更新骨骼后派发 3 批', output)
        self.assertIn('1973,1130 → 0,150', output)

    def test_time_and_scope(self):
        lines = [
            pressure(1092, requests=16), pressure(),
            event('_cast', 'at=1061 frame=9 wave=2 turn=3 cast=1 point=begin form=2 action=mini_123_d_r'),
            event('_cast', 'at=1100 frame=9 wave=2 turn=3 cast=1 point=end form=2 action=mini_123_d_r'),
            playback('live', 1082), playback('live', 1082, 42, 1050, 2), playback('stop', 1101),
            playback('free', 1200, run='BBB'), playback('free', 1201, since=2),
            playback('free', 1202, origin=1), playback('free', 1203, 42, 1050, 2, battle=3),
            playback('recent', 1082, 789), playback('rejected', 1082, 4294967295),
            snapshot('close', 1300), snapshot('leave', 1201), snapshot('close5', 6300),
        ]
        output = '\n'.join(report(lines + [x.replace('t_ms=3456', 't_ms=4000') for x in lines]))
        self.assertEqual(output.count('启动 AAA'), 1)
        self.assertEqual(output.count('分配拒绝 se/blast'), 2)
        self.assertLess(output.index('1082ms'), output.index('1092ms'))
        self.assertIn('截至close5', output)
        self.assertIn('mini_123_d_r +21ms', output)
        self.assertIn('同帧同音仍在播 14', output)
        self.assertIn('同帧同音第 2 次压力', output)
        self.assertIn('0 bgm/bgm_01 来自场0 已请求停止 未见回收', output)
        self.assertIn('42 bgm/bgm_01 已请求停止 → 1203ms回收', output)
        self.assertNotIn('789', output)
        self.assertNotIn('4294967295', output)
        self.assertNotIn('泄漏', output)

    def test_refresh_loss_and_partial(self):
        rows = [pressure(point='refresh').replace('type=se cue=blast number=0', 'type=cueId cue=- number=0'),
                event('_loss', 'lost=2 gaps=2'),
                event('_start', 'at=700 frame=2 type=cue cue=bad id=4294967295 denied=0'),
                event('_start', 'at=701 frame=2 type=cue cue=good id=0 denied=0'),
                event('', 'at=1210 point=close tracked=1'), playback('close', 1210)]
        output = '\n'.join(report(rows))
        for expected in ('刷新后有余量 cueId/0', '有丢样', '采样不完整', '逐项快照不全',
                         'cue/bad 起播失败', 'close 仍记录 1 条播放'):
            self.assertIn(expected, output)
        self.assertNotIn('cue/good 起播失败', output)
        self.assertNotIn('分配拒绝 cueId', output)

    def test_cli(self):
        def invoke(*files, text=''):
            cmd = [sys.executable, Path(__file__).with_name('analyze_cn_audio64.py'), *files]
            return subprocess.check_output(cmd, input=text, text=True)
        self.assertIn('未采样', invoke(text='[CRIWARE][ERROR] W2010030305: Can not allocate playback info.'))
        self.assertIn('绑定失败', invoke(text='run=B stage=audio event=audio_bind64 ok=0 layout'))
        with tempfile.TemporaryDirectory() as tmp:
            log = Path(tmp)/'audio.log'
            log.write_text(pressure(), encoding='utf-8-sig')
            self.assertEqual(invoke(log, log, '-', text=pressure()).count('1082ms'), 1)


if __name__ == '__main__':
    unittest.main()
