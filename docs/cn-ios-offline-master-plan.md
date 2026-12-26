# 国服 iOS 离线化总规划（Master Map）

> 目标：把用户持有的国服 iOS 图鉴版客户端（com.bilibili.madoka 2.2.1，解密 IPA），
> 按「完全还原安卓离线版」的准则，改造为完整游戏的本地离线客户端。
> 本文档整合 2026-12-25/26 全部分析结论，作为后续工作的唯一基准图。

---

## 0. 目标与准则

- **绝对标准**：安卓离线版 v1.8.5（b1713001087）+ 其全部 18 个资源包。
- **实现形态**（已定，决策见第 6 节）：**真原生 + 注入导管**——
  不动国服原生引擎，注入一个自研 dylib，进程内应答 `/magica/api/*`，
  让图鉴客户端变回完整游戏。这是安卓离线版（DEX 补丁 + Rhino 引擎 +
  shadowhook + 打包网页）在 iOS 上的逐项对应物。
- **许可纪律**：不发布国服二进制/资源；补丁以脚本与源码形式存在于仓库；
  借用 GPL 组件（Story Studio 等）时遵守其许可证。

---

## 1. 双端完整对比

### 1.1 总体形态

| 维度 | 安卓离线版 | 国服 iOS（图鉴版） |
|---|---|---|
| 载体 | 原版 CN 客户端 + 补丁 DEX（209MB） | 原版 CN 客户端解密 IPA（1.79GB） |
| 性质 | 完整游戏客户端 | 完整游戏引擎 + 图鉴专用资源子集（关服纪念版） |
| 网页 | 完整游戏网页打包进 APK（assets/magia） | 只有图鉴网页（standalone_collection，860 文件 15MB） |
| 游戏资源 | 不打包，安装时下载 18 包（≈12.7GB） | 打包图鉴子集 2.66GB（见 1.3） |
| 网络 | 无网络：进程内应答 | 依赖已死的 biligame 服务器（启动即落入图鉴兜底） |
| 登录 | 被进程内引擎旁路 | SDK 登录链（域名已死 + 证书锁定）失败后静默降级 |

### 1.2 架构逐项对应（安卓四件套 → iOS 对应物）

| # | 安卓组件 | 实现 | iOS 对应物 | 状态 |
|---|---|---|---|---|
| 1 | 代码注入 | 补丁 DEX（CNOfflineEntry 等） | Mach-O 加 `LC_LOAD_DYLIB` 注入自研 dylib | ❌ 未做（主要工程） |
| 2 | 离线引擎宿主 | Rhino 跑 service.js（offline/src 打包） | **JavaScriptCore**（系统自带）跑 engine.js | ❌ 未接（引擎本身已备好） |
| 3 | 网页 API 路由 | WebView 注入 `CNOfflineHost.dispatch` JS 接口 | 网页由本地托管/打包，ajax 层直接指向本地 | ⚠️ 网页有（web46），托管未定 |
| 4 | 原生直呼 API 路由 | shadowhook 钩游戏原生 HTTP（MagiaOffline.so） | dylib swizzle **NSURLSession** 拦 `/magica/api/*` | ❌ 未做 |
| 5 | 启动选档 | `CNOfflineEntry.beforeGame` 启动前选档菜单 | dylib 在游戏启动前弹选档 UIWindow | ❌ 未做 |
| 6 | 资源安装 | aria2 下载 + CNArchiveInstallTx 解包 + madomagi.db 登记 | 同构：解包导入 + `madomagi.db` 登记（原生 DB 已在） | ❌ 未做（机制明确） |
| 7 | 存档 | 原生 DB + CNOfflineSlots 多档 | 原生 DB 或注入层本地文件 + engine.js profiles | ⚠️ 引擎侧已有，存储待接 |
| 8 | BGM 浮层 | CNBgm.java（预转 OGG） | **不需要**：真原生 CRI 直接播 HCA（game:100） | ✅ 原生自带 |

### 1.3 资源对比（全量核对）

**安卓 18 包（≈12.7GB，完整全集）：**

