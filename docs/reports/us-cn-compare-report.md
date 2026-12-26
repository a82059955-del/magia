# 《魔法纪录》美服(EN 1.2.0) vs 国服(CN 2.2.1 图鉴版) 客户端对比分析报告

分析对象：
- 美服：`Payload/madomagi.app/madomagi`（14,270,992 字节，2020-10 构建，二进制文件 mtime 2025-11-22 —— 疑似解密/重打包产物）
- 国服：`/tmp/cnipa/MagiaCN`（35,822,928 字节，2024 构建，arm64，**未剥符号**，全量反汇编 `/tmp/magia-disasm.txt` 3,508,617 行）
- 美服反汇编：`/tmp/us-otool.txt`（3,498,067 行）；字符串表 `/tmp/us-strings.txt`；xref 扫描脚本 `/tmp/us_xref3.py`

---

## §1 美服二进制基本盘

| 项目 | 美服 (EN 1.2.0) | 国服 (CN 2.2.1) |
|---|---|---|
| 架构 | **armv7-only（单切片，非 fat，无 arm64）**，`lipo -info` → `Non-fat armv7`；无需 lipo 切片 | arm64-only |
| 大小 | 14.3 MB | 35.8 MB |
| Bundle ID / 版本 | `com.aniplex.magireco.en` / `CFBundleShortVersionString 1.2.0` | CN 2.2.1 |
| 符号 | **已剥符号**：`nm` 仅 4345 个条目，几乎全是 undefined 导入（AudioToolbox 等）；无任何 C++ 函数符号，仅剩 RTTI 类型名（如 `N9UrlConfig10DomainTypeE`、`N9UrlConfig4ImplE`、`N5http212Http2SessionE`） | 未剥，完整符号（`UrlConfig::Impl::setUrl`、`GameConfig::getFirstUrl` 等） |
| 代码模式 | Thumb-2（`otool` 确认；字符串寻址为 `movw/movt + add rX, pc`，Thumb PC 值 = `(addr+4)&~2`） | ARM64 |
| 生产 API 域名 | `ios.magica-us.com`（另有 `ios.dev-magi.com` / `ios.dev2-magi.com` / `ios.dev3-magi.com` / `ios.stg-magi.com`） | 不硬编码在二进制，来自加密 GameConfig.json：`line1-realtime-api.biligame.net` |
| API 路径 | `/magica/api/quest/native/{get,result/send,continue/check,resume/check}`、`/magica/api/money/{process,create,dmm/callback,add,recovery}`、`/magica/api/user/login`、`/chat/*` | 同族路径（前缀取自配置串） |
| 关键字符串差异 | **无** `checkLoginCallback`（计数=0）、**无** `GameConfig`（计数=0）、**无** `维护`/`maintenance` | 有 `checkLoginCallback(`（0x100e07409）、`GameConfig.json`（0x100e02959）、`file:///`（0x100e597ac） |

要点：
- 美服没有 arm64 切片，与任务假设（"可能 fat，抽 arm64"）不符；分析直接在 armv7 切片上进行。
- 美服 bundle 内同样携带 `resource/standalone_collection/` 完整图鉴资源（index.html + magica/css + magica/js + 图片），即"图鉴页"资产两边都有，差别只在**入口决策**。
- 美服 `Info.plist` 含 AWS Cognito 配置占位（`YOUR COGNITO POOL ID`），属 AWS SDK 残留。

## §2 配置对比

