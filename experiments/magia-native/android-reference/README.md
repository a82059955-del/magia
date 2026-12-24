# 安卓基准 01 · 第一场教学与新号入口

[逐条记录](timeline.json)取自安卓 v1.8.5 APK、cn_base_02、完整脚本 105 和 Pack68。以这些文件为参照，Build 48 只用于反查差异。未在 Android 真机运行，不能由静态文件确认触摸热区、播放速率和最终画面。以下两条流程分别记录，未假定某个 OP 检查点对应特定出击。

## 第一场的脚本要求

第 5 包 prologueBattle1.json，场地 46400。预览段 2 条，主段 48 条。下表行号从 naviMain 的 1 开始。教学文字由 prologue10.ExportJson 的动作帧和 prologue100.plist、PNG 一起核对。坐标为脚本参数，不能直接当成屏幕像素。

| 行号 | 安卓依据 | Build 48 的偏差及后续验收 |
|---|---|---|
| 1–24 | 先 disabledTap。m_010、020、030 分别指导第一次、第二次和第三次选盘。依次 enabledTap 3、2、1，各自等待 time 10 和 tap，再清除动画。圆圈横坐标为 0、−144、−288 | 演练允许任意选择。应按当前教学阶段限制输入。编号是引导目标，不应直接当成 JS 数组下标。第二步说明再次点盘可取消；取消后如何回退应实测 |
| 25 | wait turn。首条教学文字明确三盘选满开始行动 | 演练额外要求点“出手”。应由第三次有效选盘触发行动，然后等回合结束，不能用固定时长代替结果 |
| 26–33 | m_040 解释发盘和组合，m_050 展示三类盘。两段均有 time 10、touch、clearAnime | 演练直接换手，缺少这两个等待页面。要保证触摸一次只推进当前页 |
| 34–48 | 禁用点击和自动模式，m_060 要求选三张 Blast，显示三组圆圈与指示，enabledTap 1,2,3，随后恢复自动模式并清场 | 演练允许混选。第二手按配置顺序 Blast 位于第 3、4、5 项。不能由 1,2,3 推出请选择前三项。第二段没有明确给出三盘内部的固定点击顺序 |

两手分别为 Charge / Accele / Accele / Charge / 纵 Blast 和 Accele / Charge / 纵 Blast / 横 Blast / 纵 Blast。教学图中 Accele 蓝、Blast 粉、Charge 橙，演练把前两者的颜色对调。APK 内 assets/package/quest/quest_image0.plist 有 173 个条目；ui_button_disk 有 stay、active、return、to_disk、to_skill，包含切换盘与技能的状态，不能直接当作每张盘的完整排版。需从安卓实机确认缩放、左右方向和层级。

## 新号到教学的交接

1. 第 2 包 TopPage.js 与 Build 47 对应文件字节一致。新号从 OP000 先注册 OP010，启动参数把 OP010 映射为 OP020。Pack68 的 nativeCommand.js 将 beginningId 送入 331。启动参数与已保存检查点不是同一个值。
2. TopPage 的 nativeCallback 区分后续 tutorialId 和终点 prologue。安卓 offline/src/session.js 的 openingRegister 只允许逐步前进，重复或旧值不回退。openingCreateGameUser 接受 OP080 或兼容旧档的 OP999。新流程不要求额外注册 OP999。
3. [隔离回归](opening.cjs)使用 Build 47 Preview 的真实引擎与 master.bin，在内存新建档案。OP000 直接提交 OP020 和提前创建账号均返回 409；顺序提交 OP010 到 OP080 均返回 200。到 OP030 重建会话，再发 OP020 未回退。创建后进入 TU010，重复创建未改变用户 ID。未接触真实存档。
4. 上述测试直接调用离线会话，未验证原生回调。Build 48 独立页没有接收 331，也没有实际剧情或教程回执。271 是普通关卡准备，620 是编队预览，都不能替代序章入口。要分别验收入口、教学选盘、回合结束和断点保存。

## 复测

Python 3.11+、Node 22+。PACKS 包含原始 APK、cn_base_02.zip、cn_js_update_v2.zip 和 Pack68 导入 ZIP。WEB47 指向解包后的 Preview 的 Payload/Magia.app/www/magica。

```sh
python3 baseline.py "$PACKS"
node opening.cjs "$WEB47"
```

下一项最小验证为用安卓原始教学素材和阶段条件替换第一场自由选盘，独立验证首手自动行动、两个说明页和三张 Blast 限制。涉及复杂改动，尚未实施。