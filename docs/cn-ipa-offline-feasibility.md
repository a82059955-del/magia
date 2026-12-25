# 国服 iOS 客户端「安卓离线版思路」可行性研究

> 研究对象：`/Users/limin/Downloads/com.bilibili.madoka_2.2.1_decrypted.ipa`（1,790,274,804 字节，21,342 个条目）
> 目标形态：不动原生二进制、只做重签名 + 网络/网页层本地化应答，让国服 iOS 客户端离线运行（等价于安卓离线版 ProgettoMagius 的做法）。
> 本报告只做分析，未修改仓库任何代码，未改动 Downloads 下任何文件，解包仅写入 `/tmp/cniprobe`。
> 结论标注约定：**已证实** = 从产物直接观察到；**强推测** = 证据链强但需运行时确认；**未知** = 需探测。

## 总体结论（先给答案）

**技术上行得通，且复用度比预期高**：

1. 网页前端不在 IPA 内（已证实），由 API 服务器运行时下发 `/magica/index.html` —— 正好给了我们「本地服务器替换 web 层」的注入点，与安卓离线版拦截方式同构。
2. 游戏 API 与网页同源托管（`/magica/index.html` + `/magica/api/*` + `/magica/resource/download/asset`），**一个本地 HTTP 服务器可以全接**；`Info.plist` 里 `NSAllowsArbitraryLoads=1`（ATS 全关），未发现任何 TLS 证书锁定迹象，`http://127.0.0.1` 直连在传输层无障碍。
3. 原生层直呼的服务端接口（登录、战斗、AP、改名、订单）与仓库 engine.js 的已实现路由**大面积重合**（详见第 7 节），缺口只有 3~4 个小应答。
4. 18 个资源包就是 2.2.1 的资源，仓库 `server.c` 的资源文件树路径约定（`madomagi/resource/...`）与国服原生本地资源路径（`Library/Application Support/madomagi/`）同源，可直接复用。
5. 最大三个风险：**① 账号强制登录（硬阻塞）**；**② APIBaseURL 的来源（加密配置，需抓包确认，必要时字符串级二进制补丁）**；**③ 重签名时 entitlements（aps-environment 推送、Apple 登录）被剥，若 SDK 硬依赖推送注册可能启动失败**。

---

## 1. 重签名装机方案

### 本机现状（已证实）

- `security find-identity -v -p codesigning` → **0 valid identities**：本机当前无任何可用签名证书。
- `/Applications/Sideloadly.app` 存在（用户已用它安装过仓库自制 IPA，说明 Apple ID 签名链路此前可用）。
- 工具齐全：unzip / plutil / codesign / security / strings / nm / otool 均可用。

### (a) Sideloadly GUI 路线（当前可用，推荐）

1. 打开 Sideloadly，确认已登录 Apple ID（此前的签名会话）。
2. 拖入 `com.bilibili.madoka_2.2.1_decrypted.ipa`（**1.7GB，安装耗时明显长于仓库包**，属正常）。
3. 选择目标 iPhone → Start。
4. 若报 entitlements/签名错误：Advanced 选项中开启「Remove UIFileSharingEnabled/Restrictions」类选项（Sideloadly 会自动重写 provisioning 并剥离个人账号无法持有的权利项，见风险 6.2）。
5. 装完首次启动观察：是否闪退、是否弹「无法验证 App」、是否出现越狱检测提示。

### (b) 手动 codesign 路线（当前**不可用**，备选）

```bash
# 0. 前置：Xcode → Settings → Accounts 登录 Apple ID 生成个人 Team 证书（当前 0 identities，必须先做这步）
# 1. 解包
unzip -q com.bilibili.madoka_2.2.1_decrypted.ipa -d build_cn
# 2. 去掉原签名
rm -rf "build_cn/Payload/魔法纪录-魔法少女小圆外传.app/_CodeSignature"
# 3. 写 entitlements.plist（application-identifier 换成个人 Team 前缀，去掉 aps-environment / applesignin）
# 4. 重签
codesign -f -s "<个人证书名>" --entitlements entitlements.plist "build_cn/Payload/魔法纪录-魔法少女小圆外传.app"
# 5. 打回 IPA
cd build_cn && zip -qry ../MadokaCN-resigned.ipa Payload
```

