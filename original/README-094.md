# iOS 0.9.4 Build 32 Lite

## 双人看板

安卓版 1.8.5 的 MyPage.js 在双人换装时调用 startL2d，收到的是 game:311，换装时 key 为 idle。0.9.3 仅修复了普通角色的 game:482。旧的 311 处理忽略 subId，并总是优先使用本地服装偏好。以 1301 为例，130100 和 130101 的主模型外观相同，缺少 130102 时第一次轮换几乎看不出变化。

- 按原页面的 subId 和角色表 doubleUnitLive2dDetail 载入第二个模型。当前目录中有 18 组配置。3501 的副模型是 350101，因此不能统一拼接 02。
- 双人共用一个 PIXI 舞台。切回单人时释放副模型与临时 URL，异步返回的过期请求不再加入舞台。左右顺序遵循 subX 的方向，间距适配 iOS 看板区域。
- 游戏队长沿用原版短按、长按、服装列表和存档逻辑。主动换装的 idle 指令优先于旧展示偏好。
- iOS 的「仅展示」角色不属于存档队长。短按切换该角色的可用模型，长按打开已有的展示服装列表，避免写入队长的服装。

## 验证

在 original 目录运行 python3 ios/build_touch_lite.py Magia-0.9.3-31-Lite.ipa Magia-0.9.4-32-Lite.ipa。需要 Python 3、zip 和 Node.js。构建仅更新网页与版本信息，校验原生可执行文件内容不变。

用 HOST_TEST 服务提供解压后的 www 目录。用 python3 duo_test.py 本地服务根地址测试 1301 轮换和长按选衣、3501 展示换装。用 python3 navigation_test.py 本地服务根地址回归普通单人角色。测试依赖 Playwright、CHROMIUM 及 ../resources91/cn_base_05.zip，使用模拟的 iOS 资源和存档接口。iPhone 上的实际显存占用与触摸仍须验证。
