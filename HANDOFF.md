# Magia iOS 交接记录

更新于 2026-12-23，日本时间。当前可安装测试版为 **0.8.8（22）**，对应 [ios-0.8 源码快照](https://github.com/a82059955-del/magia/tree/8862b80e829bce14374fef1bf84a758ead5fe8cc)。从仓库根目录运行 `git switch ios-0.8` 进入开发分支。根目录的 0.5.0 原型和 main 默认打包流程不能复现这份 IPA。

## 接手后先看这里

目标是把用户提供的安卓离线版移植到 iPhone，保留原界面、交互、存档和游戏内资源下载。用户使用 SideStore。最近的优先项是**原声播放**，暂缓其他模块。用户只接受游戏数据包内对应台词的原声，不使用合成语音或替代录音。

**0.8.8 真机未能播放已测角色语音。** 下一次验收需记录所用版本、角色与服装、语音编号、对应字幕、播放器返回值，以及实际听到的内容。看板和剧情分别验证。编号命中、完整性校验、SDK 链接、模拟回调、BGM 有声都不足以认定角色语音已通。

先确定是否有可用于这些原始资源的授权播放接口或兼容的官方资源。手头的公开源码缺少原版底层播放器实现。不要要求用户反复下载同一包，或仅为更换报错文案反复安装约 507 MiB 的 IPA。用户希望合并实质性改动后再真机测试，控制等待时间和点数消耗。

## 已经复现的故障

1. 0.8.8 真机首页进入「离线菜单 → 互动设置」。用户截图显示两包已安装，当前角色索引 43/43，`vo_char_1002_00_33` 显示「未识别文件格式」。滑块、台词列表、翻页按钮均已显示。0.8.7 的另一条记录是 `vo_char_1002_00_37`，不要混用。
2. 从发布的 `cn_voice_01.zip` 按范围读取目录和目标条目 `madomagi/resource/sound_native/voice/vo_char_1002_00_33_hca.hca`。只核对了该条目。长度 91,488 字节，CRC 通过。用本项目 [VoiceZip.h](original/audio/VoiceZip.h) 在主机读取，与 Python zipfile 的结果逐字节一致。
3. FFprobe 识别为 HCA，44.1 kHz，单声道，约 10.40 秒。该样本有保护标记。0.8.8 在原生文件格式检查处返回 `unknownFormat`，还没调用 CRI 播放器。因此错误文案不能证明文件损坏。修正格式识别也不能据此认定能播放。不要把单条结果外推到全部语音。
4. 目前原生端只接受明确识别为未受保护的普通 HCA。官方 ADX LE 2.31.01 已通过独立样例测试和 iOS ARM64 链接。未验证受保护的游戏原声可播放。尚无已验证可直接复用的原版 iOS 音频模块。

## 安卓 1.8.5 调用路径

已核对 [1.8.5 发布页](https://github.com/HiiragiNemu/ProgettoMagius-1/releases/tag/v1.8.5) 对应的 APK 和 current-source 包。构建号 `1713001087`，源码提交 `75f7c80033e6f694accca044b593e9ed70fbe9d6`。

| 场景 | 原前端函数 | 命令 |
| --- | --- | --- |
| 看板点击，附带动作与语音 | storyMotionL2dVoice | 481 |
| 单独播放、停止 | startVoice、stopVoice | 120、121 |
| 看板进场、退出 | startL2d、endL2d | 311、312 |
| 普通、关卡、分支剧情 | startStory、startQuestStory、startBranchStory | 261、262、263 |

- APK 内 `assets/magia/offline/frontend/js/user/MyPage.js` 第 29、30、70 行可见语音编号构造、普通点击和特殊服装分流。源码包内对应 `offline/frontend-patches/login-story-transition/MyPage.js`。
- APK 内 `assets/magia/shared-localization/files/magica/js/_common/nativeCommand.js` 第 10 行的 sendCommand 加上 `game:` 前缀。安卓走 `androidCommand.jsCallback(a)`，iOS 分支保留 `webkit.messageHandlers.gameCommand.postMessage(a)`。第 32、36、78、94 行附近分别可查直接语音、剧情、看板进场和动作语音。
- APK 的 DEX 中可见 `jp.f4samurai.web.WebViewImpl$Javascript.jsCallback`。包内有 `libmadomagi_native.so`，源码包有 `magia-native/src/MagiaLegacy.cpp` 和图鉴语音分组逻辑。现有证据只能确认前端提交到原生桥，不能从此推断具体解码函数。保留 iOS 消息分支也不代表包含 iOS 播放实现。

## 本仓库代码入口

| 位置 | 职责 |
| --- | --- |
| [bridge.js](original/bridge.js)、[home.js](original/ios/home.js) | 接收原游戏命令，匹配当前看板、切换模型、取消旧请求 |
| [talk.js](original/interaction/talk.js)、[voice.js](original/ios/voice.js) | 字幕、表情、动作、语音编号、播放与停止、展示结果 |
| [Main.m](original/ios/Main.m)、[Packs.h](original/ios/Packs.h) | 注册 WKWebView 消息接口，管理应用内下载及文件校验 |
| [NativeVoice.h](original/audio/NativeVoice.h)、[VoiceZip.h](original/audio/VoiceZip.h) | 接收 magiaVoice 请求，按编号查找 ZIP/ZIP64 条目并校验，判断格式，调用普通 HCA 播放器 |
| [scenarios.py](original/ios/scenarios.py)、[story.js](original/ios/story.js) | 整理剧情和角色动作内的语音引用，播放剧情，回传选择。打包前端还要核对 bridge.js 中的实际副本 |
| [start.js](original/ios/start.js) | 离线菜单，互动设置仅在主页看板就绪时出现 |

两个按需下载包分别为键 12 的 `cn_voice_01.zip` 和键 13 的 `cn_voice_02_done.zip`。只读状态查询与原生播放是两个接口。主页不应取得任意文件读取权限。不要提交 SDK、原版资源、IPA 或用户存档。

## 版本和覆盖范围

- 0.8.4 接通看板问候、触摸、服装映射和停止。打包检查覆盖 385 个内置模型、65 个看板角色、7,082 条台词、7,079 条匹配记录。
- 0.8.5 接入 10,355 份剧情、515,492 条文本，支持回顾、自动播放及部分分支。并非全部演出或全部剧情入口都已真机验证。部分活动图片缺失。
- 0.8.6 接通原生语音包读取和 ADX LE。0.8.7 横屏双列菜单。0.8.8 修正互动面板横向溢出，增加台词翻页并拆分播放错误。
- 尚未完成完整语音、BGM 与音效覆盖、剧情演出、视频、战斗和抽卡演出。养成、编队、商店、任务及跨版本存档仍需逐流程验收。

## 重新构建与测试

1. 使用 `ios-0.8`。项目根目录的 `upload/`、`bases/` 供 [check.py](original/check.py) 查找本地输入。按脚本准备同版 APK、源码 ZIP 和 18 个资源包，同一匹配项只放一份。在仓库根目录运行 `python3 original/check.py` 和 `python3 original/prepare.py`。需要 Python、Node、Playwright 及对应浏览器。检查生成的 `original/ios/build/Payload/Magia.app/www/magica/master.bin`。
2. [scenarios.py](original/ios/scenarios.py) 另从仓库根目录下的 `scenario/cn_scenario_update.zip` 读取剧情，可指向同一份本地文件。按 [测试说明](original/audio/TESTS.md) 配置已获许可的 SDK 本地 ZIP 绝对路径 `ADX_LE_ZIP`。在装有 Xcode 的 Mac 上运行 `bash original/ios/ios.sh`。产物应位于 `original/ios/build/Magia-0.8.8-unsigned.ipa`。本轮使用已准备的资源和 Apple 编译宿主组装，尚未从空目录完整复建。
3. 回归入口包括 [菜单](original/ios/menu_test.py)、[互动布局](original/interaction/layout_test.py)、[语音桥](original/native_voice_test.py)、[剧情](original/story_test.py) 和 [ZIP](original/audio/zip_test.c)。菜单测试从 original/ios 运行，布局和语音桥脚本需传入本地服务地址并指定 CHROME。模拟测试覆盖 5 种横屏尺寸、连续点按、过期回调及退出停止。原生回复由测试模拟。ZIP 单元测试需另备匹配的测试夹具。
4. 真机通过 SideStore 覆盖安装。保留原应用标识和已有存档。主页点角色后打开「离线菜单 → 互动设置」查看底部结果。已安装资源先沿用。下一版先复测上述第 33 句，再测不同服装和至少一条剧情，记录是否确实听到正确台词。
