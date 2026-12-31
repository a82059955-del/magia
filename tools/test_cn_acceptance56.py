"""Regression tests for the V56 log summary. No device or player data needed."""
import json
from pathlib import Path
import tempfile
import unittest

from cn_acceptance56 import PAGE, RESULT, report

OPEN = 'session37 ok=1 open'
CLOSE = 'session37 ok=1 close'
RESULT_OK = f'api_response ok=1 status=200 path={RESULT} result=success'
STANDARD = f'web_api ok=1 path={PAGE} status=200'
SHOWN = 'web_story ok=1 phase=loaded asset=271_shown47'
COMPLETE = [OPEN, RESULT_OK, STANDARD, SHOWN, CLOSE]


def log(events, run='AAA', build='boot-diag-55.1-abc-20261231151451'):
    return ''.join(f'2026-12-31 15:41:30 +0000 run={run} build={build} t_ms={i} '
                   f'thread=main stage=battle event={event}\n' for i, event in enumerate(events))


def counters(point, n, fails=0):
    return f'lifetime497 ok=1 point={point} made={n} deleted={n} held={n} dropped={n} loadFail={fails}'


def mib(point, value):
    return f'footprint497 ok=1 point={point} footprintMiB={value} thermal=1'


class Acceptance(unittest.TestCase):
    def check(self, *texts, all_builds=False):
        with tempfile.TemporaryDirectory() as tmp:
            paths = []
            for i, text in enumerate(texts):
                path = Path(tmp)/f'fixture{i}.log'
                path.write_text(text, encoding='utf8')
                paths.append(path)
            return report(paths, all_builds)

    def test_repeated_exports_split_builds_and_runs(self):
        old = log(COMPLETE, build='boot-diag-55.0-def-20261231142215')
        first = log(COMPLETE)
        latest = log(COMPLETE * 2) + log(COMPLETE, run='BBB')
        data, = self.check(first, latest, latest, old)
        self.assertEqual((data['standard_results'], data['longest_streak']), (3, 2))
        self.assertEqual(len(data['runs']), 2)
        self.assertEqual(len(self.check(old, latest, all_builds=True)), 2)

    def test_relative_counts_peak_and_delayed_samples(self):
        text = log(['memory46 ok=1 phase=1 footprintMiB=281', OPEN,
                    'monitor56 ok=1 mode=diagnostic', counters('playing', 140, 1),
                    mib('playing', 350), mib('playing', 461), counters('leave', 390, 3),
                    'summary49 ok=1 gaps=3 maxMs=462 peakMiB=459',
                    'memory_warning46 ok=0 2', mib('leave5', 429), RESULT_OK,
                    STANDARD, SHOWN, CLOSE, mib('close', 420), mib('close5', 354),
                    mib('leave30', 332), mib('close30', 320), *COMPLETE])
        first, second = self.check(text)[0]['runs'][0]['battles']
        self.assertEqual(first['before_mib'], 281)
        self.assertEqual(first['observed_peak_mib'], 461)
        self.assertEqual(first['memory_mib']['playing'], 350)
        self.assertEqual(first['memory_mib']['close30'], 320)
        self.assertEqual(first['memory_mib']['leave30'], 332)
        self.assertEqual(first['delta']['made'], 250)
        self.assertEqual(first['delta']['loadFail'], 2)
        self.assertEqual((first['gaps'], first['max_gap_ms'], first['warning_events']), (3,462,1))
        self.assertIsNone(second['before_mib'])
        self.assertIsNone(second['memory_mib']['close30'])

    def test_retirement_partial_and_special_result_page(self):
        text = log([CLOSE, CLOSE, *COMPLETE, OPEN, RESULT_OK, CLOSE, CLOSE,
                    'web_story ok=1 phase=loaded asset=271_retired481',
                    OPEN, RESULT_OK, SHOWN, CLOSE, OPEN, *COMPLETE, OPEN, RESULT_OK])
        data, = self.check(text)
        states = [b['state'] for b in data['runs'][0]['battles']]
        self.assertEqual(states, ['shown', 'retired', 'shown', 'unconfirmed', 'shown', 'unconfirmed'])
        self.assertEqual((data['standard_results'], data['longest_streak']), (2,1))

    def test_native_skill_count_excludes_missing_failed_and_duplicate_reports(self):
        event = 'web_story ok=1 phase=loaded asset=271_skillNum56 count='
        text = log([OPEN, event+'3', *COMPLETE[1:], OPEN, event+'0', *COMPLETE[1:],
                    OPEN, event+'1', event+'1', *COMPLETE[1:], *COMPLETE,
                    OPEN, event+'8', CLOSE, OPEN, event+'-1', *COMPLETE[1:]])
        data, = self.check(text)
        self.assertEqual([row['native_skill_num'] for row in data['runs'][0]['battles']],
                         [3, 0, None, None, None, None])
        self.assertEqual((data['native_skill_num'],data['skill_reports']), (3,2))
        self.assertIsNone(data['active_uses'])

    def test_no_invented_metrics(self):
        text = log([OPEN, 'monitor56 ok=1 mode=standard', 'art35 ok=1 id=123',
                    'active_bind ok=1 skill=111', 'active_resolve ok=1 skill=111',
                    'web_story ok=1 phase=loaded asset=271_quest count=10110151 token=private',
                    counters('playing', 140), counters('leave', 1), CLOSE])
        data, = self.check(text)
        row = data['runs'][0]['battles'][0]
        self.assertEqual(row['quest'], 10110151)
        self.assertNotIn('private', json.dumps(data))
        self.assertIsNone(data['active_uses'])
        for key in ('delta', 'gaps', 'max_gap_ms', 'observed_peak_mib'):
            self.assertIsNone(row[key])

    def test_upgrade_and_cached_launch_are_separate(self):
        a = log(['resources51_verified ok=1', 'aliases51_ready ok=1 cached=0',
                 'routes_ready ok=1', 'web_story ok=1 phase=homeBound',
                 'inventory_done ok=1 cached=0', 'web_story ok=1 phase=homeBound'])
        b = log(['resources51_cached ok=1', 'aliases51_ready ok=1 cached=1',
                 'inventory_done ok=1 cached=1', 'routes_ready ok=1'], run='BBB')
        rows = {s['run']:s['startup'] for s in self.check(a, a+b)[0]['runs']}
        self.assertEqual(rows['AAA']['resources'], 'verified')
        self.assertEqual(rows['AAA']['routes_ms'], 2)
        self.assertEqual(rows['AAA']['home_bound_ms'], 3)
        self.assertEqual(rows['AAA']['inventory_ms'], 4)
        self.assertEqual(rows['BBB']['resources'], 'cached')
        self.assertEqual(rows['BBB']['aliases_cached'], 1)
        self.assertIsNone(rows['BBB']['home_bound_ms'])

    def test_incomplete_and_duplicate_result(self):
        text = log([RESULT_OK, CLOSE, *COMPLETE])
        # Retain genuine duplicate responses at the same timestamp.
        line = text.splitlines(keepends=True)[3]
        text = text.replace(line, line+line)
        first, second = self.check(text, text)[0]['runs'][0]['battles']
        self.assertIsNone(first['open_ms'])
        self.assertEqual(second['result_responses'], 2)
        self.assertEqual(second['state'], 'unconfirmed')
        with self.assertRaises(ValueError):
            self.check('no iOS records')


if __name__ == '__main__':
    unittest.main()
