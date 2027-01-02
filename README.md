# Magia 国服 iOS 离线适配

当前开发分支为 **fix/hca-acf**。验证进度统一维护在 [真机验证总表](tools/verification.md)。先看[本轮路线](tools/verification.md#本轮路线)和[已验证项目](tools/verification.md#已验证)。查活动可直接看[安卓未接通的活动](tools/verification.md#不用测出击的活动)、[16 期单人讨伐](tools/verification.md#单人讨伐)及[168 期普通活动索引](tools/verification.md#普通活动索引)。

开发资料包括 [V71 技术记录](tools/V71-notes.md)、[文字来源与缺译清单](docs/cn-locale7113.md)、[140 组有偿卡池数据](tools/V71121-paid.md) 和 [安卓限制与适配记录](tools/V714-upstream.md)。

沿用 [V67 斜向 Blast 动作、图标与动态粒子](tools/V67.md)、[V66 战斗数值、斜向 Blast、自动技能与回放](tools/V66.md)、[V65 回合末回复音效与战斗镜头时序](tools/V65.md)、[V64 音频诊断、镜界排名与镜界任务](tools/V64.md)、[V63 战斗动画指令与 Magia、Doppel 影片播放](tools/V63.md)、[V62.1 战斗粒子特效和镜层结算跳过](tools/V62.md)、[V61 胜利演出跳过与战斗中文](tools/V61.md)、[V60 镜层战斗回放](tools/V60.md)、[V58–59 Scene 0 与镜层战斗](tools/V59.md)、[V57 手机校验](tools/V57.md) 和 [V51 精简 IPA 与增量资源包](tools/V51.md)。默认构建使用 15 包基准，支持完整包对照构建。待 macOS 正式编译和真机验收。

- [早期构建环境和输入说明](HANDOFF.md)

- [国服 iOS 适配代码](original/cn-offline)
- [打包脚本](tools/build_cn_offline.sh)
- [资源比对工具](tools/audit_cn_v31.py)
- [旧播放器和 Build 46/47 历史快照](https://github.com/a82059955-del/magia/tree/3a566ec24b651bd856e78578da201dc9184b5863)

原客户端、资源包和打包机的离线网页输入仍需分别准备。请勿用旧版预览播放器代替国服宿主。
