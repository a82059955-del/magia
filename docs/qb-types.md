# 国服 ARM64 战斗类型索引

[战斗结构与证据范围](qb-battle-map.md) · [安卓离线版功能对照](android-v185-parity.md) · [验收清单](../original/ROADMAP.md)

按国服 2.2.1（92）主程序的顶层名称归组。329 个名称，4,248 条导出，3,706 个不同可读名称。导出总数包含构造、析构和数据。普通方法数不包含构造和析构。下表用于查找模块，不能据此判断功能完成度。

## 场景与流程

10 个顶层名称，172 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbDirector | 48 | 46 | 43 | 1 |
| QbScene | 8 | 6 | 4 | 0 |
| QbSceneConfirmContinue | 16 | 13 | 11 | 0 |
| QbSceneConfirmContinueCommandReceiver | 6 | 3 | 1 | 0 |
| QbSceneGetResourceBoot | 7 | 4 | 2 | 0 |
| QbSceneGetResourceWave | 7 | 4 | 2 | 0 |
| QbSceneLoadData | 8 | 5 | 3 | 0 |
| QbScenePlayGame | 58 | 55 | 52 | 1 |
| QbScenePostWave | 7 | 4 | 2 | 0 |
| QbSceneSetEnemy | 7 | 4 | 2 | 0 |

## 输入与结果传输

11 个顶层名称，257 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbJsonKey | 187 | 187 | 0 | 187 |
| QbJsonManager | 11 | 9 | 6 | 1 |
| QbJsonUtility | 1 | 1 | 1 | 0 |
| QbJsonUtilityArt | 4 | 4 | 4 | 0 |
| QbJsonUtilityModel | 6 | 6 | 6 | 0 |
| QbJsonUtilityNavi | 6 | 6 | 6 | 0 |
| QbJsonUtilityUnit | 8 | 8 | 8 | 0 |
| QbSceneJsonGetServer | 8 | 5 | 3 | 0 |
| QbSceneJsonGetStorage | 8 | 5 | 3 | 0 |
| QbSceneJsonParse | 8 | 5 | 3 | 0 |
| QbSceneJsonSendServer | 10 | 7 | 5 | 0 |

## 战局与单位

9 个顶层名称，335 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbCamp | 72 | 69 | 67 | 0 |
| QbCampEnemy | 17 | 14 | 12 | 0 |
| QbCampPlayer | 14 | 11 | 9 | 0 |
| QbInfoMission | 5 | 3 | 1 | 0 |
| QbInfoWave | 10 | 7 | 5 | 0 |
| QbModel | 65 | 63 | 61 | 0 |
| QbUnit | 133 | 130 | 128 | 0 |
| QbUnitEnemy | 10 | 7 | 5 | 0 |
| QbUnitPlayer | 9 | 6 | 4 | 0 |

## 指令盘与行动队列

13 个顶层名称，117 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbDiscBase | 5 | 4 | 3 | 0 |
| QbDiscPool | 21 | 17 | 14 | 0 |
| QbTicket | 33 | 30 | 28 | 0 |
| QbTicketAttack | 4 | 3 | 2 | 0 |
| QbTicketAttackCounter | 3 | 2 | 1 | 0 |
| QbTicketAttackPursue | 3 | 2 | 1 | 0 |
| QbTicketConnect | 3 | 2 | 1 | 0 |
| QbTicketDoppel | 3 | 2 | 1 | 0 |
| QbTicketMagia | 3 | 2 | 1 | 0 |
| QbTicketManager | 30 | 28 | 26 | 0 |
| QbTicketSkill | 3 | 2 | 1 | 0 |
| QbTicketTurnEndDamage | 3 | 2 | 1 | 0 |
| QbTicketTurnEndHeal | 3 | 2 | 1 | 0 |

## 目标与攻击

5 个顶层名称，73 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbLogicAttack | 19 | 16 | 14 | 0 |
| QbLogicTarget | 26 | 23 | 21 | 0 |
| QbResult | 17 | 13 | 10 | 0 |
| QbSkillResult | 5 | 2 | 0 | 0 |
| QbStatusResult | 6 | 3 | 1 | 0 |

## 技能与效果调度

9 个顶层名称，200 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbArt | 68 | 68 | 3 | 65 |
| QbArtAct | 21 | 18 | 15 | 0 |
| QbArtBase | 26 | 24 | 22 | 0 |
| QbArtBehavior | 18 | 15 | 13 | 0 |
| QbArtBootManager | 11 | 9 | 7 | 0 |
| QbArtPack | 4 | 2 | 0 | 0 |
| QbArtUnit | 37 | 35 | 33 | 0 |
| QbArtUtility | 10 | 10 | 10 | 0 |
| QbAutoArt | 5 | 2 | 0 | 0 |

