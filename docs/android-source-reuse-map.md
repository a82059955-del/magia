# 安卓离线版源码复用图谱（75f7c800 快照分析）

> 源码：`~/Downloads/MAGIA-1.8.5-b1713001087-current-source-75f7c800.zip`
> 解包：`/tmp/magsrc/`。本图回答「安卓那边还有什么我们能用的」。

## 1. 架构对照（iOS 已镜像的部分 ✅）

| 安卓层 | 源码位置 | iOS 对应 | 状态 |
|---|---|---|---|
| 网页代理 | `CNWebProxy.java`（1375 行，shouldInterceptRequest + 本地文件） | NSURLProtocol + offline-web/www | ✅ |
| 传输层 | `offline/src/offline-transport.js`（同源 /magica/api/* → 本地，其余 403 屏蔽） | 协议层路由 + 静态回退 | ✅ |
| 离线服务 | `CNOfflineServer.java` + `offline/src/*.js`（**84 模块**） | JSC + engine.js（**56 模块**） | ⚠️ 见 §3 |
| JS 桥 | `CNOfflineHost.java`（addJavascriptInterface dispatch） | 无（iOS 网页走 XHR→协议层） | ✅ 不需要 |
| 假 origin | `CNOfflineFiles.ORIGIN="https://offline.magireco.invalid"` | 127.0.0.1:8980 + h2c | ✅ |
| 档案 | `CNOfflineSlots` + `offline/src/profiles.js` | 引擎 profileStore + magia_offline_slots.plist | ✅ |
| 资源安装 | `CNArchiveInstallTx.java`（18 包 zip 安装） | importResources（松散树合并）+ 文件共享 | ⚠️ 见 §4 |

## 2. 本轮刚从源码搬来的答案（phase4a）

- **启动门**（`CNOfflineEarly.java` L471-476）：`getDomainPath` → `200 {"resultCode":"success"}`；`resume/check` 同族。已加入 dylib 早答路由（协议层 + h2c 双通道）。
- **端点注入**（`CNOfflineEntry.getEndpoint`）：`{"status":200,"version":128,"endpoint":"<本地origin>"}` —— 游戏 API 基址由离线层喂本地。iOS 对应物 = base 域（GameConfig 改写，主计划 3b）的方向性答案。
- **启动策略**（`offline/native/OnlineStartupPolicy.h`）：`getDomainPath` 是唯一「启动请求」，403 时才判启动失败 —— 应答标准已明确。

## 3. 最大差距：引擎模块 56 vs 84 ⚠️

安卓现役服务源码 = **84 个模块**（`offline/src/`），iOS 侧 engine.js = **56 模块的旧构建**。新增模块清单（举例）：

- 内容类：`walpurgis`、`museum(-history/-missions)`、`mirror-finale`、`sumo(-ui)`、`daily-tower`、`group-battle(-pages/-periods/-missions)`、`puella-historia`、`puella-pillar`、`scene0-*`、`story-collection`、`selectable-gacha`、`support-gacha`、`event-*`（witch/tower/training/singleraid…）
- 基础设施类：`offline-bootstrap/entry/state/service/transport`、`native-continue`、`native-display-aliases`、`patrol`、`content-clock`、`arena-ranking-original-*`
- 账号内容类：`login-milestones`、`login-stories`（登录天数奖励/登录剧情——**不是 SDK 登录**，是游戏内容）

构建工具：`offline/tools/build-runtime.js`（源码在，可重建 engine.js）。**完全还原安卓版的最终形态 = 用 84 模块源码重建 iOS 引擎**（当前 56 模块先跑通主流程，重建放 Phase 6）。

## 4. 资源导入语义澄清

- `CNManualResourceImport` = 字体/个人媒体的手动导入（非 18 包）。
- 18 包 = `CNArchiveInstallTx` 的 **zip 归档安装**（校验 SHA-256 + 解包到 madomagi/）。
- iOS 现状：松散树合并已生效（`资源导入完成` ✓）；游戏删 Documents 暂存 = 游戏自有消化动作，Application Support 内已合并的副本不受影响。后续把 6 基础包按「完整树」导入即可，不需 zip。

## 5. 不需要搬运的（安卓特有）

- `CNAria2*`/`CNApkDownload`/`CNChunkedDownload` —— 下载器家族（iOS 走文件共享）。
- `CNHotUpdate*`/`CNJsDelta`/`CNOfflineDelta` —— 安卓增量热更（iOS 的 web 打包在 IPA）。
- `CN*Origin` 编号类（1045/167/170/…）—— 各版本迁移见证与校验（安卓升级链专用）。
- `CNCamera*`/`CNMatsuriMotion`/`CNRaid*`/`CNStockOverlap185` —— 安卓设备/版本修补。
- `CNBgm` —— 安卓的 BGM 播放绕行（原生 CRI 放不了才转 OGG 浮层）；**iOS 不需要**：BGM 内容（sound_native/bgm/*.hca）bundle 已带，播放走仓库既有 CRI 原生链（original/audio/SDKPlayer.h + voice.js）。

## 6. 待办（按依赖序）

1. [x] getDomainPath/resume/check 早答路由（phase4a 已加）
2. [ ] 真机验证 phase4a：注入成功 + 启动门应答 + 游戏离开加载界面
3. [ ] base 域（GameConfig 改写，安卓 getEndpoint 语义的 iOS 落地）
4. [ ] 资源完整树导入验收（6 基础包）
5. [ ] Phase 6：84 模块引擎重建（build-runtime.js）
6. [ ] BGM/语音接通验收：iOS 走仓库 CRI 原生链（不需安卓 OGG 绕行），资源从 madomagi 的 sound_native 提供
7. [ ] 全套早答/假应答与安卓 84 模块逐一对照
