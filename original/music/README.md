# 0.8.2 系统音乐

仅使用用户提供的 1.8.5 APK 内 assets/magia/bgm1.ogg、bgm2.ogg 与 bgm.json。曲名和演唱者按 CNBgm.java 标注。音乐权利归原权利人。构建时使用 ffmpeg 将已有 Vorbis 音频转为双声道 PCM，并按原始采样帧裁去循环区外的填充。仓库不包含游戏音乐或安装包。

- 游戏接收 100 至 104 号指令，匹配 bgm00_system01 和 bgm00_system02。遇到未支持的曲目停止播放。测试存档主页请求 bgm01_anime03，当前无可用版本。离线菜单的游戏原曲按钮允许用户主动试听。
- 图鉴资源包面板支持试听，下载开始且面板可见时默认播放第一首。关闭面板停止音乐。WebKit 可能要求触摸后才允许播放。
- original/prepare.py 自动调用 music/build.py。运行 original/music/test.py 并传入本地 HOST_TEST 服务地址可验证 Web Audio 音频信号、循环时间、暂停恢复和未支持曲目的处理。original/roster_test.py 还会在真实游戏页面注入一条系统曲目播放指令测试桥接。
- 暂未集成 CRI SDK，未实现角色、剧情 HCA 语音播放。该版本未在真机测试。