## 增益与减益

27 个顶层名称，73 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbArtBehaviorBuff | 8 | 7 | 6 | 0 |
| QbArtBehaviorBuffAttack | 3 | 3 | 3 | 0 |
| QbArtBehaviorBuffCharging | 2 | 2 | 2 | 0 |
| QbArtBehaviorBuffDamage | 3 | 3 | 3 | 0 |
| QbArtBehaviorBuffDefense | 3 | 3 | 3 | 0 |
| QbArtBehaviorBuffDiscAccele | 3 | 3 | 3 | 0 |
| QbArtBehaviorBuffDiscBlast | 3 | 3 | 3 | 0 |
| QbArtBehaviorBuffDiscCharge | 3 | 3 | 3 | 0 |
| QbArtBehaviorBuffDoppel | 2 | 2 | 2 | 0 |
| QbArtBehaviorBuffGaugeMp | 2 | 2 | 2 | 0 |
| QbArtBehaviorBuffGaugeMpOver100 | 2 | 2 | 2 | 0 |
| QbArtBehaviorBuffMagia | 3 | 3 | 3 | 0 |
| QbArtBehaviorBuffResist | 2 | 2 | 2 | 0 |
| QbArtBehaviorDebuff | 8 | 7 | 6 | 0 |
| QbArtBehaviorDebuffAttack | 2 | 2 | 2 | 0 |
| QbArtBehaviorDebuffCharging | 2 | 2 | 2 | 0 |
| QbArtBehaviorDebuffDamage | 2 | 2 | 2 | 0 |
| QbArtBehaviorDebuffDefense | 2 | 2 | 2 | 0 |
| QbArtBehaviorDebuffDiscAccele | 2 | 2 | 2 | 0 |
| QbArtBehaviorDebuffDiscBlast | 2 | 2 | 2 | 0 |
| QbArtBehaviorDebuffDiscCharge | 2 | 2 | 2 | 0 |
| QbArtBehaviorDebuffGaugeMp | 2 | 2 | 2 | 0 |
| QbArtBehaviorDebuffMagia | 2 | 2 | 2 | 0 |
| QbArtBehaviorDebuffResist | 2 | 2 | 2 | 0 |
| QbArtBehaviorDebuffWeakBlast | 2 | 2 | 2 | 0 |
| QbArtBehaviorDebuffWeakChargeDone | 2 | 2 | 2 | 0 |
| QbArtBehaviorDebuffWeakWater | 2 | 2 | 2 | 0 |

## 异常与附加效果

28 个顶层名称，160 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbArtBehaviorBad | 10 | 9 | 8 | 0 |
| QbArtBehaviorBadBanMagia | 6 | 5 | 4 | 0 |
| QbArtBehaviorBadBanSkill | 6 | 5 | 4 | 0 |
| QbArtBehaviorBadBlindness | 6 | 5 | 4 | 0 |
| QbArtBehaviorBadBurn | 7 | 6 | 5 | 0 |
| QbArtBehaviorBadCharm | 7 | 6 | 5 | 0 |
| QbArtBehaviorBadCurse | 7 | 6 | 5 | 0 |
| QbArtBehaviorBadDarkness | 6 | 5 | 4 | 0 |
| QbArtBehaviorBadFog | 6 | 5 | 4 | 0 |
| QbArtBehaviorBadInvalidHealHp | 6 | 5 | 4 | 0 |
| QbArtBehaviorBadInvalidHealMp | 6 | 5 | 4 | 0 |
| QbArtBehaviorBadPoison | 7 | 6 | 5 | 0 |
| QbArtBehaviorBadRestraint | 7 | 6 | 5 | 0 |
| QbArtBehaviorBadStun | 7 | 6 | 5 | 0 |
| QbArtBehaviorEnchant | 11 | 10 | 9 | 0 |
| QbArtBehaviorEnchantBanMagia | 4 | 4 | 4 | 0 |
| QbArtBehaviorEnchantBanSkill | 4 | 4 | 4 | 0 |
| QbArtBehaviorEnchantBlindness | 4 | 4 | 4 | 0 |
| QbArtBehaviorEnchantBurn | 4 | 4 | 4 | 0 |
| QbArtBehaviorEnchantCharm | 5 | 5 | 5 | 0 |
| QbArtBehaviorEnchantCurse | 4 | 4 | 4 | 0 |
| QbArtBehaviorEnchantDarkness | 4 | 4 | 4 | 0 |
| QbArtBehaviorEnchantFog | 4 | 4 | 4 | 0 |
| QbArtBehaviorEnchantInvalidHealHp | 4 | 4 | 4 | 0 |
| QbArtBehaviorEnchantInvalidHealMp | 4 | 4 | 4 | 0 |
| QbArtBehaviorEnchantPoison | 4 | 4 | 4 | 0 |
| QbArtBehaviorEnchantRestraint | 5 | 5 | 5 | 0 |
| QbArtBehaviorEnchantStun | 5 | 5 | 5 | 0 |

