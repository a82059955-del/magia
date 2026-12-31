"""Summarize iOS battle logs without exporting raw log lines or player data."""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
import re

LINE = re.compile(
    r'^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) \+\d{4} run=([\w-]+) build=([\w.-]+) '
    r't_ms=(\d{1,15}) thread=\S+ stage=\w+ event=(\w+) ok=([01])(?: (.*))?$')
EVENTS = {'session37', 'monitor56', 'memory46', 'memory_warning46', 'footprint497',
          'resources51_cached', 'resources51_verified', 'resources51_blocked',
          'aliases51_ready', 'routes_ready', 'inventory_done',
          'lifetime497', 'summary49', 'main_gap49', 'api_response', 'web_api', 'web_story'}
POINTS = ('playing', 'leave', 'leave5', 'leave30', 'close', 'close5', 'close30')
COUNTERS = ('made', 'deleted', 'held', 'dropped', 'loadFail')
RESULT = '/magica/api/quest/native/result/send'
PAGE = '/magica/api/page/QuestResult'


def logs(paths):
    # One export often includes the entire previous export. Preserve repeated
    # events *within* a file, even two responses in the same millisecond.
    runs, latest = defaultdict(Counter), {}
    for path in paths:
        part = defaultdict(Counter)
        with Path(path).open(encoding='utf8', errors='replace') as src:
            for line in src:
                match = LINE.match(line.rstrip())
                if not match:
                    continue
                date, run, build, ms, event, ok, detail = match.groups('')
                latest[build] = max(latest.get(build, ''), date)
                if event not in EVENTS:
                    continue
                if event == 'api_response' and RESULT not in detail:
                    continue
                if event == 'web_api' and PAGE not in detail:
                    continue
                if event == 'web_story' and not any(s in detail for s in ('271_quest', '271_shown47', '271_retired481', '271_skillNum56', 'phase=homeBound')):
                    continue
                part[build, run][int(ms), event, ok == '1', detail] += 1
        for key, events in part.items():
            runs[key] |= events
    if not latest:
        raise ValueError('未找到带运行编号和构建号的日志')
    # Build timestamps are UTC. For builds without a timestamp use log time.
    def timestamp(build):
        suffix = build.rsplit('-', 1)[-1]
        return suffix if re.fullmatch(r'\d{14}', suffix) else re.sub(r'\D', '', latest[build])
    return runs, sorted(latest, key=timestamp, reverse=True)


def number(data, key):
    raw = data.get(key, '')
    return int(raw) if re.fullmatch(r'[0-9]{1,12}', raw) else None


def highest(*values):
    return max((x for x in values if x is not None), default=None)


def battle(opened, before):
    return dict(open_ms=opened, close_ms=None, quest=None, result_responses=0, successes=0,
                shown=0, retired=False, result_page=False, warning_events=0,
                before_mib=before, memory_mib=dict.fromkeys(POINTS),
                observed_peak_mib=None, summary_peak_mib=None, max_thermal=None,
                gaps=None, max_gap_ms=None, summary_seen=False, counts={}, skill_samples=[])


def finish(row):
    points = row.pop('counts')
    # Lifetime registers are process totals, including after a prior quest.
    # A missing baseline, truncated sample or reset cannot prove zero failures.
    row['delta'] = None
    if row['open_ms'] is not None and {'playing', 'leave'} <= points.keys():
        start, end = points['playing'], points['leave']
        if all(start[k] is not None and end[k] is not None and end[k] >= start[k] for k in COUNTERS):
            row['delta'] = {k: end[k] - start[k] for k in COUNTERS}
    row['state'] = 'unconfirmed'
    if row['open_ms'] is not None and row['close_ms'] is not None:
        if row['retired'] and not row['shown']:
            row['state'] = 'retired'
        elif not row['retired'] and row['shown'] == row['successes'] == row['result_responses'] == 1:
            row['state'] = 'shown'
    skills = row.pop('skill_samples')
    row['native_skill_num'] = skills[0] if len(skills) == 1 and row['state'] == 'shown' else None


