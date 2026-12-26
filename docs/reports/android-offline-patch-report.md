# 安卓离线版补丁语义调研报告（对照 iOS 图鉴版复刻）

> 分析对象：`magireco-legacy-client-1.8.5-b1713001087.apk`（本身就是 ProgettoMagius 离线成品：含补丁 DEX、libMagiaLegacy.so、libMagiaOffline.so、libshadowhook.so、assets/magia/offline/*）、仓库 docs/ 系列文档、qa/Payload/Magia.app/www/magica/engine.js（Node 实测）、original/cn-offline/（iOS dylib 现状源码）。
> 证据标注：**[实测]** = 直接跑出来/解包看到；**[静态]** = dex/so strings、符号与方法名清单；**[文档]** = 仓库既有结论。

---

## §1 安卓补丁语义总结

### 1.1 总体形态：不是"纯 DEX 补丁"，是"四件套 + 原生库重建"

**[静态]** 该 APK 不是原版客户端加个小补丁，而是 ProgettoMagius 离线发行包：

| 层 | 内容 | 证据 |
|---|---|---|
| 客户端壳 | 原 CN 客户端 dex（包名 `io.kamihama.totentanz`、主 Activity `jp.f4samurai.AppActivity`） | Manifest 解码 |
| 主原生库 | `libMagiaLegacy.so`（4.5MB）= 项目**从源码重建**的客户端主库（cocos2d 符号、QbSceneJsonGetServer 等游戏类都在），`libmadomagi_native.so` = Qb 战斗库 | offline-build.json `nativeSourceSha256` + android-qb.md「与源码 build-offline-native.py 预期一致」 |
| 补丁 DEX | `io.kamihama.magianative.*` 约 1000 个类（classes.dex/2/3），`CNApplication` 替换原 Application | 自写 dex 解析器导出 methods.json |
| 钩子库 | `libMagiaOffline.so`（shadowhook 目标）+ `libshadowhook.so` + aria2（下载器） | so 符号表 |
| 离线引擎 | Rhino（`org.mozilla.javascript.*` 在 dex 内）+ service.js **预编译**成 `io.kamihama.magianative.compiledcore.Service` 与 ServicePart10–30（`runtimeCodeMode: "precompiled"`） | dex 类清单 + offline-build.json |
| 数据/网页 | `assets/magia/offline/catalog.json`（63MB）+ offline/frontend 补丁子集 + 18 包（madomagi/ + madomagi.db） | APK 清单 + docs |

### 1.2 补丁 DEX 关键类（职责分组，方法名均从 dex 方法表导出）

**[静态]** 以下按安卓离线版功能分组，是 iOS 复刻的"逐类对照物"：

- **入口/生命周期**：`CNApplication`(attachBaseContext/onCreate)、`CNOfflineEntry`(beforeGame/gameStarted/loadLibraries/installWebProxy/installDeckState/getEndpoint/runInstaller/triggerInstaller)、`CNRestart`/`CNRestartActivity`、`CNBootWatchdog`(arm/bootRecoveryAllowedForUrl)、`CNStartupProbe`(classify/fetch/readProbe)、`CNVersionCheck`(awaitClientVersion/awaitUsableActivity/releaseStartupAfterPickedTransfer)。
- **网络接管（端点）**：`CNEndpoints`(site/siteUrl/injected/activeTransport/retiredTransport/pagesHosts)、`CNEndpointInjectionGuard`、`CNHttp`(open/aria2ProxyFor)、`CNWebProxy`(install/probe/rewrite/injectWsCounter/findWebView/rebuildResponse/offlineOriginalInstall —— WebView 全流量代理，把 HTML 改写)、`CNWebLocalFiles`(intercept/mimeFor —— 本地文件应答)。
- **进程内服务**：`CNOfflineServer`(call/prepare/submit)、`CNOfflineExecutor`(execute/call/callWeb/homeRoute/routeIs/streamReply/startupFailure/initialize —— 把 /magica/api/* 路由进 Rhino 预编译服务)、`compiledcore/Service*`。
- **原生桥**：`CNOfflineNativeBridge`(installHooks/installConnectionObserver/enableOffline/configureStorage/configureSlotStorage/request/onlineError/onlineStartupResult)、`CNWebStateBridge`(get/set/allowWrite)、`CNDeckState`、`CNLocalStore`。
- **WebView 桥**：`CNOfflineHost`(loadUrl/dispatch/config/active/describe/dayControlHidden —— WebView 内 `window.CNOfflineHost` JS 接口)、`CNOfflineWebModal`(beforeLocalPlay/requestActivityOverride/publish —— 网页下载/档案 UI)、`CNWebRecovery`(mainError/upstreamOutage/noWebViewTimeout/startupUrl/enterOnline/leaveOnline)。
- **资源安装**：`CNDownloaderFix`(installOfflineNow/installArchive/fetchArchive/runInstaller/verifyStaticArchiveIdentity)、`CNAria2*`、`CNCNDownloadUI`（40+ 内部类）、`CNArchiveInstallTx`、`CNOfflineImport*`、`CNHotUpdate`/`CNJsDelta`(apply/verifyBaseline/fence —— 安装期 JS 增量补丁)。
- **游戏适配**：`CNBgm`(beginOverlay —— 预转 OGG 的 BGM 浮层)、`CNVersionCheck`、`CNStoryStudio`、`CNOfflineSlots`/`CNProfileJSON`（多档档案）、`CNCameraFailureGuard`、`CNMovieInventory`。

### 1.3 「登录态如何伪造」——核心结论

**[静态+实测]** **安卓 1.8.5 客户端根本没有原生登录 SDK，因此根本不存在"原生登录门"需要伪造**：

1. 全 APK（3 个 dex + 全部 .so）无任何 bilibili 游戏 SDK 类/字符串：dex 第三方包只有 thinkingdata 统计与华为 GameTuning；主库无 passport/bili/login 字符串；`/magica/api/user/login` 在 dex 里**一次都没有**（与 iOS 2.2.1 二进制内含 user/login + CBLGameSdkWrapper 形成鲜明对比）。
2. 原生启动只打两个握手请求：`/magica/api/system/check` + `/magica/api/system/native/getDomainPath`（[静态] 见 §1.4 钩子库字符串与 dex 133 路由表）。
3. "登录"完全发生在 **web+服务端会话层**：CN web 的 ajaxSend 需要 `window.g_sns`（SNS id）才带 `USER-ID-FBA9X88MAE` / `F4-Access-Token` 头，否则中止全部请求；离线构建让 web 跑在 `window.isLocal`（页面数据走 `/magica/json/page/*.json` 静态文件）与调试态（`window.isDebug` 放行无 g_sns 请求、激活 Backdoor 测试路由），本地服务无条件信任。**登录态 = 本地服务的档案 gameUser，不来自任何 SDK 凭证**。
4. 账户创建链：`gameUser/create`（POST，带昵称+初始卡）→ 服务从模板物化整个 `gameUser` + 初始抽卡/队伍事务（offline-build.json `onboarding.initialGachaAndDeckTransactions: true`）→ 返回完整 page JSON。
5. 客户端不落维护/集合页的原因：web 只在 `resultCode == "maintenance"` 时跳 `#/Maintenance`，本地服务永远返回 `resultCode:"success"`，因此维护页永不触发；**安卓 1.8.5 没有 standalone_collection 这类应用级兜底**（全包无该字符串），所以也不存在"集合模式夺走启动"的问题。

### 1.4 原生 HTTP 钩子（libMagiaOffline.so，iOS connect 拦截的直接范本）

**[静态]** shadowhook 符号级证据：

```
shadowhook_hook_sym_name / shadowhook_unhook
hook 目标（C++ 符号）:
  http2::Http2SessionManager::connect(Http2Session*)   → connectHook
  http2::Http2SessionManager::reconnect(Http2Session*)  → reconnectHook
  （connectOriginalE / reconnectOriginalE = 保存的原函数）
  响应侧: onlineResponseHook / responseObserverHook / onlineErrorHook
  存档侧: saveHook / loadHook / saveStringHook / deleteKeyHook / existsHook / stringHook
  电影侧: movieLoadHook / movieUpdateHook / movieAddPathHook / movieSceneCallbackHook
  战斗侧: unitCommonHook / unitPlayerHook（QbJsonUtilityUnit::parsePlayer/parseUnitCommon 再解析）
  文本侧: textHook（本地化）
  JNI 入口: Java_io_kamihama_magianative_CNOfflineNativeBridge_installHooks / installConnectionObserver
  路由: /magica/api/system/native/getDomainPath
```

即：**栈底 connect 级重定向** —— 游戏原生自研 http2 栈（http2::Http2SessionManager）的 connect 被 shadowhook 改道 `http://127.0.0.1:<port>`（dex 字符串 `http://127.0.0.1:`），由进程内 Rhino 服务应答。这与 iOS 侧 master-plan §11–12 的结论（原生不走 NSURLSession、需 connect 级插桩 + 进程内 h2c）完全同构。

### 1.5 WebView 注入

**[静态]** `CNWebProxy` 代理 WebView 响应并对 HTML 注入：

```html
<script src='/magica/_offline/runtime.js'></script><script src='/magica/_offline/start.js'></script>
```

`/magica/_offline/*` 由 service.js 自己服务（离线引导层：置 isLocal/isDebug、挂 CNOfflineHost 桥、装载离线前端）。`CNOfflineHost.dispatch` 是注入进 WebView 的 JS 接口（对应仓库 web46 的 `window.homeMenuCommand`/magia 桥一族的宿主侧实现）。`CNWebLocalFiles.intercept` 对包内前端文件做本地应答。另外 dex 内还有安装期 JS 增量（CNJsDelta/CNHotUpdate）与 `CNOfflineEventBanners.resilientScript`（docs/build48 记载）。

### 1.6 service.js 应答面

**[静态]** dex 内共 133 条 `/magica/api/*` 路由字符串（= 预编译服务注册面，节选）：

- 原生直呼：`system/check`、`system/native/getDomainPath`、`quest/native/{get,result/send,resume/check,recovery/check,recovery/cancel,recovery/restart,recovery/abandon,save/replay}`、`money/process`、`user/changeName`、`gameUser/create`、`gameUser/read/announcement`。
- 页面：`page/TopPage|MyPage|DeckFormation|GachaTop|Arena*|Event*|CollectionTop|StoryCollection|…`（/magica/api/page/* 一大族）。
- 玩法：`gacha/{draw,probability,select,select/memoria}`、`userDeck/*`、`userCard/*`、`userChara/*`、`userItem/use`、`arena/*`、`event/*`、`friend/*`、`patrol`、`event/walpurgisRaid/*` 等。
- **没有** `user/login`、`bili/order/*`、`quest/native/continue/check`（续战经 money/process 的 `COMMAND_TYPE=1` 表单命令覆盖，与 iOS 侧 engine.js 相同设计）。

### 1.7 启动时序（综合）

```
launcher → jp.f4samurai.AppActivity
  → CNApplication.onCreate：注入端点(CNEndpoints+CNEndpointInjectionGuard)、
    安装 CNWebProxy/CNWebLocalFiles、起 CNOfflineServer(Rhino service.js)、
    CNOfflineNativeBridge.installHooks(shadowhook connect 改道 127.0.0.1)、
    CNDownloaderFix 接管下载器、CNVersionCheck/CNStartupProbe 启动门
  → CNOfflineEntry.beforeGame：选档/下载门（CNCNDownloadUI，18 包缺失时先装包）
  → 游戏原生：GET /magica/api/system/check → 200 success
            GET /magica/api/system/native/getDomainPath → 本地端点
  → WebView 加载本地 /magica/index.html（CNWebProxy 注入 runtime.js+start.js）
  → web（isLocal/isDebug）：TopPage 页面 JSON → 无 gameUser 则 gameUser/create
  → 进入 #/MyPage（完整游戏主页）
```

---

## §2 安卓 1.8.5 与国服 iOS 2.2.1 差异

| 维度 | 安卓离线版（CN 1.8.5 b1713001087） | 国服 iOS 2.2.1（92，图鉴版） |
|---|---|---|
| 包/宿主 | `io.kamihama.totentanz`（JP 原包名）+ `jp.f4samurai.AppActivity`，Cocos2d-x，dex 薄壳 | `com.bilibili.madoka`，MagiaCN Mach-O（35.8MB，未剥符号），自研 http2 栈（nghttp2 静态链接） |
| 版本差距 | 1.8.5（2020 末期版本系，客户端形态）；资源用 2.2.1 的 18 包 | 2.2.1（关服纪念版）；引擎/data 更新两代 |
| 登录 SDK | **无原生登录 SDK**（无 bilibili/passport/登录类；登录纯 web 会话） | **有**：CBLGameSdkWrapper（bilibili SDK）+ GSC 框架 + GSSecurityPolicy 证书锁定（内嵌 RSA 公钥）；但运行时已确认 **checkLogin 从未被调用**，SDK 登录链死域静默降级 |
| 集合模式入口 | **无** standalone_collection（应用级只有游戏本体，含游戏内图鉴页 CollectionTop） | **有**：`resource/standalone_collection/index.html`（860 文件），登录/服务器不可用时的兜底落点；`UrlConfig::Impl::setUrl()`(0x100262ce4) 硬编码 `resource/standalone_collection/index.html` 与 `/magica/index.html`、`#/TopPage` |
| 原生直呼路由 | system/check、system/native/getDomainPath、gameUser/create、user/changeName、quest/native/{get,result/send,resume/check,recovery/*}、money/process | user/login、prologue/changeName、quest/native/{get,result/send,continue/check,resume/check}、money/{add,create,process,recovery}、bili/order/{make,query}、resource/download/asset |
| 网页 | 完整游戏网页（打包于 APK 子集 + cn_js_update_v2 包），isLocal/isDebug 模式 | 包内只有图鉴网页；游戏网页由服务器 `/magica/index.html` 下发（已死） |
| 音频 | 真原生 CRI（游戏内）+ CNBgm OGG 浮层 | 真原生 CRI（ADX2 完整版在二进制内，HCA v2 原生可解，key 0x01393A51） |
| 对离线化的含义 | 无登录门、无集合兜底 → 改道网络即可进游戏 | 有 SDK 登录链 + 集合兜底 → 需要「开门」：强制游戏模式 + 答 user/login |

**结论**：安卓当年面对的"门"是 `system/check → 网页 → 会话用户`，全部可在服务端伪造；iOS 2.2.1 的"门"是 `集合兜底触发条件 + 原生 user/login 直呼`，必须二进制级/注入级处置——这正是两条路线难度差的全部来源。

---

## §3 最小登录应答集（engine.js 实测）

**方法**：用仓库 master.bin + engine.js 在 Node 实跑 `setupGame → session.dispatch`，实测各启动路由。

### 3.1 实测结果

| 请求 | 实测响应 |
|---|---|
| `GET /magica/api/page/TopPage` | **200**，信封 `{resultCode:'success', currentTime, currentPlatform:'ANDROID', resourceUpdated:false, forceClearCache:false, eventList:[], regularEventList:[], campaignList:[], functionMaintenanceList:[], gameUser:{…}, userStatusList:[…], userChapterList:[…], userCardList:146, userCharaList:65, …}` |
| `GET /magica/api/page/MyPage` | 200，同信封 |
| `POST /magica/api/user/login` | **404** `{resultCode:'error', title:'离线操作未完成', errorCode:'offline_route_not_implemented'}` —— engine.js 无此路由 |
| `GET /magica/api/system/check` | 同上 404 |
| `GET /magica/api/system/native/getDomainPath` | 同上 404 |
| `POST /magica/api/gameUser/create` | 已建档时 409 `prologue_not_pending`；新档（nativePrologue 未决）时走 `openingCreateGameUser`：校验 tutorialId ∈ {OP080, OP999} 后置 TU010，返回整份 page JSON |

### 3.2 gameUser 形状（假登录应答即此对象 + 信封）

```json
{
  "resultCode": "success",
  "currentTime": "2026/12/26 07:46:17",
  "currentPlatform": "ANDROID",
  "gameUser": {
    "userId": "97cf0605-1183-57bd-818b-dece5eeb6af5",
    "level": 100, "exp": 852962, "riche": 123456,
    "deckType": 15, "cardCapacity": 400,
    "createdAt": "2026/12/26 08:38:17",
    "closeFunctions": "GUILD,GVG",
    "leaderId": "366787a2-…", "bgItemId": "HOME_EV_1064_20255",
    "loginBonusCount": 0, "visibleRankingClassType": 0,
    "lastClearedMainChapterId": 20, "lastClearedMainSectionId": 102005,
    "skipAdventure": false, "comment": "", "inviteCode": "…",
    "trainingSelectedCharaNos": [], "userReviewStatus": 0
  },
  "userStatusList": [
    {"statusId":"ACP","point":119,"checkedAt":"2026/12/26 07:46:17","checkPeriod":5,"periodicPoint":1,"userId":"97cf0605-…"},
    {"statusId":"MAX_ACP","point":119,…},
    {"statusId":"BTP","point":5,"checkPeriod":60,…}
  ],
  "userCardList": [ …146 张… ],
  "userCharaList": [ …65 名… ],
  "userChapterList": [ …27 章… ],
  "userFollowList": [], "userTitleList": [],
  "eventWitch": {}, "eventWitchCharaList": [], "eventWitchMaster": []
}
```

### 3.3 iOS 侧「客户端登录成功进游戏」的最小应答集

**A. 原生层（h2c 服务端/dylib 应答，engine.js 之外，需补 3 条小路由）**：

1. `POST /magica/api/user/login` —— 伪造成功：`{"resultCode":"success","user":{"userId":"<uuid>","accessToken":"offline"},"currentTime":"…"}`（字段名以真机抓包为准；安卓同源服务根本没有该路由，说明 1.8.5 客户端不调它；2.2.1 调它但失败容忍度未知 → 最低成本就是答成功）。
2. `GET /magica/api/system/check`（若 2.2.1 也调）→ `{"resultCode":"success"}`。
3. `GET /magica/api/system/native/getDomainPath` → 指向本地 web 根（安卓同名路由由离线服务应答；iOS 等价物是 UrlConfig/GameConfig 主机改写，或直接答该路由）。
4. `bili/order/*` → `{"resultCode":"error"}`（离线不付费）。

**B. 网页层（engine.js 已全量覆盖，实测 200）**：`/magica/index.html`（web46 静态）→ `page/TopPage` → 无 gameUser 时 `gameUser/create`（新档走 OP000→OP080 原生序章→create 回 TU010 的 2.2.1 原生回调链，engine.js `openingCreateGameUser` 已实现并兼容 OP999）→ `#/MyPage`。

**C. 启动顺序保证**：安卓经验是「先握手（system/check+getDomainPath）→ 网页 → 会话用户创建」，全链无原生登录；iOS 复刻只需在其前置补一条 user/login 假应答 + 解除集合兜底，后面全部复用 engine.js。

---

## §4 三条路线可行性排序

### 路线 (a) 复刻安卓 DEX 补丁语义到 iOS 注入 dylib —— **首选（可行性最高）**

安卓补丁语义 → iOS 对应物逐项对照（均已定位或已实现）：

| 安卓组件 | iOS 对应物 | 状态 |
|---|---|---|
| CNApplication.onCreate（注入点） | dylib `LC_LOAD_DYLIB` + constructor | ✅ 真机标记窗口已验证（phase1b） |
| libMagiaOffline.so shadowhook connect 钩 | connect 级 fishhook 式改写（MagiaRebind.c/MagiaRedirect.m，getaddrinfo 重定向） | ✅ macOS 实证（§12）；实机观察器已装 |
| CNOfflineServer（Rhino service.js） | JSC 宿主 MagiaEngine.m + engine.js（56 模块）+ master.bin | ✅ macOS 全栈 PASS |
| CNWebProxy/CNWebLocalFiles | NSURLSessionConfiguration swizzle + NSURLProtocol 注入 + offline-web 静态服务 | ✅ 已验证 |
| CNEndpoints/CNEndpointInjectionGuard | UrlConfig::Impl::setUrl(0x100262ce4) 消费侧字符串补丁 / GameConfig.json 主机改写 | ⏳ 已定位待补（"resource/standalone_collection/index.html" → "/magica/index.html\0"，C 字符串读至 NUL 无同长限制） |
| 无登录门（安卓本就没有） | 图鉴兜底绕过 + user/login 假应答（§3.3 A） | ⏳ 三条备选已列（字符串补丁/checkLoginCallback 拦截/真凭证） |

依据：**安卓证明"门"只在服务端**——一旦 connect 改道 + 网页本地化成立，登录语义就只是"多答一条 user/login"；iOS 侧 80% 机械已建成并各自验证过，剩余工作为：① 解除集合兜底（一处字符串/回调拦截）；② 补 3 条原生层小路由；③ 真机观察确认 2.2.1 原生对 user/login 的失败容忍度（决定假应答的严格程度）。风险集中在"集合兜底触发点与预期不符"（master-plan 已列三备选），其余为常规工程。

### 路线 (c) 仓库 original/ios 宿主（Main.m + 消息桥接，web 全自持）—— **次选（保底，100% 可落地）**

依据：Build 48 已是可运行离线游戏（战斗 54/54 金标准、剧情全量、语音/BGM、多档案），无原生门问题；但它**不满足"让图鉴版进游戏"的目标本体**——原生真引擎（真 CRI、真战斗演出）只存在路线 (a) 中。定位为 (a) 卡死时的保底，或作为开发/验证载体继续存在。

### 路线 (b) 用美服 EN 客户端作宿主 —— **第三（成本最高，收益不确定）**

依据：EN 客户端虽为完整游戏形态（无图鉴兜底、无 biligame SDK/证书锁定），但：① 需要第三套二进制的全量逆向（端点、UrlConfig、SNS 门、战斗协议全部重做，EN 是 Google/Facebook 登录门，同样要伪造 getSNS）；② EN 引擎版本远早于 2.2.1，与 master.bin（2.2.1 数据）格式兼容性无保证（安卓离线版用 1.8.5 壳跑 2.2.1 数据是经项目专门验证的，EN 壳没有这条验证链）；③ 本地化（CN 文案/资源）需整体重挂。workspace 已有 build/us-ipa、us-ipa2 两个 EN 重打包实验目录，说明该路线被探索过但未成为主线（master-plan 决策表也未见其胜出）。

**排序：(a) ≫ (c) > (b)**。理由一句话：安卓的经验把"进游戏"问题压缩成"网络接管 + 一个登录假应答 + 一个兜底开关"，而 (a) 的前两项已在 iOS 侧建成并分步验证，(c) 保底可行但不含真原生，(b) 是把 (a) 的全部工作在新二进制上重做一遍且数据兼容性存疑。

---

## 附：证据与限制

- 未修改任何仓库文件；解包与中间产物均在 /tmp/magiapatch/（dexparse.py、methods.json、all_strings.txt、probe_engine.cjs 等）。
- dex 类→方法映射为自写最小解析器（method_ids 表直扫，字符串跳过 MUTF-8 长度前缀），未用 baksmali；可信度：类名/方法名 100% 精确，调用图未解析（无 baksmali/jadx，网络不可用）。
- service.js 82 模块本体以预编译形态存在于 compiledcore/Service*，本报告未反编译其逻辑，路由面依据 dex 字符串 133 条 + engine.js（同源移植）实跑交叉验证。
- engine.js 实测基于仓库 master.bin（2.2.1 数据），TopPage/MyPage/gameUser/create 行为为真机同款数据路径。
- iOS 2.2.1 侧的 GSC/CBLGameSdkWrapper/UrlConfig 偏移等事实引自 docs/cn-ipa-offline-feasibility.md 与 master-plan 的既有实锤结论，本轮未重复验证。
