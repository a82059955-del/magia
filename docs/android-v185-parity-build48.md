# 安卓 1.8.5 与 iOS Build 48 严格对照

基线：`docs/android-v185-parity.md`（Build 46 对照）。本报告记录截至 Build 48
（magia-packs/Magia-48-battle.ipa，0.9.18·48 Battle）+ combat.js 54/54 + 27 条
第 11 章恢复 + 113 项 ADV 差集修复后的状态。**✗=明确缺失，⏳=部分/未验证，✓=已对齐。**

## 一、资源对照

| 项 | 安卓 1.8.5 | iOS Build 48 | 状态 |
|---|---|---|---|
| 下载包 2/4/5/6/9/11/12/13 | 8 个原生 ZIP | Packs.h 8 个 + 资源管理 UI 8 个（本次补回包 2「图鉴图片」） | ✓ |
| 目录（catalog） | 9,233 条 native + 27 条无配置 | 合并版 catalog-with-chapter11（27 条 JP 原厂回执 + 39 条艺）已换入运行时 | ✓ |
| 剧情 ADV 脚本 | 10,468 | 10,468（113 项差集已修复：列表结构 + 无对白演出） | ✓（特效原生渲染待真机） |
| 语音包 12/13 | 40,640 + 69,680 HCA | 原生 CRI HCA 播放（vo_char 已验证） | ✓ |
| BGM | 253 条 bgm HCA（包 12） | 本次接通：bgm op + vindex 扩展 + 循环播放 | ✓ |
| 影片 14/15 | 262 + 254 USM | entry.js 明示不支持，回调放行页面 | ✗ |
| 2–4、10、16–18 其余下载项 | 完整脚本/DB/JS101/v10/Pack68 | 部分转 master.bin 与内置网页 | ⏳ |
| 剧情图片缺口 | — | 16 处路径（51157/51170 等）源包未收录 | ✗（源包内容缺口） |
| 模型缺口 | — | 81 个 unavailable + 21 个 fallback（26 个已排除） | ⏳（守卫已加，不崩溃） |

## 二、功能对照

| 域 | 安卓 1.8.5 | iOS Build 48 | 状态 |
|---|---|---|---|
| 伤害/MP/状态/AI 计算 | 原生库 | combat.js 54/54 金标准 + 5/5 预测器 | ✓ |
| 普通关卡全链路 | 完整 | 准备→扣AP校验→交互战斗（选盘+锁定）→结算合同→存档 | ✓ |
| 特殊胜负规则 | survive/rebel/bell/nanoha | 同规则 + victoryRule 随入场回执下发 | ✓ |
| Boss 部位/苏生/敌方 Magia/连携/Doppel | 原生 | 同引擎 | ✓（部位 HP 规则待实跑） |
| 教学战三场 | 原生 navi | run-battle.cjs 逐盘输出 | ✓ |
| 第 11 章 27 条 | JP 原厂 | 27/27 结算合同跑通 | ✓ |
| 档案管理（多档案） | 有 | Build 47 的多档案存储 | ✓（真机待验） |
| 镜层/排位/心魔战 | 正式+模拟战斗 | 页面与规则模块在，战斗执行未接（胜利条件不可套普通关） | ✗ |
| 塔/踏破/歼灭/团战/限回合/连续战 | 完整 | 同上 | ✗ |
| 养成全链路（觉醒/突破/Magia/Doppel/精神强化/属性强化/记忆合成） | 完整 | 部分页面；演出与实战属性未逐项验证 | ⏳ |
| 扭蛋演出链（231/241/251 原生命令） | 完整 | 未见对应演出链（GachaAnimation→GachaResult） | ✗ |
| 影片播放/变身/强制观看 | 有 | 不支持（见资源 14/15） | ✗ |
| 相机页 | 可请求 | 实际拍照/切镜头/保存未证实 | ⏳ |
| 55 个网页差异（nativeCommand/ajaxControl/router 优先） | — | 未逐项分类 | ⏳ |
| 7 个未注册工厂（offline-bootstrap/entry/service + 4 个替代入口） | — | 未查替代入口 | ⏳ |
| 剧情编辑/试播/配音/存档编辑工具 | 有 | iOS 侧无对应工具 | ✗ |
| 真机双端验收 | — | 全部待 GPT | ⏳ |

## 三、结论

- **战斗与剧情主线已对齐**：普通关卡从选关到结算的全链路、特殊胜负、第 11 章、剧情全量、语音/BGM/8 包。
- **明确缺失**：影片（14/15）、镜层等特殊战的战斗执行、扭蛋演出链、编辑器工具。
- **待验证**：55 网页差异、7 工厂、养成全链路、相机、真机。

严禁缺少原则下，上面 ✗ 项必须补。下一步建议：55 差异分类 → 7 工厂替代入口 →
镜层/特殊战战斗执行接入（复用 combat.js 与 victoryRule 通道）。

## 四、55 个网页差异分类（重跑 audit_v185.py，Build 46 基线）

| 类 | 文件 | 判断 |
|---|---|---|
| 离线错误面板 | `js/_common/ajaxControl.js`（安卓 +243 行） | **缺**：cnP0RequestError 的离线错误映射（记忆强化/出售等），iOS 侧报原始错误 |
| 离线横幅标题 | `js/view/user/BannerView.js` +159、`js/view/system/AnnounceView.js` +114 | **缺**：CN_OFFLINE_BANNER_TITLES_V2 的横幅标题映射（无服务器时的标题显示） |
| 原生文本/命令 | `js/_common/nativeCommand.js` +41 | 部分等价：iOS 用自有的 textHome/命令钩子 |
| 核心路由 | `js/_common/router.js` +17、`backboneCommon.js` +4、`_common.js` +1 | 部分等价：iOS 的 transport.install 承担离线路由 |
| 选援/编队 | SupportSelect +45、DeckFormation +15、FormationQuest、DeckFormationUtil +23 | 需逐项核对（编队规则/助战清除） |
| 养成 | CharaCompose +19、ComposeMagia、ComposeAttribute、MemoriaCompose | 需逐项核对（演出与属性） |
| 活动/团战/巡逻 | EventBranchTop +40、GroupBattle 系列、PatrolTop、ArenaRanking/Confirm | 需逐项核对（活动规则） |
| 商店/抽卡模板 | ShopTop +28、GachaTop、ConfigTop | 需逐项核对 |
| 其余约 40 项 | 每项 +1~+28 的显示/格式差异 | 适配差异，低风险 |

## 五、7 个未注册工厂结论

- `offline-bootstrap`/`offline-entry`/`offline-service`：安卓端的启动器/入口/执行队列，
  iOS 侧由 Saves.h（档案）、start.js（入口）、setupGame 的 session（执行队列）承担 —— **有替代**。
- `full-unlock-growth`：全解锁预设的养成加成，仅安卓预设档使用；iOS 走游戏原生养成页
  （growth.js 已注册）—— **有替代**。
- `gacha-history-maintenance`：作者自述「No route, UI or auto-run hook」的未来维护原语，
  有意不注册 —— **无需替代**。
- `stone-purchase-ui`：安卓离线 resolver 的本地赠送弹窗；iOS 走游戏原生商店页（从不调
  原生计费）—— **有替代**。
- `sumo-ui`：sumo.js（非 UI 逻辑）已注册，UI 走游戏原生页面 —— **有替代**。

