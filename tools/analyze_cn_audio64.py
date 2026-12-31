#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-only
"""提取国服 V64 音频日志和 V65 回复、镜头记录。可传多个文件，默认从标准输入读取。"""
import argparse
from collections import defaultdict
import fileinput
import re


def num(row, key):
    value = row.get(key, '')
    return int(value) if re.fullmatch(r'-?[0-9]{1,20}', value) else -1


def cue(row):
    label = row.get('number') if row.get('type') == 'cueId' else row.get('cue')
    return f"{row.get('type', '?')}/{label or '?'}"


def identity(row):
    # The same numeric ID can return after a generation wrap. ID zero is valid.
    key = tuple(num(row, k) for k in ('origin', 'id', 'since'))
    if min(key) >= 0 and key[1] < 0xffffffff:
        return key


def channels(items, released, battle):
    detail = defaultdict(list)
    for key, row in items.items():
        origin, ident, _ = key
        tag = cue(row)
        if origin != battle:
            tag += f' 来自场{origin}'
        if num(row, 'stopMs') >= 0:
            tag += ' 已请求停止'
        freed = released.get(key)
        tag += f' → {freed}ms回收' if freed is not None and freed >= num(row, 'at') else ' 未见回收'
        detail[tag].append(str(ident))
    if detail:
        yield '    ' + '，'.join(f"{','.join(ids)} {tag}" for tag, ids in detail.items())


def battle_report(battle, rows, released):
    rows.sort(key=lambda r: num(r, 'at'))  # t_ms is the log writer's time.
    def select(event):
        return [r for r in rows if r['event'] == event]

    samples = select('audio64')
    points = {r.get('point') for r in samples}
    pressure = select('audio_pressure64')
    casts = select('audio_cast64')
    tail = samples[-1] if samples else {}
    prefix = f'  场{battle}' if battle else '  首场前'
    if tail:
        prefix += (' 截至{point}，峰值 {peak}/{limit}，单帧最多 {maxRequests} 次，'
                   '刷新 {refresh}，分配拒绝 {denied}，起播失败 {failed}，回收 {recycled}').format_map(
                       defaultdict(lambda: '?', tail))
    else:
        prefix += '，缺少汇总'
    gaps = max(num(r, 'gaps') for r in rows)
    if gaps > 0 or select('audio_loss64'):
        prefix += f'，有丢样（本次启动累计 {gaps if gaps > 0 else "?"}）'
    if (not {'open', 'playing', 'leave', 'close'} <= points or num(tail, 'limit') <= 0
            or any(num(tail, k) < 0 for k in ('at', 'failed', 'denied', 'refresh', 'gaps'))
            or any(num(p, 'at') < 0 for p in pressure)):
        prefix += '，采样不完整'
    if num(tail, 'denied') > sum(p.get('point') == 'denied' for p in pressure):
        prefix += '，拒绝明细不全'
    yield prefix

    for r in select('heal65'):
        yield ('  回合末自动回复 HP {hp} 条、MP {mp} 条，音效 77 请求 {requested} 次，'
               '送出 {emitted} 次，合并 {merged} 次。其他上层音效 77 另计 {otherUpper} 次。'
               ).format_map(defaultdict(lambda: '?', r))
        if num(r, 'maxGroup') > 0:
            yield ('    {peakAt}ms 最大批次共 {maxGroup} 条结果、{targets} 个目标，'
                   'HP {peakHp}、MP {peakMp}，两处都请求播放的结果有 {paired} 条。'
                   ).format_map(defaultdict(lambda: '?', r))
    for r in select('camera65'):
        cast = num(r, 'cast')
        name = next((c.get('action', '?') for c in casts if num(c, 'cast') == cast), '?') if cast else '普通动作'
        points = [r.get(f'p{i+1}', '?') for i in range(min(12, num(r, 'samples')))]
        yield f"  {name} 同帧更新骨骼后派发 {r.get('deferred', '?')} 批，镜头定位点 {' → '.join(points) or '未采到'}"

    snapshots = defaultdict(dict)
    for row in select('audio_id64'):
        key = identity(row)
        if key and num(row, 'at') >= 0:
            snapshots[row.get('point'), num(row, 'at')][key] = row
    shown, repeats, last_dump = set(), defaultdict(int), -1000
    for r in pressure:
        at = num(r, 'at')
        kind = {'denied': '分配拒绝', 'refresh': '刷新后有余量'}.get(r.get('point'), '未知压力事件')
        action = r.get('action', '?')
        if action not in ('-', '?') and at >= 0:
            for c in reversed(casts):
                if c.get('cast') == r.get('cast') and c.get('action') == action and 0 <= num(c, 'at') <= at:
                    if c.get('point') == 'begin':
                        action += f" +{at-num(c, 'at')}ms"
                    break
        key = (num(r, 'frame'), cue(r))
        if key[0] > 0 and num(r, 'phase') == 2:
            repeats[key] += 1
        repeat = f'，同帧同音第 {repeats[key]} 次压力' if repeats[key] > 1 else ''
        info = ("波{wave}/回合{turn}/帧{frame}，用量 {used}/{limit}，空位 {before}→{after}，"
                "本帧请求 {requests}，同帧同音仍在播 {sameCueLive}，在播 {tracked}（跨场 {carry}）"
                ).format_map(defaultdict(lambda: '?', r))
        yield f"  {at if at >= 0 else '?'}ms {kind} {cue(r)}，动作 {action}，{info}{repeat}"
        live = snapshots['live', at]
        if at not in shown:
            if not live and 0 <= at-last_dump < 250:
                yield '    同一组压力事件，无独立声道快照'
            elif len(live) < num(r, 'tracked'):
                yield '    此时逐项快照不全'
            if live:
                last_dump = at
            yield from channels(live, released, battle)
            shown.add(at)

    # A stop request, a recent attempt and a missing row are not retirements.
    for s in reversed(samples):
        if s.get('point') in ('close30', 'close5', 'close', 'leave'):
            if num(s, 'tracked') > 0:
                yield f"  {s['point']} 仍记录 {s['tracked']} 条播放"
                yield from channels(snapshots[s['point'], num(s, 'at')], released, battle)
            break
    for r in select('audio_start64'):
        if num(r, 'id') == 0xffffffff:
            if r.get('denied') != '1':
                yield f"  {r.get('at', '?')}ms {cue(r)} 起播失败，未证实分配拒绝"
            elif not any(p.get('point') == 'denied' and cue(p) == cue(r) for p in pressure):
                yield f"  {r.get('at', '?')}ms {cue(r)} 起播遭拒，缺少压力明细"