| 包 | 大小 | 内容 | iOS 包内对应 |
|---|---|---|---|
| cn_base_00_db | 7.4MB | 数据库基座 | 原生 madomagi.db 部分重叠 |
| cn_base_01_json | 5.7MB | JSON 基座 | — |
| cn_base_02 | 958MB | 图鉴图片 | card/ 152MB + 部分有 |
| cn_base_03 | 1.42GB | 资源 | 部分（mini 等） |
| cn_base_04 | 791MB | 背景图 | bg/ 2.6MB（**大缺**） |
| cn_base_05 | 916MB | 资源 | 部分 |
| cn_base_06 | 1.14GB | 战斗模型/特效 | effect/ 仅 story+quest（**缺演出类**） |
| cn_js_update_v2 | 312MB | 网页/JS 更新 | —（网页需自备） |
| cn_magica_resource | 399MB | 资源 | 部分 |
| cn_offline_update | 488MB | 离线更新 | — |
| cn_scenario_img | 517MB | 剧情图 | scenario 157MB（**缺 ¾**） |
| cn_scenario_update | 193MB | 剧情更新 | — |
| cn_voice_01 | 1.99GB | 语音① | voice/ 293 条（**缺 2 万+**） |
| cn_voice_02_done | 1.80GB | 语音② | 同上 |
| movie | 1.42GB | 动画① | movie/ 3 段序章（**大缺**） |
| movie2 | 1.40GB | 动画② | 同上 |
| magia-1.8.0-*（2 个） | 0.3GB | 安卓安装器输入 | —（iOS 不需要安装器） |

**iOS 包内资源（2.66GB，图鉴子集）：**
- image_native 2.35GB：mini 1.24GB/3298（迷你动画，✅近全）、live2d 587MB/10197（✅近全）、card 152MB/1624（✅近全）、effect 354MB（**仅 story 759 + quest 146**）、chara/scene/bg/art 少量
- sound_native 128MB：jingle 1236、surround 814、**voice 仅 293**、**bgm 仅 8**、se 2、fullvoice 101
- scenario 157MB、movie 3 段、quest 9.2MB、fonts 33MB、standalone_collection 15MB

**结论**：图鉴已覆盖「角色展示所需」（卡面/Live2D/迷你动画）；完整游戏需补
≈7–10GB（全语音、252 首 BGM、全剧情图、演出特效与动画、战斗模型）。
补法 = 安卓同款导入机制（1.2 第 6 行）；图鉴已覆盖部分按 `madomagi.db` 登记项跳过。

### 1.4 网页对比

| 项 | 安卓 | iOS |
|---|---|---|
| 游戏网页 | CN 原版网页（打包进 APK） | **仓库 web46**（CN 网页转换版，协议已逐条比对一致） |
| 图鉴网页 | — | standalone_collection（图鉴模式兜底用） |
| 协议一致度 | 原生自配 | config.js 指令编号 11 项抽查全中；gameCommand/nativeCallback 同构 |

### 1.5 音频对比

| 项 | 安卓 | iOS |
|---|---|---|
| 播放 | 真原生 CRI（游戏内）+ CNBgm 浮层 OGG | **真原生 CRI**（完整版 ADX2 在二进制内，HCA v2 原生可解） |
| 解密 | CRI decrypter + key | CRI 原生链路（key 0x01393A51 已确认） |
| 仓库后备 | — | FFmpeg HCA→AAC 路（已验证可用，仅兜底） |
| 结论 | — | 音频**零开发**：原生直通；LE 版 CRI 的教训全部作废 |

### 1.6 数据/引擎模块对比

- 安卓 offline/src = **82 个模块**（含 bootstrap/entry/service/state/transport 基础设施、
  gacha 系列 6 个细分、arena 系列 6 个、group-battle 系列 4 个等）。
- 仓库 engine.js（web46 产物）= **56 个引擎模块**（含 session/offline-transport/profiles
  基础设施），为同源移植，与安卓 82 个是**合并/拆分对应**，功能面已基本对齐。
- **引擎侧确认缺口（3 个路由）**：`/magica/api/user/login`（伪造登录应答）、
  `/magica/api/bili/order/*`（离线支付返回失败即可）、
  `/magica/api/quest/native/continue/check`（nativeContinue 模块疑似已覆盖，
  需实测确认；若非，补一个路由）。
- UI 类模块（sumo-ui/stone-purchase-ui/player-input-ui）由 web46 的 CN 原版页面承担，无需移植。

### 1.7 附加功能对比（安卓超原版的加装件）

| 安卓加装 | iOS 复刻路径 | 状态 |
|---|---|---|
| 多档存档 + 启动选档 | engine.js profiles 已有 + 注入层启动菜单 | 引擎✅/入口❌ |
| 进度预设（新号/100级/全解锁） | createInitial/materializeTemplate 已实现 | ✅ |
| 剧情编辑器 Story Studio | 独立网页应用，照搬（GPL 合规），任意 WebView 可跑 | 未搬 |
| 存档编辑器 magiasave | Python 桌面工具复用 或 网页化 | 未搬 |
| 回归卡池/登录故事/周年数据 | engine.js loginStories/activityTimeline/eventRecords 等已覆盖 | ✅ |