| 项目 | 美服 | 国服 |
|---|---|---|
| GameConfig.json 文件 | **不存在**（bundle 内无任何 GameConfig 文件） | 存在（打包于 app 内，字母循环移位加密：letters 按 1/2/3 循环移位） |
| 二进制内 GameConfig 类 | **无**（无 `GameConfig` 任何 RTTI/字符串） | 有完整类：`GameConfig::init/loadConfig/loadConfigByData/decryption/getFirstUrl/setToppage/changeNextFirstUrl/getHeadMap/shoudAddHead/setServiceFlag/setLastServiceTime`（0x10018e6xx-0x1001912xx） |
| 配置文件名常量 | 仅 `asset_config.json`（字符串存在，bundle 内无此文件 → 在线版运行时由服务器下发） | `GameConfig.json`（静态初始化器 `__GLOBAL__sub_I_GameConfig.cpp` 0x1001915ac 中构造） |
| 配置键 | — | `RONGAME_HOTFIX_VER`、`version`、`servicetag`、`lastservicetime`（0x100e0296a 起连续字符串） |
| 硬编码 URL 表 | 二进制内 UrlConfig 等价表：API 路径 + 4 个页面串 + 5 个域名（见 §3） | `UrlConfig::Impl::setUrl` 同样硬编码：+0x290=`/magica/index.html`、+0x2d8=`resource/standalone_collection/index.html` |
| 字段布局 | UrlConfig::Impl 页面字段在 **+0x100/+0x10c/+0x134/+0x138** 一带 | 页面字段在 **+0x290/+0x2a8/+0x2c0/+0x2d8**；DomainType 在 +0x310；配置前缀串在 +0x2f8 |

要点：
- 国服的"图鉴/维护模式"开关是**数据驱动**的：由加密的 GameConfig.json（`toppage`/`firsturl` 字段）决定，不在二进制里硬编码。
- 美服 1.2.0（2020）比国服 2.2.1（2024）早：`GameConfig` 类是国服（及同期日服后期版）新增机制，美服没有；美服的 toppage 直接来自 `UrlConfig::Impl::setUrl` 硬编码表 + 服务器响应。

## §3 模式决策对比（关键）

### 3.1 两边的 UrlConfig URL 表几乎同构
- 美服 setUrl 等价物（剥符号，约 0x1f3300–0x1f6500，字段写入 `[r6+0x100]` 等）字符串 xref（`add rX,pc` 结果）：
  - `0x1f511c → 0xa0d0dc "/magica/index.html"`
  - `0x1f51be → 0xa0d0ef "/magica/index.html#/TopPage"`
  - `0x1f524a → 0xa0d10b "resource/standalone_collection/index.html"`（**整串 assign，无前缀**）
  - `0x1f5274 → 0xa0d135 "/magica/index.html#/PurchaseTop"`
  - `0x1f62f0 → 0xa0cf08 "ios.magica-us.com"`（域名选择块）
- 国服 setUrl（0x100262ce4，有符号）：
  - +0x290 ← 前缀(0:18) + `"/magica/index.html"`（0x100e07000+0xa83，len 18）
  - +0x2d8 ← `"resource/standalone_collection/index.html"`（0x100e06000+0xaef，整串）
  - 结论：**两边二进制都同时具备"正常页"和"图鉴页"两条 URL，差别完全在运行时选哪条。**

### 3.2 国服如何进入图鉴（维护）模式
调用链（全部实测于 disasm）：
1. `EnterGameLayer::init()`（0x1000e158c）：
   - `UrlConfig::resetConfig()`；
   - `GameConfig::getInstance()→getFirstUrl()`（getFirstUrl 就是 `ret`：GameConfig 首字段 [offset 0] 即 firstUrl 字符串）拼上 `/productType/platform/version/gameId` 后缀，构造 `http2::Http2Request`；
   - `Http2Session::setURI(…)`、`setDomainType(UrlDomainType=3)`、`setDomain(firstUrl)`、`addRequest`，然后 `Http2SessionManager::connect()`。
