# Build 46 预览包交接

从[当前对照](docs/android-v185-parity.md)和[开发计划](original/ROADMAP.md)开始。预览包与 Build 44 的应用标识不同。运行 original/preview46_test.cjs 时传入解包后的 www/magica。原 prologue_page_test.cjs 仍用于仓库内合成页面。

根目录的 0.5 阅读器、资源分片、配套工作流和 0.6.4 备份清单已移至 [Git 历史](https://github.com/a82059955-del/magia/tree/2bd8742d16b0c2f8b9595fa3bdd69ee5b1831e06)。保留 original/ios 下的宿主、server.c、Saves.h 和根目录 Vendor。以下为历史记录，版本、分支和路径以本节与首页为准。

## Codex 交接 · Magia iOS

更新于 2026-12-24。分支 `ios-0.9.1-resources`。最近交付 **0.9.16（44）Lite**，记录提交 [a9f3b61](https://github.com/a82059955-del/magia/commit/a9f3b61e5dd9f0f6e15d44b25550bf2596b65507)。这次文档更新没有发新包。

## 从这里开始

1. 运行 `git status -sb` 和 `git log -1 --oneline`。若当前为 main，先保留工作区改动，再切换到开发分支。项目入口见 [README](README.md)。
2. 阅读[安卓功能差异](docs/android-v185-parity.md)、[战斗结构](docs/qb-battle-map.md)和[验收清单](original/ROADMAP.md)。序章执行器和输入模型已存在，下一步核对预设盘与实际点击、拖动和技能操作。
3. 核对手头输入。公开仓库不附 App Store IPA、Lite 底包、私人存档、账号凭据或原始报告。过去对话中的文件路径不会自动出现在新工作区。缺输入时在测试记录标明跳过了哪一步。
4. 使用独立测试存档。常规准备、资源查看和原型退出均不得调用真实入场或结果提交接口。保留应用标识、资源位置、已有存档格式及恢复路径。

## Build 44 之后的开发记录

| 提交 | 内容 |
|---|---|
| [15d0d87](https://github.com/a82059955-del/magia/commit/15d0d87) | 序章执行器、独立测试页、18 项资源清单校验 |
| [b243d74](https://github.com/a82059955-del/magia/commit/b243d74) | 教学输入限制、退场与复归、初始血量显示 |
| [ba03ea3](https://github.com/a82059955-del/magia/commit/ba03ea3) | 独立存档下的入场、续关和结算接口测试 |
| [e8045b6](https://github.com/a82059955-del/magia/commit/e8045b6) | 安卓版本差异清单与复核脚本 |
| [e05700a](https://github.com/a82059955-del/magia/commit/e05700a) | 战斗输入解析、技能引用和多格敌人计数 |

从仓库根目录复跑合成样本，无需原包。

```sh
node original/prologue_runner_test.cjs
node original/prologue_page_test.cjs
node original/battle_input_test.cjs
python3 original/check_v185.py
```

最后一项不传资源目录时只核对宿主配置。真实输入的复跑方式见[序章说明](original/PROLOGUE-TEST.md)和[关卡验证](docs/qb-battle-map.md)。[329 个顶层名称的分组统计](docs/qb-types.md)用于定位职责。完整导出表与原包保留在仓库外。

## 代码导航

| 入口 | 作用 |
| --- | --- |
| [Main.m](original/ios/Main.m)、[Packs.h](original/ios/Packs.h)、[Saves.h](original/ios/Saves.h) | iOS 宿主及资源、存档桥接 |
| [quest101.js](original/ios/quest101.js)、[build_quest.py](original/ios/build_quest.py) | 解析 `game:271,` 后的请求，检查准备记录，组装网页入口 |
| [recovery103.js](original/ios/recovery103.js) | 区分普通已入场记录与 Scene 0 恢复 |
| [battle106.js](original/ios/battle106.js)、[build_battle106.py](original/ios/build_battle106.py) | ZIP 局部读取、样本检查、资源页和出击入口的增量修改 |
| [SDKPlayer.h](original/audio/SDKPlayer.h)、[voice.js](original/ios/voice.js) | 原生音频（CRI ADX LE 直读 HCA）与播放请求 |
| [quest101_test.cjs](original/quest101_test.cjs)、[questpacks106_test.cjs](original/questpacks106_test.cjs) | 独立存档和资源入口回归 |
| [battle106_test.cjs](original/battle106_test.cjs)、[packui106_test.py](original/packui106_test.py) | 真实资源 ZIP 和模拟界面回归 |

安卓参照为 1.8.5 b1713001087，current-source 快照 `75f7c800`。编队页从 `DeckFormationUtil.startQuest` 发出 `game:271`。当前 iOS 的 `command` 解析请求后进入 `present`，核对 `request.questId` 与准备记录的 `userQuestBattleResultId`。不能把这里的请求 ID 当作关卡编号。

安卓离线侧的 `battle.js` 和 `session.js` 提供入场数据、恢复和结果校验。原生入口依赖安卓进程内的 `libmadomagi_native.so`。当前没有可链接的 iOS 场景实现。现有宿主使用 `magiaVoice`、`magiaPacks`、`magiaSaves`。新增运行模块前先查现有接口，避免重复注册消息处理器。

**回归参照**　主线 `1011011`、队伍 11 的独立测试中，`native/get` 产生四名队员和两波敌人，AP 119 → 114。退出已入场记录后仍为 114，没有通关和发奖。这个值仅适用于该测试档。正式应用仍停在准备阶段。[详细记录](original/README-0913.md)

## Build 44

### 路径 A · 已有 Build 44，先跑网页回归

从仓库根目录执行。使用 Node 22+、Python 3.11+、unzip。下列校验值对应原始交付文件，重新签名会改变摘要。用临时目录避免旧文件混入。

```sh
set -eu
ipa=Magia-0.9.16-44-Lite.ipa
echo "4241de903c48149b39a787e4660545310e7b2a567dd918d3af02eabb570871f0  $ipa" | shasum -a 256 -c -
python3 original/ios/cross/check_layout.py "$ipa"
qa=$(mktemp -d)
unzip -q "$ipa" -d "$qa"
web="$qa/Payload/Magia.app/www/magica"
node original/quest101_test.cjs "$web"
node original/questpacks106_test.cjs "$web"
```

有第 6、9 包时，把原 ZIP 按原名放在本地 `packs/`。在同一终端运行以下命令。界面回归需要 Python Playwright 和 Chromium，可用 `CHROME` 指定浏览器可执行文件。

```sh
node original/battle106_test.cjs "$web" packs
python3 original/packui106_test.py "$web" packs
```

### 路径 B · 从 Build 43 组装 Build 44

需要 macOS、Xcode 的 iPhoneOS SDK、Python 3.11+、zip、可下载固定版本 FFmpeg 的网络，以及原始 Build 43 Lite。脚本会核对底包摘要和原生程序布局。

```sh
set -eu
base=Magia-0.9.15-43-Lite.ipa
echo "6e893210edad37d8c3b35f2a5bc55c260a8186ef63ad632eaa6f1d12fbea3d0f  $base" | shasum -a 256 -c -
bash original/audio/build.sh   # 需要 CRI ADX LE 2.31.01 SDK（ADX_LE_ZIP）或 MAGIA_ADX_TEST
mkdir -p build && cp original/ios/build/Payload/Magia.app/Magia build/Magia
python3 original/ios/build_battle106.py "$base" build/Magia Magia-0.9.16-44-Lite.ipa
python3 original/ios/cross/check_layout.py Magia-0.9.16-44-Lite.ipa
```

重新构建的文件可能因工具链、签名和时间戳产生不同摘要。请按 [Build 44 的完整测试清单](original/README-0916.md) 检查产物，并记录新摘要。后续打包要确认改动进入最终的 `www/magica`。现有脚本逐版更新已有文件，仅编辑早期 JS 源文件可能不会进入新包。

## 交付约定

- 合并相关功能后统一测试。报告分别列出模拟数据、真实配置、打包后脚本、iPhone 真机结果和未覆盖项。
- 提交前检查暂存区，不提交用户账号、下载凭证、私有链接、完整游戏包或存档。资源检查只需记录编号、路径和验证结果。
- 构建记录写清版本、底包、原生与网页提交、命令和 SHA-256。源码提交、Actions 的原生程序和可安装 IPA 分别记录。
- [旧版 0.8.8 交接](https://github.com/a82059955-del/magia/blob/a9f3b61e5dd9f0f6e15d44b25550bf2596b65507/HANDOFF.md) 只用于历史追溯。
