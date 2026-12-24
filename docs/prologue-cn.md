# 国服序章数据核对

2026-12-24 · 依据用户提供的国服 2.2.1（92）静态报告。安卓离线版仍是移植行为参照。以下分析没有改动 Build 44。

## 已有证据

- 包标识 `com.bilibili.madoka`。主程序包含 ARM、ARM64 两个架构，均标记受保护。报告未列出独立战斗框架或动态库。Cocos2d、BattleScene 和 questBattle 的字符串表明存在相关引用，不能证明整套逻辑可运行或可供 Magia 链接。
- 共 21,347 个文件。第一轮关键词筛选的 110 项中包含大量图集 plist。三份关键 JSON 位于 `resource/image_native/scene/quest/prologueBattle{1,2,3}.json`。七个 Live2D 目录下的 `catalog.zip_` 全为 0 字节，无需继续尝试解包。
- 第二轮报告为 `MagiaCN-Battle.json`。如在本地获得该文件，按 `battles["prologueBattle1.json"].config` 读取第一场。原始报告与实验用 `MagiaPrologue.js`、`MagiaCN-Prologue.html` 未提交到公开仓库。新工作区可独立创建最小测试数据。
- 序章与主线 `1011011` 是不同样本。报告未找到路径含该主线编号的文件，不能据此认定主线数据不存在。

## 四个波次

| 场次 | 我方人数 | 敌方记录 / 本体 | openDisk 组数 | 准备 / 预览 / 主体指令 |
| --- | ---: | ---: | ---: | ---: |
| 第一话 | 1 | 6 / 6 | 2 | 0 / 2 / 48 |
| 第二话 | 2 | 5 / 5 | 1 | 1 / 2 / 62 |
| 第三话第一波 | 3 | 5 / 5 | 1 | 3 / 2 / 33 |
| 第三话第二波 | 3 | 5 / 1 | 未提供 | 2 / 2 / 46 |

按 `naviPrep`、`naviPreview`、`naviMain` 统计共 203 条、31 种 `command / commandSub` 组合。发牌记录不计入指令数。分组顺序用于检查展示，原生调度和时间单位尚未验证。

## 解析规则与未决问题

1. `waveList` 与 `naviWaveList` 要按波次对应。站位 `pos` 从 1 到 9。第三话第二波中央本体位于 5 号格，`hp=150000`。2、4、6、8 号格的 `posBody=5`，共享本体。保留占格，单独计算命中范围与扣血次数。不能从占格数推出伤害倍率。
2. 每组 `openDisk` 按数字 0–4 配对 `charN` 和 `typeN`。样本中的角色引用按队伍下标解析，不能直接用站位索引。没有预设发牌时应报告缺失，随机发牌规则待对照。
3. 按场建立 `connectId`、`memoriaId`、`magiaId`、`artId` 索引。同一编号在不同场次可能指向不同效果。第二话有 2 个 Connect、1 个记忆结晶、4 个效果定义。第三话分别有 4、3、14 个，另有 2 个 Magia。两场分别有 3 和 10 条技能到效果的引用，均可解析。技能定义存在不等于角色当前可用。
4. 第三话有 `hpStart=0`、`hp>0` 的单位。保留两字段，等待原始行为验证。不要在初始化时直接判定阵亡。
5. 保留原始指令拼写，例如 `wait/playabled`。区分点击、触摸、选盘、拖动、等待回合及技能面板事件。记录 `gimmick/maxCp`、`retire`、`revive` 的参数，未确认的单位映射或执行时机要标注为假设。

## 复核私有报告

在报告所在目录执行。仅使用 Python 标准库，不输出账户或原始对白。

```sh
python3 - <<'PY'
import json
from pathlib import Path
r = json.loads(Path("MagiaCN-Battle.json").read_text(encoding="utf-8"))
assert not r["warnings"] and len(r["archives"]) == 7
assert all(x["size"] == 0 for x in r["archives"])
pairs, totals, bodies = set(), [], []
for i in range(1, 4):
    c = r["battles"][f"prologueBattle{i}.json"]["config"]
    arts = {a["artId"] for a in c.get("artList", [])}
    for key in ("connectList", "memoriaList", "magiaList"):
        for skill in c.get(key, []):
            assert set(skill["artList"]) <= arts
    assert len(c["waveList"]) == len(c["naviWaveList"])
    for wave, nav in zip(c["waveList"], c["naviWaveList"]):
        roots = {e["pos"] for e in wave["enemyList"] if not e.get("posBody")}
        assert all(not e.get("posBody") or e["posBody"] in roots for e in wave["enemyList"])
        bodies.append(len(roots))
        steps = [s for k in ("naviPrep","naviPreview","naviMain") for s in nav.get(k, [])]
        pairs.update((s["command"], s["commandSub"]) for s in steps)
        totals.append(len(steps))
assert bodies == [6, 5, 5, 1] and totals == [50, 65, 38, 50]
assert len(pairs) == 31
print(bodies, sum(totals), len(pairs))
PY
```

包外 Node 测试已检查四波数据、无效引用、孤立占格、波次数不匹配及重复站位。筛选与切换使用模拟 DOM。没有完成浏览器视觉、WKWebView、真实战斗时序或胜败验证。

[返回交接文档](../HANDOFF.md) · [开发计划](../original/ROADMAP.md)