def analyze(run, events):
    rows, mode, row, before = [], None, None, None
    startup = dict(resources=None, resources_ms=None, aliases_cached=None, routes_ms=None,
                   home_bound_ms=None, inventory_cached=None, inventory_ms=None)
    for ms, event, ok, detail in sorted(events.elements(), key=lambda item: item[0]):
        data = dict(re.findall(r'(\w+)=(\S+)', detail))
        if event in ('resources51_cached', 'resources51_verified', 'resources51_blocked'):
            startup.update(resources=event.split('_')[-1] if ok else 'blocked', resources_ms=ms)
        elif event == 'aliases51_ready' and ok:
            startup['aliases_cached'] = number(data, 'cached')
        elif event == 'routes_ready' and ok and startup['routes_ms'] is None:
            startup['routes_ms'] = ms
        elif event == 'inventory_done' and ok:
            startup.update(inventory_cached=number(data, 'cached'), inventory_ms=ms)
        elif event == 'web_story' and ok and data.get('phase') == 'homeBound' and startup['home_bound_ms'] is None:
            startup['home_bound_ms'] = ms
        elif event == 'monitor56' and data.get('mode') in ('standard', 'diagnostic'):
            mode = data['mode']
        elif event == 'memory46' and data.get('phase') == '1':
            before = number(data, 'footprintMiB')
        elif event == 'session37' and ok and detail == 'open':
            row = battle(ms, before)
            rows.append(row)
            before = None
        elif event == 'session37' and ok and detail == 'close':
            if row and row['close_ms'] is None:
                row['close_ms'] = ms
        elif row is None and event in ('summary49', 'lifetime497', 'footprint497', 'api_response'):
            if event in ('summary49', 'api_response') or data.get('point') in ('playing', 'leave'):
                row = battle(None, None)  # A rotated log may begin mid-battle.
                rows.append(row)
        if row is None:
            continue
        point = data.get('point')
        if event == 'web_story' and ok and data.get('asset') == '271_retired481':
            # closeSession481 is called immediately before this notification.
            row['retired'] = True
        if row['close_ms'] is not None and point not in POINTS[2:]:
            continue
        if event == 'web_story' and ok and data.get('phase') == 'loaded':
            if data.get('asset') == '271_quest':
                row['quest'] = number(data, 'count')
            elif data.get('asset') == '271_shown47':
                row['shown'] += 1
            elif data.get('asset') == '271_skillNum56':
                value = number(data, 'count')
                row['skill_samples'].append(value if value is not None and value <= 0x7fffffff else None)
        elif event == 'web_api' and ok and data.get('path') == PAGE and data.get('status') == '200':
            row['result_page'] = True
        elif event == 'api_response' and data.get('path') == RESULT:
            row['result_responses'] += 1
            if ok and data.get('status') == '200' and data.get('result') == 'success':
                row['successes'] += 1
        elif event == 'memory_warning46':
            row['warning_events'] += 1
        elif event in ('summary49', 'main_gap49') and ok:
            peak = number(data, 'peakMiB')
            if event == 'summary49':
                row['summary_seen'] = True
                row['summary_peak_mib'] = peak
            row['observed_peak_mib'] = highest(row['observed_peak_mib'], peak)
            row['gaps'] = highest(row['gaps'], number(data, 'gaps'))
            row['max_gap_ms'] = highest(row['max_gap_ms'], number(data, 'maxMs'))
        elif event == 'footprint497' and ok and point in POINTS:
            value = number(data, 'footprintMiB')
            if point in ('playing', 'leave'):
                row['observed_peak_mib'] = highest(row['observed_peak_mib'], value)
                row['max_thermal'] = highest(row['max_thermal'], number(data, 'thermal'))
            if row['memory_mib'][point] is None:
                row['memory_mib'][point] = value
        elif event == 'lifetime497' and ok and point in ('playing', 'leave'):
            row['counts'].setdefault(point, {key: number(data, key) for key in COUNTERS})
    for row in rows:
        finish(row)
    return dict(run=run, mode=mode, startup=startup, battles=rows)


