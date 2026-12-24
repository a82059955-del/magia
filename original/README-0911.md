# Magia 0.9.11（39）Lite

本版从 38 构建。保留原生可执行文件、语音模块、资源和存档格式。仅修改 Info.plist、launcher.html、entry.js、engine.js。

## 出击与剧情

安卓 1.8.5 的 DeckFormationUtil 传入出击记录 ID，nativeCommand.startQuest 发出 game:271。iOS 现在调用原版 session.js 的 quest/native/recovery/check。只有明确标为 preparationOnly 的常规记录才显示取消，出击时还要匹配 questId。点击后再次核对，调用 recovery/cancel，等待写盘。重开回到主页也可处理保留的准备记录。TopPage 请求原生战斗快照时返回空值，避免虚构战斗数据。

当前 iOS 没有能执行这场战斗的原生模块。新增对话框用于安全退出，不调用 native/get 或结算，不变更战斗规则。已扣费的记录不能通过这个入口撤销。原有 QuestStoryOnly 保持独立。剧情读取失败时返回不再发送跳过回调，正常载入后仍可按原有权限跳过。

## 复测

在仓库根目录运行以下命令。需要 Python 3、zip、unzip 和 Node.js。

```bash
set -e
python original/ios/build_quest.py Magia-0.9.10-38-Lite.ipa Magia-0.9.11-39-Lite.ipa
python original/ios/cross/check_layout.py Magia-0.9.11-39-Lite.ipa
unzip -qo Magia-0.9.11-39-Lite.ipa -d qa101
for t in voice97 pages100 inbox99 news99 pack99 completion99 background98 reading98 routes99 rewards99 archives97 progress100 quest101 questui101
do
  node original/${t}_test.cjs qa101/Payload/Magia.app/www/magica
done
```

使用独立测试存档验证 1011011 准备、重载、错误 ID、磁盘失败重试、取消后重新出击、旧请求重放。仅在测试存档请求 native/get 两次，验证 AP 只扣一次且已扣费记录拒绝取消。用模拟 DOM 执行包内原版指令和剧情退出逻辑。未验证 iPhone 上的触摸、层级、真实音频和完整战斗。

交付包 SHA-256 为 `c5972770d7189c4f69a90016e66a684ac735c5cc7bf439b762d92e37e6d5f902`。
