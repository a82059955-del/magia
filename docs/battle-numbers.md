# 伤害与 MP 公式核查

2026-12-24 · [安卓离线版 v1.8.5](https://github.com/HiiragiNemu/ProgettoMagius-1/releases/tag/v1.8.5) b1713001087 · 国服 iOS 2.2.1（92）ARM64

**结论**　安卓源码给出了入场面板和回蓝参数的准备规则。国服主程序导出表确认了伤害计算和攻击回蓝相关方法。现有资料不足以确定每击伤害、每盘 MP 或受击 MP 的完整算法。不能据此认定两端公式相同。

## 安卓源码能计算什么

下表行号对应发布源码 ZIP 内部路径。

| 位置 | 核实内容 |
| --- | --- |
| `offline/src/battle.js` 30–35、242–259 | 读取卡牌 HP、攻击、防御，纳入觉醒、装备、属性、精神强化等贡献，应用关卡与阵型修正。 |
| 同文件 244 | blast、charge、mpup 分别追加对应觉醒值与精神强化加成之和除以 10。mpup 对应 ACCEL。 |
| 同文件 260–265 | 该组队路径使用满血、起始 MP 0。卡牌 magiaLevel 为 5 时 maxMp 为 2000，否则为 1000。rateGainMpAtk 和 rateGainMpDef 从卡牌主数据直接读取。 |
| `offline/src/museum.js` 197–198、243 | 该模式可继承上次损血和 MP，另校验 limitMp。不能把普通出击的零起点套到所有模式。 |
| `offline/src/settlement.js` 188、228–232 | 累加各波 totalDamage，比较 mostDamage，核验角色剩余值及属性。没有在这里从每盘攻防重算伤害。 |
| `tools/build-offline-native.py` 46–52 | 构建工具从另行提供的引擎 APK 读取各 ABI 的 libmadomagi_native.so 并校验摘要。当前源码 ZIP 未附该库。 |

对通过源码数值检查的输入，令 S 为已经按千倍保存的面板中间值 scaled，q 和 f 为关卡与阵型加成。finalPanel 的等价整数表达式为

```text
min(2147483647, floor(S × (1000 + q) × (1000 + f) / 1000000000))
```

源码分段保留余数。用整数乘除对照 120 组输入，覆盖零倍率、小数、负加成和封顶，全部一致。此式的输出是入场面板值。它没有指定防御扣减、属性克制、盘序、随机波动或每击取整。

## 国服主程序能确认什么

本次复核此前从国服 IPA 保存的 ARM64 导出清单与 [Qb 分析](qb-battle-map.md)，4,248 条索引逐条匹配。未重新运行客户端。表中编号沿用 01-symbols.csv，行序不代表调用顺序。

| 编号 | 方法 | 待确认 |
| --- | --- | --- |
| Q0885、Q0884 | QbLogicAttack::calcDamageByPower、applyDamages | 基础伤害、倍率、扣血及溢出统计 |
| Q0890、Q0893 | getAlignmentWeakEffect、getWeakEffect | 克制系数和生效条件 |
| Q0651、Q0663、Q0665 | QbUnit::getAttackPower、getDamageRate、getDistanceDamageRate | 攻击力与伤害修正的计算顺序 |
| Q0650、Q0678 | QbUnit::getAttackGainMp、getRateGainMpForJson | 盘种、盘序、攻击与受击回蓝的换算 |
| Q0620、Q0619 | QbUnit::adjustAddedMp、addMp | 奖励、取整和上限处理 |
| Q4144、Q4153、Q4162、Q4208 | BuffGaugeMpOver100、ChargeCombo、DamageUp、MpPlusBlast 对应的 QbUnitTest 类 execute 方法 | 有测试入口名称，未获得输入及预期输出 |

## 样本与边界

- 首次检查覆盖安卓发布源码和手头 9 个资源包。后续已核对正式版 APK，见[原生战斗库与回蓝运算](android-qb.md)。资源库 madomagi.db 的三张表用于下载、资源索引和删除。检索相关方法名和测试文件名未定位可直接执行的逐击公式。文件名检索不能排除其他命名或未提供的内容。
- 作为单独的交叉检查，iOS 移植项目 Build 44 的 master.bin 有 525 条卡牌记录，两种 MP 率字段各自都出现 800、900、1000、1100、1200。国服三场序章共 6 条我方记录，两项均为 1000，均缺少 mpStart。仅凭这三场无法区分不同倍率的效果，也无法证明 1000 对应的基础回蓝量。
- [隔离测试页](../original/PROLOGUE-TEST.md) 仅按外部记录变更数值。建议在相同敌方、属性、盘序和状态下，分别记录攻击与受击前后的 MP、每击 HP、显示伤害和波次统计。先比较不同 MP 率，再分别改变首盘、连携和 Charge，区分加成、取整及上限。保留独立场次复验。

## 本地复核

Python 3.11+ 与 Node.js。脚本核对固定摘要的源码、120 组面板计算和导出名称。导出文本每行一个 ARM64 符号，允许省略 Mach-O 的首个下划线。卡牌统计和资源包检索为单独检查。私有输入不随仓库分发。

```sh
python3 original/check_battle_numbers.py /path/to/source.zip /path/to/01-symbols.csv /path/to/cnexports.txt
```