2. `http2::Http2Session::changeLine()`（0x10005ca80）：line==3 时 `GameConfig::changeNextFirstUrl()` 轮换 firstUrls 向量（GameConfig +0x48 的 `vector<string>`，索引 +0x60）并取 `getFirstUrl()` 作为域名。
3. `WebSceneLayer::init()`（0x10018daac）：toppage 字符串在 `[this+0x2e0]`（构造时从 `WebSceneLayerInfo+0x30` 拷入），`[this+0x2f8]` 是 bool：
   - 若全局 SDK 标志置位且 `CBLGameSdk::isSDKLogin()`：按 `#` 切分后 `WebViewManager::loadSdkURL()`（走远程 URL）；
   - 否则 `WebViewManager::loadURL(toppage, bool)`。
4. `web::WebViewManager::loadURL(url, bool)`（0x10001a634）——**模式决策函数**：
   - URL 含 `"http"` 且 == `UrlConfig::web(2)` → 创建主游戏 webview（正常模式入口）；
   - URL 含 `"http"` 但不等于 → `evaluateJSE("location.hash=\"…\"")` 页内跳转；
   - **URL 不含 `"http"`（如 `resource/standalone_collection/index.html`）→ `cocos2d::FileUtils` 拼全路径 → `web::WebView::loadFile()`（0x1001da108）→ WKWebView `loadFileURL:allowingReadAccessToURL:` → `file://…/resource/standalone_collection/index.html`，全程零网络** ← 图鉴/维护模式。
5. 国服 toppage 值来源：加密 GameConfig.json 的 `toppage`/firsturl（`setToppage` 0x10018fc18 写入 firstUrls 向量；`changeNextFirstUrl` 轮换），即"把图鉴页当首页"是**配置决定的**，二进制本身没有 `if (维护) 加载 standalone` 的硬编码分支。

### 3.3 美服如何避开图鉴模式
- 美服**没有 GameConfig 类**（字符串计数=0），`EnterGameLayer` 类也不存在（美服 RTTI 无此名）；启动路径走 2020 版流程：`LoadingSceneLayer/StateManager` → 用 `UrlConfig` 硬编码域名表（`https://ios.magica-us.com/magica/index.html`）+ 服务器登录流程。
- 美服的 standalone_collection 机制仍在（同源代码），但只是**数据回调 glue**：`0x26b7b8`（剥符号函数）读取配置键 `"standalone_collection"`（`0xa0f6b8`），有值则 `evaluateJSE("localDataCallback('"+value+"');")`，无值则 `evaluateJSE("localDataCallback();")`（`0xa0f6d0` 字面量，0x26b878 引用）。美服无 GameConfig.json、无该键 → 永远走空回调分支；图鉴页即使被加载也只是"数据为空"的页面，**不会成为启动入口**。
- 美服 WebSceneLayer 存在（RTTI 0x97310 行），有 `isNeedNativeRequest`（0x102881），但**没有 CBLGameSdk/isSDKLogin 分支**（0 命中）——那是国服加的 B 站 SDK 分支。

| 决策点 | 美服 | 国服 |
|---|---|---|
| 首页 URL 来源 | UrlConfig 硬编码（ios.magica-us.com + /magica/index.html） | GameConfig.json（加密）firsturl/toppage |
| GameConfig 类 | 无 | 有（getFirstUrl/setToppage/changeNextFirstUrl） |
| WebSceneLayer SDK 登录分支 | 无 | 有（CBLGameSdk::isSDKLogin → loadSdkURL） |
| loadURL 无 http → loadFile 分支 | 有（同构代码） | 有（图鉴模式实走此分支） |
| 图鉴页数据 glue | `localDataCallback('<v>');`（0x26b7b8） | `checkLoginCallback(<v>);`（0x10024f0e8，位于 `-[CBLGameSdkWrapper checkLogin]` 内，evaluateJSE 到 WebViewManager） |

## §4 登录链对比

