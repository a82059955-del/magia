# 国服 Qb 战斗结构与安卓离线版对照

2026-12-24 · 国服 iOS 2.2.1（92）ARM64 · 安卓离线版 v1.8.5 b1713001087 · Magia iOS Build 44

## 结论和证据

国服主程序的公开导出能确认战斗相关 C++ 类型与方法存在。安卓离线版决定目标功能，国服符号用于定位模块。两版的行为一致性仍需逐项证明。原生引擎没有在本次测试中启动。

- **直接观测**　国服 ARM64 导出树与外部已定义符号表逐项匹配。29,283 个导出中，按还原后的 C++ 名称以 Qb 开头筛出 4,248 条。按顶层名称统计 329 个，计入嵌套的 QbArt::Condition 后为 330 个作用域。去除可读名称完全相同的记录后为 3,706 项，保留参数重载和 const 差异。
- **分类口径**　代码段 3,677 条，含普通方法 2,752、构造 407、析构 518。另有数据 571 条，其中 __data 251、__const 240、__common 80。构造和析构存在多种 ABI 变体，不能逐条折算成玩法。分类按照所属类型，普通方法也可能承担调试用途。
- **边界**　另有 911 条包含 Qb 但不以此开头。其中类型信息、类型名、虚表各 296 条，编译器调整入口 22 条，其他参数引用 1 条。另列 12 条 QuestBattleSceneLayer 和 QuestBattleSceneLayerInfo 导出。两份附表都不计入主表。
- **分析推断**　以下 18 组是依据名称和参数整理的职责视图。具体调用顺序、类的内存布局、内部状态、数值、概率、伤害公式和没有导出的函数无法从这些名称推导。没有证据将全部 QbAutoPlay 类解释为自动战斗决策。
- **实测范围**　安卓同源脚本、iOS 档案和关卡输入可用独立测试复核。模拟的结算报告只能验证服务端处理，不证明实战胜负。

## 一场战斗如何跨越模块

以下图示给出接口设计。实线反映已核对的会话输入输出，虚线表示待验证的原生协作关系。图中没有将测试工具加入玩家流程。

```mermaid
flowchart TD
    S["安卓离线会话"] --> P["准备记录与资源预检"]
    P --> G["入场和 AP 扣除"]
    G --> M["队伍、效果和波次模型"]
    M -.-> C["场景与回合控制"]
    C -.-> H["玩家输入与教学"]
    C -.-> A["敌人及自动决策"]
    H -.-> T["行动队列"]
    A -.-> T
    T -.-> D["选目标、攻击和效果"]
    D -.-> V["动作、特效与界面"]
    D -.-> W["回合末与波次判定"]
    W -.-> C
    W -.-> R["原生战果"]
    R --> B["安卓结算校验"]
    B --> L["写盘与回执"]
```

## 18 组职责清单

| 功能 | 顶层名称 | 导出 | 不同名称 | 分析范围 |
|---|---:|---:|---:|---|
| 场景与流程 | 10 | 172 | 144 | 场景切换、资源准备、开局、回合、换波、胜败与续关 |
| 输入与结果传输 | 11 | 257 | 243 | 读取模型、技能、单位及教学配置，向本地服务提交结果 |
| 战局与单位 | 9 | 335 | 310 | 队伍、阵营、角色、敌人、任务、波次与状态 |
| 指令盘与行动队列 | 13 | 117 | 98 | 抽盘、重置、排队、技能、连携、反击、追击和回合末行动 |
| 目标与攻击 | 5 | 73 | 57 | 目标范围、保护、技能攻击、伤害、击杀与状态结果 |
| 技能与效果调度 | 9 | 200 | 183 | 效果分派、触发条件、目标、持续及解除 |
| 增益与减益 | 27 | 73 | 71 | 攻防、盘型、充能、MP、耐性与弱点修正 |
| 异常与附加效果 | 28 | 160 | 145 | 状态异常、封印、失明、拘束、毒、灼烧等效果族 |
| 回复与生存 | 15 | 89 | 80 | 自动回复、解除、复活、存活判定 |
| 其他技能行为 | 26 | 222 | 203 | 回避、暴击、保护、挑衅、追击、抽盘和技能加速等 |
| 决策与自动操作 | 5 | 37 | 29 | 敌方、对战、行动命令分析与选择 |
| 演出序列 | 33 | 274 | 255 | 指令与战斗镜头切换、单位动作、Boss、回合末演出 |
| 场景表现与特效 | 21 | 579 | 518 | 图层、角色表现、帧事件、伤害数字、场地和特效 |
| 教学与剧情 | 10 | 80 | 54 | 教学命令、提示、发盘、等待、剧情衔接 |
| 界面与触控 | 35 | 678 | 583 | 盘面、状态条、技能、弹窗、暂停、撤退和续关 |
| 战中保存与恢复 | 55 | 434 | 310 | 战局、单位、队伍、技能等状态的版本化保存 |
| 定义与通用工具 | 2 | 333 | 333 | 常量、枚举相关定义和工具方法 |
| 测试相关 | 15 | 135 | 90 | 原包中带 UnitTest 前缀的类型 |

