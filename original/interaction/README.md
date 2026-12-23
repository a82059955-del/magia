# Magia 0.8.1

主页「离线菜单 → 互动设置」与图鉴「互动」使用同一份台词索引。保留原来的背景、位置、缩放、字幕和随机选项。已移除朗读、手动选择音频和相关的旧偏好。主页和图鉴仍分别记录偏好。

## 原声资源匹配

打包时从 master.bin 读取 live2d.voicePrefixNo，并按角色、语音组、台词编号匹配 general 剧本中的 voice、textHome、face 和 motion。模型表无对应记录时尝试服装编号，同一条台词缺失时使用该角色 00 组。匹配结果保留压缩包名和完整条目路径。选择台词后通过 mgTalk.currentCue 可检查本次引用，切换时清空。打包内容只有索引，没有打包语音，也没有原声播放模块。

两份语音 ZIP 使用 SHA-256 校验。audit.json 对剧情脚本中的不同标识去重，按文件名统计。se 还匹配原 APK 的 magireco.acb 字符串表名称。missing 表示未直接命中，可能有别名或其他数据来源。匹配不代表能够播放。首页 7,082 条台词中 7,079 条可对应到 cn_voice_01.zip，覆盖情况见 home。剧情语音等其他分类仅作构建期盘点。

## 运行验证

保留 0.8 的打包流程。使用 original/prepare.py 生成索引，original/ios/ios.sh 打包。WebKit 测试使用 original/roster_test.py 与 original/collection/test.py。测试包含制服共用默认语音、资源路径、台词和换装、存档恢复，未测试原声播放。
