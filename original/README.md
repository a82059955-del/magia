# Magia iOS 源码与测试索引

当前版本为 [0.9.16（44）Lite](README-0916.md)。先读 [根目录说明](../README.md)、[Codex 交接](../HANDOFF.md) 和 [后续验收项](ROADMAP.md)。原生宿主与网页注入脚本在 [ios](ios/)，音频构建在 [audio](audio/)。同级的测试脚本多数需要已解包的 Lite 网页目录。

| 版本 | 主要记录 |
| --- | --- |
| [38](README-0910.md) · [39](README-0911.md) | 安卓页面对照、养成、出击准备 |
| [40](README-0912.md) · [41](README-0913.md) | 支援、五人编队、剧情及异常恢复 |
| [42](README-0914.md) · [43](README-0915.md) | 原声请求反馈、AAC 缓存 |
| [44](README-0916.md) | 战斗资源包、样本验证、打包与回归命令 |

## 历史实验记录

以下保留早期桌面测试和 0.6–0.7 的复现资料。当前 Lite 已使用 WKWebView，复测 Build 44 请按上表进入对应记录。

### 早期桌面复测

从仓库根目录运行。准备 Python 3.11+、Node 20+、curl 和 Playwright Chromium。只使用可信的 APK 与源码包，测试会执行其中的脚本。在 upload 目录放入 1.8.5 APK、同版 current-source 和 verified.json 所列的第 1–4、10、11、16–18 项。第 16 和 18 项保留原始导入包。其余九包可放在 bases 或通过下列脚本获取，首次下载约 12 GB。

```sh
python -m pip install playwright
python -m playwright install chromium
python original/fetch.py
python original/check.py
python original/media.py
python original/probe.py
```

下载脚本核对已存在的包，如果上游 latest 更新后哈希不匹配会停止。check.py 逐个验证全部 18 份外层 ZIP。media.py 在本地生成 media-index.json，保留同名资源的多个路径。media-report.json 按剧情字段分别去重，音效在 APK 的 ACB 中查找名称。名称匹配不能证明解码或播放成功。

### 已验证的范围

probe.py 在回环地址提供资源，按发布顺序覆盖补丁，从源码恢复缺少的横幅。浏览器阻止外部请求。session.cjs 通过原项目 session.dispatch 处理页面与好友搜索，使用内存中的 progress 测试档，退出即丢弃。bridge.js 处理无待领取奖励回调、原生图片请求和静态背景。测试分别打开四个地址，检查页面文字、接口和请求错误，在本地生成截图。主页止于条款确认，脚本不会代为同意。

probe-report.json 记录一次测试，异步图片数量会变化。未验证连续导航、战斗、抽卡操作、存档持久化、Live2D、动态场景和音视频播放。正式接入 iOS 时需保留 WebKit 原有消息处理器，替换测试用的 window.webkit 模拟对象，并将离线会话移入设备端。

### 0.6.0 iOS 测试版

ios 目录新增独立的 iPhone 测试程序，根目录的 0.5 不变。手机端使用包内只读资源、仅监听 127.0.0.1 的静态文件服务及 WebView 内的原项目会话，无需电脑提供接口。主页上方的“页面测试”可以切换四个首屏，每次切换会重新载入测试档。此次没有接入真实存档，也没有包含完整影音、战斗、动态场景与模型。

复用上文中的资源和 Python 环境，在仓库根目录执行以下命令。准备脚本会启动临时服务，让 Chromium 加载各首屏以收集用到的资源。构建结果位于 original/ios/build。macOS 使用 Xcode 的 iPhoneOS SDK，Linux 交叉编译需要将 ZIG 指向 Zig 0.14.1 安装目录内的 zig 可执行文件。

```sh
python original/check.py
python original/prepare.py
bash original/ios/ios.sh
```

本次使用 Linux 交叉编译。另将 server.c 用 gcc -D_GNU_SOURCE -DHOST_TEST -pthread 编译后，以应用内 www 路径为参数运行，使用 python original/smoke.py 加服务输出的本机地址测试了触屏导航。未在真实 iOS 设备验证。使用原来的 Bundle ID，安装前请留存原版本。

### 0.6.1 启动修复测试

本版取代上面的 Linux 交叉编译步骤。使用 macOS 和 Xcode 的 iPhoneOS SDK 运行 bash original/ios/ios.sh。准备资源时仍在仓库根目录执行 python original/prepare.py。供 0.5 与 0.6 共用的 Apple SDK 主程序在检测到 www/magica/index.html 时先显示本地启动页，收到用户点击后才开启仅限回环地址的静态文件服务。Web 内容进程终止时回到启动页，避免反复自动加载。尚无设备崩溃日志，闪退原因待真机确认。

