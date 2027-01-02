# SPDX-License-Identifier: GPL-3.0-only
"""Render the JSON-lines output of test_cn_events714.cjs --json on stdout."""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
import re


def day(t):
    # content-clock encodes in-game civil dates directly as UTC fields.
    return datetime.fromtimestamp(t / 1000, timezone.utc).strftime('%Y-%m-%d')


def main():
    rows = [json.loads(line) for line in sys.stdin if line.strip()]
    # Use the same first-battle IDs as the phone checklist. Scope to the
    # ordinary event index so archived raids cannot be counted as playable.
    index = Path(__file__).with_name('verification.md').read_text('utf8').partition('## 普通活动索引')[2]
    raid_ids = {str(r['id']) for r in rows if r['kind'] == '单人讨伐'}
    raids = {event: first for event, first in
             re.findall(r'^\| (\d{4})\s+[^|\n]+\|[^|\n]+\| (\d{7}|回顾)\b', index, re.M)
             if event in raid_ids}
    if len(rows) != 168 or len({r['id'] for r in rows}) != 168 or len(raids) != 16 or raids.keys() != raid_ids:
        raise ValueError('Missing periods or raid records')
    for r in rows:
        for key in ('firstCheck', 'lastCheck'):
            x = r[key]
            if not (x.get('home') and x.get('detail') and x.get('page') == x.get('mission') == 200
                    and x.get('visible') == r['shops'] and (not r['shops'] or x.get('shop') == 200)):
                raise ValueError((r['id'], key, x))
        if r['native'] != r['rewards']:
            raise ValueError('Missing reward information')
    direct = [r for r in rows if r['slots']]
    dynamic = [r for r in rows if r['native'] and not r['slots']]
    shops = [r for r in rows if r['shops']]
    print(f"""# V71.4 历史活动接口数据

使用安卓 1.8.9 业务模块和本版网页，以临时进度档检查 {len(rows)} 期。每期独立进入首日晚间、末期两个时间点。**{len(rows)*2} 次均在主页及指定活动页的响应中匹配到本期编号，任务页全量读取成功。** 这些结果不能证明手机上每个按钮都可点击、所有任务可领或剧情都能正常播放。

| 数据范围 | 核对结果 |
| --- | --- |
| {len(direct)} 期常驻数据 | {sum(r['native'] for r in direct):,} 个关卡都有波次和奖励规则 |
| {len(dynamic)} 期踏破 | 另按关卡编号逐个生成 {sum(r['native'] for r in dynamic)} 份战斗数据，核对显示资料、波次和奖励规则 |
| 16 期单人讨伐 | [15 期首战及 1096 后续 4 关](V713.md)用测试战报走过结算。1015 只有回顾 |
| 1019 与 1020 | 1019 按前置显示片头或回顾。1020 是愚人节特殊页面 |
| 商店 | 通过活动字段、经济规则和专属货币关联 {len(shops)} 期、{len({n for r in shops for n in r['shops']})} 个商店。两次均在商店列表查到相应编号。实际兑换另测 1218 的 794 号商店 |

**读表方法**　日期是游戏内首个测试日期。剧情数来自图鉴的活动剧情索引，0 只代表该索引没有独立条目。关卡数表示找到战斗数据及奖励规则，未逐关打通。商店横线表示未按上述方式识别关联。掉率、后续节点和安卓本身的缺口见[单独清单](V714-upstream.md)。

| 编号 | 活动 | 类型 | 首测日期 | 剧情数 | 关卡数据或首战编号 | 商店编号 |
| --- | --- | --- | --- | ---: | --- | --- |""")
    for r in sorted(rows, key=lambda row: row['id']):
        num = r['id']
        name = r['name'].replace('|', '｜').replace('<', '&lt;')
        if r['kind'] == '单人讨伐':
            q = raids[str(num)]
            result = '回顾' if q == '回顾' else '首战 ' + q
        elif num in (1019, 1020):
            result = '片头与回顾' if num == 1019 else '特殊页面'
        else:
            result = ('动态 ' if not r['slots'] else '') + str(r['native'])
        ids = '、'.join(map(str, sorted(r['shops']))) or '—'
        print(f"| {num} | {name} | {r['kind']} | {day(r['first'])} | {r['stories']} | {result} | {ids} |")
    print('\n[返回验证顺序](verification.md) · [安卓限制](V714-upstream.md) · [单人讨伐](verification.md#单人讨伐)')


if __name__ == '__main__':
    main()
