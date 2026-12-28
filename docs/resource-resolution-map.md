# 资源调取机制三栏对照（国服 iOS 原版 / 安卓离线版 / 我们的 IPA）

> 证据：iOS = 二进制字符串/反汇编地址；安卓 = 源码类名+行号；我们 = 自有代码。未证实处明确标注。
> 权威总账：国服 asset_main.json = 74,995 条逐文件清单（路径+大小+md5）。

## 一、总架构对照

| 维度 | 国服 iOS 原版 | 安卓离线版 1.8.5 | 我们的 IPA（V21） |
|---|---|---|---|
| 原生资源根 | `../Library/Application Support/madomagi/`（NativeBridge::getExternalStorageDirectory @0x1001b6904 + FileUtilsApple） | `files/madomagi/`（CNPaths.filesDir + 18 zip 解包） | 同 iOS：Application Support/madomagi（导入即落此） |
| 网页根 | 无本地静态证据——网页走 URL（/magica/resource/download/asset → HTTP，打服务器） | `files/magica/`（CNOfflineFiles） | 包内 offline-web/www + 回环 8982 |
| 索引 | **asset_main.json（74,995 条）+ zip_asset_* 成对清单 + manifest 表（WAL）+ download_asset/asset_json/delete_asset 三表** | **无清单 JSON**；15 个 `<包名>.done` + cn_base_done.flag | 沿用 iOS 客户端自身的清单/db（未干预） |
| 打包模式 | 散文件 ↔ zip 双模式，开关 = UserDefaults `KEY_DOWNLOAD_IS_SUPPORT_ZIP`（@0x10020f928 写入） | zip 一次性解包为散文件，之后只读散文件 | 散文件（zip 未启用） |
| 网页应答 | 游戏自身无本地应答（走服务器） | CNWebProxy shouldInterceptRequest + offline.magireco.invalid | 协议层 + 8982 回环服务 |
| 语音/影片开关 | KEY_DOWNLOAD_VOICE @0x100df8ab0 / KEY_DOWNLOAD_MOVIE @0x100df8ac3 | 无（.done 标记体系） | 沿用 iOS 客户端开关 |

## 二、逐类资源：触发 → 路径 → 查找顺序 → 索引

### 1. 剧情背景 / 卡面 / 立绘 / 特效（原生，image_native，49,304 条）

| | 路径形态 | 查找顺序 | 索引 |
|---|---|---|---|
| iOS 原版 | `resource/image_native/bg/story/bg_adv_11011.jpg`、`card/image/card_…`、`effect/quest/ef_art1100.vfxb`、`art/icon_skill_*.png` | FileUtilsApple：bundle 与 Application Support 搜索路径（**顺序未证实**） | asset_main 或 zip_asset_main 清单 + db download_asset |
| 安卓 | 同形态（zip 解包出同树） | files/madomagi/resource/image_native/…（补丁层仅特例四 atlas 显式走此根，其余游戏原生自取） | .done 标记（无清单） |
| 我们 | 同 iOS（导入的树就是 iOS 期望形态） | 同 iOS 客户端 | 同 iOS 客户端 |

**差异点**：iOS 有清单校验（asset_main 的 md5），安卓无——**iOS 若清单与树不一致会判定缺失而重下**，这是我们报错的潜在来源。

### 2. 语音（sound_native，7,568 条 .hca）

| | 路径 | 索引 |
|---|---|---|
| iOS 原版 | sound_native 树（KEY_DOWNLOAD_VOICE 控制） | asset_voice / asset_fullvoice 清单 |
| 安卓 | 补丁层零引用；游戏 CRI 自取（**具体路径未证实**） | 无 |
| 我们 | 同 iOS 客户端 | 同 iOS 客户端 |

### 3. 影片（movie，32 条 .usm）

