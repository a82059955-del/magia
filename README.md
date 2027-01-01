# Magia 国服 iOS 离线适配

当前开发分支为 **fix/hca-acf**。先按 [V71.9 统一验证顺序](tools/V719.md) 检查单人讨伐任务、丽的剧情模型和卡池原图。再按 [V71.8 选关台词核对与图集复测](tools/V718.md) 复测 1164、1075 和 1122，再按 [V71.7 验证顺序](tools/V717.md) 测 1191、1159、1199 的动画、回顾、选关和限时任务，再接着测 [连续切换与结算](tools/V716.md)、[其他活动](tools/V715.md)、[存档、终章及稳定性](tools/V714.md)。另见 [安卓现有限制](tools/V714-upstream.md)、[168 期活动核对表](tools/V714-events.md) 和 [单人讨伐逐期表](tools/V713.md)。

沿用 [V67 斜向 Blast 动作、图标与动态粒子](tools/V67.md)、[V66 战斗数值、斜向 Blast、自动技能与回放](tools/V66.md)、[V65 回合末回复音效与战斗镜头时序](tools/V65.md)、[V64 音频诊断、镜界排名与镜界任务](tools/V64.md)、[V63 战斗动画指令与 Magia、Doppel 影片播放](tools/V63.md)、[V62.1 战斗粒子特效和镜层结算跳过](tools/V62.md)、[V61 胜利演出跳过与战斗中文](tools/V61.md)、[V60 镜层战斗回放](tools/V60.md)、[V58–59 Scene 0 与镜层战斗](tools/V59.md)、[V57 手机校验](tools/V57.md) 和 [V51 精简 IPA 与增量资源包](tools/V51.md)。默认构建使用 15 包基准，支持完整包对照构建。待 macOS 正式编译和真机验收。

- [早期构建环境和输入说明](HANDOFF.md)

- [国服 iOS 适配代码](original/cn-offline)
- [打包脚本](tools/build_cn_offline.sh)
- [资源比对工具](tools/audit_cn_v31.py)
- [旧播放器和 Build 46/47 历史快照](https://github.com/a82059955-del/magia/tree/3a566ec24b651bd856e78578da201dc9184b5863)

原客户端、资源包和打包机的离线网页输入仍需分别准备。请勿用旧版预览播放器代替国服宿主。