## 回复与生存

15 个顶层名称，89 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbArtBehaviorAutoHeal | 8 | 7 | 6 | 0 |
| QbArtBehaviorAutoHealHp | 4 | 3 | 2 | 0 |
| QbArtBehaviorAutoHealMp | 4 | 3 | 2 | 0 |
| QbArtBehaviorGuts | 13 | 12 | 11 | 0 |
| QbArtBehaviorHeal | 5 | 5 | 5 | 0 |
| QbArtBehaviorHealHp | 5 | 4 | 3 | 0 |
| QbArtBehaviorHealMp | 5 | 4 | 3 | 0 |
| QbArtBehaviorHealMpDamage | 8 | 7 | 6 | 0 |
| QbArtBehaviorResurrect | 3 | 3 | 3 | 0 |
| QbArtBehaviorRevoke | 2 | 2 | 2 | 0 |
| QbArtBehaviorRevokeBuff | 4 | 4 | 4 | 0 |
| QbArtBehaviorRevokeConditionBad | 7 | 6 | 5 | 0 |
| QbArtBehaviorRevokeConditionGood | 4 | 4 | 4 | 0 |
| QbArtBehaviorRevokeDebuff | 4 | 4 | 4 | 0 |
| QbArtBehaviorSurvive | 13 | 12 | 11 | 0 |

## 其他技能行为

26 个顶层名称，222 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbArtBehaviorAttack | 4 | 3 | 2 | 0 |
| QbArtBehaviorAttackDummy | 1 | 1 | 1 | 0 |
| QbArtBehaviorAttackGrowParam | 2 | 1 | 0 | 0 |
| QbArtBehaviorAvoid | 13 | 12 | 11 | 0 |
| QbArtBehaviorChargeCombo | 11 | 11 | 11 | 0 |
| QbArtBehaviorCounter | 10 | 9 | 8 | 0 |
| QbArtBehaviorCritical | 13 | 12 | 11 | 0 |
| QbArtBehaviorDamageDown | 14 | 13 | 12 | 0 |
| QbArtBehaviorDamageUp | 14 | 13 | 12 | 0 |
| QbArtBehaviorDamageUpBad | 2 | 2 | 2 | 0 |
| QbArtBehaviorDamagedSkillCharge | 1 | 1 | 1 | 0 |
| QbArtBehaviorDefenseIgnored | 13 | 12 | 11 | 0 |
| QbArtBehaviorDraw | 4 | 4 | 4 | 0 |
| QbArtBehaviorIgnore | 15 | 14 | 13 | 0 |
| QbArtBehaviorInitial | 3 | 2 | 1 | 0 |
| QbArtBehaviorLimitedEnemyType | 12 | 11 | 10 | 0 |
| QbArtBehaviorLimitedUnit | 7 | 6 | 5 | 0 |
| QbArtBehaviorLinkedMagia | 9 | 8 | 7 | 0 |
| QbArtBehaviorMpPlusBlast | 10 | 9 | 8 | 0 |
| QbArtBehaviorMpPlusWeaked | 6 | 5 | 4 | 0 |
| QbArtBehaviorProtect | 12 | 11 | 10 | 0 |
| QbArtBehaviorProvoke | 8 | 8 | 8 | 0 |
| QbArtBehaviorPursue | 10 | 9 | 8 | 0 |
| QbArtBehaviorSkillQuick | 10 | 9 | 8 | 0 |
| QbArtBehaviorSkillQuickWeaked | 5 | 4 | 3 | 0 |
| QbArtBehaviorUtility | 13 | 13 | 13 | 0 |

## 决策与自动操作

