# iOS 0.9.3 Build 31 Lite

## 安卓离线版 1.8.5 b1713001087 对照

- current-source 的 offline/frontend-patches/login-story-transition/MyPage.js 和 APK 的 assets/magia/offline/frontend/js/user/MyPage.js 保留了短按轮换、长按 1000 毫秒打开服装列表、选择后确认的流程。普通单人角色换装时，页面把带有 metamorphose 标识的模型编号交给 storyMotionL2d。随包前端 js/_common/nativeCommand2.js 将其编码成 game:482。
- 0.9.2 在此处漏接指令。初始存档中选择 1014，短按后高亮从泳装切到魔法少女，画面仍为 101450。Build 31 将主页当前角色的换装请求送到原有模型加载器。原版界面决定服装列表和顺序。没有替换按钮或新建衣柜。
- 游戏存档仍由原页面离开时的 live2dSet 及 offline/src/personalization.js 校验。模型包中有文件不代表存档持有对应服装。使用原版换装会退出 iOS 的仅展示模式，回到存档队长。原版换装清除当前角色的展示偏好，由游戏存档决定下次进入时的选中项。
- 仅针对普通单人角色的换装请求。双人角色另走 startL2d，本次不改变该路径。未新增背景选择器或修改语音。

## 构建与验证

在 original 下执行 python3 ios/build_outfit_lite.py Magia-0.9.2-30-Lite.ipa Magia-0.9.3-31-Lite.ipa。依赖 Node.js、Python 3 和 zip。仅更新 Info.plist、launcher.html 和 entry.js，原生文件逐字节比对。

用 HOST_TEST 模式的本地服务运行解压出的 www 目录。在 original 下运行 python3 navigation_test.py 本地服务根地址。需要 Playwright、CHROMIUM 指定的浏览器和 ../resources91/cn_base_05.zip。使用模拟的原生存档和资源读取接口。真机手势、内存及冷启动仍需复测。
