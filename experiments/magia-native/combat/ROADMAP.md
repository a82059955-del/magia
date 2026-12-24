# combat.js 战斗还原路线图（对齐五阶段计划）

五阶段总计划见 [original/ROADMAP.md](../../../../original/ROADMAP.md)。本文件只列与战斗还原相关的项及其在五阶段里的位置。对齐基准：安卓离线版（`magia-android-source/offline`：settlement.js 结算合同、battle.js 原生输入）+ CN iOS 2.2.1 Mach-O / 美服 1.0.0/1.2.0 armv7 二进制反编译。不抄 wiki，不凭空造规则；未实锤的推断一律标注「待实跑验证」。

## 阶段一　完善构建流程、存档迁移和版本管理（ROADMAP §1）

- [ ] 可重现预览包（宿主/网页/资源表/签名标识/输入摘要），区分正式与 preview45 沙盒
- [ ] Build 44 备份导入副本 + 模拟损坏/写入失败，原档可恢复
- [ ] 新号/100 级/全解锁三档 + 日期切换样本，确认无串档
- 战斗无关。Build 47 已实现独立资源组装与分档备份；真机覆盖/跨标识迁移/日期切换待验收。

## 阶段二　实现首场可操作战斗，同时修复剧情缺失（ROADMAP §2）

**首战（序章三场四波）**：
- [x] prologueBattle1/2/3 逐行预测 runner（`run-battle.cjs`，精确值+随机范围）
- [ ] 安卓离线版实跑逐行对比（盘型/命中/本体/伤害/HP/MP/状态/敌方选择/胜败）——GPT 执行
- [ ] 按钮编号→横屏真实坐标，复核预设手牌/撤销/禁用/目标/拖动连携/技能开关/跨波状态
- [ ] 教学手 2 的选盘确认（m_060「选三张 Blast」vs runner 默认前 3 张）
- [ ] 部位 HP 继承规则的实跑确认（唯一未经反编译实锤的推断）

**剧情**：
- [x] 113 项 ADV 差集修复（scenarios.py）：112 项为无对白演出脚本（armatureList 特效/autoTurnLast 计时/转场，原转换只提取文本行导致全组为空被跳过）+ 400000-0 为列表结构（无分组，原 items() 崩溃）。修复后索引 10,468=安卓全量（listWrapped=1、presentation 条目仅用已知数组格式，特效渲染仍待真机核对原生播放层）
- [ ] 10421801、10422121 从入场连续走到返回且只记一次进度

## 阶段三　完成战斗计算、敌方 AI、胜败及奖励结算（ROADMAP §3）

**战斗计算（combat.js，金标准 47/47）**：
- [x] 伤害公式（攻−防/3 钳 500、随机 0.95–1.05、元素克制合并钳制、暴击、弱点、蓄力、Blast 顺序、增益总和×2 钳制、竞技场特殊）
- [x] 状态分组（bit7 行动不能/bit8 DOT/bit9 雾系/bit12 被伤×1.2/bit13 禁回复）
- [x] MP（队长+30、被击+40、盘种×顺序、Accele 链+200）
- [x] 攻击结算（锁定→挑衅→范围→保护；Blast 滤死亡单位；tickets 先定后打）
- [x] 连携/Magia/Doppel（DEBUFF/REVOKE/HEAL/BUFF/ATTACK；ONE/ALL/RANDOMn 目标；敌方 magia 接线）
- [x] Boss 部位（linkBoss、部位 HP 派生、本体死→部位灭、攻 0 部位不反击）
- [x] 苏生记忆（RESURRECT round(maxHp×effect/1000) 一次性）
- [x] 结算合同（settlement.js validateResult 逐字段）

**敌方 AI**：
- [x] 1/2/3/10 均匀随机+30% 回落；4 最低 HP、5 队长、6 元素优势、7 最高 MP、8 挂异常、9 非队长
- [ ] raid boss 细节（resolveAttackNormal 的 isStatus(target,2)&&hp≤1 分支的 vtable+440 语义）
- [ ] QbAiCommandAnalyzer 指令来源（现有数据无 command 字段，待敌方 master 数据）