def report(lines):
    runs, seen = {}, set()
    for line in lines:
        if 'stage=audio' not in line and 'event=camera65' not in line:
            continue
        row = dict(re.findall(r'\b(\w+)=([^\s]+)', line))
        event = row.get('event', '')
        if 'run' not in row or not (event in ('heal65', 'camera65') or
                                    (event.startswith('audio') and event.endswith('64'))):
            continue
        signature = tuple(sorted((k, v) for k, v in row.items() if k != 't_ms'))
        if signature not in seen:
            seen.add(signature)
            runs.setdefault(row['run'], []).append(row)
    if not runs:
        yield '未采样到带 run 的 V64 音频日志，无法判断是否发生声道不足。'
        return
    for run, rows in runs.items():
        yield f'启动 {run}'
        if any(r['event'] == 'audio_bind64' and r.get('ok') == '0' for r in rows):
            yield '  音频诊断绑定失败。'
        battles, released = defaultdict(list), {}
        for row in rows:
            battle = num(row, 'battle')
            if battle >= 0:
                battles[battle].append(row)
            if row['event'] == 'audio_id64' and row.get('point') == 'free' and identity(row):
                released[identity(row)] = num(row, 'at')
        if not battles:
            yield '  未采样到战斗。'
        for battle in sorted(battles):
            yield from battle_report(battle, battles[battle], released)
    yield '刷新次数包括拒绝前的刷新。未见回收仅说明日志缺少对应记录，跨场 BGM 可正常持续。'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('files', nargs='*', help='UTF-8 日志文件，- 表示标准输入')
    for line in report(fileinput.input(parser.parse_args().files, openhook=fileinput.hook_encoded('utf-8-sig', 'replace'))):
        print(line)