def report(paths, all_builds=False):
    runs, builds = logs(paths)
    results = []
    for build in builds if all_builds else builds[:1]:
        sessions = [analyze(r, events) for (b, r), events in runs.items() if b == build]
        total = longest = 0
        reported = []
        for session in sessions:
            streak = 0
            for row in session['battles']:
                if row['state'] == 'shown' and row['result_page']:
                    total += 1
                    if row['native_skill_num'] is not None:
                        reported.append(row['native_skill_num'])
                    streak += 1
                    longest = max(longest, streak)
                else:
                    streak = 0
        results.append(dict(build=build, runs=sessions, standard_results=total,
                            longest_streak=longest, active_uses=None,
                            native_skill_num=sum(reported) if reported else None, skill_reports=len(reported),
                            targets=dict(ordinary=50, consecutive=20, active_uses=200)))
    return results


def display(results):
    def fmt(value):
        return '缺测' if value is None else str(value)

    for result in results:
        print(f"{result['build']}  标准结算页链路 {result['standard_results']}/50  "
              f"同次运行最长连续 {result['longest_streak']}/20  "
              f"原生 skillNum 合计 {fmt(result['native_skill_num'])}（{result['skill_reports']} 场有记录）")
        for session in result['runs']:
            print(f"  {session['run']}  {session['mode'] or '未标注模式'}")
            boot = session['startup']
            print(f"  资源 {fmt(boot['resources'])}  启动后毫秒  资源确认/路由/首次主页绑定/盘点 "
                  + '/'.join(fmt(boot[key]) for key in ('resources_ms','routes_ms','home_bound_ms','inventory_ms')))
            for i, row in enumerate(session['battles'], 1):
                state = {'shown': '已显示结果', 'retired': '已放弃', 'unconfirmed': '链路未确认'}[row['state']]
                print(f"  {i}. 关卡 {fmt(row['quest'])}  {state}  结算成功响应/响应记录 "
                      f"{row['successes']}/{row['result_responses']}  结果显示记录 {row['shown']}  "
                      f"skillNum {fmt(row['native_skill_num'])}")
                leave = '/'.join(fmt(row['memory_mib'][p]) for p in POINTS[1:4])
                close = '/'.join(fmt(row['memory_mib'][p]) for p in POINTS[4:])
                print(f"     内存 MiB  战前 {fmt(row['before_mib'])}  采样最高 {fmt(row['observed_peak_mib'])}  "
                      f"离场 0/5/30 秒 {leave}  关闭 0/5/30 秒 {close}")
                delta = row['delta'] or {}
                counts = '/'.join(fmt(delta.get(k)) for k in COUNTERS)
                print(f"     创建/删除/持有/释放/加载失败增量 {counts}  内存告警记录 {row['warning_events']}  "
                      f"停顿记录 {fmt(row['gaps'])} 次  最长 {fmt(row['max_gap_ms'])} ms")
    print('仅统计日志证据。关卡类型、200 次主动释放、扣费及发奖需另行核对。')


def main():
    parser = argparse.ArgumentParser(description='按完整构建号和运行编号统计战斗记录，默认只看最新构建。')
    parser.add_argument('logs', nargs='+', help='一个或多个导出的日志')
    parser.add_argument('--all-builds', action='store_true', help='分别展示每个构建')
    parser.add_argument('--json', action='store_true', help='输出 JSON 数组')
    args = parser.parse_args()
    try:
        results = report(args.logs, args.all_builds)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    if args.json:
        print(json.dumps(results, ensure_ascii=False, indent=2))
    else:
        display(results)


if __name__ == '__main__':
    main()
