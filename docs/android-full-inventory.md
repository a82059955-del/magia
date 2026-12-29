# 安卓离线版 v1.8.5（75f7c800）全量文件清单

> 来源：`~/Downloads/MAGIA-1.8.5-b1713001087-current-source-75f7c800.zip`
> 解包：`/tmp/magsrc/`。共约 8,700 个文件、710MB。本清单按目录逐层说明「里面是什么、有什么用」。

## 顶层

| 文件/目录 | 内容与用途 |
|---|---|
| LICENSE / LICENSE.additional-terms | GPL-3.0 主许可 + 附加条款 |
| THIRD-PARTY-NOTICES.md | 第三方组件声明 |
| `patch/` | 217 个 Java 补丁类（4.4MB）——离线版对原版 APK 的全部 DEX 补丁 |
| `offline/` | 8485 文件 / 709MB——离线服务、前端、资源、工具、数据 |
| `magia-native/` | 15 个 C++ 文件（372K）——游戏原生库的 hook 与修补 |
| `native-resource-supplement/` | 53MB 原生资源补充 + 清单 |
| `assets/` | 7.7MB 游戏资产（各版本回退包、更新历史） |
| `tools/` | 161 项构建/编译/测试/资源工具脚本 |
| `docs/` | 3 篇文档（分发权利、图鉴战斗、商店卡面） |
| `third-party/` | 第三方依赖 |

---

## patch/src/main/java/io/kamihama/magianative/（217 类，全部 DEX 补丁）

### 下载器家族（安卓特有，iOS 不需要）
- `CNAria2`/`CNAria2Lib`/`CNAria2Process`/`CNAria2WorkerProvider`——aria2 进程与库的封装（断点续传下载器）
- `CNApkDownload`/`CNApkUpdateActivity`/`CNClientUpdateHttp`/`CNApkProvider`/`CNApkIdentity`——APK 本体更新与身份校验
- `CNChunkedDownload`/`CNDownloadConcurrency`/`CNDownloadMode`/`CNDownloadPresentation`/`CNDownloadRestart`/`CNDownloadSlowNotice`/`CNDownloadTouchFrame`/`CNDownloadRoute`——分块下载与下载队列策略
- `CNDownloaderFix`（3565 行）——主引擎下载器的重试/回退/离线包安装编排
- `CNDownloadGate`/`CNDownloadPolicy`/`CNDownloadUI`（6436 行）——下载界面与放行策略
- `Aria2EngineFailover`——aria2 与主引擎的失败切换

### 热更/增量/版本见证（安卓升级链专用）
- `CNHotUpdate`/`CNHotUpdateCheck`/`CNHotUpdateValidate`/`CNHotUpdateQueryFailure`/`CNJsDelta`/`CNOfflineDelta`——资源与 JS 的增量热更
- `CN1045MediaOrigin`~`CN180Origin`/`CN167Stable`/`CN168Stable`/`CN170Media` 等 18 个——各历史版本的文件哈希账本与迁移见证

### 资源安装/校验（有 iOS 等价物）
- `CNArchiveInstallTx`（706 行）——崩溃可恢复的 zip 解压事务（断点续解）
- `CNBaseScope`——固定 13 包名白名单（cn_base_00_db ~ movie2.zip）
- `CNManualArchive`/`CNManualRedownload`/`CNManualResourceImport`——手动导入/重下
- `CNR2Resources`/`CNResourceRepairState`/`CNArchiveValidate`——资源修复状态与校验

### 离线服务/路由/存档（已转化为 iOS 引擎与 dylib）
- `CNOfflineServer`/`CNOfflineExecutor`/`CNOfflineEarly`/`CNOfflineEntry`/`CNOfflineBootPolicy`/`CNOfflineNavigation`——服务入口、路由分发、早答、启动策略
- `CNOfflineFiles`/`CNOfflineHost`/`CNWebProxy`/`CNWebLocalFiles`/`CNWebRecovery`/`CNWebErrorDiagnostics`/`CNWebStateBridge`/`CNPatrolPageParts`——静态托管、JS 桥、WebView 拦截
- `CNOfflineSlots`/`CNOfflineSlotActions`/`CNOfflineSlotArchive`/`CNOfflineSlotManager`/`CNProfileJSON`/`CNCompactCatalog`/`CNLocalStore`/`CNIo`/`CNHttp`——多档存档、存储与 IO
- `CNOfflineTrace`/`CNStartupProbe`/`CNBootWatchdog`——启动观测与看门狗

### 端点/镜像/安全
- `CNEndpoints`/`CNEndpointInjectionGuard`——主机名唯一来源（构建期注入）
- `CNMirrors`/`CNSafeLink`——镜像线路与署名区外链白名单

### 设备/平台修补（iOS 有原生等价物）
- `CNCameraFailureGuard`/`CNCameraImageStore`——安卓 Camera2 崩溃绕行
- `CNBgm`——OGG BGM 浮层（安卓原生音频坏了才用）
- `CNMatsuriMotion`——403200 祭 Live2D 的 motion_000 文件名别名
- `CNDeckState`/`CNWebStateBridge`/`localstate.js`——本地编队状态层
- `CNRaid1129Opening`/`CNStockOverlap185`/`CNAccomplishOriginal`/`CNFullWeb105`——页面补丁与字节账本