### 1.8 网络与安全对比

| 项 | 安卓 | iOS |
|---|---|---|
| API 主机 | 进程内，无网络 | `http://line1-realtime-api.biligame.net`（明文，ATS 全关） |
| SDK 登录 | 旁路 | 域名已死；登录域证书锁定（GSSecurityPolicy + 内嵌 RSA 公钥） |
| 进程内化后 | — | 锁定/登录问题**整体消失**（请求不出进程） |
| 图鉴兜底 | 无 | 登录失败 → standalone_collection（需注入层把游戏模式强制出来） |

---

## 2. 资产盘点（全部可复用，附来源）

| 资产 | 来源 | 用途 |
|---|---|---|
| engine.js（web46 构建产物，56 模块） | 仓库/安卓同源移植 | 进程内离线引擎本体（JSC 宿主加载） |
| master.bin | 18 包生成 | 资源/数据目录（catalog） |
| web46 网页 + MagiaWeb46.zip | 仓库 | 打包进 IPA 的游戏网页 |
| patch.py 七补丁（bind_engine/nativeCallback 补发等） | 仓库 | 网页补丁管线复用 |
| server.c / Packs.h | 仓库 | 过渡期 Mac 侧应答器；包校验逻辑复用 |
| 五套回归 + check_layout | 仓库 | JSC 侧引擎验收标准 |
| tools/mitm_proxy.py | 本轮 | 注入层验证的抓包/伪造工具 |
| 二进制分析结论（UrlConfig 偏移、GSSecurityPolicy、GameConfig 混淆规则、API 主机清单、指令协议 config.js） | 本轮 | 注入层 hook 目标已全部定位 |
| HCA 解密 key（0x01393A51）、HCA v2 结论 | 前轮 | 音频后备链（不需要原生时） |
| FFmpeg AAC 播放器（AACPlayer 等） | 前轮 | 音频兜底（预计退役） |
| 18 资源包 + 图鉴 IPA + 安卓源码 ZIP | 用户 | 资源导入源 + 对照基准 |

---

## 3. 差距清单（按层，全部条目）

**A. 注入层（本轮工作的主体）**
1. Mach-O `LC_LOAD_DYLIB` 注入工具（自写或移植，需处理 arm64 单一架构、代码签名后重签）
2. dylib 骨架：加载即运行（+load/constructor）、日志、最小 UI 能力
3. JSC 宿主：加载 engine.js、注入 window/桥对象、跑 dispatch
4. NSURLSession swizzle：拦 `/magica/api/*` 路由到 JSC 引擎
5. 启动选档 UI（对应安卓 beforeGame）
6. 游戏模式强制（绕过图鉴兜底：改 UrlConfig 消费侧或拦截 checkLoginCallback 路径）
7. 存储对接（engine.js profiles 的本地持久化）

**B. 引擎层（小补丁）**
8. `/magica/api/user/login` 应答
9. `/magica/api/bili/order/*` 失败应答
10. continue/check 实测与补全（若缺）

**C. 网页层**
11. web46 打包进 IPA（+patch.py 管线）
12. 网页加载路径接入（本地托管或包内加载）

**D. 资源层**
13. 18 包导入机制（解包 → 原生目录 → madomagi.db 登记 → 跳过图鉴已有项）
14. 完整性校验（复用 Packs.h 的 SHA-256 清单）

**E. 验证层**
15. 全功能实机验收（见第 5 节）

---

## 4. 路线图（7 个阶段，含验收与风险）

### Phase 0 — 基线冻结（0.5 天）
- [ ] 仓库现状提交冻结；五套回归 + check_layout 全绿复跑
- [ ] 三份输入校验：图鉴 IPA SHA、18 包 SHA、安卓源码可用性
- 验收：`node` 全测试通过；SHA 清单落档

### Phase 1 — 最小注入验证（1–2 天）★首个技术关口
- [ ] 写/移植 LC_LOAD_DYLIB 注入器（改 Mach-O 头 + 重签）
- [ ] 空 dylib：`+load` 打日志、显示 toast/弹窗（证明代码能跑）
- [ ] Sideloadly 装机验证
- 验收：打开图鉴客户端出现我们的标记
- 风险：重签/注入失败（对策：改用 LC_MAIN/constructor 顺序、objc runtime 注入调试）；免费 Apple ID 签名对 dylib 的兼容性（对策：用 Sideloadly 同款签名链）