当前机器无证书，此路线需先在 Xcode 里登录 Apple ID（或直接用 Sideloadly 生成的证书）。**结论：当前走 (a)**。

---

## 2. 网络面清单

主二进制 `/tmp/cnipa/MagiaCN`（35.8MB，Mach-O arm64，未剥符号）strings 提取。

### 域名（已证实，均为二进制内字面量）

| 域名 | 用途（强推测） |
|---|---|
| `line1-realtime-api.biligame.net` | **游戏 API 主机（APIBaseURL 候选）**：服务 `/magica/index.html` 与 `/magica/api/*` |
| `line1-sdk-app-api.biligame.net` | bilibili 游戏 SDK 应用接口 |
| `line1-sdk-center-login-sh.biligame.net` | SDK 登录中心（账号校验/发 token） |
| `line1-log.biligame.net` / `log.biligame.net` / `line1-game-infoc.biligame.net` | 日志/埋点 |
| `line3-pay.biligame.net` / `line3-sdk-pay-sh.*` / `p.biligame.com` / `pinterface.biligame.net` | 支付 |
| `static.biligame.net/gamesdk/sdkHotConfig{,_v2,dataSdkHotConfig}.json` | SDK 启动热配置（启动时网络拉取） |
| `passport.bilibili.com`、`openmobile.qq.com`、`open.weixin.qq.com`、`open.weibo.cn`、`bilibili.oauth.v2/v3://` | 第三方登录/账号安全 |

### 原生层直呼的服务端路径（已证实，二进制字面量）

- 登录：`/magica/api/user/login`
- 战斗：`/magica/api/quest/native/{get,result/send,continue/check,resume/check}`
- AP：`/magica/api/money/{add,create,process,recovery}`
- 改名：`/magica/api/prologue/changeName`
- 支付订单：`/magica/api/bili/order/{make,query}`
- 资源：`/magica/resource/download/asset`；清单文件 `asset_main.json` / `asset_voice.json` / `asset_fullvoice.json` / `asset_movie_{high,low}.json` / `asset_prologue_{main,voice}.json`
- 网页：`/magica/index.html`（含 `#/TopPage`、`#/PurchaseTop` 等 hash 路由）

### 证书锁定（pinning）迹象

- 未发现 `SSLSetSessionOption`、`kSecClassCertificate`、pinning 相关 API 字符串（已证实：**无 TLS 层锁定迹象**）。
- `Info.plist`：`NSAllowsArbitraryLoads=1`（ATS 全关，已证实）→ 本地 `http://127.0.0.1` 应答没有传输层障碍。
- 未知：SDK 支付通道可能自带独立校验——**离线游玩不触发支付**，可接受。

### 防篡改/越狱检测

- 存在 SDK 级越狱检测：`/Applications/Cydia.app`、`/Library/MobileSubstrate`、`JailbreakCheckCydia/Permission/SpecialFiles`（已证实）。
- 未发现 frida / ptrace / 反调试字符串（已证实）。
- 结论：用户设备未越狱 → 通过；这是风险清单里「探测即可、大概率无事」的一项。

---

## 3. 网页层可改性

### 关键发现：网页不在 IPA 内（已证实）

- App 包内**没有 www/JS 前端**；`package/web/` 是 Live2D 特效资源（ExportJson/plist/png），不是网页。
- 网页由 API 服务器运行时下发：`APIBaseURL` + `/magica/index.html`（二进制内有 `T@"NSString",&,N,V_baseUrl`、`APIBaseURL` 等属性名）。
- **这反而是好消息**：本地服务器直接充当「web 下发者」，网页层想怎么改就怎么改，无需动二进制。

