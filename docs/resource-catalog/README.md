# 国服 iOS 最新版（MagiaCN-V25.1）资源调用全集

> 本目录 = 最新版 IPA 对应的「所有资源调用」的完整数据包。四部分组成：
> ① 六份资源清单（游戏下载目录，178,231 条）② 二进制硬编码路径（635 条）
> ③ 网页调用（image_web 与 /magica/ 请求）④ 我们 dylib 的路由（V22.1-V25.1 兼容层）。

## ① 六份清单（asset_*.json）

| 文件 | 条数 | 大小 | 内容 |
|---|---|---|---|
| asset_main.json | 74,995 | 8.12 GB | 主体资源（image_native 49,304 / scenario 18,091 / sound_native 7,568 / movie 32） |
| asset_fullvoice.json | 81,218 | 2.33 GB | 全语音（sound_native/fullvoice） |
| asset_voice.json | 21,534 | 1.27 GB | 普通语音（sound_native/voice） |
| asset_movieall_high.json | 484 | 0.44 GB | 角色变身影片（movie/char） |
| asset_char_list.json | 47 | — | 角色列表 |
| asset_config.json | — | — | 版本号 2603292044 |

## ② 二进制硬编码路径（635 条）

`ios-hardcoded-paths-all.txt` = 全量；`ios-binary-only-paths.txt` = 与清单比对后「代码写死但清单没有」的 616 条（含三族 v1/v2 错位的根源）；`ios-hardcoded-paths-categorized.txt` = 按功能分类。

**三族错位（V22.1 已处理）**：
- scene/gacha ↔ scene/gacha_v2（64 条）
- effect/quest ↔ effect/quest_v2（252 条）
- mini/anime ↔ mini/anime_v2（9,078 条）
- live2d ↔ live2d_v4（23,645 条）

## ③ 网页调用

- `/magica/resource/image_web/**`（完整 399MB / 约 15,000 张：公告/活动/扭蛋/图鉴）——由回环 8982 应答；
- 页面脚本：GachaTopView2、StoryCollection、puellaHistoria 等 define 依赖；
- 音频/影片/显示命令：game:100-104、110-131、351-353、361、400、430/431（V25.1 恢复）等。

## ④ 我们 dylib 的路由与兼容层（V25.1 当前状态）

- 协议层：维护配置 → /magica/api/*（早答→引擎）→ SDK 信封 → 包内 www 静态；
- 8982 回环：包内 offline-web/www 优先（image_web 树优先的改造 = 待办）；
- MagiaPackBridge：AS/Documents 双根 + 背景/语音/影片/Live2D 的散装查找；
- MagiaPaths221/MagiaEffects251/MagiaSPFX251：v1/v2 硬链接补名 + SPFX 纹理恢复；
- 已知孤儿：`scenario/json/adv/scenario_9/900101-060.json`（全网无正文，游戏不请求）。

## 与资源包的对账结论（2026-12-28 实跑）

- 15 包合并后的 `madomagi-merged.zip` = 国服清单的完整超集：178,230/178,231 命中（唯一缺 = 孤儿 900101-060），另多 11,477 条安卓增量（image_web 完整版 + mini 新版 + scenario/img）。
