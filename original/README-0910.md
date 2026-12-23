# iOS 0.9.10（38）Lite

以 Android 1.8.5 b1713001087 的 current-source 75f7c800 为参照。延续 Build 37 的应用标识、存储位置及原生主程序。无需安装新资源包。本次只发一个 Lite 包。

## 对照方式

构建器先核对安卓源包的 SHA-256，在临时目录用 OpenJDK 运行安卓 Java 页面转换函数。AndroidPages.java 负责按路径调用，源文件在构建时解包。54 个脚本或模板实际发生变化。iOS 引擎中另有 76 个模块的源码与安卓包一致，按统一换行和去掉首尾空白比较。传输层仍保留原有的同源 blob GET 支持。

- 主页和巡逻使用 CNOfflineAmbientClock 的实际时段逻辑。活动沿用内容日期。按 CNOfflineEventBanners.merge 的规则导入 1,237 条原始日程，保留已有中文文案，应用活动文字映射。旧版常驻到 2069 年的横幅不再强行出现。1211 对应剧情档案 1212。历史图片仍取决于已安装的资源。
- 剧情回忆在 Android 原始文件上执行 CNOfflineFiles.archiveUnlockLabels 内的替换，校验官方输入和输出摘要，再接回 iOS 检索与续看。解锁前后区分提示，混合锁定和开放章节时保留选中顺序。
- 玩家名走 player-input-ui.js 原始输入和存档归属校验。个人资料、好友、公共菜单及页面请求使用安卓端兼容逻辑。没有联网写入。
- 记忆结晶列表用 CNOfflineMemoriaImages 的 Web 缩略图分支，按可见区域加载，同时加载上限 8。保留原始图片地址、排序和库存。原生图像收集器分支没有启用。
- 角色强化结果、Magia 等级校验、属性材料、记忆结晶强化、编队恢复、支援、任务和关卡页面应用匹配到的安卓修正。这里只覆盖当前安装包满足原始匹配条件的部分，不代表战斗或所有玩法已移植完成。

## 构建和验证

需要 Python 3.11+、OpenJDK 21、Node 24 和 zip。以 37 为基线，从 36 读取未作分片处理的公告视图，核验其与 37 的继承关系后再应用安卓修正。运行目录为仓库根目录。

```sh
python original/ios/build_android_pages.py Magia-0.9.9-37-Lite.ipa MAGIA-1.8.5-b1713001087-current-source-75f7c800.zip Magia-0.9.8-36-Lite.ipa Magia-0.9.10-38-Lite.ipa
python original/ios/cross/check_layout.py Magia-0.9.10-38-Lite.ipa
unzip -qo Magia-0.9.10-38-Lite.ipa -d qa100
for t in voice97 pages100 inbox99 news99 pack99 completion99 background98 reading98 routes99 rewards99 archives97 progress100; do
  node original/${t}_test.cjs qa100/Payload/Magia.app/www/magica || exit 1
done
```

测试使用独立内存存档。覆盖原版剧情按钮处理函数、懒加载、玩家名归属、记忆结晶保护、错误批量操作回滚、重复编队拒绝、队伍和装备保存重启、满级拒绝。强化成功测试只在独立样本将一张卡设置为 1 级，核对素材、25 CC、经验与总战力。模拟语音接口和页面请求不能代替 iPhone 实际触摸、画面或声音验收。USM 原包、未匹配原声、缺图和真机表现仍需核对。没有加入自选影片。

交付文件 SHA-256 为 `8c3dc1dc68c7d555cc9e0e7d81088dbe5414ef7825c1339087cb17e8cd63e647`。