### Phase 2 — JSC 引擎 + 登录旁路 + 游戏网页加载（2–3 天）
- [ ] dylib 内启动 JSC、加载 engine.js、注入存储桥
- [ ] 应答 `/magica/api/user/login` + bili/order（引擎小补丁 8–10）
- [ ] 强制游戏模式：定位并拦截图鉴兜底（先试字符串补丁法：`standalone_collection` 消费侧；备选 checkLoginCallback 拦截）
- [ ] web46 打包进 IPA；游戏网页成功加载
- 验收：客户端启动后出现**完整游戏主页**（web46），档案创建可用
- 风险：游戏模式切换点与预期不符（对策：备选两条路——真实登录凭证缓存 / GSSecurityPolicy 解锁后伪造登录）；JSC 与引擎的 Node API 差异（对策：补齐 polyfill）

### Phase 3 — 原生直呼接口接线（1–2 天）
- [ ] NSURLSession swizzle 实现 `/magica/api/*` 进程内路由
- [ ] quest/native/get·result/send·resume/check·money/process 全链路
- 验收：真原生战斗从发起到结算全通（第一次真打验证 quest/native 返回格式）
- 风险：iOS 原生对战斗数据的解析与安卓有差异（对策：抓包对比修复引擎字段）

### Phase 4 — 资源导入（1–2 天）
- [ ] 18 包导入器（解包 → 原生目录 → madomagi.db 登记 → 跳过已有项）
- [ ] 完整度校验报告
- 验收：抽卡/养成/战斗演出资源、全语音、全 BGM 就位
- 风险：iOS 原生资源路径约定与安卓有差异（对策：以二进制内 resource/ 路径字符串为准）

### Phase 5 — 全功能验收（2–3 天，逐项对照安卓）
- [ ] 战斗（普通/竞技场/活动）、养成（强化/精神强化/属性强化/合成）、抽卡（含演出）、
  剧情（主线/支线/登录故事）、商店/任务/礼物、档案管理、图鉴
- [ ] 音频：语音（game:120/121）、BGM（game:100）真 CRI 播放
- [ ] 性能：满记档全解锁的响应速度（原生 DB vs JSON 的差距是否消失）
- 验收：对照安卓离线版逐项打勾；仓库回归移植到 JSC 侧全绿

### Phase 6 — 附加功能（2–3 天）
- [ ] 启动选档 UI（对应安卓 beforeGame）
- [ ] Story Studio 移植（GPL 合规声明）
- [ ] 存档编辑器（桌面工具复用或网页化）
- 验收：三档预设切换、备份恢复、编辑器基本流程

### Phase 7 — 收尾（1 天）
- [ ] 文档：安装步骤（用户侧）、资源导入说明、许可清单
- [ ] CI：补丁脚本可重复构建（注入器 + 打包脚本）
- [ ] 仓库纪律复核：无国服二进制/资源入库

**总工期预估：10–16 个工作日（瓶颈在 Phase 1/2 的注入与模式切换，其余阶段高度并行可压缩）。**

---

## 5. 总验收标准

1. 完全离线：断网状态下客户端从启动到战斗/抽卡/剧情全流程可用；
2. 功能对齐：对照安卓离线版 82 模块功能面逐项无缺失（引擎三缺口补完）；
3. 资源对齐：18 包全部导入且校验通过；
4. 音频对齐：语音/BGM/SE 原生 CRI 播放，与国服原版行为一致；
5. 存档对齐：多档/预设/备份/恢复可用；
6. 附加功能：选档菜单、Story Studio、存档编辑器可用；
7. 回归全绿：五套测试移植 JSC 侧通过。

---

## 6. 决策记录（含弃用方案）

| 决策 | 结论 | 依据 |
|---|---|---|
| 目标架构 | 真原生 + 注入导管 | 安卓离线版同构；技术上三件套（资源/引擎/网页）已齐备 |
| 弃：本地 HTTP 服务器 + 域名替换 | 仅作过渡 | 需要常驻服务器/TLS 处理，且登录链仍被锁定 |
| 弃：伪造 SDK 登录（MITM） | 仅作观察手段 | 登录域证书锁定（GSSecurityPolicy+内嵌公钥），进程内化后无意义 |
| 弃：FFmpeg 音频（仓库现役） | 降级为兜底 | 真原生 CRI 完整版可用 |
| 弃：LE 版 CRI SDK | 彻底退出 | LE 解不了 HCA v2，三路全败已证 |
| 弃：逆向/链接国服二进制、安卓 .so | 不可行/不可为 | 可执行文件不可链接、iOS 限制、版权与 CRI 授权 |
| 保留：仓库 Magia app | 双轨 | 作为开发工具宿主与编辑器载体，不并入主线 |

