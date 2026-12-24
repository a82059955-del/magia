# Magia 0.9.8（36）Lite

基于 0.9.7（35）Lite。原生 ARM64 主程序逐字节不变，保留语音、存档、资源管理接口及应用标识。原声能否播放仍取决于实际文件和播放器。

## 使用

在游戏档案里进入剧情回忆，播放支持存档的剧情。点「保存退出」，回到回忆页使用原版续看按钮。书签只有一个，保存新的进度会覆盖上一处。当前台词、分支、回退路径和剧情序列随游戏存档写入，手动备份和恢复也包括书签。原有无书签存档按空书签读取。完成或跳过续看会清除该书签。战斗和普通关卡剧情不提供这一按钮。

回顾列表有语音编号的行可点「重听」。沿用 0.9.7 的原生接口。背景请求会在第 4 包查找同名的静态 JPG 或 PNG。缺包和未匹配的 ExportJson 保留默认背景。没有重建动画图集。

## 验证

- 使用包内剧情 101103-10、简化 DOM 和模拟桥测试在选择题、选择后分别存取，验证回退、重听指令、写入失败、正常结束和关卡排除。用原版 middlePlayBtn 函数验证连续与单篇队列。
- 使用 master.bin 和游戏内核测试十个页面、写入失败重试、手动备份恢复和书签读回。
- 使用包内两张背景构造 ZIP 测试未安装、直接存储、压缩、缺文件和异步切换。当前环境没有实际第 4 包，未统计真实背景命中率。
- 未做 iPhone、iPad 真机触控、音频输出及杀进程测试。魔女原图和 USM 播放仍待处理。

## 复现

在仓库根目录执行。

```sh
python3 original/ios/build_reading.py Magia-0.9.7-35-Lite.ipa Magia-0.9.8-36-Lite.ipa
python3 original/ios/cross/check_layout.py Magia-0.9.8-36-Lite.ipa
unzip -q Magia-0.9.8-36-Lite.ipa -d qa98
for name in voice97 archives97 reading98 background98; do
  node "original/${name}_test.cjs" qa98/Payload/Magia.app/www/magica
done
```

IPA SHA-256 为 `9fb98b76cee302340b78ff2f0ae75f5f7882b8055b79a6a361ed5bb7333932fc`。