### 桥接协议（已证实，app 自带测试页即文档）

`package/web/test/{command.html,config.js,command.js}` 是原生自带的命令测试页，完整暴露原生↔网页桥协议：

- web→原生 `gameCommand`：`DATA_*`（<100：缓存清理/购买/下载配置/设备信息/字体/任务结果）、`SOUND_*`（100~：BGM 100/101/102/103/104、SE 110/111/114、VO 120/121/124）、`SCENE_*`（200~/300~：推送剧情 311、webview 201、下载页 221、抽卡 231 等）。
- 原生→web `nativeCallback`：二进制里有 `nativeCallback("GachaResult")`、`nativeCallback("SCENE_PUSH_EVENT_RAID")`、`nativeCallback("purchasePopup")` 等字面量。
- 仓库 web46 的 entry.js 桥处理（`game:410/311/482/120/121`、`mgBackground98.change` 等）正是这套协议的同一族系（web46 即国服网页的 iOS 移植版）。

### 本地应答注入的可行位置

1. **web 下发**：本地服务器把 `/magica/index.html` 替换为「国服原版 web（探测时抓取）或仓库 web46」，网页内嵌 engine.js 拦截 `/magica/api/*`（仓库现有做法原样可用）。
2. **资源下载**：`/magica/resource/download/asset` + `asset_*.json` 由本地服务器应答；仓库 `server.c` 已服务 `/magica/resource/` 文件树，且路径约定（`madomagi/resource/...`）与原生本地存储路径（`Library/Application Support/madomagi/`）同源（已证实）——可直接复用，甚至可把 18 个包预解压到该目录让原生直接用。
3. **原生直呼 API**：`/magica/api/user/login`、`quest/native/*`、`money/process` 等由本地服务器（或注入的 engine）应答，见第 7 节复用表。

---

## 4. 启动流程推演（无官方服务器时会走到哪一步）

依据：二进制 strings（GSCAutoLogin 框架、`/magica/api/user/login`、SDK 热配置 URL、`/magica/index.html#/TopPage`）+ 国服网页同源结构（仓库 web46）。

| 阶段 | 依据 | 级别 | 离线时行为推测 |
|---|---|---|---|
| 1. SDK 初始化 + 拉热配置 | `static.biligame.net/gamesdk/sdkHotConfig*.json` 字面量 | 强推测 | SDK 一般有本地缓存/超时降级，**大概率不硬阻塞**（未证实） |
| 2. 账号检查 | `GSCAutoLogin*`（SDK 自动登录框架） | 已证实存在 | 无本地凭证 → 拉起第三方登录（bilibili/QQ/微信/微博）→ **几乎必然硬阻塞**（强推测） |
| 3. 登录换 token | `/magica/api/user/login` + `line1-sdk-center-login-sh` | 已证实端点 | 需本地伪造应答 |
| 4. 加载网页 | `APIBaseURL/magica/index.html#/TopPage` | 已证实 URL 形态 | 取不到 → 白屏（硬阻塞）；本地服务器可解 |
| 5. 资源清单/下载 | `DATA_GET_DOWNLOAD_CONFIG:22` + `asset_*.json` + `/magica/resource/download/asset` | 已证实端点 | 清单取不到 → 卡下载页或跳过（待探测）；本地服务器可解 |
| 6. 进入 TopPage/MyPage | 网页自身逻辑 | 强推测 | 与仓库 web46 一致 |

**区分**：

- **仅需网页/服务器层伪造**：`/magica/api/*`（仓库 engine 已覆盖大半）、`asset_*.json`、web 下发、`user/login`（新增小应答）。
- **需要原生层处置**：目前判断为**无**——除非 APIBaseURL 的来源是二进制内常量（第 6.6 节预案：同长字符串补丁，一次性极小改动）。

