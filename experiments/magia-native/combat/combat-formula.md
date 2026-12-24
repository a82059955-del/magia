# 《魔法纪录》战斗伤害结算公式（国服 iOS 2.2.1 反编译）

依据：`QbLogicAttack::calcDamageByPower`（1260 行）+ 相关函数反编译 + 12 金标准验证。

## 1. 基础威力（calcDamageByPower 前半段）

```
power = 攻击力 - 防御力/3        （UNIT_DAMAGE_DEFENCE_RATE = 0.3333）
power = max(power, 500)          （伤害下限 500）
```

- 攻击力 = `QbUnit::getAttackPower()`（含「攻撃力UP」buff）
- 防御力 = `QbUnit::getDefense()`

## 2. 乘法链（顺序）

```
dmg = power
dmg ×= random            random = 1.05 - rand, rand∈[0, 0.1)
dmg ×= alignment        元素克制（火→木→水→火 1.5/0.5，光↔暗 1.5）
dmg ×= discRate         盘种（Normal/Accele/Charge=1.0，BlastH/V=1.2）
dmg ×= chargeRate       蓄力连携（ChargeRateTable[3*(count-1)+off]）
dmg ×= artEffect        Magia/Doppel/技能的效果倍率（effect/1000，普通=1.0）
```

## 3. 增益总和（「gain sum」→ 倍率钳制 [0.3, 3.0]）

`calcDamageByPower` 里的「gain sum」完整由这些项相加（第 955~1092 行）：

```
gainSum =
  + 攻撃力UP            getBuffValue(attacker, 3)
  + 与えるダメージUP    getEffectParamTotalValue(attacker, trigger=10, cond=8589934593)
  + (对魔女伤害UP)      getBuffValue(attacker, 12)   —— 仅当 v108 条件成立
  + (敌异常时伤害UP)    getEffectParamTotalValue(trigger=10, cond=8589934609) —— 仅当目标异常
  - 与えるダメージDOWN  calcDownDamage()
  + letterUP            getEffectLetterTotalValue(...)
  - 被ダメージUP/DOWN   getEffectParamTotalValue(target, trigger=11, cond=8589934594)
  + BlastダメージUP     getBlastDiscBuffValue(attacker, discType) —— 仅 Blast 盘
  + ChargeダメージUP    getChargingBuffValue(attacker, discType)   —— 仅 Charge 盘
```

倍率：

```
buffMult = clamp(gainSum + 1000, 300, 3000) / 1000
```

暴击时（CRITICAL_RATE=2.0；汇编 0x1002bf218-0x1002bf22c / 0x1002bf5a0 字节级实锤）：

```
若 buffMult ≤ 1.0（净 debuff/持平）→ buffMult ×= 2.0
若 buffMult > 1.0（净 buff）       → buffMult += 1.0
```

（注意：与直觉相反，是「debuff 时 ×2、buff 时 +1」。）

## 4. 弱点（weak effect）

`getWeakEffect`（第 1129 行）+ `getAlignmentWeakEffect`（第 1132 行）：

```
weakBlast  = getBuffValue(attacker, 13)   Blast被ダメージUP，仅 Blast 盘
weakCharge = getBuffValue(attacker, 14)   Charge後被ダメージUP，仅 Charge 盘
weakWater  = getBuffValue(attacker, 15)   属性被ダメージUP，仅 Blast 盘
```

倍率：

```
weakBlast  = clamp(1000 - weakBlast,  300, 5000) / 1000
weakCharge = clamp(1000 - weakCharge, 300, 5000) / 1000
weakWater  = clamp(1000 - weakWater,  300, 2000) / 1000
```

## 5. 收尾

```
dmg ×= weak factors
若竞技场 → dmg ×= 0.7  (普通盘) / 0.5 (Magia)
dmg = min(dmg, 9999999)
dmg = round(dmg)
```

## 关键常量（QbDef）

