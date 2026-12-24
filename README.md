# Magia · iOS 离线移植

**0.9.16 Lite · Build 44**　|　iOS 16+ · ARM64　|　2026-12-24

[开发分支](https://github.com/a82059955-del/magia/tree/ios-0.9.1-resources) · [Codex 交接](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/HANDOFF.md) · [开发计划](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/original/ROADMAP.md) · [Build 44 验证记录](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/original/README-0916.md)

Magia 以 [ProgettoMagius-1](https://github.com/HiiragiNemu/ProgettoMagius-1) 安卓离线版 1.8.5 为行为参照，目标是在 iPhone 上保留原有页面操作、资源下载和本地存档流程。当前用 WKWebView 运行离线页面，由 iOS 宿主管理存档、资源包和音频。

> **目前能准备出击、撤销准备、检查战斗资源，还不能进行可操作战斗。** 普通关卡停在准备界面，查看资源不会消耗 AP。想试用主页、图鉴或剧情，可以先不下载战斗包。

## 先选对分支

你正在浏览 **main**，这里保留 0.5.0 旧原型。请在 Codex 中选择 **`ios-0.9.1-resources`** 作为任务分支。以下是首次克隆命令。

```sh
git clone --branch ios-0.9.1-resources https://github.com/a82059955-del/magia.git
cd magia
git status -sb
```

已有工作区请先检查未提交的改动。开发代码在 [original/ios](https://github.com/a82059955-del/magia/tree/ios-0.9.1-resources/original/ios) 和 [original/audio](https://github.com/a82059955-del/magia/tree/ios-0.9.1-resources/original/audio)。旧版根目录的 `Main.m`、`ios.sh` 和 `ios.yml` 属于 0.5.0 原型。

## 现在可以做什么

| 范围 | 已实现或已验证 | 仍需验证 |
| --- | --- | --- |
| 主页与图鉴 | 看板切换、双人模型清理、列表筛选与返回位置、部分缺图处理 | 多设备布局、长时间切换、全量资源覆盖 |
| 存档与编队 | 本地保存与备份、五人编队、支援偏好、装备冲突检查 | 旧档覆盖升级、容量不足、写入中断 |
| 剧情 | 阅读、回顾、纯剧情关样本、Scene 0 中断恢复与脚本预检 | 两个 Scene 0 关卡缺脚本，影片播放未完成 |
| 语音 | 包 12、13 安装后扫描，可解码的明文 HCA 转为 AAC/M4A，支持暂停、续转与按需播放 | 受保护或不支持的条目会跳过，整包可播比例和实机出声待测 |
| 战斗 | 出击准备、撤销、已入场旧记录的受限处理、模型与特效索引检查 | 选盘、行动、动画、AI、胜败、结算和战斗中断恢复 |

以上结果来自独立存档、脚本、浏览器模拟和部分真实资源测试。真机验收单独记录。详见 [编队与剧情](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/original/README-0912.md)、[恢复](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/original/README-0913.md)、[播放反馈](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/original/README-0914.md) 和 [AAC](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/original/README-0915.md)。

## 试用与升级

使用已有的 `Magia-0.9.16-44-Lite.ipa` 自签安装。覆盖前在「存档管理」备份，沿用原签名账号和应用标识 `local.kamihama.notebook`。官方国服 IPA 与 Magia Lite 是两个不同的应用，不能互作构建底包。

在「资源管理」按需下载或导入，下载和校验期间保持前台。语音转换会保留原 ZIP 并额外占用缓存空间。

| 编号 | 内容 | 可以验证的范围 |
| --- | --- | --- |
| 6 | `cn_base_03.zip`，约 1.42 GB | 首关固定样本的模型、图集和动作引用 |
| 9 | `cn_base_06.zip`，约 1.14 GB | 126 组特效文件名配对 |
| 12、13 | 语音 | 查看已转和跳过数量，在看板或剧情回顾核对具体台词 |

## 构建与测试

**仅克隆仓库无法生成完整 Build 44 IPA。** [播放器工作流](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/.github/workflows/magia-player.yml) 只生成 `build/Magia`。组装还需要未修改的 Build 43 Lite、macOS、Xcode 和 Python 3.11+。已有 Build 44 可直接解包做网页回归。两条路径及校验值见 [交接文档](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/HANDOFF.md#build-44)。

Build 44 记录了 23 个 Node 脚本通过、实包抽查、横屏界面和 ARM64 布局检查。原生音频测试只回读了合成静音样本。完整命令见 [Build 44 复测步骤](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/original/README-0916.md)。

## 下一步

优先完成**隔离的序章第一场交互验证**。从准备界面进入测试场景，按预设发牌选择和取消指令，支持退出重试，全程不改正式存档。再验证多波、Boss 多格占位、战斗演出和正式关卡结算。

[国服序章分析](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/docs/prologue-cn.md) 记录了三份配置、四个波次和 203 条教学指令。这部分属于包外实验，尚未随 Build 44 发布。后续工作及验收条件见 [路线图](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/original/ROADMAP.md)。

[历史 0.5.0 说明](https://github.com/a82059955-del/magia/blob/692c273e9d9fca3df1b8eaa60f7b09bf5ddc2c7c/README.md#神滨手记-050) · [Build 44 源码基线](https://github.com/a82059955-del/magia/tree/a9f3b61e5dd9f0f6e15d44b25550bf2596b65507)
