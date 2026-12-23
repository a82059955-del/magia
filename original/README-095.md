# iOS 0.9.5 Build 33 Lite · 第四阶段主页与菜单

从 0.9.4 Build 32 Lite 更新，复用原生可执行文件、应用标识和存档接口。包内新增 1201 个界面文件，不包含整套下载包。原版右上 MENU 控制主页显示。左下角「离线工具」保留存档、资源、看板、互动、音乐、图鉴和回到主页等功能，移除与主页重复的主线、扭蛋、角色列表快捷入口。

## 本轮核对

- 原版 MyPage 的信封打开公告，礼物另走 PresentList。齿轮的 EtcPopup 依赖六张 otherpop 图片，原轻量包漏带。补齐按钮、关闭图标、任务奖励、记忆结晶等界面资源。回溯灯泡图标取自 1.8.5 APK 中的 recovered-resources。
- 资料页优先用对应卡片的大图，缺图才用同卡中图并调整位置。部分卡片仍可能没有本地图片。
- 旧包第一次进入 Scene0Top 时停在 game:353 的片头请求。原版 Top.js 等待 nativeCallback。只对该页的 op_movie3.usm 提示跳过并调用原回调，不代表已经支持影片。
- 设置页使用 ConfigTopView 原有的七个读取回调。BGM 连接现有音乐播放器，音效与语音仅保存滑块值。通知和原生下载状态按未启用处理，不等同于离线包安装状态。系统剪贴板是否允许写入取决于 WebKit。
- 启动页保留游戏与独立图鉴两个入口。离线工具和启动页考虑安全区。测试环境为 Chromium 手机和平板横屏，不能验证真实刘海、灵动岛、iOS 内存或系统剪贴板。

## 测试范围

模拟存档中测试打开礼物箱、切换每日和累计任务、打开公告与资料、切换 MENU、AP 弹窗、进入设置并检查 BGM 值、进入 scene0 和返回。检查主页到角色、记忆结晶、编队、扭蛋、商店、巡逻、主线、镜界及战绩入口。页面可达不代表全部子功能已验证。尚未验证每个限时活动横幅、奖励领取写回、真实设备和全部设置项。道具页的部分素材图标、缺失的活动图、角色小图和音视频不计为已修复。

## 复现

在 original 下执行以下命令。构建需要 Python 3、Node.js、zip 和本地已有的输入文件。构建脚本校验原生可执行文件、ZIP 完整性和更新内容。

```sh
python3 ios/build_menu_lite.py Magia-0.9.4-32-Lite.ipa cn_magica_resource.zip magireco-legacy-client-1.8.5-b1713001087.apk Magia-0.9.5-33-Lite.ipa
```

将解压后的 www 交给 server.c 的 HOST_TEST 模式，安装 Playwright 并将 CHROMIUM 指向 Chromium。测试使用临时存档，模拟未安装外部资源包的状态。URL 为该服务根地址。

```sh
python3 menu95_test.py "$URL" 932 430 profile MemoriaTop Scene0Top @ItemListTop @Help
python3 menu95_test.py "$URL" 1024 768 menu PresentList MissionTop config @CollectionTop
python3 menu95_test.py "$URL" 852 393 mail ap .globalRegularEventBtn .globalBattleBtn
```

帮助页面沿用资源包的日文 help.json。道具页可列出名称和持有数，本地缺少部分 image_native/gift 素材图标。