### 调试/杂项
- `CNDebugBridge`/`CNDebugFlags`/`CNDebugHud`/`CNDebugOverlay`——调试桥/旗标/浮层
- `CNCrashHistory`/`CNLogShareProvider`/`CNDiskSpace`/`CNAtomicReplace`/`CNBuildConfig`/`CNClientChannel`/`CNApplication`——崩溃记录、日志分享、构建配置

---

## offline/（8485 文件 / 709MB）

### src/（3.3MB）——84 个离线服务模块（Rhino JS，iOS 引擎已全量移植）
`account-attendance, activity-override, activity-timeline, ap, archived-friends, arena-*, attribute-enhancement, battle, campaign-box, collection-galleries, content-clock, daily-tower, doppel-missions, event-*, extermination-*, full-unlock-growth, gacha-*, group-battle-*, growth, login-milestones, login-stories, mental-enhancement, mirror-finale, mission-progress, missions, museum-*, nanoha-point-story, native-continue, native-display-aliases, offline-bootstrap/entry/service/state/transport, ordinary-gacha, patrol, personalization, piece-*, player-input-ui, presents, profiles, puella-*, scene0-*, selectable-gacha, session, settlement, shop-selector, shops, side-story, stone-purchase*, story-collection, story-only, sumo*, support-gacha, support-observed, walpurgis`

### frontend-supplement/（285MB）——网页增量内容
- `files/resource/image_web`（284MB）——网页图片资源（横幅、UI 素材）
- `files/js`（460K）——StoryCollection.js、puellaHistoria 系列等新视图
- `files/template`/`files/css`——模板与样式

### data/（244MB）——游戏数据（本地化、活动数据等）

### save-editor/（75MB）+ save-editor-src/（616K）——存档编辑器（网页版 + 源码）

### recovered-resources/（51MB）——恢复的资源文件

### story-studio/（16MB）——剧情工作台（剧情制作工具）

### localization/（16MB）——本地化文本

### tests/（7.3MB）——服务的测试套件

### reviewed-delivery/（4.5MB）——审阅后的交付物

### tools/（2.8MB）——`build-runtime.js`（把 84 模块编译成引擎）、`convert-bgm.py`（HCA→OGG）等构建工具

### native/（56K）——原生启动策略头文件
`OfflineNative.cpp, OnlineStartupPolicy.h, NativeStorage.h, MovieErrorRecovery.h, MoviePlaybackTrace.h, BattleCardArt.h`

### 其他修复包（各 4K-2M）
`spfx-repair`（特效引擎修补）、`prologue-repair`（序章修补）、`home-costume-captions`（主页服装字幕）、`overlay`、`diary-banners`、`atlas-repair`（图集修补）、`original-ui-policy`、`native-oneshot-faces`、`group-formation`、`section-clear-reward`、`font-char-repair`、`gallery-unused-225`、`memoria-compose-original`、`frontend-patches`（material-search、login-story-transition 两处）、`patrol-frontend`、`native-menu`、`hyakka2-ui-supply`、`quest-support-frontend`、`ui-native-delivery`、`memoria1491-display`、`matsuri-motion0`（祭模型别名包）、`nanoha-native`、`memoria-archive-original`、`card10052`、`arena-ranking-frontend`

---

## magia-native/（15 个 C++ 文件）——游戏原生库 hook

- `shadowhook-2.0.1.h`——shadowhook 注入框架（hook 原生函数）
- `MagiaLegacy.cpp`/`archive_jni.cpp`/`archive_core.*`/`ArchiveCaption*`——图鉴字幕的原生渲染
- `CriThreadFailureAndroid.cpp`/`CriThreadFailureObserver.*`——CRI 音频线程崩溃观测
- `StoryNameLayout.h`/`StoryBodyLayout.h`/`StoryLogLayoutRuntime.inc`/`SkillCutinFontLayout.h`——剧情/技能特写的字体布局修补
- `CMakeLists.txt`——原生库构建

## native-resource-supplement/（53MB）

原生资源补充（files 53MB + 两个 manifest）——补原版 APK 缺失的原生资源。

## assets/magia/（7.7MB）

`return-166/167/168/170`、`prior-installed`、`update-history.json`——各版本的回退资源包与更新历史（安卓升级链用）。

## tools/（161 项）

- 构建：`compile-patch.py`、`assemble-offline-apk.py`、`bind-offline-entries.py`、`build-offline-native.py`、`client_version.py`、`current_release_profile.py`
- 测试：`*Test.java` 20 个（ArchiveInstallTx/HotUpdateTx/OfflineImport/ZipPlan…）
- 资源：`build_167_resource_inputs.py`、`collect_gallery_battle.py`、`apk_fixed_resources.py`、`gallery_unused_voice.py` 等 40+
- 数据：`analyze_magia_incidents.py`、`close166_story_recipe.json`、`eight_original_css.py` 等

## docs/（3 篇）

`distribution-rights.md`（分发权利）、`gallery-battle.md`（图鉴战斗）、`shop-card-present-cn.md`（商店卡面国服）。