---

## 7. 风险登记表

| 风险 | 概率 | 影响 | 缓解 |
|---|---|---|---|
| 图鉴模式切换点与预期不符 | 中 | 高 | 三条备选（字符串/回调/凭证）已列 |
| 重签后 dylib 注入被拒 | 低 | 高 | Phase 1 先行验证；fallback 改 LC_MAIN |
| iOS 原生战斗数据格式差异 | 中 | 中 | 抓包对比修复引擎字段 |
| 资源路径约定差异 | 低 | 中 | 以二进制路径字符串为准 |
| JSC 与 Node API 差异 | 中 | 中 | polyfill 层 |
| 满记档性能 | 低 | 中 | 原生 DB 与增量写盘方案 |
| 许可合规（GPL/CRI/版权） | — | — | 仓库纪律第 0 节，附许可清单 |

---

## 第 9 节：执行进度记录（截至 Phase 2 打包）

### 已完成
- **Phase 0**：基线冻结（回归 5/5 + 20 份 SHA 清单，docs/phase0-baseline.md）。
- **Phase 1**：注入器（tools/inject_dylib.py，macOS 二进制实证 constructor 执行）、
  dylib 编译、重打包（tools/repack_cn_ipa.py）；**真机标记窗口确认出现**（phase1b）。
- **Phase 2/3 核心栈（macOS 全栈验证 PASS）**：
  - MagiaEngine.m：JSC 宿主跑通 engine.js（polyfill：setTimeout/setInterval/
    TextDecoder/crypto.randomUUID/内置 base64；master.bin 长度按 == 修正）。
  - MagiaInterceptor.m：**swizzle NSURLSessionConfiguration 注入 protocolClasses**
    （关键发现：现代 NSURLSession 不再自动采用 registerClass 的协议——与安卓
    shadowhook 等价的接管点）。
  - MagiaURLProtocol.m：进程内应答（API→引擎；静态→offline-web/www；
    body 从 HTTPBodyStream 单次绑定读取）。
  - 全栈验证：真 NSURLSession → 注入 → 协议 → JSC 引擎 → 200 真实数据；
    静态网页服务 200。
- **Phase 2 打包**：offline-web（engine.js+master.bin+web46 www，368MB）入包。

### 修订（与原计划的差异）
- 第 1.2 节第 4 行「swizzle NSURLSession」修正为「swizzle
  NSURLSessionConfiguration + NSURLProtocol 协议类注入」——实测 registerClass
  在现代系统上不再自动生效。
- 第 3 节 B 项（引擎三缺口）：安卓离线引擎同样无 user/login、bili/order 路由，
  推断这两个接口在离线流程中不需要（原生容忍失败或本就不调用）；
  以 Phase 3 真机观察为准，不再预先补写。

---

## 第 10 节：发包纪律（用户要求，自 phase2b 起执行）

每次「写代码 → 发包」必须完整走完五步，任何一步不过不交付：
1. **自查**：重读全部改动文件——线程/竞争/生命周期/边界条件逐项过；
2. **macOS 全栈回归**：engine_macos_test 必须 PASS（API 200 + 静态网页 200）；
3. **iOS dylib 编译**：零 error + ad-hoc 签名成功；
4. **重打包 + 包内核验**：四项全过（载入命令存在 / dylib 在包 /
   offline-web 三件在包 / Info.plist 文件共享标志）；
5. **才交付用户装机**。

已知坑（防再犯）：grep -c 的退出码语义（0 匹配=exit 1，不能用 && 串联）；
构造器里不许做耗时操作（引擎启动必须后台线程）；JSContext 一切操作
限定引擎专用队列。

---

## 第 11 节：Phase 3 拦截层的重大修订（二进制实证）

- **游戏原生 API 不走 NSURLSession**：二进制内为自研网络栈——
  `http2::Http2Session/Http2Request`（getDomainType 与 UrlConfig::DomainType
  对应）+ `tcp::Socket`（boost::asio 风格）+ **静态链接的 nghttp2**
  （434 T + 404 t 符号，全部定义于二进制内，无独立 dylib）。
