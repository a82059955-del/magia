# 安卓正式版原生战斗库核查

2026-12-24 · [v1.8.5 发布页](https://github.com/HiiragiNemu/ProgettoMagius-1/releases/tag/v1.8.5) · 对照国服 iOS 2.2.1（92）

正式 APK 已包含两种架构的 libmadomagi_native.so。上传文件共 212,073,069 字节，SHA-256 为 `923c36b41c545b218a06a33918f4c7c47e231488460a550969d1aab0c4179e44`，与 GitHub 发布附件一致。两份库的 SHA-256 均与源码 tools/build-offline-native.py 预期值一致。仅静态检查，未安装或运行游戏。

| APK 内部路径 | 字节 | Qb 导出名 |
| --- | ---: | ---: |
| lib/arm64-v8a/libmadomagi_native.so | 30,519,776 | 6,891 |
| lib/armeabi-v7a/libmadomagi_native.so | 23,323,012 | 6,891 |

## 攻击回蓝

两种 ABI 的下列静态值一致。运算顺序按 ARM64 的 QbUnit 方法核对。数值沿用引擎内部单位。

| 项目 | 观察结果 |
| --- | --- |
| DiscBonusMpTable | 按索引 0 到 7 为 0、0、0、0、0、0、70、20 |
| OrderBonusMpTable | 1、1.5、2 |
| MP_BONUS_1ST_ACCELE | 30 |
| MP_BONUS_ACCELE_COMBO | 0，不能据此排除其他位置的连击奖励 |
| QUEST_ATTACK_MP_GAIN_RATE、QUEST_ATTACKED_MP_GAIN_RATE | 1.0、40，受击时如何使用仍待核对 |

1. getAttackGainMp 在 getEntryId(false) 为负数时返回 0。其余情况下，基础表值先乘外部浮点参数，再乘序号倍率，序号上限为 2。随后按两个条件分别加上 30 和 0。结果取最接近整数，恰好半数时远离零。以索引 6、外部参数 1、无加成为例，前三个序号对应 70、105、140。这是函数输入示例。
2. adjustAddedMp 按奖励类型 1 或 2 选择一个角色倍率，其他类型跳过这一步。另有常规修正和当前 MP 达到 1000 时才计入的额外修正，均以千分值换算，两项修正相加，最后向下取整。getRateGainMpForJson 将对应浮点倍率乘 1000 后向零截断。
3. addMp 将增量与当前值相加，限制在 0 到该角色 getMpMax() 的范围。此处 1000 是上一步的分段阈值。

各方法的调用条件、盘种编号与配置名的完整对应、额外奖励和受击路径尚未通过实战验证。上面分列的方法不能无条件串联。未改动正式游戏或测试页的数值计算。

## 伤害

两种 ABI 的 UNIT_DAMAGE_ATTACK_RATE、UNIT_DAMAGE_DEFENCE_RATE、UNIT_DAMAGE_RANDOM_RATE 和 UNIT_DAMAGE_MIN 分别约为 1、0.3333、0.05、500。仅凭常量无法确定防御扣减顺序、随机分布或最低伤害适用条件。calcDamageByPower 和 applyDamages 在两端均有导出。安卓还可见 applyDamageCore、applyPercentageDamageArt 和 getDamageWithBarrierApplied。某一端没有导出同名函数，不能据此认定缺少玩法。

## ARM64 对照

按动态符号表内已定义的 GLOBAL 和 WEAK 名称去重，筛选还原后以 Qb 开头的项。去掉 Mach-O 首个下划线后有 3,849 个原始名一致。另按可读签名将 std::__ndk1:: 与 std::__1:: 统一，国服 4,248 条中有 4,045 条能匹配。按签名去重后，安卓 5,787 项，国服 3,706 项，共有 3,513 项。签名匹配不证明二进制兼容或行为一致。

| 国服分组 | 国服条目 | 安卓有对应签名 |
| --- | ---: | ---: |
| 场景与流程 | 172 | 169 |
| 输入与结果传输 | 257 | 235 |
| 战局与单位 | 335 | 321 |
| 指令盘与行动队列 | 117 | 111 |
| 目标与攻击 | 73 | 71 |
| 技能与效果调度 | 200 | 190 |
| 增益与减益 | 73 | 70 |
| 异常与附加效果 | 160 | 158 |
| 回复与生存 | 89 | 79 |
| 其他技能行为 | 222 | 198 |
| 决策与自动操作 | 37 | 37 |
| 演出序列 | 274 | 268 |
| 场景表现与特效 | 579 | 570 |
| 教学与剧情 | 80 | 80 |
| 界面与触控 | 678 | 666 |
| 战中保存与恢复 | 434 | 385 |
| 定义与通用工具 | 333 | 329 |
| 测试相关 | 135 | 108 |

## 本地复核

Python 3.11+、GNU readelf 和 c++filt。脚本只核验摘要与符号对照，数值和取整为单独的静态分析结果。仓库不含 APK、原生库或国服导出清单。

```sh
python3 original/check_android_qb.py /path/to/client.apk /path/to/01-symbols.csv
```

另见[入场面板及结算](battle-numbers.md)。
