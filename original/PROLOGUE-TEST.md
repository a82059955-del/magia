# 序章离线测试

开发工具独立于 Build 44。测试页不进入正式出击路线，无存档、结算、下载或原生桥接调用。未在 iPhone 上运行。

## 复跑

从仓库根目录执行。前两项自带合成数据。私有输入仅在本地使用。

```sh
node original/prologue_runner_test.cjs
node original/prologue_page_test.cjs
python3 original/check_v185.py
python3 original/check_v185.py /path/to/zips
python3 original/ios/prologue_input.py /path/to/source.zip /path/to/scenes.json
```

资源检查按文件名匹配安卓显示序号和 iOS 键。未传目录只检查原生配置。传目录时要求 18 项全部通过，缺包、大小或摘要不符均返回非零。已验证第 1–4、10、11、16–18 项实物，其余仅核对发布元数据。源码包单独校验。

scenes.json 为三场配置数组。最后一项测试按安卓源码自带修复表，仅对指定原始字节替换第三场，在内存中验证 6 个本体的 hpStart 修复，随后以临时文件跑两组测试。缺失、已修复和未知输入保持原样。未向客户端写入资源。

用浏览器打开 original/prologue_test.html，默认使用合成数据。可选择单场 JSON、三场数组或含 battles 的报告。页面用于模拟等待事件，目标与选盘只展示本次选择。退出停止执行，重试重新开始。

## 验证范围

国服样本和替换第三场后的样本均走完 50、65、38、50 条指令，共 31 种组合。首场 13 次等待由模拟事件满足，8 次更新点击标记，2 次记录阶段结束，27 条只记日志。阶段顺序沿用样本分析，时间使用脚本单位。未验证原生时序、伤害、技能、动画、音频、胜败及 AP。Node 模拟 DOM 验证了按钮和场次切换，未验证浏览器排版和真机触控。