| | 路径 | 索引 |
|---|---|---|
| iOS 原版 | movie 树（KEY_DOWNLOAD_MOVIE） | asset_movie_high/low 清单 |
| 安卓 | 网页路径 resource/movie/* → **madomagi 原生根**（CNOfflineFiles L268-272 实证） | .done |
| 我们 | 同 iOS；PackBridge 另查 madomagi/ 与 madomagi/magica/ 双前缀 | — |

### 4. 剧情数据（scenario，18,091 条）

| | 路径 | 索引 |
|---|---|---|
| iOS 原版 | URL 尾缀 `/resource/scenario`（UrlConfig::Impl::resource @0x1002643ec 按类型三分支）；本地 = scenario 树 | asset_prologue_main/voice + scenario 相关清单 |
| 安卓 | 原生 URL 同尾缀；网页 scenario/* 走默认链（网页根→pack17）；清洗只清 scenario/json | 无 |
| 我们 | 同 iOS 客户端 | 同 iOS 客户端 |

### 5. 网页图（image_web）

| | 路径 | 应答 |
|---|---|---|
| iOS 原版 | `/magica/resource/download/asset/…`（URL→HTTP→服务器） | 服务器 |
| 安卓 | offline.magireco.invalid + /magica/… → 七步查找链（_offline→官方UI→四atlas→历史视图→movie根→网页根→pack17→缩略图替换） | 本地拦截 |
| 我们 | `/magica/…` → 协议层静态（包内 www，缺→index.html 兜底→404）；8982 回环服务同根；PackBridge 另查 AS/Documents 的 madomagi 树 | 本地 |

**关键差异**：我们的协议层静态**只查包内 www**，不查用户导入的 madomagi 树——所以导入的 image_web 完整版（399MB）在网页请求下**查不到**，除非走 PackBridge 的特定路径。这是「资源读不出来」的主因之一。

### 6. 数据库

| | 表 | 用途 |
|---|---|---|
| iOS 原版 | download_asset(path,md5) / asset_json(file,etag) / delete_asset / manifest(key,filename,size,inline_data,…WAL) | 下载登记、ETag、删除墓碑、**内联小文件缓存** |
| 安卓 | 补丁层零读取（游戏 DEX 是否读未证实） | — |
| 我们 | 客户端自管（V6 实测 download_asset=172,008 行、asset_json=0 行） | — |

## 三、zip 模式（iOS 特有）

- `KEY_DOWNLOAD_IS_SUPPORT_ZIP` = true 时：文件打包成 `%@/archive.zip`，经 ZipUtils（537 处引用）+ GSZipArchive 读；
- 成对清单 `zip_asset_*` 与散文件清单同时灌入 manifest 表（DownloadAssetJsonState 构造 @0x10020ef10）；
- **该布尔的最终决定源未证实**（疑似服务端维护配置/assetver 决定）——若真机进入 zip 模式而我们只备了散文件，所有资源读取会失败。

## 四、未证实项（双方共列，待真机/继续逆向）

1. FileUtilsApple 搜索路径精确顺序（bundle vs Application Support 谁先）；
2. KEY_DOWNLOAD_IS_SUPPORT_ZIP 的取值来源；
3. iOS 运行时文件存在性是否逐次查 db download_asset 行；
4. 安卓 sound_native 的原生加载路径形态；
5. 安卓游戏 DEX 对 download_asset 的读取。

## 五、我们当前最可能的「读不出来/报错」原因（按嫌疑排序）

1. **网页图（image_web）**：协议层只查包内 www（38MB），用户导入的 399MB 完整版在 madomagi 树里但不在应答路径上；
2. **iOS 清单校验**：asset_main.json（74,995 条）与导入树逐文件比对——本机部分副本已测出 69,140 条缺失（真机 16GB 需实跑脚本确认）；
3. **zip 模式未排除**：若客户端切到 archive.zip 模式，散文件全部失效；
4. **db 状态**：download_asset 172,008 行 vs 清单 74,995 条口径不同，asset_json=0 行可能触发清单重拉。

---

## 附：第四源（代码硬编码路径）交叉核验结果（双智能体提取 + 脚本核验）

- 提取规模：iOS 二进制 635 条硬编码路径（616 条「二进制有、清单无」）；安卓源码 1,987 条（181 条带 file:line 证据）。
- **三族系统性 v1/v2 错位（根源已锁定）**：

| 族 | 游戏代码找（v1） | 导入包有（v2/v4） | 错位量 |
|---|---|---|---|
| 抽卡场景 | `image_native/scene/gacha/`（Txt_Back.png 等 19 处） | `scene/gacha_v2/` | 64 条 |
| 战斗特效 | `image_native/effect/quest/`（ef_art1100-1339 等约 100 处硬编码） | `effect/quest_v2/` | 252 条 |
| Live2D 模型 | `image_native/live2d/`（101700 等） | `live2d_v4/` | 23,645 条 |

- 用户实测坐实：抽卡调用 `scene/gacha/Txt_Back.png`（v1）→ 导入树只有 v2 → 必失败。
- 修复三选一（按成本）：①硬链接/别名（v2→v1 复制，Live2D 24K 条磁盘翻倍，不推荐全量）；②dylib 路径重写（hook FileUtils 的 fullPathForFilename，把 v1 前缀重写为 v2，零磁盘成本，**推荐**）；③改导入布局（把树整体改名成 v1，但清单 md5 校验路径也要跟着改，风险大）。
- 未实测：战斗特效与 Live2D 两族是否真机同样失败（抽卡族已实测）。

---

## 附二：全集对比（iOS 六清单全集 × 安卓 16 包全量，2026-12-28 实跑）

- iOS 清单全集（六份）= **178,231 条**；安卓 16 个 zip 全集 = **197,334 条**。
- **iOS 有、安卓缺：仅 1 条** —— `scenario/json/adv/scenario_9/900101-060.json`（6,351 字节，md5 d35a7bb0…，在 asset_main.json）——即安卓包基本是 iOS 全集的**完整超集**，只漏这一个剧情文件。
- **安卓有、iOS 无：19,104 条** —— 全部是安卓的增量/网页内容：image_web 全套约 9K、pack17 层 7,093、mini 1,508、scenario/img 360、bg 235、effect 144 等。即安卓家底比国服清单**多出约 1.9 万条**（网页图完整版 + 历史增量）。
- 结论：**「安卓缺资源」不成立**；需要补的只有那 1 个剧情 JSON。我们 iOS 侧真正的缺口是三族 v1/v2 路径错位（附一），不是资源缺失。