5 个顶层名称，37 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbAi | 6 | 4 | 2 | 0 |
| QbAiCommand | 2 | 1 | 0 | 0 |
| QbAiCommandAnalyzer | 13 | 10 | 5 | 3 |
| QbAiEnemy | 4 | 3 | 2 | 0 |
| QbAiPvP | 12 | 11 | 9 | 1 |

## 演出序列

33 个顶层名称，274 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbAutoPlay | 31 | 29 | 25 | 2 |
| QbAutoPlayAppearBossTypeLarge | 12 | 12 | 11 | 1 |
| QbAutoPlayAppearBossTypeMiddle | 13 | 13 | 12 | 1 |
| QbAutoPlayArt | 5 | 5 | 4 | 1 |
| QbAutoPlayArtCamp | 1 | 1 | 1 | 0 |
| QbAutoPlayArtCampOppose | 1 | 1 | 1 | 0 |
| QbAutoPlayArtConditionBad | 1 | 1 | 1 | 0 |
| QbAutoPlayArtDeadBuff | 1 | 1 | 1 | 0 |
| QbAutoPlayArtDeadDebuff | 1 | 1 | 1 | 0 |
| QbAutoPlayArtResurrect | 1 | 1 | 1 | 0 |
| QbAutoPlayDrawArt | 6 | 6 | 5 | 1 |
| QbAutoPlaySceneCameraToBattle | 3 | 3 | 2 | 1 |
| QbAutoPlaySceneCameraToCommand | 3 | 3 | 2 | 1 |
| QbAutoPlaySceneContinue | 6 | 6 | 5 | 1 |
| QbAutoPlaySceneInBattle | 17 | 14 | 11 | 1 |
| QbAutoPlaySceneInBattleStart | 2 | 2 | 2 | 0 |
| QbAutoPlaySceneOutBattle | 5 | 5 | 4 | 1 |
| QbAutoPlaySceneOutBattleEnd | 1 | 1 | 1 | 0 |
| QbAutoPlaySceneStart | 11 | 11 | 10 | 1 |
| QbAutoPlaySceneTurnEndDamage | 6 | 6 | 5 | 1 |
| QbAutoPlaySceneTurnEndHeal | 6 | 6 | 5 | 1 |
| QbAutoPlayUnitAttack | 35 | 32 | 29 | 1 |
| QbAutoPlayUnitAttackBoss | 7 | 4 | 2 | 0 |
| QbAutoPlayUnitAttackBossHuge | 12 | 9 | 7 | 0 |
| QbAutoPlayUnitConnect | 7 | 7 | 6 | 1 |
| QbAutoPlayUnitDeadSkill | 12 | 9 | 6 | 1 |
| QbAutoPlayUnitDoppel | 18 | 18 | 17 | 1 |
| QbAutoPlayUnitInConnectCutIn | 11 | 9 | 7 | 1 |
| QbAutoPlayUnitInConnectUnit | 7 | 7 | 6 | 1 |
| QbAutoPlayUnitMagia | 18 | 18 | 17 | 1 |
| QbAutoPlayUnitMagiaBossHuge | 2 | 2 | 2 | 0 |
| QbAutoPlayUnitSkill | 8 | 8 | 7 | 1 |
| QbAutoPlayUtility | 4 | 4 | 4 | 0 |

## 场景表现与特效

21 个顶层名称，579 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbAvatar | 114 | 111 | 109 | 0 |
| QbAvatarBattleEffect | 3 | 2 | 1 | 0 |
| QbAvatarHugeBoss | 6 | 3 | 1 | 0 |
| QbAvatarIconStatus | 11 | 8 | 6 | 0 |
| QbAvatarIndicator | 20 | 17 | 15 | 0 |
| QbAvatarIndicatorBoss | 8 | 5 | 3 | 0 |
| QbDamageNumber | 6 | 3 | 1 | 0 |
| QbDiscHitEffect | 7 | 4 | 2 | 0 |
| QbEffect | 16 | 13 | 11 | 0 |
| QbEffectAnime | 25 | 22 | 20 | 0 |
| QbEffectAnimeSkillName | 8 | 5 | 3 | 0 |
| QbEffectAnimeTreasure | 7 | 4 | 2 | 0 |
| QbEffectManager | 25 | 23 | 21 | 0 |
| QbEffectNumber | 6 | 3 | 1 | 0 |
| QbEffectSparkGear | 15 | 12 | 10 | 0 |
| QbFieldBg | 23 | 20 | 18 | 0 |
| QbFieldManager | 83 | 81 | 79 | 0 |
| QbFrameEvent | 111 | 106 | 94 | 8 |
| QbIndicateArt | 7 | 4 | 2 | 0 |
| QbSparkGear | 13 | 10 | 8 | 0 |
| QbView | 65 | 62 | 60 | 0 |

