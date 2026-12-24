# Magia 0.9.7（35）Lite

沿用 local.kamihama.notebook 和 Application Support/MagiaPacks。安装前建议在「离线工具 → 存档管理」保留手动备份，使用相同签名账号覆盖安装，保留原来的 App 数据。

## 原生语音

0.9.1 切换交叉编译时未开启可选语音模块。此后几版只更新网页，0.9.6 的主程序中仍然没有 magiaVoice。当前构建通过 Apple SDK 将 8862b80 的 ADX LE 2.31.01 播放器与新版资源、存档和启动入口一起编译。打包时检查原生接口、启动页和第 11 包，缺少时直接停止。保留第 12、13 包按编号查询和备用包查找。

- 从「互动设置」查看原生接口连接状态。点选台词，回到设置可见最近一次结果。
- 修复角色档案中直接试听和带动作的台词在主页以外被丢弃。原有主页匹配逻辑和剧情按顺序播放逻辑保留。
- 原生接口连接、语音包存在、播放器输出采样和人耳听到对应台词是四个不同的检查项。使用官方 SDK 支持的普通 HCA 播放路径。旧版报告未识别或受保护的条目仍可能无声。

## 第四、第五阶段

- 自动存档写入失败显示重试按钮。只重写当前快照，不重新执行奖励请求。保留原有活动开放条件，给活动页 409 弹窗附上返回提示。补回第二部终章依赖的 SecondPartLastInfo.json。
- 游戏档案的角色、记忆结晶、魔女和魔女化身列表可按名称、编号检索并收藏。显示状态取自游戏列表，独立图鉴不写入进度。收藏保存在本机网页 Cookie 中，容量有限。
- 角色详情增加个人剧情跳转。回忆可按原页面已显示的章节检索，CG 鉴赏按原版已解锁列表去重，原图从第 11 包按需读取。音乐鉴赏沿用两首已有曲目。
- 补入 1,038 张记忆结晶缩略图、137 张剧情缩略图和 189 张活动剧情标题图。缺图可从检索页选择「读取图片包」临时读取本地 ZIP，保留原目录结构。此操作不会安装或替换资源包。
- USM 影片请求返回提示并结束等待，尚不能播放变身影片。魔女和魔女化身原图不在本次网页资源包里。缺失原图时保留可用的名称和资料。

## 验证范围

| 检查 | 结果 |
| --- | --- |
| ARM64 主程序 | 语音、资源、存档三接口及启动页齐全。四个存档和资源端口访问器通过布局检查。 |
| 游戏内核和 master.bin | 主页、礼物、任务、设置、档案入口、角色、记忆结晶、魔女、魔女化身、剧情共十个页面请求成功。 |
| 测试存档 | 注入一次自动写入失败，旧快照未改变。重试并重新建立会话后队长正确。恢复后队长回到备份状态。 |
| 图片 | 第 11 包 4,239 项按 ZIP 数据偏移和长度核对。87 条剧情插图记录里的 161 处引用均有对应文件。初始档 286 条已解锁记忆结晶匹配到 283 张。 |
| 语音桥模拟 | 直接指令、动作指令、主页分发、剧情数组、停止、音量和缺少接口。第 13 包路由用模拟编号测试。 |
| 设备 | 未在 iPhone 或 iPad 真机验收。本轮无可用本地 Chromium 可执行程序，未完成触控端到端测试。 |

[待验收事项及后续安排](ROADMAP.md)

## 复现

在仓库根目录执行。使用已获许可的 SDK、上一版 Lite 和本地素材。res 中需要 cn_magica_resource.zip 与 cn_scenario_img.zip。分支的 Magia Lite player 工作流也可单独构建主程序。

```sh
ADX_LE_ZIP=/absolute/path/to/cri_adx2le_sdk_v2.31.01.zip bash original/audio/build_player.sh
python3 original/ios/build_archives.py Magia-0.9.6-34-Lite.ipa build/Magia res Magia-0.9.7-35-Lite.ipa
python3 original/ios/cross/check_layout.py Magia-0.9.7-35-Lite.ipa
unzip -q Magia-0.9.7-35-Lite.ipa -d qa97
node original/voice97_test.cjs qa97/Payload/Magia.app/www/magica
node original/archives97_test.cjs qa97/Payload/Magia.app/www/magica
node original/images97_test.cjs res/cn_magica_resource.zip
```