**胜败及奖励结算**：
- [x] settlement.js 的 validateResult 对齐（胜负=全波全击杀；killNum 累计击破；deadNum≥结算时死亡数）
- [ ] combat.js 接入 battle.js 作参考预测器：主机先预测，native 回执在随机范围内互校（自动化逐行对比）
- [x] SINGLERAID 特殊胜负规则（survive-turn-limit-v1 / rebel1065-turn-or-elimination-v1 / bell1061 的回合上限）：resolveQuest 支持 victoryRule，combat-predict.verify 按规则放宽胜利条件
- [x] nanoha1096 / 5061021（全灭或回合上限）：同 rebel 规则 + turnLimit=10/99，settlement.js 244-260、52-83 逐条核对；enemyCount 部位不计入 requiredKills、部位链接验证（invalid_enemy_body_link）已入 verify
- [x] 27 条无原生配置记录逐项归类：全部 MAIN——103201「やちよの家・いろはの部屋」9 条、103202「海」6 条、103203「果てなしのミラーズ」1 条、103204「自動浄化システム・コア」7 条、103304「北養区・森」4 条（catalog.battle.quests 仅有 phasePolicy+repeat、无 native）
- [x] 主机准入拒绝：battle.js 补 definition.native 检查 → quest_native_data_not_available（此前 undefined 穿透崩溃）；tests/missing-native-quests.test.js 27/27
- [x] 27 条的本体恢复（JP 侧）：igi712/magireco-api-data 的 quest_battles_by_id 103_part7/8/9/11 含全部 27 场（JP 原厂服务器回执，与 CN 同引擎同编号；CN 侧 10320151 开放于关服前一周、从未被 CN 社区捕获）。已提取到 magia-packs/jp-api/chapter10-27.json
- [x] 目录合并：tools/jp-chapter11-native.js 把 27 条 native + 39 条 JP 后期艺并入目录（输出 magia-packs/catalog-with-chapter11.json，sha256 183cdbc1…）；tests/chapter11-native.test.js 27/27 跑通结算合同
- [x] combat-predict.verify 修正：部位（posBody>0）的 hpRemain 按本体 hpStart 约束（settlement 的 nanoha 校验仅无部位波次）
- [x] 标题编号：核对 CN 章节表（chapter 32/33 =「第11章 喜びと悲しみの終幕流転」/「第12章 結ぶ永久の彩り」）与 CN 既有 native（1032011 的 titleExtend=「第11章 1話」）——CN 沿用日服编号，JP 回执的 titleExtend 无需映射
- [x] 运行时目录替换：magia-apk/assets/magia/offline/catalog.json ← 合并版（原版备份为 catalog.json.before-chapter11）；missing-native-quests.test.js 改为自适应（未合并=27/27 干净拒绝、已合并=27/27 有 native 且可跑结算）
- [x] iOS 关卡连线（第一片，自动战斗）：quest_runner.js 宿主（combat.js 作引擎、回执经 events.finish → quest/native/result/send → settlement.js 校验）；quest101.js 的出击停点改为 runtime.open 全流程（未接线时保留原面板兜底）；start.js 接受 runtime；bind_battle_flow.cjs 注入引擎全局。测试：quest_runner.test.cjs 4/4（含 combat-predict.verify 合同校验）+ battle_flow.test.cjs 2/2
- [x] iOS 关卡连线（第二片）：build_battle_flow.py 从用户 Build 47（Magia-0.9.17-47-preview.ipa）产出 Build 48（Magia-48-battle.ipa，0.9.18·48 Battle，纯 Python 重写 zip、node --check、CRC 逐条核对）
- [x] 特殊关卡 victoryRule 来源：主机 battle.js 的 get() 随入场回执下发 rewardPlan.victoryRule（同一对象，客户端不自造）；quest_runner 的 resolveNativeBattle 透传 input.victoryRule；测试含 survive-turn-limit-v1 存活判胜
- [x] 键派发与边界修正：resolveNativeBattle 缺 enemyKey 时按 w<波>-e<序> 补派；verify 的 hpRemain 边界取 (hpStart||hp)（CN 数据 Boss 本体 hpStart=0、真实 HP 在 hp）
- [x] 交互战斗 UI：battle_ui.js（浏览器覆盖层：每回合抽盘→点选≤3→出手，顺序加成由引擎结算）；resolveQuest 增加异步 onTurn 钩子（无钩子=自动战斗，向后兼容）；Build 48 已含 UI（mgBattleUI）
- [ ] 目标选择/撤销/技能按钮（选盘已可交互；目标仍为引擎自动）+ 真机验证

## 阶段四　补齐活动、镜层、抽卡、商店、影片、语音和编辑器（ROADMAP §4）

- [ ] 55 个页面差异 + 7 个未注册模块（原生命令/返回栈/抽卡动画回调；养成/商店/巡逻/好友/任务/礼物/历史活动）
- [ ] 媒体覆盖顺序与失败恢复（下载暂停/损坏修复/低空间/补丁升级）；语音可播率、影片跳过/结束/后台恢复
- [ ] 主页双人、图鉴、回忆、Live2D、相机、相扑、本地编辑器、剧情试播
- 战斗相关仅剩：镜层（竞技场）的战斗结算已有 combat.js 基础（Magia×0.5、蓄力×0.9 上限 5.5），待镜层整体流程接入。

## 阶段五　安卓与 iOS 真机逐项对照验收（ROADMAP §5）

- [ ] iPhone/iPad 全新安装、覆盖升级、离线冷启动、锁屏、内存压力、回滚；双端录屏+状态摘要
- [ ] 战斗验收样本：三场序章战 + 1011011 + 1019641 的逐行对照表入库（固定结果+随机范围）
- [ ] 每个未验证项有结果或明确平台限制后才声明对齐

## 实锤清单（附注）

- 部位 HP 派生：离线数据 2741 条部位 hp 全为 0（运行时派生）——派生值=本体 maxHp 为推断，待实跑。
- QbAiCommandAnalyzer：CommandWordTable 仅 HP/REACT；离线数据 commandType1-5 为玩家盘型非指令。
- comparePredicate=(field_440 XOR field_448)：排序只影响演出序列（tickets 先定后打）。
- 敌方 action：0=部位不行动、1/2 结算无差异（parseEnemy 读 "action" 默认 1）。