- 因此 NSURLProtocol 注入（swizzle NSURLSessionConfiguration）只能覆盖
  **SDK 与网页层**（WKWebView 的请求走 NSURLSession）；**原生直呼的
  /magica/api/*（user/login、quest/native/*、money/process）走 http2 栈，
  需要另一层接管**。
- 选定方案：**connect 级插桩 + 进程内 h2c 服务端**——
  DYLD_INTERPOSE `connect`（libSystem 符号，可插桩）把指向游戏 API 主机的
  连接重定向到 127.0.0.1:本地端口；dylib 内嵌 nghttp2（开源，可编译进
  dylib）起 HTTP/2 cleartext 服务，应答交给 MagiaEngine。与安卓 shadowhook
  同为「栈底接管」。
- 已落地第一步：MagiaConnectObserve.m（connect 被动观察器，仅记日志不改
  行为）——下一次装机即可从设备日志确认原生网络的真实目标，验证该判断。
- NSURLProtocol 层保留：SDK 死域名伪造与网页静态服务仍走它。

---

## 第 12 节：插桩机制换型（dlsym 污染 → fishhook 式改写）

- **实锤**：DYLD_INTERPOSE + dlsym(RTLD_NEXT) 在当代 dyld 上会把真实函数解析
  回插桩自身（`real==自身`），导致无限递归 → 栈溢出闪退——正是 phase2c
  设备闪退的根因（崩溃日志与 macOS 复现双重确认）。
- 且 dlsym 的污染是进程级的（无插桩的辅助 dylib 解析同样中招）。
- **换型**：MagiaRebind.c（fishhook 式符号改写）——直接改主可执行镜像
  __la_symbol_ptr 槽位（运行时槽地址 = 文件绝对地址 + ASLR slide），
  原实现指针一并保存。仅处理主镜像（共享缓存镜像的 symoff 相对整个
  缓存，不可按镜像基址解读）。
- macOS 复现验证：重定向触发（127.0.0.1:8980）、普通主机走真解析、
  NULL 节点不崩、6 连跑零崩溃。
- 注意事项：现代链接器的 __stubs/__got 链式修正无 la 槽（测试壳需
  -Wl,-no_fixup_chains 重建）；游戏二进制为 2024 年经典方案（含
  __la_symbol_ptr），fishhook 式改写适用。

---

## 第 13 节：三端交叉对比与路线图修订（2026-12-26，三份深挖报告综合）

> 证据源：①安卓离线 APK 实包解析（/tmp/magiapatch/android-offline-patch-report.md）；
> ②国服决策链静态分析（子代理报告，字节已复核）；③美服 EN 1.2.0 vs 国服
> 2.2.1 对比（/tmp/us-cn-compare-report.md）；④本机 GameConfig.json 解密实测。

### 13.1 三端总对比

| 维度 | 安卓离线版 1.8.5 | 国服 iOS 2.2.1（图鉴版） | 美服 iOS 1.2.0（2020） |
|---|---|---|---|
| 包形态 | io.kamihama.totentanz：原 CN dex + 重建 libMagiaLegacy.so + ~1000 补丁类 + shadowhook + Rhino | com.bilibili.madoka：自研 http2 栈 + nghttp2 静态 + GameConfig 加密配置 | com.aniplex.magireco.en：**armv7-only**（现代设备无法运行），剥符号 |
| 登录 | **无原生登录 SDK**，登录全在 web+服务端会话层（g_sns/isLocal/isDebug） | CBLGameSdkWrapper + B 站 SDK 外挂（但 checkLogin 运行时确认从不触发） | 纯网页登录（JSBridge login/resume）+ /magica/api/user/login |
| 模式决策 | 无 standalone_collection 等价物；维护页仅当 resultCode=="maintenance"，服务恒答 success → 永不维护 | **场景链硬编码**：错误路径无条件 push EndingSceneLayer → 硬编码 cstring → file:// 图鉴页 | toppage 硬编码 https://ios.magica-us.com/magica/index.html；standalone 机制只剩数据 glue，永不成为入口 |
| 网络栈 | 同源自研 http2/boost | 同源（Http2Session/Http2SessionManager + nghttp2） | 同源 |
| 原生握手 | system/check + system/native/getDomainPath | user/login + prologue/changeName + continue/check + money/{add,create} + bili/order | /magica/api/user/login |
| 离线方案 | 端点注入 + WebView 代理 + Rhino 服务 133 路由 + 18 包安装 | （本计划）dylib：fishhook 改写 + getaddrinfo 重定向 + h2c + JSC 引擎 | — |

### 13.2 国服「为何进图鉴」的完整证据链（综合两报告，字节已核）

1. 启动 → `MainScene::init`（0x100257ba0）：`cbz w20, 0x100257c30`（字节 `33 02 00 34` @0x100257bec）——**userId 为空 → 走错误流程**（新装必空）。
2. 错误流程 → `NetworkErrorSceneLayer::init`（0x100267b40）→ **无条件** push `EndingSceneLayer`（0x100267b5c–0x100267b9c，17 条指令，已验证）。
3. `EndingSceneLayer::init`（0x100246cf8）→ 41 字节定长拷贝硬编码 cstring `resource/standalone_collection/index.html`（0x100e06aef）→ `WebSceneLayerInfo` → `loadURL` 无 "http" 子串 → FILE 分支 → `WKWebView loadFileURL:file://…/resource/standalone_collection/index.html`（主二进制唯一调用点 0x100028db4，与设备日志完全吻合）。
4. 全程零网络（与设备观察一致）。UrlConfig 的 web(4) 字段（+0x2d8）在本二进制中**只写不读**；GameConfig.json（字母 1/2/3 循环移位加密）解密后 = `{"version":"61242","url":["https://<前缀>prod.all.bilibiligame.net/maintenance/magica/config" ×3],"devurl":[...]}` —— 即维护配置端点多线表，与决策无直接关系。

### 13.3 补丁方案（三种，均已在二进制上实测验证字节）

- **B-2（入口翻转，首选）**：0x100257bec `33 02 00 34`→`35 02 00 34`（cbz→cbnz）——新装用户由错误流程改走 StartUpSceneLayer 游戏流程。
- **B-1（切断图鉴兜底）**：0x100267b5c–0x100267b9c 共 68 字节全 NOP——错误层不再推集合版网页。
- **A（字符串替换，此前已试）**：0x100e06aef 41 字节换 `/magica/index.html`+NUL——**黑屏根因已查明**：消费方走 fileURLWithPath，bundle 内无 `/magica/index.html` 资产；须同时补资产才成立。
- 工具：`tools/patch_macho.py`（VA/文件偏移 + 期望字节断言 + NOP 区），B-1/B-2 均已烟雾验证通过。

### 13.4 修订后路线图（Phase 3 重排，其余不变）

- **Phase 3a（本轮决策产出）**：入口翻转 B-2 + 兜底切断 B-1 打包真机验证——观察是否进入游戏流程（此时会开始打网络：Http2Session 握手、getDomainPath 等，观察器记录）。
- **Phase 3b（配置/域名）**：若游戏流程因 base 域为空卡住——解密 GameConfig.json 改写 firstUrl 为本地端点 `http://127.0.0.1:8980` 后重加密（消费方 loadURL 含 "http" → http 分支 → 我们的 h2c 服务端；维护配置端点由本地应答 success）。
- **Phase 3c（登录假应答）**：engine.js 实测缺 3–4 条原生路由：`user/login`（假成功 {resultCode:'success',user:{userId,accessToken}}）、`system/check`、`system/native/getDomainPath`、`bili/order`（失败可容忍）——安卓最小应答集证实登录门全在服务端层。
- Phase 4–7（资源导入/全功能/多档/文档）不变。

### 13.5 路线排序更新

**(a) 国服注入（现方案）≫ (c) 仓库 original/ios 宿主（Build 48 保底，已可玩）> (b) 美服宿主 = 死路**（armv7-only，无法运行于现代设备；且 EN 引擎数据与 master.bin 兼容性无验证链）。

### 13.6 待办（下一步行动清单）

1. [ ] 用 patch_macho.py 产出 B-1+B-2 合体二进制（MagiaCN.patched4）+ 全量 dylib 打包 phase3f；包内核验四项 + 提交。
2. [ ] 真机观察：是否离开图鉴页、观察器日志里的首个网络动作（getDomainPath？system/check？user/login？）。
3. [ ] 据观察补 Phase 3b（配置改写工具 + 本地应答 success）或 Phase 3c（3–4 条假路由）。
4. [ ] 新增路由并入 MagiaEngine（iOS 侧独立于仓库 engine.js 的补丁层，先写本地，Phase 7 前决定是否上游化）。

---

## 第 14 节：两项新设计原则（2026-12-26 用户讨论确定，待批准）

### 14.1 SDK 惰性化（向安卓离线版靠拢）

- 背景：安卓 1.8.5 与美服 1.2.0 均无 bilibili SDK；国服 = 美服链路上外挂 B 站 SDK
  （CBLGameSdkWrapper/GSSecurityPolicy/BLAuthApi），但实验已证明启动路径零 SDK 活动
  （checkLogin 零调用、SDK 零网络）。
- 原则：**运行时惰性化，不做物理删除**——SDK 入口不触发；一旦被游戏流程触发
  （B-2 翻转后观察，预计 1~2 个点），dylib 给假应答。web 层登录态由 web46 自带的
  isLocal/isDebug 开关绕过 g_sns（与安卓离线版同构）。
- 验收：游戏流程全程无 SDK 真实网络活动、无登录弹窗。

### 14.2 小包 + 资源分离（SideStore 友好）

- 现状：IPA 1.93GB（bundle 内 image_native 2.2GB 与 18 包重叠、offline-web 368MB）。
- 目标形态（= 安卓离线版模型）：
  - **主程序小包（约 150–200MB）**：二进制 34MB + dylib + engine.js 3.1MB +
    master.bin 61MB + fonts 32MB + package 15MB + SDK 小件 + 最小网页壳；
  - **资源分离**：18 包（12.7GB）经「文件」App 拷入 Documents/madomagi →
    dylib importResources 合并到 Application Support（机制已就绪，文件共享已验证）；
  - **网页分离**：offline-web 亦可按需改为可导入（merge 进 Documents）。
- SideStore 适配：7 天重签只碰小包；资源更新不碰签名；UIFileSharingEnabled 已在包。
- 剥离边界需真机逐项验证（保留 fonts/package/基础配置）；standalone_collection（16MB）
  先保留，B-1/B-2 稳定后再剥。
- 落地时机：Phase 4（18 包导入）时切瘦身打包模式（repack 工具加 strip 选项）。

---

## 第 15 节：Phase 3 实测进展（入口已破，新门 = SDK 启动应答）

- **入口补丁修正**（phase3k）：MainScene::init 反汇编还原——非空 userId →
  createStartSceneLayer、空 userId → createErrorSceneLayer。正确补丁 =
  0x100257c2c `cbnz→cbz`（`33feff35`→`33feff34`），空 userId 也进游戏启动
  流程；此前 B-2（0x100257bec）打反，已撤销。真机验证：**进入加载界面**。
- **fishhook 真机生效**（phase3i/j）：构造器期补槽=0（dyld 惰性 LINKEDIT），
  0.5s 重试命中（补槽=1）——改写安装最终形态 = 构造器即装 + 每 0.5s 重试
  至命中；__stubs 槽位步长修正为 12 字节（此前 8 字节有误命中）。
- **加载卡死定位**（phase3l，游戏 stderr 捕获）：游戏卡在 bilibili 游戏 SDK
  启动——`/api/agreement/config`、`/api/client/verify_channel` 每 3s 重试、
  `zforrst--请求失败--`；我们的假信封（code:0/message/data）SDK 不认可。
  新门 = SDK 启动应答的精确字段结构（子代理深挖二进制解析代码中）。
- 附带发现：GSKVStorage sqlite 初始化失败（可能因重签名剥离 app-group），
  暂判断非致命；SDK 数据库（BLGameSdkModel）为空。
- 下一步：按 SDK 应答清单重写协议层信封 → 加载界面应能过 SDK 门。

---

## 第 16 节：启动卡点定位实录（phase4h）

- 用户观察：原版启动 = 公司 splash → 黑屏+右下角加载动画 → 图鉴页；
  右下角动画 = 加载指示器（非点击开始，点击已实测无效）。
- 动画状态机逆向：StartUpSceneLayer 状态 1→5，每段动画完成回调推进，
  到 5 推入 EnterGameLayer；完成回调离线态不触发 → phase4h 打状态判断
  NOP（0x1001fdde4×4）第一帧即推入——画面无变化。
- 线程帧回溯（slide=0x4d4000）：主线程 = CFRunLoop 空闲；游戏两个
  工作线程 = SPFXEngine::OpenGL::Device::CreateVertexLayout（特效引擎
  顶点布局/着色器初始化）——首启特效引擎初始化是真实工作量，不排除
  首启本身慢；EnterGameLayer::init（0x1000e158c）为下一嫌疑点
  （UrlConfig resetConfig 等长初始化链）。
- 单例区原始值：slot[0]=0x101449158（vtable），slot[8]=0x1079525c0
  （Impl*）——报告3 的 [Impl+0]=Wrapper 布局与实际不符，登录注入
  的 wrapper 获取链待按实际布局修正。