## 教学与剧情

10 个顶层名称，80 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbNaviCommand | 4 | 2 | 0 | 0 |
| QbNaviCommandAnime | 6 | 3 | 1 | 0 |
| QbNaviCommandGimmick | 7 | 4 | 1 | 1 |
| QbNaviCommandSystem | 7 | 4 | 1 | 1 |
| QbNaviCommandWait | 7 | 4 | 1 | 1 |
| QbNaviDisc | 5 | 2 | 0 | 0 |
| QbNaviManager | 31 | 28 | 26 | 0 |
| QbNaviTalk | 6 | 3 | 1 | 0 |
| QbNaviUtility | 2 | 2 | 1 | 1 |
| QbNaviWave | 5 | 2 | 0 | 0 |

## 界面与触控

35 个顶层名称，678 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbTapRect | 4 | 3 | 2 | 0 |
| QbUiBar | 25 | 22 | 19 | 1 |
| QbUiBarMp | 11 | 8 | 6 | 0 |
| QbUiButton | 17 | 14 | 12 | 0 |
| QbUiButtonDiscSkill | 3 | 3 | 3 | 0 |
| QbUiButtonMagia | 2 | 2 | 2 | 0 |
| QbUiControl | 73 | 70 | 67 | 1 |
| QbUiCutin | 9 | 6 | 4 | 0 |
| QbUiDisc | 30 | 27 | 25 | 0 |
| QbUiDiscManager | 26 | 23 | 21 | 0 |
| QbUiEntry | 11 | 8 | 6 | 0 |
| QbUiEntryChain | 6 | 3 | 1 | 0 |
| QbUiEntryManager | 26 | 23 | 21 | 0 |
| QbUiFace | 18 | 15 | 13 | 0 |
| QbUiFaceManager | 22 | 19 | 17 | 0 |
| QbUiMagiaManager | 19 | 16 | 14 | 0 |
| QbUiManager | 91 | 89 | 87 | 0 |
| QbUiNumber | 29 | 26 | 24 | 0 |
| QbUiPlate | 8 | 6 | 4 | 0 |
| QbUiPlateTreasure | 8 | 5 | 3 | 0 |
| QbUiPlateTurn | 9 | 6 | 4 | 0 |
| QbUiSkillIcon | 19 | 16 | 14 | 0 |
| QbUiStartUnit | 13 | 10 | 8 | 0 |
| QbUiStatusEnemy | 25 | 22 | 20 | 0 |
| QbUiStatusPlayer | 31 | 28 | 26 | 0 |
| QbUiStatusSimpleLog | 19 | 16 | 14 | 0 |
| QbUiWavePlate | 11 | 8 | 6 | 0 |
| QbWindow | 32 | 29 | 27 | 0 |
| QbWindowActiveMemoria | 13 | 10 | 8 | 0 |
| QbWindowAutoMenu | 6 | 3 | 1 | 0 |
| QbWindowConnectInfo | 7 | 4 | 2 | 0 |
| QbWindowContinue | 13 | 10 | 8 | 0 |
| QbWindowHelp | 12 | 9 | 7 | 0 |
| QbWindowMenu | 19 | 16 | 14 | 0 |
| QbWindowRetire | 11 | 8 | 6 | 0 |

## 战中保存与恢复

