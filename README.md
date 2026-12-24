# Magia · iOS 离线移植

**第一阶段 · [Build 47 档案测试和组装说明](original/release/README.md)**　新增独立档案、三种预设、迁移工具和回归测试。Lab 使用单独标识，仍待真机验证。下表保留上一版审计基线。

对照 [安卓离线版 v1.8.5](https://github.com/HiiragiNemu/ProgettoMagius-1/releases/tag/v1.8.5)。本次核验的是 **0.9.16 Build 46 预览包**。可在启动器选择「序章测试」，用内置三场教学配置模拟操作。普通关卡仍停在出击准备，尚不能完成实战。

[功能差距与验证结果](docs/android-v185-parity.md) · [开发计划](original/ROADMAP.md) · [逐文件清单](docs/audit/build46.json) · [构建交接](HANDOFF.md)

| 范围 | 当前可核对 | 下一步 |
|---|---|---|
| 战斗 | 序章模拟、9,233 条配置、隔离存档与结果测试 | 实际触控、数值、敌方行动和胜败结算 |
| 剧情 | 索引 10,355 项，原包另有 113 个未收录键 | 优先修复 Scene 0 的两个关卡 |
| 资源 | 安卓 18 包均核对摘要，iOS 管理器列出 8 包 | 核对内置资源、升级、语音覆盖与影片播放 |
| 构建 | [播放器](.github/workflows/magia-player.yml)和[历史 Build 44](original/README-0916.md)有记录 | 补齐 Build 46 组装和跨标识存档迁移 |

预览包标识为 `local.kamihama.notebook.preview45`，与旧正式包不同。保留旧安装和存档备份。这里没有随附安装包或游戏资源。

源码见 [iOS 宿主](original/ios)、[音频](original/audio) 和 [测试](original)。[旧阅读器与备份快照](https://github.com/a82059955-del/magia/tree/2bd8742d16b0c2f8b9595fa3bdd69ee5b1831e06)可从历史提交恢复。
