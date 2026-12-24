# combat.js 战斗还原路线图

对齐基准：安卓离线版（`magia-android-source/offline`：settlement.js 结算合同、battle.js 原生输入）+ CN iOS 2.2.1 Mach-O / 美服 1.0.0/1.2.0 armv7 二进制反编译。不抄 wiki，不凭空造规则；未实锤的推断一律标注「待实跑验证」。

## 已完成（金标准 46/46）

| 领域 | 内容 |
|---|---|
| 伤害公式 | 基础=(攻−防/3)，钳 500；随机 0.95–1.05；元素克制合并钳制；暴击 debuff×2/buff+1；弱点合并；Charge 蓄力 1.4/1.6/2.0；Blast 顺序加成 1.0/1.1/1.2；增益总和×2 钳制；竞技场 Magia×0.5、蓄力×0.9 上限 5.5 |
| 状态分组 | bit7 行动不能组（魅了/晕/束缚，isEnabledAction 0x80）；bit8 DOT 组（毒/燒傷/呪い）；bit9 雾系组（雾/暗闇/幻惑→miss）；bit12 各组第 2 档被伤害×1.2；bit13 第 3 档+HP回復禁止 |
| MP | 队长+30/次攻击；被击方+40；盘种基础×顺序加成；Accele 链全体+200；MP 获得量 UP |
| 攻击结算 | 锁定→挑衅→范围→保护→算伤害→扣血；Blast 横/纵排滤死亡单位；tickets 先定后打 |
| 连携/Magia/Doppel | DEBUFF/REVOKE/HEAL/BUFF/DAMAGE_UP/ATTACK；Magia/Doppel 目标 ONE/ALL/RANDOMn；Doppel 需 MP≥200% |
| AI | 1/2/3/10 均匀随机+30% 回落；4 最低 HP、5 队长、6 元素优势、7 最高 MP、8 挂异常、9 非队长 |
| Boss 部位 | linkBoss bit1 链接；部位 hp 数据全为 0（2741 样本）；部位不参与反击（攻 0）；本体死→部位灭（syncParts） |
| 苏生记忆 | RESURRECT/ONE/200~1000‰：死亡即 round(maxHp×effect/1000) 复活，一次性，deadNum 仍计击倒 |
| 结算合同 | settlement.js validateResult 逐字段对齐（playerList 回显/胜负条件/部位链接验证） |
| 教学战 runner | run-battle.cjs：三场序章战逐盘输出（精确+随机范围），多波/多编队/自动续战 |

## 待实跑验证（需安卓离线版实机数值，GPT 执行）

1. **教学战三场逐行对比**：`node run-battle.cjs fixtures/prologueBattle{1,2,3}.json` 的每盘伤害/HP/MP/目标/胜负 vs 安卓实跑。
2. **部位 HP 继承**：部位是否真为「本体 maxHp 独立血池」——这是唯一未经反编译实锤的推断（数据只证明 hp=0 由运行时派生）。
3. **教学手 2 的选盘**：脚本 m_060 要求「选三张 Blast」（第 3/4/5 位），runner 默认取前 3 张，可用命令行覆盖。
4. **魅了/雾系的实际表现**：bit7 行动不能、bit9 miss 的逐行确认。

## 待反编译补全（有二进制依据，按优先级）

1. **Raid boss（心魔战）细节**：resolveAttackNormal 的 `isStatus(target,2) && hp≤1 → getBossParts` 分支中 `vtable+440(part, 1)` 的确切语义；本体 hp≤1（而非 ≤0）的判定。核心（本体死→部位灭）已由 syncParts 覆盖。
2. **comparePredicate 的 field_440/448**：确认是否 speed 字段；结论已落地为「排序只影响演出序列」。
3. **QbAiCommandAnalyzer 的指令来源**：CommandWordTable 只有 HP/REACT 两词；离线数据无 command 字段（commandType1-5 是玩家盘型）；指令数据不在现有数据内 → 不接入，待找到敌方 master 数据再评估。
4. **魅了在目标选择/保护中的细节**：已确认不能行动；若有新数据再查。

## 接入任务（安卓离线版主机侧）

1. **combat.js 接入 battle.js 作参考预测器**：主机在发放 native 输入时用 combat.js 预测结算，native 回执与预测在随机范围内互相校验（自动化逐行对比）。
2. **特殊规则回合**：settlement.js 的 SINGLERAID（bell1061/rebel1065）、nanoha1096、博物馆 carry HP 与 combat.js 的 resolveQuest 对齐（胜负条件目前是通用版）。
3. **敌人盘池与 Magia**：敌方 magiaId/doppelMagiaId 的 parseMagia 接线（目前仅玩家侧）。

## 外围还原（ROADMAP.md 的既有项）

1. §2：113 项 art 逐个标注来源与条件（先修 914101-030、914101-032、902113-020_homura，再处理 400000-0）。
2. §2：1011011 同编队逐行对比，扩到 1019641；实测回放作回归样本。
3. §3：把准备/扣 AP/进行中/续关/撤退/胜败/奖励/返回连起来（iOS 侧）。
4. §3：27 条无原生配置记录的归类与分类取样。
5. §4：55 个页面差异 + 7 个未注册模块；媒体覆盖顺序与失败恢复。
6. §5：真机发布验收（iPhone/iPad 全新安装/覆盖升级/离线冷启动/内存压力）。