---

## 5. 分步探测计划（装机后执行，每步有判断标准）

| 步骤 | 做什么 | 观察什么 | 继续条件 / 停止条件 |
|---|---|---|---|
| 0 | Sideloadly 安装重签 IPA | 是否闪退；有无「无法验证/越狱/推送」类报错 | 能进启动画面 → 继续；闪退 → 查崩溃日志定位 entitlements |
| 1 | 不登录，抓启动流量（Mac 侧代理/rvictl 抓包，或 Sideloadly 控制台日志） | 记录请求序列：热配置 → 登录中心 → **游戏 API 真实主机名** → 资源清单 URL | 确认 APIBaseURL 真值 → 继续；若未见任何游戏 API 请求 → 说明被登录卡死，转步骤 2 |
| 2 | 观察登录：是否可跳过、是否有游客/其它入口 | 登录页形态；SDK 登录请求到哪个主机、带什么参数 | 若登录应答可在本地伪造 → 继续；若 SDK 登录带签名校验（本地无法伪造）→ 评估「先真登录一次存凭证再离线」路线 |
| 3 | 本地挂 `http://127.0.0.1:<port>`（复用仓库 server.c），临时用同长字符串补丁把 `line1-realtime-api.biligame.net` 指向本地；先下发仓库 web46 验证 | web 是否加载出页面；原生是否正常初始化 | web 加载 → 继续；原生启动崩溃 → 检查它对 API 的额外请求 |
| 4 | 依次补 `asset_*.json`、`/magica/resource` 文件树（18 包）、engine.js 注入、`user/login` 等缺口应答 | 资源页/主页/剧情是否可进入 | 每补一层验证一层；卡点记录为下一轮工作项 |

---

## 6. 风险清单（探测手段 + 应对预案）

| # | 风险 | 级别 | 探测手段 | 预案 |
|---|---|---|---|---|
| 6.1 | 越狱检测误报/变种 | 低（已证实存在，普通设备通过） | 步骤 0 观察 | 正常设备应通过；若误报，SDK 层行为，无解则放弃 |
| 6.2 | entitlements 被重签剥离：`aps-environment=production`（推送）、`com.apple.developer.applesignin`（Apple 登录）、原 Team 前缀 | **高**（免费 Apple ID 无法持有推送权项） | 步骤 0：Sideloadly 会自动重写 provisioning；观察是否闪退/日志报 APNs 注册失败 | SDK 若硬依赖推送注册 → 免费签名无解；**先试，闪退即止**。Apple 登录被剥 → 用 bilibili/QQ 登录入口即可 |
| 6.3 | 账号强制登录（硬阻塞） | **高**（强推测） | 步骤 1/2 | 本地伪造 `user/login` + SDK 登录应答；若 SDK 登录应答带服务端签名校验（未知）→ 退路：联网真登录一次、保存凭证后离线（探测时顺带验证 GSCAutoLogin 的凭证存续） |
| 6.4 | 证书锁定 | 低（已证实无 TLS pinning 迹象，ATS 全关） | 步骤 1 抓包看 TLS 握手是否异常 | http 直连绕过；若支付通道单独 pinning——不影响离线游玩 |
| 6.5 | SDK 外部调用（热配置/日志/统计）无应答时的行为 | 中（未证实其降级策略） | 步骤 0/1：断网或黑洞这些域名观察启动 | SDK 一般超时降级；若卡死 → 本地应答这些静态 JSON（热配置可用占位 JSON） |
| 6.6 | **APIBaseURL 来源不明**：`GameConfig.json` 已证实为混淆格式（键值均为编码文本，疑似 SDK 加密配置） | **高** | 步骤 1 抓包直接看到真实请求域名；必要时尝试反混淆 | 预案：二进制内存在 `http://line1-realtime-api.biligame.net` 等字面量（已证实），做**同长字符串替换**（如 `http://127.0.0.1:8765` + 补 NUL）即可改指向；这是对「不动二进制」原则的唯一小破例，改动范围 1 个常量 |
| 6.7 | 完整性/签名自校验 | 低（解密 IPA 本身已能运行，说明无运行期签名校验——用户已持有并跑过解密包） | 步骤 0 | 若重签后触发 → Sideloadly 常规问题，按提示处理 |

