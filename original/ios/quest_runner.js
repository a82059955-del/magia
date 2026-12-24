"use strict";
// iOS 侧普通关卡的战斗宿主：combat.js 作引擎（自动战斗），把结算回执交给
// createQuestRuntime 的 events.finish → quest/native/result/send → settlement.js 校验。
// 契约见 quest_runtime.js 的 open()：prepare(source, decoded) → {start, dispose}；
// start(data, events, decoded) 用入场回执（native/get）跑完整战斗并回报。
// 随机项：引擎按盘池抽盘与 AI 选择；胜负与总量为引擎结算（与安卓原生引擎同公式）。
function createQuestRunner() {
  function prepare(source) {
    if (typeof resolveNativeBattle !== "function") throw Error("combat engine unavailable");
    return {
      async start(data, events) {
        if (!events || typeof events.finish !== "function") throw Error("battle events unavailable");
        // 浏览器端：交互战斗界面（每回合抽盘→点选→出手）；无 DOM（测试/宿主）时自动战斗
        let report;
        if (typeof window !== "undefined" && window.document && typeof window.mgBattleUI === "function") {
          const ui = window.mgBattleUI();
          ui.mount();
          try {
            report = await resolveNativeBattle(Object.assign({}, data, { onTurn: ui.onTurn }));
          } finally {
            ui.unmount();
          }
        } else {
          report = await resolveNativeBattle(data);
        }
        const record = data?.webData?.userQuestBattleResultList?.[0];
        if (record && record.id != null) report.userQuestBattleResultId = record.id;
        // 引擎回执 = settlement.js validateResult 的合同形状（result/failedType/
        // totalWave/totalTurn/continueNum/clearTime/killNum/deadNum/waveList/playerList/enemyList）
        return events.finish(report);
      },
      dispose() {},
    };
  }
  return Object.freeze({ prepare });
}
if (typeof window !== "undefined") window.mgQuestRunner = createQuestRunner;
if (typeof module !== "undefined" && module.exports) module.exports = createQuestRunner;
