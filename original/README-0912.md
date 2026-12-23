# Magia 0.9.12（40）Lite

本版以 Build 39 为基础，沿用应用标识、原生程序、资源位置和存档结构。升级前建议在“存档管理”里手动备份，再使用原签名账号覆盖安装。请保留原应用和已下载资源。

## 第一批交付与验证

| 范围 | 本次实现 | 验证环境及结果 |
| --- | --- | --- |
| 关卡支援 | 存档管理增加默认支援、加入我的支援、优先无支援。参照 CNOfflineEntry 按槽保存，iOS 只有 progress 游戏槽，使用独立设置 cookie。切换前等待写盘并返回主页。沿用 offline-service.js 的独立目录视图，不改原始主数据。 | 独立存档验证三种模式重启、自己的支援卡、普通支援列表、无支援资格和非法支援拒绝。默认仍走原版选择。 |
| 五人编队 | 构建时直接运行 1.8.5 的 CNOfflineFiles 编队与支援转换、CNOfflineTemplateCompat 和 CNOfflineSoloPartyView。修正带冒号的支援卡 ID、日期限制提示、预览和第五人暂时让位。 | 执行包内编队函数，检查支援移位后还原成员、队长和记忆结晶。存档对照普通 11、支援 20、镜界 21 三类编队，验证未持有装备拒绝、成功保存与重载。 |
| 主页与图鉴 | 看板移除后只做一次清理。按副模型自己的编号查找资源，区分看板与其他语音请求，缺动作时不再随机套用动作。图鉴首页及背景页也接收语音命令。 | 模拟双人、单人、双人往返，校验副模型释放和旧看板不会打断其他语音。原生主程序逐字节对比相同。 |
| 记忆结晶与 CG | 从安卓源码包 offline/save-editor/assets/pieces 补 10001、10002、10003。搜索、筛选、分页与滚动位置按图鉴分组保存在当前页面会话内。 | 测试档解锁的 286 条全部有缩略图。模拟图鉴列表切换、翻页和返回。未覆盖全部原尺寸资源。 |
| 剧情 | 自动阅读等待本句播放器回调，文字停留后最多再等 30 秒。分支内容无效时停止并返回。 | 103401-1_iTr7I 测试书签、续读、读完、重进、主动跳过和缺资源。关卡模式不显示回看书签。另在独立内存中设置已开放的 1034011 纯剧情测试条件，执行原版开始、读取、提交及重发，通关一次，AP 和金币不变。测试条件不会写入安装包。 |
| 音乐和页面 | 退出音乐鉴赏时恢复进入前的游戏曲目。加入安卓 AP 提醒时间和魔女活动地图修正。 | 模拟音频上下文验证两首内置曲目切换。回归 23 个页面接口、礼物、任务、公告、好友、资料、强化和存档异常。页面接口成功不能证明每个按钮都可点。 |

## 原生依赖和剩余验收

- 安卓 DeckFormationUtil 调用 startQuest，发出 game:271。测试关 1011011 以队伍 11、无额外支援参数准备。本次测试记录 offline-progress-6 预计消耗 5 AP，准备中拒绝更改支援，取消并重载后 AP 保持 119，队伍与出击前一致。原版 session.js 支持准备、检查、取消、原生入场数据及结果校验。单独测试请求 native/get 时验证 AP 只扣一次。实际应用未接入战斗画面，保留 39 的准备撤销流程，不自动扣费或发奖。
- 当前 iOS 宿主向网页提供 magiaVoice、magiaPacks 和 magiaSaves。现有包没有能接收战斗数据并渲染可操作战斗、处理暂停和生成结算结果的 iOS 模块。下一项需要对接原生战斗场景，按真实战斗结果验证恢复与结算。
- 安卓 CNMovieInventory 校验 movie.zip 262 条及 movie2.zip 254 条。原版 351、353、361 影片请求保留缺资源返回，未接入 USM 解码。没有加手选影片入口。
- 语音请求和音量使用模拟接口验证，实际声音、受保护 HCA、完整音效及真机表现尚未通过验收。刘海、灵动岛、iPad、旧存档覆盖安装、长时间切换和全部角色服装仍需真机检查。

## 构建及回归

使用 OpenJDK 21、Python 3.11 以上、Node.js 24、zip 和 unzip。在仓库根目录放入两个原始输入，构建器校验输入摘要。

```bash
set -eu
python original/ios/build_batch.py Magia-0.9.11-39-Lite.ipa MAGIA-1.8.5-b1713001087-current-source-75f7c800.zip Magia-0.9.12-40-Lite.ipa
python original/ios/cross/check_layout.py Magia-0.9.12-40-Lite.ipa
unzip -qo Magia-0.9.12-40-Lite.ipa -d qa102
for t in batch102 batchui102 story102 voice97 pages100 inbox99 news99 pack99 completion99 background98 reading98 routes99 rewards99 archives97 progress100 quest101 questui101
do
  node original/${t}_test.cjs qa102/Payload/Magia.app/www/magica
done
```

交付 IPA 的 SHA-256 为 `64bc1528685fa0ad96524e9a8bb7d314ae339e061c7848ad91086e359192f16b`。
