# Magia 0.9.13（41）Lite

基于 0.9.12（40）。保持应用标识、存档格式、原生程序与已有资源位置。建议先在“存档管理”手动备份，使用原签名账号覆盖安装。

## 操作和限制

- 主页检测到 Scene 0 剧情中断时可继续原剧情或暂时保留。尚未扣票的准备另可取消。已入场后继续使用同一记录，按原流程重进剧情，不保证从最后一句恢复。
- Scene 0 进入 QuestStoryOnly 前检查本关的全部脚本。发现缺失时返回 Scene0Top 并显示编号，避免支线先扣票后无法播放。已扣票的旧记录仍保留。
- 普通关卡若只有出击准备，仍可取消，不消耗 AP。若存档已有入场记录且安卓接口允许退出，主页提供保留和退出两个选项。退出需要二次确认。已付 AP 不退，无奖励，不记胜败。写盘失败时只重试保存。
- 这版没有加入战斗模拟器。主线出击到 game:271 时尚无可操作的原生战斗。应用不会为了触发恢复功能主动扣 AP。普通玩家可能只能看到出击准备选项。不要为了测试而修改真实存档。

## 安卓参照与验证

安卓离线版 1.8.5 的 offline/native/OfflineNative.cpp 在已有进程中查找 libmadomagi_native.so，CNOfflineNativeBridge 负责校验和接入。现有 Lite 宿主提供语音、资源和存档接口。可用源码包未带可供 iOS 链接的战斗场景实现。Android 的 battle.js 提供入场数据，session.js 提供恢复与结果校验。仅有数据不能完成选盘、战斗表现和真实胜败。第二批还需 iOS 可执行的战斗模块及其对应资源，随后才能验收战斗、暂停、恢复原场景和实际结算。

| 验证对象 | 独立测试结果 |
| --- | --- |
| 主线 1011011，队伍 11 | 入场数据包含 4 名队员、2 波敌人。仅在测试存档请求 native/get。AP 从 119 变到 114，退出后保持 114，关卡通关记录、道具、卡片及金币没有增加。验证过期 ID、错误关卡、错误恢复序号、取消与已入场退出分离、写盘失败重试和旧请求重放。 |
| Scene 0 10420101 | 测试存档领取安卓首次登录礼物，依次登记 6 段剧情。验证取消准备、重载、重复入场和重复提交纯剧情结果。票数 300 → 280，通关一次。 |
| 场景恢复 | 按 CNOfflineTemplateCompat 的 offlineScene0Recovery 调用 recovery/restart，交给原版 QuestStoryOnly。模拟界面调用原脚本，验证 6 段顺序、同一分片只预读一次、离开页面丢弃迟到的响应、普通剧情路径不受影响。 |
| 资源核对 | 278 个 Scene 0 纯剧情关中 276 个的全部脚本具有非空首组。10421801 缺 914101-030 和 914101-032，10422121 缺 902113-020_homura。没有用其他剧情替代。此项不代表全部关卡已实机通关。 |

本次共执行 19 个测试脚本，涵盖独立存档、原版脚本、模拟 DOM 和播放器接口。最后调整退出确认防连点与换行后，重跑恢复、剧情、编队界面和原出击界面相关测试。未在 iPhone 或 iPad 验证。受保护语音及 USM 状态与 40 相同。

## 复现

```bash
set -eu
python original/ios/build_recovery.py Magia-0.9.12-40-Lite.ipa Magia-0.9.13-41-Lite.ipa
python original/ios/cross/check_layout.py Magia-0.9.13-41-Lite.ipa
unzip -qo Magia-0.9.13-41-Lite.ipa -d qa103
for t in recovery103 recoveryui103 batchui102 story102 batch102 voice97 pages100 inbox99 news99 pack99 completion99 background98 reading98 routes99 rewards99 archives97 progress100 quest101 questui101
do
 node original/${t}_test.cjs qa103/Payload/Magia.app/www/magica
done
```

交付 IPA 的 SHA-256 为 `3fc6b4b52bc6d4b25848bc3a3f2b1ef32bcdfc381c3cb20099f415ab670eed43`。