## 关键接口和验证要求

| 环节 | 国服导出证据 | 安卓与 iOS 对照 |
|---|---|---|
| 进入场景 | QuestBattleSceneLayerInfo::parseJson、QuestBattleSceneLayer::init | 安卓 quest/start 产生准备记录。资源未就绪时保留准备记录，不能提前调用 native/get |
| 原生输入 | QbJsonManager::parseModel、QbJsonUtilityUnit::parsePlayer、parseEnemy、parseUnitGrid | 核对 cardId、站位、队伍原始顺序、支援标记、盘型、初始 HP/MP。保留显式零值 |
| 角色与效果 | QbJsonUtilityArt::parseArtUnit、QbUnit::applyInitialPassiveMemoria | 按类型分别解析 Connect、Magia、Doppel、记忆和有序 artList，保留原始效果字段。引用解析不等于执行效果 |
| 教学 | QbJsonUtilityNavi::parseNaviWave、QbNaviManager::setupDisc、QbNaviCommandWait::action | 三场四波共 203 条指令。openDisk 的角色序号和 pos 分开。无预设时不得自行编牌。第三场修复只应用于已知旧文件 |
| 发盘与选择 | QbDiscPool::shuffle、resetByNavi、saveStartDisc、QbTicketManager::isEnabledSelectDisc | 先按脚本对照盘型、顺序、可点击编号、撤销与刷新。随机种子、重抽与队列恢复待测 |
| 行动 | QbTicketManager::entryTicketByAttack、entryTicketByMagia、entryTicketBySkill | 参数引用 QbUnit、QbArtUnit、DiscType。分别测连携、盘链、反击、追击、死亡触发及回合末行为 |
| 目标 | QbLogicTarget::getTargetWidth、getTargetHeight、getTargetCross、getTargetX、getProtectResolvedTarget | 站位按波独立。多格的副格指向同一本体。击杀统计按安卓 settlement.enemyCount；区域命中次数需另测 |
| 攻击与效果 | QbLogicAttack::calcDamageByPower、applyDamages、getAlignmentWeakEffect、checkCounter | 参数可见行动、结果、效果与单位对象。倍率、伤害上下限、随机、取整、状态叠加和死亡时机仍未知 |
| 敌人与自动操作 | QbAiEnemy::setOrder、QbAiCommandAnalyzer::analyze、QbScenePlayGame::onAiSkill | 单独验证玩家自动、敌人、镜层、Boss 和特殊脚本，不能用同一启发式替换 |
| 表现层 | QbAutoPlayUnitAttack::onSubAttack、QbFrameEvent、QbAvatar、QbEffectManager | 资源 6、9 用于动作与特效，12、13 用于音频。目录对应不证明渲染与命中帧同步 |
| 存档与中断 | QbSaveManager::encodeModel、decodeModel、QbSceneLoadData::restore | 按安卓实际重开与续关合同验证。版本后缀不能据此生成二进制存档。保留 AP、已支付次数、原会话号与重开代次 |
| 结算 | QbJsonUtilityModel::stringfyResult、QbSceneJsonSendServer::onResponse、QbDirector::callQuestResult | 使用原始 result/send 校验、奖励与档案。普通胜利、存活关、失败、撤退、重复回执各自测试 |

