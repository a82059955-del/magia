# Magia iOS 0.9.15（43）Lite

保留 42 的应用标识 local.kamihama.notebook、资源目录和存档格式。覆盖安装前请备份存档，签名时保持原标识和签名账号。原版 ZIP 始终保留，M4A 另占设备空间。

## 在手机上验证

1. 在资源管理选择 12 或 13。已经安装的包启动后自动扫描。首次安装按原流程下载并校验，也支持原有本地导入。转换在前台进行，保留至少 256 MiB 空间余量。低于此值时腾出空间再点「继续转换」。
2. 查看已扫描、已转、跳过数量。点「暂停转换」，切到其他页面再回来，点「继续转换」。主动暂停只停批量队列，点击具体台词仍可按需转换。切后台后当前条目可能完成，返回前台自动继续。交付包每 64 项和队列完成时记录进度。异常退出后可能重查最后一批，已有缓存直接复用。
3. 开启语音并检查语音音量。点看板，再去剧情「回顾」选择「重听」。有可用音频时应听到对应台词。切换行、离开页面或切后台应停止。检查无网重启时是否可重听。
4. 删除语音包时同步清理该包的 AAC 缓存与断点。请勿为测试而删除日常存档和资源。

## 适用范围

本版使用 FFmpeg n7.1.3 的 HCA 解码器与 AVAudioFile，AVAudioPlayer 播放。仅接受支持的明文 HCA 语音，单声道或双声道，8–48 kHz，最长 180 秒。目标 AAC-LC 128 kbps，采样率与声道数沿用输入。原文件不变，按资源包和语音编号分别缓存。只处理原语音索引的 vo_ 条目，不转换音乐和音效。受保护或不支持的条目及编码失败会计入跳过。原包安装成功不代表存在可播放的条目。

本版没有集成解密模块。先前的检测报告显示 vo_char_1001_00_01 受保护，预期跳过。不能用这一个样本推算整包的转换比例。iPhone 实际出声、长时间转换耗电、磁盘占用和真机中断恢复待测。

## 复现

从 Build 42 Lite 开始。交付 IPA 的主程序来自 [5a2b748 的构建](https://github.com/a82059955-del/magia/actions/runs/51466515971)，网页和打包脚本来自 2895394。复现交付包时先检出 5a2b748 构建原生程序，再切回 2895394 进行打包。2895394 的原生源码额外增加暂停当下写入进度与 macOS 回读测试，这两项没有计入交付验收。macOS 需要 Xcode、Python 3.11+ 和 Node。构建脚本从固定提交获取 FFmpeg 源代码，仅构建所需的 LGPL 组件。修改 FFmpeg 后可在该脚本中替换源码并重新链接。

```sh
bash original/audio/build_player.sh
python3 original/ios/build_aac105.py Magia-0.9.14-42-Lite.ipa build/Magia Magia-0.9.15-43-Lite.ipa
python3 original/ios/cross/check_layout.py Magia-0.9.15-43-Lite.ipa
unzip -oq Magia-0.9.15-43-Lite.ipa -d qa105
for t in aac105 voice104 voice97 batchui102 reading98 story102 recovery103 recoveryui103 batch102 pages100 inbox99 news99 pack99 completion99 background98 routes99 rewards99 archives97 progress100 quest101 questui101
do
 node original/${t}_test.cjs qa105/Payload/Magia.app/www/magica || exit 1
done
```

在装有 ffmpeg、ffprobe、C 编译器、zlib 开发文件的环境运行 `python3 original/audio/test_plain.py`，验证模拟 ZIP、明文格式识别和命令行参考转码。测试使用合成静音，不含任何实机语音。


## 本次验收

实包解压后 21 个 Node 测试脚本退出码均为 0。ARM64 端口布局、ZIP 完整性、未修改资源 CRC、合成无声 HCA 的命令行转码、普通与压缩 ZIP 读取及无效输入检查均通过。命令行参考测试没有运行 Apple 编码器，也不代表实机有声。

交付 IPA SHA-256 为 `6e893210edad37d8c3b35f2a5bc55c260a8186ef63ad632eaa6f1d12fbea3d0f`。
