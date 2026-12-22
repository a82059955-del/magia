# 原客户端离线兼容测试

本目录沿用 1.8.5 APK 的页面、紧凑目录和 current-source 中的离线逻辑。根目录 iOS 应用仍是 0.5 备份。本目录暂时在桌面 Chromium 测试，尚未接入 WKWebView。

## 复测

从仓库根目录运行。准备 Python 3.11+、Node 20+、curl 和 Playwright Chromium。只使用可信的 APK 与源码包，测试会执行其中的脚本。在 upload 目录放入 1.8.5 APK、同版 current-source 和 verified.json 所列的第 1–4、10、11、16–18 项。第 16 和 18 项保留原始导入包。其余九包可放在 bases 或通过下列脚本获取，首次下载约 12 GB。

```sh
python -m pip install playwright
python -m playwright install chromium
python original/fetch.py
python original/check.py
python original/media.py
python original/probe.py
```

下载脚本核对已存在的包，如果上游 latest 更新后哈希不匹配会停止。check.py 逐个验证全部 18 份外层 ZIP。media.py 在本地生成 media-index.json，保留同名资源的多个路径。media-report.json 按剧情字段分别去重，音效在 APK 的 ACB 中查找名称。名称匹配不能证明解码或播放成功。

## 已验证的范围

probe.py 在回环地址提供资源，按发布顺序覆盖补丁，从源码恢复缺少的横幅。浏览器阻止外部请求。session.cjs 通过原项目 session.dispatch 处理页面与好友搜索，使用内存中的 progress 测试档，退出即丢弃。bridge.js 处理无待领取奖励回调、原生图片请求和静态背景。测试分别打开四个地址，检查页面文字、接口和请求错误，在本地生成截图。主页止于条款确认，脚本不会代为同意。

probe-report.json 记录一次测试，异步图片数量会变化。未验证连续导航、战斗、抽卡操作、存档持久化、Live2D、动态场景和音视频播放。正式接入 iOS 时需保留 WebKit 原有消息处理器，替换测试用的 window.webkit 模拟对象，并将离线会话移入设备端。
