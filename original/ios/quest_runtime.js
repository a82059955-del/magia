// Private to setupGame. The native simulation owns player actions, timing and
// outcome. Never expose a result sender on window, the URL bridge or game pages.
function createQuestRuntime({session, store, flush, blocked, checkPreparation,
                             canCancelPreparation, ordinaryPaid, abandonPaid}) {
  const decodeBattle = typeof readBattleInput === "function" ? readBattleInput : require("./battle_input.js");
  const copy = value => JSON.parse(JSON.stringify(value));
  let active = null;
  function requireState(value, message) {
    if (!value) throw Error(message);
  }
  function post(path, data) {
    requireState(!blocked(), "save restore in progress");
    const r = session.dispatch("POST", "/magica/api/" + path,
      typeof data === "string" ? data : JSON.stringify(data));
    requireState(r.status === 200 && r.body && r.body.resultCode !== "error",
      r.body?.errorTxt || ("rejected " + path));
    return r.body;
  }
  function inspect(id, quest, epoch, prepared) {
    requireState(!blocked(), "save restore in progress");
    const row = checkPreparation();
    requireState(row && id === row.userQuestBattleResultId && quest === row.questBattleId &&
      epoch === row.recoveryEpoch && (prepared ? canCancelPreparation(row) : ordinaryPaid(row)),
      "stale battle");
    const p = store.load("progress").profile;
    const a = p.battleSession;
    requireState(!p.scene0Session && !row.scene0StoryOnly && !row.tutorialPreparation &&
      !row.recoveryKind && a && a.id === id && a.record.questBattleId === quest &&
      a.phase === (prepared ? "CREATED" : "LOTTERY") && a.usedAp === row.usedAp &&
      !a.kind && !a.museumEventId && !a.exterminationEventId &&
      ["QUEST","NO_CONTINUE"].includes(a.native?.battleType), "unsupported battle");
    if (!prepared) requireState(p.state.gameUser.userQuestBattleResultId === id, "unbound battle");
    return a;
  }
  function preview(row) {
    const a = inspect(row.userQuestBattleResultId, row.questBattleId, row.recoveryEpoch,
                      row.preparationOnly === true);
    return copy(a.nativeResponse || a.native);
  }
  async function open(row, host) {
    requireState(!active, "battle already active");
    requireState(typeof host?.prepare === "function", "native engine unavailable");
    const ticket = copy(row);
    const {userQuestBattleResultId:id, questBattleId:quest} = ticket;
    const prepared = ticket.preparationOnly === true;
    let epoch = ticket.recoveryEpoch;
    const owner = {};
    active = owner;
    let scene;
    try {
      // Load assets before native/get, which is the Android AP debit boundary.
      const source = preview(ticket);
      const key = JSON.stringify(source);
      scene = await host.prepare(source, decodeBattle(source));
      requireState(typeof scene?.start === "function", "battle resources unavailable");
      await flush();
      requireState(JSON.stringify(preview(ticket)) === key, "battle changed while loading");
      const identity = {userQuestBattleResultId:id};
      if (!prepared) {
        const restart = post("quest/native/recovery/restart", {...identity, recoveryEpoch:epoch});
        requireState(restart.resultCode === "success", "restart failed");
        const next = checkPreparation();
        requireState(next && next.userQuestBattleResultId === id &&
          Number.isSafeInteger(next.recoveryEpoch) && next.recoveryEpoch > epoch, "restart not committed");
        epoch = next.recoveryEpoch;
      }
      const data = post("quest/native/get",identity);
      const record = data.webData?.userQuestBattleResultList?.[0];
      requireState(record?.id === id && record.questBattleId === quest &&
        record.questBattleStatus === "LOTTERY" && data.battleType === source.battleType,
        "invalid admission");
      await flush();
      let pending = null, closed = false, save = null;
      function verify() {
        requireState(active === owner && !closed, "expired battle callback");
        inspect(id, quest, epoch, false);
      }
      // If disk I/O fails after a transaction, retry only the save. No second
      // debit, restart, settlement or change of outcome is allowed on retry.
      function persist() {
        requireState(active === owner && pending, "nothing to save");
        if (save) return save;
        const tx = pending;
        save = (async () => {
          await flush();
          requireState(active === owner && !blocked(), "expired save");
          pending = null;
          if (tx.terminal) {
            closed = true;
            active = null;
          }
          return copy(tx.reply);
        })().finally(() => { save = null; });
        return save;
      }
      async function transact(fn, terminal = false) {
        requireState(!pending, "save pending");
        verify();
        pending = {reply:fn(), terminal};
        return persist();
      }
      const events = Object.freeze({
        retrySave: async () => persist(),
        quoteContinue: () => transact(() => post("money/process", "COMMAND_TYPE=1")),
        confirmContinue: () => transact(() => post("money/process", "COMMAND_TYPE=2&ITEM_TYPE=3&ITEM_NUMBER=1")),
        abandon: confirm => transact(() => {
          abandonPaid(id, quest, epoch, confirm);
          return {abandoned:true};
        }, true),
        finish: report => transact(() => {
          const payload = copy(report);
          requireState(payload.userQuestBattleResultId === id, "result belongs to another battle");
          const receipt = post("quest/native/result/send", payload);
          requireState(receipt.resultCode === "success" &&
            receipt.userQuestBattleResultList?.some(r => r.id === id && r.questBattleId === quest &&
              r.questBattleStatus === payload.result), "invalid receipt");
          return receipt;
        }, true)
      });
      verify();
      await scene.start(copy(data), events, decodeBattle(data));
    } catch (error) {
      if (active === owner) active = null;
      scene?.dispose?.();
      throw error;
    }
  }
  return Object.freeze({preview,open});
}
if (typeof module !== "undefined" && module.exports) module.exports = createQuestRuntime;
