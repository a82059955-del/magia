> **Magia iOS · 0.9.11（39）Lite**
>
> [当前开发分支](https://github.com/a82059955-del/magia/tree/ios-0.9.1-resources) · [后续计划与验收清单](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/original/ROADMAP.md) · [Build 39 测试记录](https://github.com/a82059955-del/magia/blob/ios-0.9.1-resources/original/README-0911.md)
>
> 当前支持检查和撤销出击准备，实际战斗仍未接入。下方说明和 main 的默认构建仅适用于 0.5.0 旧原型。

# 神滨手记 0.5.0

[打开 iOS 自动构建](https://github.com/a82059955-del/magia/actions/workflows/ios.yml)

安装和桌面名称为 Magia，应用内仍显示「神滨手记」。

## 获取安装包

1. 在 Actions 选择 Build Magia for iOS，打开最近一次成功运行。
2. 在 Artifacts 下载 Magia-iOS-unsigned 并解压，得到 Magia-unsigned.ipa。
3. 使用自签工具签名安装。目标为 iOS 16 及以上的 ARM64 设备，尚未完成真机验收。主页右上角显示版本号。

推送到 main 后自动构建，单独更新 Markdown 或工作流文件时可手动运行。产物保存 7 天。仓库包含个人使用的游戏数据，请保持私有。构建不需要 Apple 证书或账号密码。

## 从干净的检出目录构建

在工程根目录执行以下命令。第一步校验并还原 Assets 中的数据，结合 template.html 生成 index.html。

```sh
python3 restore.py
node check.cjs
bash ios.sh
```

macOS 使用 Xcode 的 iPhoneOS SDK。Linux 交叉编译可使用 Zig 0.14.1，将 ZIG 环境变量指向可执行文件。输出文件是 build/Magia-unsigned.ipa。浏览器测试需要 Playwright，可设置 CHROME 后执行 python3 test.py。更新原始数据并运行 build.py 后，需用 python3 freeze.py 重新生成 Assets 分片。

这是基于用户所提供文件的离线阅读及练习战原型。原作及素材权利归各权利人，中文项目为 MadeInMagius 及参与者，见 https://github.com/HiiragiNemu/ProgettoMagius-1 。仅供个人使用，勿公开分发内含素材的文件。

## 0.5 资源和 Live2D

在 iPhone 首页打开资源管理，先下载第 8 项 Live2D（约 916 MB），返回首页并点击角色姓名切换角色、换装或点击模型触发动作。第 7 项（约 791 MB）提供静态背景，第 5 项（约 958 MB）提供高清卡面。这三项独立，合计约 2.66 GB，下载过程中请留足临时空间并保持前台。下载来自 HiiragiNemu/ProgettoMagius-1 的固定资源地址，完整校验后存入 Application Support，不参与 iCloud 备份。可按包移除。中断后需重新下载。也可在资源管理页临时选择本机文件，页面重载后需重新选择。

横屏主页可选看板，装有相应资源时，剧情按脚本匹配单个说话角色、表情和背景。未实现多人同屏、精确镜头和原版动作时间轴。缺失或不兼容的模型使用卡片替代。第 6、9 项战斗素材暂未接入。原型不含语音。保留 0.4 进度键。
本版下载管理由 iPhoneOS SDK 构建时启用。Linux 构建和浏览器仅支持手动选择 ZIP。使用 python3 live_test.py 本地资源目录 可测试第 8、7、5 项 ZIP。重新生成演出索引时请运行 python3 cues.py 剧情包路径，之后再进行 assemble。
本地运行库包括 PixiJS 6.5.10、pixi-live2d-display 0.4.0 和 Live2D Cubism Core for Web 5.1.0。版权及许可见 Vendor 文件及 https://www.live2d.com/en/sdk/download/web/ 。请仅在私有项目内使用。

## 0.4 阅读更新

手机横屏时进入全屏阅读，点击台词继续。遇到选项时先读完当前台词，再点选择分支。剧情目录可按分支、书签筛选。每组可标记一句，书签独立于阅读进度。自动阅读有三档速度。已接入 262 处选择和 121 处自动转向。仅提取有文字的组，目标缺少可读文本时跳到下一脚本，未重现纯演出和战斗条件。
在剧情插图中选取第 11 项，点保存到本机后等待完成，应用会缓存 1,833 张外部图片。存储基于 IndexedDB，系统回收空间、删除应用或重置站点数据后可能需要重新导入。请保留原包。
如更新剧情源或分组顺序，在生成 base.tmp 后运行 python3 routes.py 输入目录/cn_scenario_update.zip，再运行 python3 assemble.py 并提交新版 routes.json。新增的浏览器测试为 python3 reader_test.py，可追加原始第 11 项 zip 路径测试缓存。

## 资源说明

- 主页可换两张静态活动背景，公告入口提供 3,591 条历史记录的标题、日期和正文检索。公告为历史文本快照，已移除 HTML 及外部跳转，部分记录只保留标题。
- 点击主页的剧情插图，选择第 11 项 cn_scenario_img.zip 原始文件。无需解压或上传。默认临时加载，可选择保存到本机。文件必须与本次提供的原始 ZIP 完全一致。使用支持 DecompressionStream deflate-raw 的浏览器；不支持时仍可阅读内置插图。iOS 工程最低目标 16，不保证该系统版本的外部 ZIP 解压能力。
- 从序章开始即可看到内置画面。点插图放大，轻触返回。在剧情列表点插图可筛选 2,514 组有匹配图片的脚本，其中部分需要外部包。标记依据是脚本路径匹配，不代表图片已经载入。
- 采用脚本 item 的显示与隐藏状态，每句取一张图，未模拟多层合成、镜头变换、背景动画或原版过场。23,817 条文本关联 1,918 张不同图片，其中 85 张内置。背景和原版主页布局并非一比一复刻。
- 0.2 的存储键及剧情索引不变。同一来源可继续读取旧进度，跨应用或更换本地文件地址时可能不共享。

## 试玩及安装

- 运行 python3 restore.py 后用启用 JavaScript 的桌面浏览器打开 index.html。无需联网，全部内容已内嵌。iOS 文件预览可能禁用脚本。如需局域网试玩，将 index.html 单独放入空目录，在该目录运行 python3 -m http.server 8090 ，用同一可信网络的 iPhone 在 Safari 打开电脑局域网 IP 的 8090 端口。结束时 Ctrl+C 停止服务。
- 安装 Xcode 的 Mac 可在项目目录执行 bash ios.sh。也可将项目内容连同隐藏目录 .github 放在私人 GitHub 仓库根目录，在 Actions 手动运行 Build unsigned iOS prototype，下载并解压产物。目标文件为 build/Magia-unsigned.ipa，仍需签名。最低目标 iOS 16。Swift 和 WKWebView 打包过程尚未在 Mac 和 iPhone 验证。
- 主页可从序章开始，也可跳到主线《小丘比》。选择剧情可按系列、标题、编号、说话人过滤，点全文检索可逐组搜索台词，每组返回首个命中。点正文前进，点记录可跳转，自动播放在组尾暂停。阅读位置、编队和收藏仅保存在当前浏览器来源或应用内。若同一来源能读取旧版存储，会继承编队、收藏和胜场。沿用 0.3.2 的存储键和剧情分组。

## 数据和范围

- 14,233 个剧情 JSON 均已解析，10,049 个包含本版支持的文字键，生成 10,436 组，共 502,748 条。只读取 textLeft、textRight、textCenter 和 narration，未对台词去重。各组按脚本编号自然排序，不保证路线、分支和前后篇顺序。特殊脚本和角色主页文本未算入此数。自动匹配的角色卡可能与实际发言者或服装不同。
- 卡片来自 APK 内 save-editor；部分章节标题、区域及角色数值来自 core.zip。角色介绍、配音及设计信息、台词和活动标题来自 cn_js_update_v2。数据库 download_asset 及基础 JSON 用于核对资源路径，命中只表示清单中有记录。没有载入原版 JS 运行时、语音、视频及原版存档。本版从 JS101 优先读取角色及活动资料，以 Pack68 合并第 17 项原有公告。没有执行补丁中的游戏程序。第 10 项提供主页素材。
- 练习战使用卡片初始 HP、攻击、防御。随机五选三，A/B/C 倍率为 1/1.55/0.85，C 每层提升下一次 A 或 B 伤害 35%，同角色三盘乘 1.35。规则自拟。
- 页面将剧情按 48 组内嵌为一个 JSON 块，打开时加载整个文件，阅读时只解析当前块。全文检索会遍历所有相关块。

## 开发

执行 python3 restore.py 后可直接使用 index.html。在工程目录执行 node check.cjs 进行逻辑回归测试。test.py 是可选的 Playwright 冒烟测试，需安装 Chromium。

如需重建，在同一输入目录放入 1.8.5 b1713001087 的 APK、cn_js_update_v2.zip、cn_base_00_db.zip、cn_base_01_json.zip 、cn_scenario_update.zip、cn_magica_resource.zip、cn_offline_update.zip、cn_scenario_img.zip 和原始 JS101、Pack68 两个 import.zip（保持原名）。使用支持 sqlite3.deserialize 的 Python 3.11 以上版本执行 python3 build.py /路径/文件.apk 。修改 template.html 后若已有提取缓存可执行 python3 assemble.py 。重建会覆盖 index.html。

使用 Node 24 执行 node check.cjs /路径/cn_scenario_img.zip 可附加验证所有 4,239 张 ZIP 图片。Node 测试模拟 DOM 和存储，不验证页面渲染。1.8.5 源码包仅用于确认架构，不是本工程构建输入。原项目的离线 JS、Android JNI 和 Cocos 运行环境均未整体移植。
