# 实验 02 · 国服测试页能否直接开战

**现有样本能发送编队展示消息。没有找到可把 Build 47 关卡交给国服引擎并取回结果的现成入口。** 本轮保留原程序，在离线浏览器模拟 WebView 消息接收端。未在手机加载隐藏页面，未调用原生引擎。这个结论仅覆盖检查过的入口。

## 测试页与图鉴是两个入口

国服 2.2.1 (92) 的 package/web/test 内有三张 HTML 和三份配套 JS。国服主程序存在 package/web/test/touch2.html 的路径字符串，不能证明正式版允许从图鉴打开它。[上轮图鉴实验](README.md)未发现进入该页的操作路径。

使用原始 HTML 和 JS，在 Chrome 1024×768 模拟触屏，网页请求仅由本地包响应。点击六个控件，记录消息号、顶层字段和数组长度。详见[实测输出](touch-trace.json)。每次操作都有触摸开始 5 和结束 7，展示操作还涉及 WebView 显隐 400。

| 页面 | 消息 | 有效负载 |
|---|---|---|
| touch2.html | 620 敌方编队展示 | enemyList 有 9 项，其中 8 个 710500、1 个 600100 |
| command.html | 600 我方编队展示 | 5 人数组 |
| command.html | 341、343、342 | 5 个 ID、焦点和旋转参数、退出 |
| touch.html | 371 事件测试 | 空参数 |

本次未观察到普通出击 271、序章 331、读结果 40。展示消息没有完整关卡配置和结算会话。安卓 APK 同路径 touch2.html 是回放等测试，不能把它的按钮能力归到国服。六份同路径文件中仅 prams.js 字节一致。

## 资源可用性

[逐模型检查](models.json)基于三个样本。编队 ID 来自国服测试页；序章取 Build 47 内置三场；1011011 取仓库 quest_runtime_test 的默认档案、队伍 11 在隔离环境首次进入时的数据，四人和两波共八名 710300。模型 ID 固定在复测脚本中，不代表所有玩家的编队。只检查普通形态，未测试必杀和 Doppel。

- 去重后 17 个基础模型都有 ExportJson，16 份声明图集，声明的 plist 与 PNG 均存在。6 个模型在 display_data 有本地图集中找不到的名称，只有 699999 在本次按骨骼名及显式非负 dI 帧检查时引用了未匹配的图片。该检查不涵盖继承、默认帧或其他共享图集。
- 699999 未声明图集，引用 699999l_parts_b_img.png。序章第三场第二波，2、4、6、8 格都指向 5 格的 640000。建议按一个本体核对血量和伤害，并以实机录像确认附属格是否单独绘制。不能仅靠命名判断它是丢失素材。
- 第一场可先核对 200100 与 740000 两个模型。二者的基础图集均有对应帧。图集齐备不证明动作或客户端可运行。

## 公开工程检索范围

- [上游 v1.8.5](https://github.com/HiiragiNemu/ProgettoMagius-1/tree/v1.8.5) 与查询时的 main 指向同一提交 0c67358。检查 [24 条公开发行记录](https://github.com/HiiragiNemu/ProgettoMagius-1/releases) 的 370 个附件名，未命中 iOS、Xcode、SDK 或 .ipa。只核对名称，未逐个下载历史附件。
- 安卓源码包的 magia-native/CMakeLists.txt 面向 Android NDK。源码与国服包中未找到 Xcode 工程、独立 framework、xcframework、静态库或 Swift、Objective-C 工程源码。另查 [同名公开仓库](https://github.com/drwily523/ProgettoMagius-1/tree/039db0f68fb78912bf5b4516d600d382758c069c) 和相关 GitHub 关键词，未定位可直接链接的 iOS 战斗 SDK。无法据此排除私有开发构建。
- 现阶段可复用的明确对象是场景数据、图集和输入样本。原生方案下一项有效证据应是独立可运行的 iOS 战斗工程、项目方提供的本地关卡接口或能完成入场与结果回传的开发包。没有这些证据前，不替换宿主。

## 复测方法

沿用上轮环境。使用 Python 3、Node 22+、Playwright 和 Chrome。脚本不依赖真实收藏或存档。输出只含模型结构及消息摘要。

```sh
python3 models.py "$CN_IPA"
node touch.cjs "$CN_IPA"
```
