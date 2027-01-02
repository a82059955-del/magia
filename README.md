# Magia 国服 iOS 离线适配

当前开发分支为 **fix/hca-acf**。先看 [V71.18 真机验证路线与已划去项目](tools/V7118.md)、[仍缺的原生资源与连携排查](tools/V7118.md#仍未解决或受原包限制) 和 [文字来源与缺译清单](docs/cn-locale7113.md)。保留 [V71.12.2 真机验证总表](tools/V71121.md) 和 [140 组有偿卡池对照](tools/V71121-paid.md)。1122 首战续关已走通，1061 第二区域只可预览。已确认的抽卡演出与跳过免测。另见 [安卓现有限制](tools/V714-upstream.md)、[168 期活动核对表](tools/V714-events.md) 和 [单人讨伐逐期表](tools/V713.md)。

沿用 [V67 斜向 Blast 动作、图标与动态粒子](tools/V67.md)、[V66 战斗数值、斜向 Blast、自动技能与回放](tools/V66.md)、[V65 回合末回复音效与战斗镜头时序](tools/V65.md)、[V64 音频诊断、镜界排名与镜界任务](tools/V64.md)、[V63 战斗动画指令与 Magia、Doppel 影片播放](tools/V63.md)、[V62.1 战斗粒子特效和镜层结算跳过](tools/V62.md)、[V61 胜利演出跳过与战斗中文](tools/V61.md)、[V60 镜层战斗回放](tools/V60.md)、[V58–59 Scene 0 与镜层战斗](tools/V59.md)、[V57 手机校验](tools/V57.md) 和 [V51 精简 IPA 与增量资源包](tools/V51.md)。默认构建使用 15 包基准，支持完整包对照构建。待 macOS 正式编译和真机验收。

- [早期构建环境和输入说明](HANDOFF.md)

- [国服 iOS 适配代码](original/cn-offline)
- [打包脚本](tools/build_cn_offline.sh)
- [资源比对工具](tools/audit_cn_v31.py)
- [旧播放器和 Build 46/47 历史快照](https://github.com/a82059955-del/magia/tree/3a566ec24b651bd856e78578da201dc9184b5863)

原客户端、资源包和打包机的离线网页输入仍需分别准备。请勿用旧版预览播放器代替国服宿主。
