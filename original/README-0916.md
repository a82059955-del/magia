# Magia iOS 0.9.16（44）Lite

## 使用

保留 Build 43 的存档、应用标识和原有资源位置。覆盖安装前建议备份存档。打开「资源管理」，或从普通关卡的出击准备点「查看战斗资源」。跳转前会先保存，保留当前准备记录。返回主页后仍可取消准备。不会调用入场接口、扣 AP 或提交战斗结果。

这两个包可按需单独下载或从文件导入。旧版「补齐可下载包」的确认清单也会包含缺少的两包，合计约 2.56 GB。若只想体验当前已开放内容，可以暂不安装。下载、导入和完整性校验期间请保持前台。

| 页签 | 文件 | 字节数 | 安装后的检查 |
| --- | --- | ---: | --- |
| ⑥ 战斗模型 | cn_base_03.zip | 1,422,289,288 | 检查首关样本 |
| ⑨ 战斗特效 | cn_base_06.zip | 1,135,265,479 | 检查特效配对 |

安装和「重新校验」使用整包 SHA-256。包内检查按需读取 ZIP 局部数据，单次请求不超过 1 MiB，保留原包，无需解压完整目录。两个检查分别读取 2,138,128 和 454,765 字节。第 6 包含 ZIP64 结束记录，第 9 包是普通 ZIP 目录。

- 第 6 包用主线 1011011 的固定测试队伍 11 验证 4 个角色、1 种敌人、4 组 Magia 和 1 组 Doppel。检查 10 个 ExportJson、对应 plist、PNG 目录记录、137 个动作和 26,419 个关键帧的图块引用。未引用的备用图块不算错误。这里不读取玩家实际编队。
- 第 9 包检查 quest_v2 目录的 126 组 vfxb 和 mobile.vfxt 文件名是否对应。未执行特效渲染。

本次没有实现可操作战斗、实际动画渲染、AI、胜败结算或奖励。两个样本检查不能替代整包校验。

## 开发验证

使用 macOS、Xcode、Python 3.11+ 和 Node 22+，从未修改的 43 Lite 构建。资源包放在 packs 目录，不提交原包。界面测试使用 Playwright 和本机 Chromium，可用 CHROME 环境变量指定可执行文件。

```sh
set -eu
bash original/audio/build.sh   # 需要 CRI ADX LE 2.31.01 SDK（ADX_LE_ZIP）或 MAGIA_ADX_TEST
mkdir -p build && cp original/ios/build/Payload/Magia.app/Magia build/Magia
python3 original/ios/build_battle106.py Magia-0.9.15-43-Lite.ipa build/Magia Magia-0.9.16-44-Lite.ipa
python3 original/ios/cross/check_layout.py Magia-0.9.16-44-Lite.ipa
unzip -oq Magia-0.9.16-44-Lite.ipa -d qa106
web=qa106/Payload/Magia.app/www/magica
for t in questpacks106 voice104 voice97 batchui102 reading98 story102 recovery103 recoveryui103 batch102 pages100 inbox99 news99 pack99 completion99 background98 routes99 rewards99 archives97 progress100 quest101 questui101
do
 node original/${t}_test.cjs "$web"
done
node original/battle106_test.cjs "$web" packs
python3 original/packui106_test.py "$web" packs
```

横屏 Chromium 测试覆盖 844×390、667×375，使用真实 ZIP 读取和模拟下载状态。真机续传、存储空间不足、原生下载校验和 WKWebView 触控仍待复查。

## 交付记录

[原生构建](https://github.com/a82059955-del/magia/actions/runs/51471486097) 使用 b91ebb8，打包脚本及测试使用 171f2a9。实包解压后 23 个 Node 脚本通过，两个完整 ZIP 的 SHA-256 与主程序内的校验值一致，真实 ZIP 读取测试、横屏界面测试及 ARM64 端口布局检查通过。macOS 原生合成静音 HCA → M4A → PCM 测试回读到 1,024 帧、44,100 Hz。没有用受保护音频做回读测试。

IPA SHA-256 为 `4241de903c48149b39a787e4660545310e7b2a567dd918d3af02eabb570871f0`。