| 项目 | 美服 | 国服 |
|---|---|---|
| SDK 封装类 | 无独立 SDK wrapper（无 `SdkWrapper`/`CBLGameSdk`/`isSDKLogin` 任何字符串） | `CBLGameSdkWrapper`（ObjC，0x10024dfb8–0x100250a00）+ `CBLGameSdk`（`isSDKLogin` 0x10011ec1c） |
| 登录方式 | WebView 内嵌网页登录（Aniplex ID）：JSBridge 命令名 `login`/`resume`/`suspend`/`login_message`（0x10413f–0x105015 连续字符串），`WebViewWrapper`（ObjC，有 `evaluateJS:` 选择子 0x121747） | B 站 SDK 原生登录：`BLAuthApi`（Bilibili Login Auth，`callStartCapV2`/`callStartCap`）、`BLALoginView`（captchaWebView 等）；`CBLGameSdkWrapper` 有 `initSdk/b_Init/showLoginView/checkLogin/checkLoginCallback:/didGetToken:/didLoginSuccessWithAccessKey:uid:/isRealNameAuth` |
| 登录回调注入页面 | 页面回调走 `localDataCallback` glue | `checkLogin`（0x10024e268）内拼 `"checkLoginCallback(" + value + ");"`（0x100e07409 + 0x100df3ef7=");"）→ `web::WebViewManager::evaluateJSE`；页面→原生方向经 JSBridge 选择子 `checkLoginCallback:`（0x100ea19d9） |
| 服务器登录接口 | `/magica/api/user/login`（0xa0d014） | 同族（前缀来自 GameConfig） |

要点：美服"零 SDK wrapper、纯网页登录"；国服在美服基础上新增 B 站 SDK 桥，`checkLoginCallback` 就是这套桥的产物。国服图鉴页与原生登录的耦合只发生在页面被加载之后（JS 调 bridge），不影响"是否加载图鉴页"的决策。

## §5 网络栈对比

| 项目 | 美服 | 国服 |
|---|---|---|
| 自研 HTTP/2 栈 | **有**：`http2::Http2Session`、`http2::Http2SessionManager`（run/submit，RTTI 大量命中）；`Http2SessionManager::submit` 直接使用 `nghttp2::asio_http2::client::session` | **有**：同一套；0x100ca5200 处 `shared_ptr<nghttp2::asio_http2::client::session_tls_impl>::make_shared<boost::asio::io_service&, boost::asio::ssl::context&, …>` |
| boost | 有（`boost::asio::basic_streambuf`、`boost::any::holder<UrlConfig::DomainType>`、resolver 回调 RTTI） | 有（同） |
| WKWebView | `WebViewWrapper` + 选择子 `loadFileURL:allowingReadAccessToURL:`（0x121678）、`evaluateJavaScript:completionHandler:` | 同（selector 0x100e9ebb9） |
| 域名来源 | 二进制硬编码（dev/dev2/dev3/stg/prod 五档，prod=`ios.magica-us.com`） | GameConfig.json（`line1-realtime-api.biligame.net` 等，可配置多线，`Http2Session::changeLine` 按 line 轮换） |

要点：两边网络栈完全同源（nghttp2+boost+自研 http2 封装）；美服的"多线/换线"靠二进制里的 dev/stg/prod 域名表，国服靠 GameConfig.json 的 toppage 多线向量。

## §6 结论：国服复刻美服行为的最小改动点

国服进图鉴模式的**唯一数据源是加密的 GameConfig.json**，二进制内没有"维护模式"硬编码开关。最小改动方案（按性价比排序）：

1. **改 GameConfig.json（首选，1 处）**
   - 解密（letters 按 1/2/3 循环移位还原）→ 把 `toppage`/firsturl 从 `resource/standalone_collection/index.html`（或 file:// 形态）改回带 `http(s)://` 的正式首页 URL（形如 `https://<host>/magica/index.html`）→ 原算法重加密。
   - 效果：`WebViewManager::loadURL` 自动走 `http` 分支（等于 `UrlConfig::web(2)` → 创建主游戏 webview），`EnterGameLayer`/`Http2Session::changeLine(line 3)` 复用该值发 enter-game 请求，恢复正常进游戏。
   - 涉及函数/字段：`GameConfig::firstUrl`（offset 0）、`firstUrls` 向量（+0x48）、`setToppage`(0x10018fc18)/`changeNextFirstUrl`(0x10018faf8)；解析入口 `GameConfig::loadConfig`(0x10018f28c)/`loadConfigByData`(0x10018ea30)/`decryption`(0x10018e900)。