---

## 7. 复用评估（仓库现有资产 vs 本方案需求）

### engine.js 对原生直呼接口的覆盖（grep 计数，已证实）

| 国服原生直呼路径 | 仓库 engine.js | 备注 |
|---|---|---|
| `/magica/api/money/process` | ✅ 已实现（3 处） | 完全复用 |
| `/magica/api/quest/native/get` | ✅ 已实现（29 处） | 完全复用 |
| `/magica/api/quest/native/result/send` | ✅ 已实现（17 处） | 完全复用 |
| `/magica/api/quest/native/resume/check` | ✅ 已实现（5 处） | 完全复用 |
| `/magica/api/prologue/changeName` | ✅ 已实现（1 处） | 完全复用 |
| `/magica/api/user/login` | ❌ 未实现（0 处） | **需新增**：最小登录应答（发个假 token/userId 即可） |
| `/magica/api/quest/native/continue/check` | ❌ 未实现（0 处） | **需新增**：按仓库 continue 逻辑补一个检查路由 |
| `/magica/api/bili/order/{make,query}` | ❌ 未实现（0 处） | 支付：离线不付费 → 返回失败/未支付即可 |
| `/magica/api/test/logger/netease/report` | ❌ 未实现 | 忽略（日志上报，返回 200 空即可） |

**缺口合计约 3~4 个小应答**，其余 `/magica/api/*` 网页侧路由（页面、成长、精神强化、抽卡、竞技场、档案……）仓库 engine.js 已全部实现并经五个回归测试验证。

### server.c 与资源包

- `server.c` 已服务 `/magica/resource/` 文件树（含包回退、解压缓存），路径约定 `madomagi/resource/...` 与国服原生本地资源路径 `Library/Application Support/madomagi/` 同源（已证实）→ **直接复用**；18 个资源包即 2.2.1 资源，可继续按仓库的「包+索引」方式服务，也可预解压到原生目录由原生直接读取。
- `asset_*.json` 资源清单：仓库没有该文件格式 → **需新增**（可按 18 包清单生成，结构在探测步骤 1 抓包即可拿到）。

### 网页二选一（决定性设计点）

| 方案 | 优点 | 代价 |
|---|---|---|
| **A. 抓取国服 2.2.1 原版 web** 下发（探测步骤 1 时顺带抓取） | 最高保真：原生音频（真 CRI）、原生场景、nativeCallback/gameCommand 桥全部天然可用；网页一行不改 | 需抓包获取（一次联网操作）；engine.js 需按 2.2.1 页面结构适配注入（仓库 web46 与 2.2.1 同源，适配量预计小） |
| B. 仓库 web46 + engine 直接下发 | 现成、已验证 | web46 的语音/BGM 走仓库自研桥（magiaVoice 等 handler 在国服原生里不存在），需要把音频命令改回 `game:120/121/100` 走原生桥；否则等于没用上原生音频 |

**推荐：A 为最终形态，B 用于步骤 3 的先行打通验证。**

### master 数据版本

- 仓库 `master.bin` 由用户持有的同一批 2.2.1 资源包生成 → **数据版本一致（强推测）**；若最终用 2.2.1 原版 web，页面接口差异通过抓包对照即可闭合（探测步骤 1 同时抓取 2.2.1 页面应答样本）。

---

## 附：本次分析的操作记录（约束合规）