| 常量 | 值 | 地址 |
|---|---|---|
| UNIT_DAMAGE_DEFENCE_RATE | 0.3333 | 0x100cef640 |
| 伤害下限 | 500 | 0x100cef658 |
| 伤害上限 | 9999999 | 0x100cef684 |
| CRITICAL_RATE | 2.0 | 0x100cef664 |
| BUFF 钳制 | [300, 3000] | |
| 弱点钳制(water) | [300, 2000] | |
| 弱点钳制(blast/charge) | [300, 5000] | |
| ChargeRateTable | 0x100cef900 | |
| DiscBonusMpTable | 0x100cef72c | |
| OrderBonusMpTable | 0x100cef744 | |

## 状态位分组（getStatus 表 @0x100d0735c + 各消费点反汇编实锤）

```
condition 1-13 → 状态位 7,7,7, 8,8,8, 9,9,9, 10, 11, 13, 14
即：
  bit7  = 行动不能组（魅了/晕/束缚）  isEnabledAction/isEnabledArt 测 0x80
  bit8  = DOT组（毒/燒傷/呪い）       updateTurnEvent bit8 门控 trigger17 DOT
  bit9  = 雾系组（雾/暗闇/幻惑）      isMissAttack → 攻击 miss
  bit10/11 = 技能不可/魔女不可        checkActiveCast
  bit13 = HP回復禁止（含呪い/幻惑等各组第3档）
  bit14 = MP回復禁止
  bit12 = 各组第2档（燒傷/暗闇等）    = 被伤害 ×1.2（calcDamageByPower isStatus(12)）
  bit1  = 与boss连接；bit2 = QuestType6/7（raid单位，DOT 不致死：最多打到 1 HP）
```

- 毒/燒/呪 = DOT（effect/1000×maxHP，毒5%/燒10%/呪15%，上限10000，截断取整；raid 单位不致死）
- **魅了/晕/束缚（行动不能组 bit7）= 无法行动**（isEnabledAction 测 0x80；离线 2.2.1 无「魅了攻击友军」行为）
- **雾/暗闇/幻惑（雾系组 bit9）= 攻击 miss**（isMissAttack 布尔判断，离线 2.2.1 无 25/35/50 档位；wiki 的三档命中率来自更新的日服）
- **第2档（晕/燒傷/暗闇，+bit12）= 被伤害 ×1.2**（calcDamageByPower isStatus(12)）
- **第3档（束缚/呪い/幻惑，+bit13）= 无法回复 HP**（healHp 检查位 13；HP回復禁止也在此位）
- 敌方 AI：1/2/3/10=随机、4=最低HP、5=队长、6=元素优势、7=最高MP、8=已挂异常、9=非队长；每策略 30% 回落随机
- Magia 需 MP≥1000（100%），Doppel 需 MP≥2000（200%）；被击方回蓝 40‰（竞技场 60‰）
- Doppel伤害UP（buff12）仅 Doppel 攻击计入；竞技场蓄力 ×0.9，蓄力倍率上限 5.5
- 连携 art：HEAL/BUFF/ATTACK/DEBUFF（ATTACK/DEFENSE/DAMAGE/RESIST 减益）/REVOKE（解除异常）
- 限定增伤：`LIMITED_ENEMY_TYPE/DAMAGE_UP` + genericValue（WITCH 等敌人种类）匹配目标 enemyKindType 才生效

## 美服对比（com.aniplex.magireco.en，armv7）

- US 1.0.0（2019-05）与 US 1.2.0（2020-10，美服停服前最后一版）均提取 Mach-O。
- `EnemyHitRateBaseTable` 在两版中同样是**死数据**（GOT 槽 0 代码引用；1.2.0 唯一一处「引用」在非对齐偏移，为指令字节巧合）。
- `DiscBonusMpTable`[0,0,0,0,70,20]、`OrderBonusMpTable`[1.0,1.5,2.0] 与国服 2.2.1 完全一致。
- 状态映射表（[7,7,7,8,8,8,9,9,9,10,11,13,14]）在 US 1.2.0 中存在，与国服一致。
- 结论：三份二进制（美服 1.0.0 / 1.2.0 / 国服 2.2.1）的雾系均为「bit9 → miss」；EnemyHitRate 表均为死数据。wiki 的「雾 25%/暗闇 35%/幻惑 50% miss」档位来自更新的日服版本。