本次发布的主程序来自 main 提交 8130289b2c58150dbe102865c5b6b6d0512c1c0a 的 Actions 运行 51143485108。CI 默认产物是书籍版。最终 0.6.1 测试包使用其中的 Apple SDK 主程序和 original-client 的资源、启动页及 Info.plist 重新打包。

### 0.6.2 序章返回修复

先前测试停在条款弹窗。进入下一步后原版界面会切换到黑色背景，发送 game:261 播放 103401-1_iTr7I，并等待 nativeCallback。现在从第 1 包提取 148 条序章文本，第 7 包读取 12 张剧情背景和静态背景，第 10 包补齐点击效果和序章入口图片。读完或主动跳过后调用原有回调，回到 MyPage。未收录的剧情会显示说明和返回按钮。仍使用临时存档，暂未实现语音、动画演出和历史地图操作。

本版沿用 0.6.1 的 Apple SDK 主程序。将包内 www 作为 server.c 测试服务根目录，执行 python original/prologue_test.py http://127.0.0.1:端口 wk read 验证 WebKit 读完返回，使用 cr skip 验证 Chromium 跳过返回。只测试隔离的临时数据，禁止外网请求。模拟条款弹窗之后的流程，正式应用保留用户手动确认。

### 0.6.3 主页角色

保留 0.6.1 Apple SDK 主程序。原版主页的 game:311 指令启动编号 1014 的模型，在原有触摸区域绘制。通过顶部菜单切换这个角色的 11 个模型。资源来自第 8 包，静态回退图来自第 5 包。沿用仓库 Vendor 的渲染库。仅替换主页展示，未修改角色卡或游戏属性，尚未接入语音。

完成或跳过本版序章后，在本机回环地址使用两个持久 Cookie 记录序章标记与显示服装，以便下一次端口改变仍可读取。不会写入条款同意状态。清理应用数据可能重置记录。完整游戏存档仍是临时的。

复测时运行两个只读测试服务指向同一份包内 www，分别使用不同的本机端口。执行 python original/home_test.py http://127.0.0.1:第一个端口 wk skip http://127.0.0.1:第二个端口，替换端口并使用 cr 代替 wk 可测试 Chromium 的全部模型。WebKit 测试默认、切换和恢复。使用临时浏览器环境和本地测试数据。

### 0.6.4 看板角色与本机存档

Apple SDK 主程序来自 main 42187e925ee6557c8ddcd65e4e82e08300bedd85，Actions 51148536473。从原项目 progress 初始档提取 65 名角色，打包 385 个模型，排除 8 个缺贴图的组合。第 1 包提供 1067 条触摸台词。按服装匹配台词，必要时使用同角色的默认台词。未接入 HCA 音频。

离线菜单可选角色、换装、手动备份和恢复。换人调用 gameUser/changeLeader，保存后重载。服装与序章为独立偏好。游戏档按存档头变化写入 Application Support，自动档和手动备份各一份。恢复需再次确认。卸载应用会删除两份存档，早期临时进度无法迁移。

在隔离环境执行 python original/roster_test.py http://127.0.0.1:端口 wk 或 cr 测试换人、触摸、服装、重载和还原备份。WebKit 使用模拟消息，Chromium 使用 IndexedDB。iPhone 使用 Saves.h，尚待真机验证。打包时核对每个模型的资源引用，未逐个验证渲染。

### 0.7.0 · 独立图鉴

启动页可选游戏或图鉴。游戏沿用原存档和 65 个主页角色。离线菜单进入图鉴前先保存游戏。图鉴通过独立的 collection 槽记录收藏、角色和服装，单独浏览，不会发放游戏卡牌。按名称或编号搜索，部分角色仅有日文原名。其他模型按编号列出，未确认身份。

图鉴内置 550 个模型，可从「资源包」下载或导入 915,609,476 字节的 cn_base_05.zip。安装时校验 SHA-256，模型按需读取。保持应用在前台，暂停续传取决于系统是否提供恢复数据。扩展模型需要 WebKit 的 deflate-raw 支持。移除仅清理扩展包和断点。

见 [清单](collection/characters.csv) 和 [统计](collection/INVENTORY.md)。在仓库根目录运行 python original/check.py 后用 original/prepare.py 生成页面及索引。运行 python original/collection/verify.py original/ios/build/Payload/Magia.app/www/magica 校验所有文件偏移。在 HOST_TEST 服务器下用 python original/collection/test.py http://127.0.0.1:端口 测试模拟桥接。用 Apple SDK 运行 original/ios/ios.sh 生成未签名包。根目录的工作流只提供原生宿主，完整包还需要原始资源构建。请勿将原始素材、存档或安装包提交到源码分支。