55 个顶层名称，434 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbSave | 9 | 6 | 4 | 0 |
| QbSave100 | 5 | 2 | 0 | 0 |
| QbSave101 | 5 | 2 | 0 | 0 |
| QbSave110 | 5 | 2 | 0 | 0 |
| QbSave111 | 5 | 2 | 0 | 0 |
| QbSave112 | 5 | 2 | 0 | 0 |
| QbSave113 | 5 | 2 | 0 | 0 |
| QbSave114 | 5 | 2 | 0 | 0 |
| QbSave115 | 5 | 2 | 0 | 0 |
| QbSave116 | 5 | 2 | 0 | 0 |
| QbSave117 | 5 | 2 | 0 | 0 |
| QbSave118 | 5 | 2 | 0 | 0 |
| QbSave119 | 5 | 2 | 0 | 0 |
| QbSave120 | 5 | 2 | 0 | 0 |
| QbSave121 | 5 | 2 | 0 | 0 |
| QbSave122 | 5 | 2 | 0 | 0 |
| QbSaveAiCommand | 4 | 2 | 1 | 0 |
| QbSaveAiCommand110 | 7 | 5 | 4 | 0 |
| QbSaveArtAct | 4 | 2 | 1 | 0 |
| QbSaveArtAct100 | 7 | 5 | 4 | 0 |
| QbSaveArtBase | 4 | 2 | 1 | 0 |
| QbSaveArtBase100 | 8 | 6 | 5 | 0 |
| QbSaveArtBase111 | 8 | 6 | 5 | 0 |
| QbSaveArtBase112 | 8 | 6 | 5 | 0 |
| QbSaveArtUnit | 4 | 2 | 1 | 0 |
| QbSaveArtUnit100 | 10 | 8 | 7 | 0 |
| QbSaveArtUnit115 | 10 | 8 | 7 | 0 |
| QbSaveCamp | 3 | 1 | 0 | 0 |
| QbSaveCamp100 | 13 | 11 | 10 | 0 |
| QbSaveCamp101 | 13 | 11 | 10 | 0 |
| QbSaveCamp113 | 13 | 11 | 10 | 0 |
| QbSaveCamp114 | 13 | 11 | 10 | 0 |
| QbSaveCamp115 | 14 | 12 | 11 | 0 |
| QbSaveInfoMission | 3 | 1 | 0 | 0 |
| QbSaveInfoMission100 | 8 | 6 | 5 | 0 |
| QbSaveInfoWave | 3 | 1 | 0 | 0 |
| QbSaveInfoWave100 | 11 | 9 | 8 | 0 |
| QbSaveInfoWave101 | 11 | 9 | 8 | 0 |
| QbSaveInfoWave102 | 12 | 10 | 9 | 0 |
| QbSaveManager | 18 | 16 | 13 | 1 |
| QbSaveModel | 3 | 1 | 0 | 0 |
| QbSaveModel100 | 8 | 6 | 5 | 0 |
| QbSaveModel110 | 8 | 6 | 5 | 0 |
| QbSaveModel112 | 8 | 6 | 5 | 0 |
| QbSaveModel116 | 8 | 6 | 5 | 0 |
| QbSaveModel117 | 8 | 6 | 5 | 0 |
| QbSaveModel118 | 8 | 6 | 5 | 0 |
| QbSaveUnit | 3 | 1 | 0 | 0 |
| QbSaveUnit100 | 14 | 12 | 11 | 0 |
| QbSaveUnit101 | 14 | 12 | 11 | 0 |
| QbSaveUnit110 | 14 | 12 | 11 | 0 |
| QbSaveUnit111 | 14 | 12 | 11 | 0 |
| QbSaveUnit112 | 14 | 12 | 11 | 0 |
| QbSaveUnit113 | 14 | 12 | 11 | 0 |
| QbSaveUtility | 3 | 3 | 3 | 0 |

## 定义与通用工具

2 个顶层名称，333 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbDef | 271 | 271 | 0 | 271 |
| QbUtility | 62 | 62 | 59 | 3 |

## 测试相关

15 个顶层名称，135 条导出。

| 顶层名称 | 导出 | 不同名称 | 普通方法 | 数据 |
|---|---:|---:|---:|---:|
| QbUnitTestBase | 10 | 7 | 5 | 0 |
| QbUnitTestBuffCharging | 9 | 6 | 4 | 0 |
| QbUnitTestBuffDoppel | 9 | 6 | 4 | 0 |
| QbUnitTestBuffGaugeMpOver100 | 9 | 6 | 4 | 0 |
| QbUnitTestChargeCombo | 9 | 6 | 4 | 0 |
| QbUnitTestDamageUp | 9 | 6 | 4 | 0 |
| QbUnitTestDebuffCharging | 9 | 6 | 4 | 0 |
| QbUnitTestDirector | 13 | 10 | 7 | 1 |
| QbUnitTestFactory | 6 | 3 | 1 | 0 |
| QbUnitTestIgnoreProvoke | 9 | 6 | 4 | 0 |
| QbUnitTestMpPlusBlast | 9 | 6 | 4 | 0 |
| QbUnitTestSequencer | 7 | 4 | 2 | 0 |
| QbUnitTestWeakBlast | 9 | 6 | 4 | 0 |
| QbUnitTestWeakChargeDone | 9 | 6 | 4 | 0 |
| QbUnitTestWeakWater | 9 | 6 | 4 | 0 |
