# 0.9.17 · Build 47 · 第一阶段测试

[版本与资源摘要](version.json) · [播放器编译](../../.github/workflows/magia-player.yml) · [组装工作流](../../.github/workflows/ipa.yml)

## 本次验证

[macOS 新宿主](https://github.com/a82059955-del/magia/actions/runs/51571087498)和[无素材自动检查](https://github.com/a82059955-del/magia/actions/runs/51571823479)均通过。已在本地用新宿主生成 preview 和 standard 两个未签名 IPA，核对应用标识、可执行权限、ARM64 端口偏移、文件共享开关和 ZIP 完整性。两者的网页引擎与回归版本相同。其余 4,481 个未修改文件 CRC 与 Build 46 一致。资源和 IPA 没有提交到公开仓库。

- 新网页通过 23 项 Node 回归、三档主页、独立备份、模拟迁移、磁盘满和隔离出击测试。
- 在 Chrome 667×375 视口实测启动器、创建全解锁档、刷新、导出、文件导入和切换。原生消息由内存模拟。复测需要 Playwright 与 Chrome，运行 `node original/release/ui_test.cjs "$WEB"`。
- 仍待实机签名安装、旧沙盒升级、iOS 文件选择器与实际文件导出、教学、跨日、系统中断和低空间验收。

## 选择安装包

| 渠道 | 原始应用标识 | 存储和用途 |
|---|---|---|
| lab | local.kamihama.notebook.lab47 | 独立体验，使用 46 播放器。所有游戏档案与备份合计上限约 40 MB，导出为页面文本 |
| preview | local.kamihama.notebook.preview45 | 使用新播放器，供旧 46 测试档升级与导出 |
| standard | local.kamihama.notebook | 使用新播放器，供旧 44 正式档升级与导出 |

包未签名。签名工具可能会改应用标识。先保留旧安装和原有备份。Lab 使用自己的标识，不能改成另外两个渠道的标识。Lab 和新宿主的底层格式不同。跨渠道只交换单份 JSON。

## 试用和迁移

1. 在启动器点「档案管理」。首次显示「原有进度」，进入一次游戏后可导出。输入不同名称，选新号、100 级进度或全解锁，点「新建并切换」。进游戏后用「存档管理」备份。新号的完整教学和正式战斗尚未接通。
2. 关闭再打开应用，切到另一档，核对等级、队伍、库存和剧情位置。每档单独保存一份手动备份。归档可还原，不清除数据。图鉴收藏、支援偏好、资源和设备设置不随单档 JSON 迁移。
3. 在支持文件导出的新宿主中，点「导出」，从「文件」的 Magia 目录复制生成的 JSON 到应用目录之外。在目标端填入新名称，选文件后导入。验证后再使用。Lab 的「导出」生成只读文本框，需将完整内容保存为 UTF-8 JSON。大档案在手机上复制可能受限。
4. 旧版 44 或 46 本身没有导出入口。要从旧应用迁出，先在同一签名团队和原标识下覆盖升级到对应的新宿主渠道，核对原有进度，再按上一步操作。更换签名或卸载无法保证原沙盒仍可用。此流程需要真机验收。

## 构建

使用 Python 3.11+、Node 22+。资源集 MagiaWeb46.zip 包括旧版转换过的网页、主数据、图标和许可，不含旧可执行文件或签名。若已有该文件，跳过首条命令。只从原始 Build 46 提取一次，尚未从安卓素材独立再生成全部网页。

```sh
python3 original/release/build.py extract Magia.ipa MagiaWeb46.zip
bash original/audio/build.sh   # 需要 CRI ADX LE 2.31.01 SDK（ADX_LE_ZIP）或 MAGIA_ADX_TEST
mkdir -p build && cp original/ios/build/Payload/Magia.app/Magia build/Magia
python3 original/release/build.py MagiaWeb46.zip build/Magia preview build/Magia-preview.ipa
python3 original/release/build.py MagiaWeb46.zip build/Magia standard build/Magia-standard.ipa
```

播放器编译需要 macOS 和 Xcode。也可用 Actions 编译的 Magia 文件在其他系统组装。Lab 专用命令将第三个位置参数换成 lab，并将播放器换成原始 46 包中 Payload/Magia.app/Magia。打包器核对资源内容、主程序类型和输出 ZIP。输出路径应不存在。

推送发布代码会在无素材环境检查语法和存档隔离。完整云构建需事先在仓库的 Actions secret MAGIA_WEB_URL 配置资源 ZIP 的 HTTPS 直链，然后手动运行 Magia IPA，选择 preview 或 standard。该操作会把含游戏资源的 IPA 作为仓库 Actions 产物保留三天。本次没有上传资源或配置密钥。

## 验收

解包后 WEB 指向 Payload/Magia.app/www/magica。

```sh
node original/release/slots_test.cjs
node original/release/profiles_test.cjs "$WEB"
node original/quest101_test.cjs "$WEB"
node original/quest_runtime_test.cjs "$WEB"
node original/preview46_test.cjs "$WEB"
```

Lab 改用 `node original/release/lab_test.cjs "$WEB"` 测试旧接口。原生存档桥接在本机 Node 测试中由内存模拟。升级前后应核对旧自动档、手动备份、图鉴、资源清单与重启结果。仍需在真机做低空间、强制退出、备份恢复、跨标识迁移和资源包升级测试。下一版本按 version.json 递增构建号；保留旧应用标识及兼容性记录。