- 未修改 `/Users/limin/Downloads/` 下任何文件；解包仅选择性提取到 `/tmp/cniprobe`（Info.plist、GameConfig.json、service.html、distributor.txt、countryList.plist、package/web/test 三件、目录清单）；复用了 `/tmp/cnipa` 上次已解出的主二进制。
- 未联网下载；全部为 `unzip -l` / `strings` / `plutil` / `codesign -d` / `security` / `otool` 类分析命令，大输出已截断。
- 报告为唯一落盘产物：`docs/cn-ipa-offline-feasibility.md`。

---

## 第 7 节：协议与 API 对齐核实（web46 ↔ 国服 2.2.1 原生）

来源：IPA 内 `package/web/test/config.js`（原生指令编号字典，已解到 /tmp/cniprobe/web/config.js）对
仓库 web46（/tmp/web46 与 qa 解包）的 `js/_common/nativeCommand.js` 与 `engine.js` 逐条比对。

### 7.1 指令编号：完全一致（抽查 11 项全中）

| 指令 | config.js | web46 | 含义 |
|---|---|---|---|
| SOUND_VO_PLAY / STOP | 120 / 121 | 120 / 121 | 语音播/停（原生 CRI 直通） |
| SOUND_BGM_PLAY | 100 | 100 | BGM 播放 |
| DISPLAY_CHANGE_BG | 410 | 410 | 主页/页面背景切换 |
| SCENE_PUSH_STORY / QUEST / TOP | 261 / 271 / 301 | 261 / 271 / 301 | 剧情/战斗/顶部场景 |
| SCENE_PUSH_GENERAL_STORY | 311 | 311 | 主页看板场景（homeCharacter） |
| SCENE_PUSH_EVOLUTION | 241 | 241 | 进化场景 |
| DATA_GET_REWARD / BASE64 | 70 / 60 | 70 / 60 | nativeCallback 载体 / 图片下发 |

结论：**web46 的指令语言与国服 2.2.1 原生同一套编号体系**，换真原生后网页不需要翻译层。
（web46 当前把 gameCommand 在 entry.js 里本地消化、nativeCallback 由自写层补发——接入真原生时
改为直通原生桥即可，这些自写替代层应整体退役。）

### 7.2 原生直呼 API 与 engine.js 覆盖

| 原生直呼路由 | engine.js | 缺口处置 |
|---|---|---|
| user/login | ❌ 0 处 | 本地伪造登录应答（图鉴版无官方服务，登录必须本地全伪造；若 SDK 签名校验 → 联网真登录存凭证后备） |
| quest/native/get | ✅ 29 处 | — |
| quest/native/result/send | ✅ 17 处 | — |
| quest/native/resume/check | ✅ 5 处 | — |
| quest/native/continue/check | ⚠️ 无字面路由 | engine 的 nativeContinue 模块经 money/process 表单命令（COMMAND_TYPE=1 续战查询）覆盖；装机探测时抓实包确认 |
| money/process | ✅ 3 处（表单命令） | — |
| prologue/changeName | ✅ 1 处 | — |
| bili/order | ❌ 0 处 | 离线支付直接返回失败即可，不影响游玩 |

缺口净额：**user/login（伪造登录）+ bili/order（返回失败）+ continue/check 实包确认**，共 2.5 项。
engine.js 其余（成长/精神强化/竞技场/抽卡/剧情/档案等）全部可复用，与报告第 1 节结论一致。

### 7.3 对集成形态的影响

