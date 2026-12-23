# 0.8.3 原生音频兼容性测试

本目录是独立测试，不更改安装包或游戏内播放行为。代码使用 CRI ADX LE Native SDK 2.31.01 的公开接口。SDK、运行库和官方样例素材没有提交到仓库。

## 复现

在已安装 Xcode 的 Mac 上，将已获许可的官方 2.31.01 ZIP 的绝对路径传给脚本。

```sh
ADX_LE_ZIP="/path/to/cri_adx2le_sdk_v2.31.01.zip" bash original/audio/probe.sh
```

脚本验证压缩包 SHA-256，在临时目录解包，只用 SDK 自带的 Basic 示例。iOS 目标采用 Magia 的 Main.m、UIKit 和 WebKit，最低版本为 iOS 16。链接产物仅用于检查兼容性，脚本结束时删除。macOS 目标运行示例，若格式不是 HCA、播放时钟未前进、主总线峰值为零或播放器报告错误，测试失败。

## 已验证

[Apple 构建记录](https://github.com/a82059955-del/magia/actions/runs/51251932110) 使用与 ios-0.8 分支 7034c116 相同的 Main.m、Packs.h、Saves.h 和 server.c。该次临时构建从官方站点获取固定版本。此处保留的脚本仅接受本机 ZIP，并直接引用 original/ios。

- iOS arm64 链接通过。未在 iPhone 上执行。
- macOS 已成功初始化并创建、销毁 HCA 播放器。
- 官方 Basic 样例编号 4 通过 AtomEx 播放。报告格式为 HCA，采样率 44,100 Hz，观测到的最大播放计时为 682 ms，总线峰值为 0.0534984，未报告播放错误。峰值和计时会随运行环境变化。

未使用游戏语音包，未验证受保护语音的兼容性。该结果不表示原版语音已恢复。游戏包的安装状态和原声播放提示维持原状。