## 本轮实现与回归

新模块 original/ios/battle_input.js 已接入隔离接口的 prepare 与 start。预检和正式输入各自构建副本，按波次维护占格到本体的映射，保留按原始顺序读取的玩家、支援标记、盘位、技能、效果引用及初始状态。不同波次即便使用相同位置也不会共享单位状态。解析器不执行技能或合成结算。

| Build 44 主数据中的类型 | 含原生配置的记录 | 波数 | 敌方占格 | 敌方本体 |
|---|---:|---:|---:|---:|
| QUEST | 8,834 | 20,673 | 81,139 | 79,741 |
| NO_CONTINUE | 393 | 1,644 | 5,565 | 5,427 |
| TUTORIAL | 5 | 13 | 60 | 60 |
| NO_WIN_ACTION | 1 | 1 | 5 | 1 |
| 总计 | 9,233 | 22,331 | 86,769 | 85,229 |

另有 27 条未提供 native 对象。以上只遍历每条定义的 native.waveList，未穷举随机分支、活动覆盖、重复场次或队伍组合。每条定义的本体总数均与 Build 44 内置的安卓同源 settlement.enemyCount 一致，逐波占格集合与输入一致。普通关卡运行接口仍只接受已验证的 QUEST 与 NO_CONTINUE 条件，其他类型没有自动开启。

- **1011011**　队伍 11 有四人，两波各四个敌人。预检失败不扣 AP。原会话入场扣 5 AP，重开不重复扣费。
- **1019641**　三格共享一个最大 HP 500,000 的本体。按原续关流程查询、确认、写盘重试，重复确认不再次扣除 5 颗免费石。
- **国服序章与安卓修复版**　三场的敌人本体总数依次为 6、5、6。第三场第二波由五格指向中央本体。原始零血量与安卓修复的初始值分别保留。
- **范围**　独立测试使用真实离线目录和内存档案。未修改正式出击入口，也未发布新 IPA。包外合成结果只用于回归测试。

## 下一步与验收

1. **指令输入。** 先核对序章前三次点击、预设发盘、撤销、连携拖动和技能面板，记录安卓的逐步前后状态与回调。核实缺盘、暂停、重复输入和重放。
2. **逐回合对照。** 用同一档案、队伍、装备、关卡、日期与目标，记录行动前后 HP、MP、蓄力、状态、敌方选择、回合与波次。优先覆盖无增益普通攻击、属性变化、同盘组合、主动技能、连携、Magia 和 Doppel。没有样本支持的公式不写成默认规则。
3. **表现与恢复。** 补齐动作、特效和声音，逐个验证演出完成回调、前后台、回合末、重开和撤退。核对存档写盘故障和离线重启。
4. **开放控制。** 真实伤害、胜败和回调核对后再接正式出击。按普通、活动、心魔、镜层分别回归。国服调试符号、测试类和未被安卓开放的内容只做记录。

## 复跑

在仓库根目录执行。第三条需要未修改的 Build 44 IPA 及安卓 v1.8.5 源码 ZIP。第二条输入是本地三场配置 JSON 数组，可省略参数只运行合成样本。

```sh
node original/battle_input_test.cjs
node original/battle_input_test.cjs "$SCENES"
python3 original/verify_quest_runtime.py "$IPA" "$SOURCE"
```

输入身份由 SHA-256 校验。国服 IPA 摘要为 db361bde7612b410d1608211749b09e96a04e980e15c2394ed0a7d143a24e5cc。公开仓库仅保留结构摘要、原创解析代码和测试，不含原包、私有存档或完整导出清单。
