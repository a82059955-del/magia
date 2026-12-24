# Build 48 · 序章第一场独立演练

两条路线并行。这里使用 Canvas 2D 解析国服 ExportJson 和 plist，验证素材、动作和触摸输入。没有链接国服可执行文件。正式客户端保持 47，演练使用独立标识 local.kamihama.notebook.scene48。安装时请保留不同标识。

## 体验

横屏打开。点敌人后选盘，盘选中时记录当时的目标，可以中途改选另一个目标。再次点已选盘可去掉它，撤销会移除最后一盘。三盘后出手，第二手结束可以重来。上方小标签为盘序号 → 敌方格号。可随时暂停，页面隐藏后自动暂停。

- 国服序章第一场提供场地 46400、角色 200100、敌方 740000、六个位置及两手预设盘。背景分层绘制，骨骼按父子矩阵、皮肤偏移、关键帧和层级绘制。待机、攻击和受击取自素材。位置、动作时长、光效和按钮为原型设计。
- 未执行完整教学脚本。三击序列仅用于检查动作，未移植伤害、MP、AI、技能、死亡、胜败、结算、音频或原生粒子。没有读取或写入游戏存档，不消耗 AP。
- 只提供独立场景和启动所需宿主文件，没有附带主游戏。开发源码不包含素材。

## 本地复测

使用 Python 3.11+。前两个参数为用户提供的国服 2.2.1 IPA 和输出目录。第三个参数可省略，此时仅生成 HTML。打包需要未签名 Build 47 Preview 提供 iOS 播放器和许可证。选择新的输出目录以保留之前的构建。

```sh
python3 make.py "$CN_IPA" dist "$PREVIEW_IPA"
node scene-test.cjs dist/Magia-Scene01.html
```

Chrome + Playwright 的 844×390 触摸回归通过。检查目标与选盘顺序、撤销、出手、暂停冻结、两手完成及重置。两种交付格式的场景字节相同，IPA 通过 ZIP、ARM64 端口偏移和可执行权限检查。未在 iPhone 真机验收。

## 原生研究 03

[国服测试页实测](../TEST-PAGES.md)中的 600 和 620，在 Build 47 的 js/_common/nativeCommand.js 分别对应 formationPreview 和 enemyFormationPreview。后者在 EventAccomplishEnemyDetail.js 与 RegularEventAccomplishTop.js 存在调用。该路径用于编队预览。普通关卡仍走 271，由 entry.js 转入准备界面，尚未拿到真实国服战斗回执。下一项独立验证应继续区分展示、开战和回执三种能力。
