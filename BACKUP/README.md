# Magia iOS 0.6.4 项目交接

2026 年 12 月 23 日，日本时间。此备份保留 [原版移植分支的发布源码](https://github.com/a82059955-del/magia/tree/eb218da4837210601f63bd9e70b63bcd050726ba) 全部 98 个文件，仅新增交接说明和 [文件清单](MANIFEST.json)。从此处继续开发请另开分支。恢复纯源码可直接检出 `eb218da4837210601f63bd9e70b63bcd050726ba`。

## 从哪里继续

主线代码在 [original/](../original/README.md)。沿用用户提供的 ProgettoMagius 1.8.5 原版页面和离线逻辑，补齐 iOS 缺少的原生调用。仓库根目录还保留早期阅读器。默认 GitHub Actions 产物是阅读器，不能作为本版完整 IPA 使用。0.6.4 的 Apple SDK 主程序来自 [构建记录](https://github.com/a82059955-del/magia/actions/runs/51148536473)，对应 main 提交 `42187e925ee6557c8ddcd65e4e82e08300bedd85`。原版目录的 Main.m、Packs.h、Saves.h 和 server.c 与该提交中的同名文件一致。

| 状态 | 交接要点 |
| --- | --- |
| 已有真机反馈 | 0.6.1 恢复启动，0.6.2 解决序章黑屏，0.6.3 看板正常显示 |
| 0.6.4 测试范围 | 65 名进度预设角色，385 个模型，排除 8 个贴图不全的组合，1,067 条中文触摸台词。资源引用已检验，尚未逐个验证模型效果 |
| 已做模拟测试 | 换人、触摸、换装、重载及恢复备份。WebKit 使用模拟存档接口，Chromium 使用 IndexedDB |
| 真机待测 | 首次启动、保存后强制关闭再开、手动备份和恢复。自动档和手动档在应用内，卸载可能丢失。序章和服装偏好独立 |
| 未完成 | 原版语音和影片播放、完整剧情演出、战斗、扭蛋全流程及全角色盘点。1,266 个模型文件不能当作角色人数 |

## 恢复与复测

1. 使用 macOS、Xcode、Python 3.11 以上、Node.js 和 Playwright。在新检出的仓库根目录运行 `python3 restore.py`，从 Assets 恢复打包需要的 Icons。保留 Vendor。
2. 在 upload 目录放入 [上游项目](https://github.com/HiiragiNemu/ProgettoMagius-1) 对应的 `magireco-legacy-client-1.8.5-b1713001087.apk` 和 `MAGIA-1.8.5-b1713001087-current-source-75f7c800.zip`。另备 [18 包校验清单](../original/verified.json) 中的第 1–4、10、11、16–18 项。第 16、18 项保留导入包外层 ZIP。其余九包可通过 `python3 original/fetch.py` 获取。上游 latest 会发生变化，哈希不一致时保留旧文件并核对版本。
3. 用 `python3 original/check.py` 核验全部 18 包。安装 Playwright 及 Chromium、WebKit。完整资源共 14,082,873,003 字节，未纳入 Git。APK、源码压缩包、用户存档、签名凭据和 IPA 也不在 Git 中。
4. **重建前检查菜单定位**。发布快照的 original/smoke.py 仍按旧菜单下标选项，新增看板角色和存档管理后顺序发生变化。在工作副本里将选择菜单项的 `.nth(...).tap()` 那一行改为下方写法，保留前一行打开菜单的动作。
   
   ```python
   page.locator('#ios-probe-menu').get_by_text({'MainQuest':'主线章节','GachaTop':'扭蛋','CharaListTop':'角色列表'}[name], exact=True).tap()
   ```

5. 运行 `python3 original/prepare.py`，检查各页首屏及缺失资源，再执行 `bash original/ios/ios.sh`。坚持使用 Apple SDK。原版打包路径为 `original/ios/build/Magia-0.6.4-unsigned.ipa`。首次冷构建应复核资源采集，尤其是点击后才加载的图片。
6. 在隔离测试档运行 [角色与存档回归](../original/roster_test.py)。上机复测前保留旧 IPA，避免卸载。SideStore 使用英文应用名 Magia 和原标识符 `local.kamihama.notebook`。

已交付的 `Magia-0.6.4-unsigned.ipa` 单独保存在用户文件库，298983822 字节。发布时记录的 SHA-256 为 `19b408b33d253078fe0da41f842119f5f07ca58029795f02f1e2ece0ee4995a1`。本次备份没有重编译，重建产物可能因编译工具和时间戳产生差异。

## 后续计划（尚未实现）

- 首先确认 0.6.4 真机存档可靠性，补充导出和导入，保留升级回退路径。
- 对照角色表、卡片、服装、剧情 NPC、媒体与资源包，按角色和版本去重并报告缺口。优先建立统一资源索引、断点续传、校验和缺失资源提示。
- 目标为正常游玩和收藏双模式。独立存档，资源共享，原进度档迁移前先备份。收藏模式范围由实际资源盘点决定。
- 后续批量推进原版菜单、剧情媒体、战斗和活动。按功能阶段集中测完再交付 IPA，减少重复侧载。