2. **二进制补丁备选（若不想动配置）**
   - 把 `UrlConfig::Impl::setUrl`(0x100262ce4) 中 +0x2d8 的 `"resource/standalone_collection/index.html"` 改成 `"https://<host>/magica/index.html"`（或让 +0x290 与 +0x2d8 同值）——但仅当启动确实从 +0x2d8 取值时才生效，风险是 GameConfig 的 toppage 会覆盖它，故优先级低于 1。
   - `WebSceneLayer::init`(0x10018daac) 的 SDK 登录分支（`CBLGameSdk::isSDKLogin`）只在图鉴页 JS 触发后才进入，不需要动。

3. **登录链（若要完整复刻美服行为，可选）**
   - 美服 = 纯网页登录（WebViewWrapper + `login`/`resume`/`suspend` JS 命令）；国服在美服链路上外挂了 `CBLGameSdkWrapper`/`BLAuthApi`。若服务器侧接受网页登录，可让首页正常加载后走国服自带的 `WebViewWrapper` 登录；若必须 B 站账号，保留 `CBLGameSdkWrapper` 不动即可——它不影响图鉴决策。
   - 国服的 `checkLoginCallback` glue（`-[CBLGameSdkWrapper checkLogin]` 0x10024e268）只有图鉴页会调用；恢复正常首页后自然不再触发。

4. **网络层无需改**：两边同源（nghttp2/boost/http2::Http2SessionManager），域名随 GameConfig.json 的 toppage 换线即可；美服的 5 档域名表在国服对应物就是 GameConfig 的 firstUrls 向量。

一句话结论：国服"进图鉴（维护）模式"不是代码分支，而是 **GameConfig.json（字母循环移位加密）里 toppage/firsturl 被指到无 scheme 的 `resource/standalone_collection/index.html`**，由 `WebViewManager::loadURL` 的"无 http → FileUtils → WKWebView loadFileURL"规则落地为离线图鉴；美服没有 GameConfig 类，toppage 恒为 UrlConfig 硬编码的 `https://ios.magica-us.com/magica/index.html`，所以永远不进图鉴模式。最小改动 = 解密改 GameConfig.json 的 toppage 字段后重加密。

## 附录：关键地址速查
- 美服 URL 表函数：~0x1f3300–0x1f6500；`/magica/index.html` xref 0x1f511c；`#/TopPage` 0x1f51be；`resource/standalone_collection/index.html` 0x1f524a；`#/PurchaseTop` 0x1f5274；`ios.magica-us.com` 0x1f62f0
- 美服 standalone glue：0x26b7b8（`localDataCallback('<v>');` 构造，读键 `standalone_collection` 0xa0f6b8，空值走 `localDataCallback();` 0xa0f6d0）
- 国服 `UrlConfig::Impl::setUrl` 0x100262ce4（+0x290 / +0x2d8）；`WebViewManager::loadURL` 0x10001a634；`WebView::loadFile` 0x1001da108；`WebSceneLayer::init` 0x10018daac；`EnterGameLayer::init` 0x1000e158c；`Http2Session::changeLine` 0x10005ca80；`GameConfig::getFirstUrl` 0x10018fb64 / `setToppage` 0x10018fc18 / `decryption` 0x10018e900
- 国服 `checkLoginCallback(` 0x100e07409（builder 在 `-[CBLGameSdkWrapper checkLogin]` 0x10024e268 内 0x10024f0e8）
