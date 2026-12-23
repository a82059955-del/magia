# Magia iOS 0.9.14（42）Lite

沿用 41 的原生播放器、应用标识、存档和语音包位置。建议先手动备份存档，再用原签名覆盖安装。无需因本次更新重下已安装的包。

## 真机复查

1. 确认语音包 12、13 的安装状态，开启语音并调高语音音量。点击看板后在台词面板查看最近一条播放结果。
2. 打开有配音的剧情，在「回顾」点「重听」。本次选中行显示编号和原生接口返回结果，多条按顺序列出。音量为零会单独注明。切换行后忽略前一次的迟到回复。
3. 关闭语音，复查看板、图鉴和剧情回顾。保留文字与动作，重听提示已关闭。重新开启后再测。退出图鉴模型时只停止该界面发出的播放。
4. 模拟接口一直不回复时，单次请求 45 秒后停止并结束本组。剧情自动翻页仍保留原有等待上限。暂停或切到后台中断重听会显示已中止。

本次仅调整网页调用及反馈。未变更 HCA 播放能力。音频受保护的条目仍可能无声，输出采样也需人耳确认对应台词。原生战斗、USM 和两处 Scene 0 缺失脚本见 [41](README-0913.md)。尚未真机验收。

## 复现

```sh
python3 original/ios/build_voice104.py Magia-0.9.13-41-Lite.ipa Magia-0.9.14-42-Lite.ipa
python3 original/ios/cross/check_layout.py Magia-0.9.14-42-Lite.ipa
unzip -oq Magia-0.9.14-42-Lite.ipa -d qa104
for t in voice104 voice97 batchui102 reading98 story102 recovery103 recoveryui103 batch102 pages100 inbox99 news99 pack99 completion99 background98 routes99 rewards99 archives97 progress100 quest101 questui101
do
 node original/${t}_test.cjs qa104/Payload/Magia.app/www/magica || exit 1
done
```

测试使用独立存档、模拟界面及模拟播放器。构建时校验 41 的 SHA-256、ZIP 完整性和未修改文件的 CRC。交付包 SHA-256 为 `4d79ca8f7f7818de56285a0883be50a53ca6f031d35ef4ee779f3a6a3531e80e`。