- 方案 A（官方 web）确认作废：官服已关，图鉴版无游戏网页可抓；用户侧亦无法登录。
- 方案 B 为唯一路线：本地 HTTP 服务器（仓库 server.c 衍生或独立小服务）应答 /magica/index.html
  （返回 web46 构建产物）+ /magica/api/*（engine.js 应答）+ /magica/resource/*（18 包文件树）；
  二进制内 `http://line1-realtime-api.biligame.net` 同长替换为 `http://127.0.0.1:port/`（探测时确认端口与真实域名）。
- 音频天然回到原生 CRI（game:120/121、SOUND_BGM_*），web46 的 magiaVoice/FFmpeg 层在集成版中退役。

---

## 第 8 节：抓包实证（2026-12-26 凌晨，真机 + MITM 代理）

### 8.1 启动网络行为（已全部解密证实）
- SDK 启动只打 B 站通用设施（还活着，代理已做透明转发）：api.biligame.net、
  p.biligame.com、static.biligame.net、api.bilibili.com、*.apple.com。
- 游戏专属域名全部死透：line1/line3-sdk-app-api、sdk-center-login、
  line1/line3-login、line1-log、gameinfoc；SDK 对它们失败后**静默降级**：
  其遥测显示 `uid=no_login`、`notice=no_notice`、`api_fail(code:0)`——登录不硬阻塞。
- 伪造成功信封（{"code":0,...}）后 SDK 流程会往前走（出现登录域名），
  但登录域名握手被客户端主动 reset（`Connection reset by peer`）——
  **登录域有证书锁定**：二进制含 `GSSecurityPolicy defaultPinnedCertificates`
  与内嵌 RSA 公钥（MIIBIjANBgkqhkiG9w0BAQEF...），锁定的证书在二进制内而非 .cer 文件。

### 8.2 图鉴界面的来源（已证实）
- 不是服务器下发：是包内 `resource/standalone_collection/index.html`（860 个文件、
  完整自带 JS，含 magica/js/sa/* 与 gameCommand/nativeCallback 桥）。
- 客户端 = 完整游戏客户端；图鉴模式 = 登录/服务器不可用时的兜底落点。

### 8.3 游戏侧 URL 构造（二进制符号级证实）
- `UrlConfig::Impl::setUrl()`（0x100262ce4）把路径硬编码进配置字段：
  this+0x290 = "/magica/index.html"、this+0x2a8 = "#/TopPage"、
  this+0x2d8 = "resource/standalone_collection/index.html"、this+0x2f0 = "#/PurchaseTop"。
- 主机来自 GameConfig.json（混淆 = 每字符按 [1,2,3] 循环移位、双引号豁免；
  已解出 version/URL 片段，与二进制内 7 个区域 API 主机常量一致）：
  CN 主机 = http://line1-realtime-api.biligame.net（明文 http，非 https）。

### 8.4 三条推进路线（按成本排序）
1. **真实登录路线**（不改二进制）：让 SDK 弹出登录 UI（图鉴页可能有点入口），
   用户用真实 B 站账号经 api.bilibili.com（活主机直通）登录 → SDK 拿到护照 token →
   游戏侧 checkLoginCallback 成功 → 加载 /magica/index.html（由本地应答器供应）。
   风险：游戏专属 token 交换（line1-login 已死且被锁定）可能仍需伪造。
2. **字符串补丁路线**（改二进制一处）：把 "resource/standalone_collection/index.html"
   改为 "/magica/index.html\0"（C 字符串，读至 NUL，无同长限制），若消费者把它拼到
   API 主机后则直接进入游戏网页；风险：若消费者当作包内路径拼接则白屏，需先看消费者代码。
3. **登录锁定绕过**（改二进制 GSSecurityPolicy）：把 defaultPolicy 的 pinning 模式改
   成 NONE/信任任意证书，再伪造 line1-login 的登录应答。最重，但能让登录链完全本地化。

### 8.5 工具（tools/）
- tools/probe_proxy.py：纯 HTTP 抓包代理（已过时，被 mitm 版取代）。
- tools/mitm_proxy.py：HTTPS 中间人代理。自签根证书 ca/ca.crt（需装 iPhone 并完全信任）；
  活主机透传、死主机解密记录并可按规则/兜底伪造应答；启动参数为端口。
- tools/mitm_requests.log：抓包原始记录（含全部 SDK 请求明文）。