## Magia / Doppel 目标范围

来自 Magia/Doppel 的 ATTACK art 的 `target` 字段：`ONE` 单体（锁定目标/首个存活）、`ALL` 全体、`RANDOMn` 随机 n 个不重复存活目标。每个目标受到全额伤害（共用一次随机）。数据源：CN 2.2.1 artList（如 100300101 ATTACK target=ALL）。

## Boss 部位（linkBoss）

- 数据里全部部位 `hp`/`hpStart` 均为 0（离线数据 2741 条样本全部如此）→ 部位 HP 运行时从本体继承：部位 maxHp = 本体 maxHp（QbCampEnemy::linkBoss 把 posBody>0 的部位设 bit1 链到本体）。
- 部位是独立血池：打部位不掉本体血；打本体不掉部位血。
- 本体死亡即战斗结束（胜负只看非部位单位），部位随本体一并消灭。
- 攻击力为 0 的部位不参与敌方反击。
- ⚠ 部位 HP 继承与伤害传递规则基于数据样本与 linkBoss 反汇编推断，待安卓实跑逐行确认。


## 结算合同（安卓离线版 settlement.js validateResult 对齐）

- 结果字段：`result`(SUCCESSFUL/FAILED)、`failedType`(NONE/RETIRE/GIVEUP/GAMEOVER)、`totalWave/totalTurn/continueNum/clearTime/killNum/deadNum`、`waveList[{totalDamage,mostDamage}]`(mostDamage≤totalDamage)、`playerList` 每行回显输入属性（cardId/pos/hp=入场 HP/hpRemain≤hp/mpRemain/attack/defence/blast/charge/mpup/rateGainMpAtk/rateGainMpDef）、`enemyList[{enemyKey,hpRemain}]`(hpRemain≤hpStart)。
- 胜负：`SUCCESSFUL` 要求 `totalWave === 输入波数` 且 `killNum ≥ requiredKills`（全部本体击杀）；`deadNum ≥ 结算时 hpRemain=0 的玩家人数`；killNum 累计击破（含复活后再被击破）。
- 部位链接验证（enemyCount）：部位必须 `hp===0 && hpStart===0` 且本体 `hp>0`（否则 invalid_enemy_body_link）。


## 苏生记忆（RESURRECT）

- 数据：`code:RESURRECT,target:ONE,effect:200~1000`（如 200100601=200、200100603=250、200100613=500、9772=1000，均为玩家记忆结晶）。
- 反编译 QbArtBehaviorResurrect::resolve（0x10011bc00）：目标 = getResurrectTargetList(死者)，`QbUnit::revive(round(maxHp × effect/1000), false)`。
- 触发：死者持有苏生记忆时，死亡立即复活；一次性消耗；deadNum 仍计这次击倒（settlement 的「deadNum 计入击倒」）。

## 敌方 action 与行动顺序（已核实边界）

- 数据 action 取值：0=部位、1=普通敌人、2=Boss。parseEnemy 读 "action"（默认 1，QbJsonKey::UNIT_ACTION）→ QbCampEnemy::setActionType（存储取反布尔）。
- 结算影响：action=0 的部位不行动（攻击力 0）；1/2 均按盘池+AI 选目标行动，数值无差异。
- QbAiCommandAnalyzer（CommandWordTable/fnCommandTable/fnActionTable + analyze/apply）是脚本化敌方指令子系统，输入来源是敌方 AI 指令数据而非 action 数字，未接入（对结算数值无影响，属演出/AI 流程）。
- 行动排序：QbUnit::comparePredicate = (field_440 XOR field_448) 降序。resolveBattle 先给全部单位定盘定目标（tickets）再按序结算，因此排序只影响演出序列，不影响结算数值；combat.js 已按 tickets 先定后打实现。
