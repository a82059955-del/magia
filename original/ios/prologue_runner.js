"use strict";
// Isolated replay. The host supplies elapsed script units and battle events.
// Nothing in this module reads saves, schedules timers or calls the game bridge.
const knownSteps = {
  wait: "time tap touch disk drag turn battle reach playabled openSkill closeSkill".split(" "),
  anime: ["prologue10", "prologue20", "prologue30"],
  gimmick: ["retire", "revive", "maxCp"],
  system: ("end enabledTap disabledTap autoDisabled clearAnime noCancelButton " +
    "bgEffectOff bgEffectOn bgm whiteIn whiteOut inStory event updateMagiaButton").split(" ")
};

function compilePrologue(config, scene = "prologue") {
  const fail = (path, reason) => { throw Error(scene + "." + path + ": " + reason); };
  const list = (rows, path, required = false) => {
    if (rows === undefined && !required) return [];
    if (!Array.isArray(rows) || (required && !rows.length)) fail(path, "expected list");
    rows.forEach((r, i) => {
      if (!r || typeof r !== "object") fail(path + "[" + i + "]", "expected record");
    });
    return rows;
  };
  const index = (rows, key, path) => {
    const result = new Map();
    rows.forEach(row => {
      const id = row[key];
      if (!Number.isSafeInteger(id) || id < 1 || (key === "pos" && id > 9) || result.has(id))
        fail(path + "." + key, "invalid or duplicate " + id);
      result.set(id, row);
    });
    return result;
  };
  if (config?.battleType !== "PROLOGUE") fail("battleType", "expected PROLOGUE");
  const arts = index(list(config.artList, "artList"), "artId", "artList");
  const skills = {};
  for (const kind of ["connect", "memoria", "magia"]) {
    const path = kind + "List";
    skills[kind] = index(list(config[path], path), kind + "Id", path);
    for (const skill of skills[kind].values()) {
      if (!Array.isArray(skill.artList)) fail(path + ".artList", "expected list");
      for (const id of skill.artList)
        if (!arts.has(id)) fail(path + ".artList", "unknown art " + id);
    }
  }
  function team(rows, path) {
    const byPos = index(list(rows, path, true), "pos", path);
    for (const row of rows) {
      for (const [kind, table] of Object.entries(skills)) {
        const field = kind === "memoria" ? "memoriaList" : kind + "Id";
        const ids = kind === "memoria" ? (row[field] ?? []) : [row[field]];
        if (!Array.isArray(ids)) fail(path + "." + field, "expected list");
        for (const id of ids)
          if (id != null && id !== 0 && !table.has(id)) fail(path + "." + field, "unknown " + id);
      }
    }
    return byPos;
  }
  const players = team(config.playerList, "playerList");
  const waves = list(config.waveList, "waveList", true);
  if (waves.length !== list(config.naviWaveList, "naviWaveList", true).length)
    fail("naviWaveList", "wave count mismatch");
  return waves.map((wave, i) => {
    const path = "waveList[" + i + "].enemyList";
    const enemies = team(wave.enemyList, path);
    const targets = {};
    for (const [pos, unit] of enemies) {
      const root = unit.posBody || pos;
      if (!enemies.has(root) || enemies.get(root).posBody) fail(path + ".posBody", "invalid " + root);
      targets[pos] = root;
    }
    const nav = config.naviWaveList[i], prefix = "naviWaveList[" + i + "].";
    const hands = list(nav.openDisk, prefix + "openDisk").map((hand, h) =>
      Array.from({length: 5}, (_, j) => {
        const player = hand["char" + j], type = hand["type" + j];
        if (!Number.isInteger(player) || player < 0 || player >= players.size || typeof type !== "string" || !type)
          fail(prefix + "openDisk[" + h + "]", "invalid disk " + j);
        return {player, type};
      }));
    const steps = ["naviPrep", "naviPreview", "naviMain"].flatMap(phase =>
      list(nav[phase], prefix + phase).map(({command, commandSub, parameter}, index) =>
        ({wave: i + 1, phase, index, command, commandSub, parameter})));
    const health = {};
    for (const [pos, enemy] of enemies) {
      if (!enemy.posBody) health[pos] = {start: enemy.hpStart ?? enemy.hp, max: enemy.hp};
    }
    return {targets, health, hands, steps};
  });
}

function createPrologueRunner(config, scene) {
  const steps = compilePrologue(config, scene).flatMap(w => w.steps);
  let cursor, status, remaining, trace, tap, reason;
  let token = 0, tapIds = [], cancelLocked = false, autoDisabled = false;
  const retired = new Set();
  const current = () => steps[cursor];
  function snapshot() {
    const waiting = status === "waiting";
    return {tapIds: [...tapIds], cancelLocked, autoDisabled, retired: [...retired],
      status, token, cursor, step: current() && {...current()}, reason, remaining, tap,
      actions: waiting ? [current().commandSub, "pause", "exit"] :
        status === "paused" ? ["resume", "exit"] : status === "blocked" ? ["exit"] : []};
  }
  function advance() {
    token++;
    remaining = null;
    while (current()) {
      const {command, commandSub: sub, parameter} = current();
      if (!Object.hasOwn(knownSteps, command) || !knownSteps[command].includes(sub)) {
        status = "blocked"; reason = "unknown command"; return snapshot();
      }
      if (command === "wait") {
        if (sub === "time") {
          if (!/^\d+$/.test(parameter) || !Number.isSafeInteger(Number(parameter))) {
            status = "blocked"; reason = "invalid duration"; return snapshot();
          }
          remaining = Number(parameter);
        }
        status = "waiting"; return snapshot();
      }
      let effect = "recorded";
      if (command === "system") {
        if (sub === "enabledTap" || sub === "disabledTap") {
          tap = sub === "enabledTap";
          tapIds = tap && parameter != null ? String(parameter).split(",").map(id => id.trim()) : [];
          effect = "tap flag";
        }
        if (sub === "noCancelButton" || sub === "autoDisabled") {
          if (!["0", "1"].includes(String(parameter))) {
            status = "blocked"; reason = "invalid control flag"; return snapshot();
          }
          if (sub === "noCancelButton") cancelLocked = String(parameter) === "1";
          else autoDisabled = String(parameter) === "1";
          effect = "control flag";
        }
        if (sub === "end") effect = "phase end";
      }
      if (command === "gimmick" && (sub === "retire" || sub === "revive")) {
        const player = Number(parameter);
        if (!/^\d+$/.test(parameter) || !Number.isInteger(player) || player >= config.playerList.length) {
          status = "blocked"; reason = "invalid roster index"; return snapshot();
        }
        if (sub === "retire") retired.add(player);
        else retired.delete(player);
        effect = "roster";
      }
      trace.push({...current(), effect});
      cursor++;
    }
    status = "finished"; reason = "script exhausted"; return snapshot();
  }
  function start() {
    cursor = 0; trace = []; reason = null; tap = null;
    tapIds = []; cancelLocked = false; autoDisabled = false; retired.clear();
    return advance();
  }
  function send(event) {
    if (event?.token !== token || !snapshot().actions.includes(event.type)) return snapshot();
    if (event.type === "exit") {
      status = "exited"; reason = "user"; token++; return snapshot();
    }
    if (event.type === "pause" || event.type === "resume") {
      status = event.type === "pause" ? "paused" : "waiting"; token++; return snapshot();
    }
    if (event.type === "tap" && (tap === false ||
        (tapIds.length && !tapIds.includes(String(event.id))))) return snapshot();
    if (event.type === "time") {
      if (!Number.isSafeInteger(event.units) || event.units < 0) return snapshot();
      remaining = Math.max(0, remaining - event.units);
      if (remaining) { token++; return snapshot(); }
    } else if (current().parameter != null && String(event.parameter) !== String(current().parameter)) {
      return snapshot();
    }
    trace.push({...current(), effect: "wait satisfied"});
    cursor++;
    return advance();
  }
  status = "idle"; cursor = 0; trace = [];
  return {start, send, snapshot, history: () => trace.map(row => ({...row}))};
}

// Observed, per-action values only. Never infer coefficients from disk names.
function createActionLedger(config, waves) {
  const valid = n => Number.isSafeInteger(n) && n >= 0;
  const initial = {
    party: config.playerList.map(p => ({
      pos:p.pos, hp:p.hpStart ?? p.hp ?? null, mp:p.mpStart ?? null, maxMp:p.maxMp ?? null
    })),
    enemies: waves.map(w => Object.fromEntries(Object.entries(w.health)
      .map(([pos,h]) => [pos,h.start ?? null])))
  };
  const copy = data => JSON.parse(JSON.stringify(data));
  const records = copy(config.observedTurns ?? []);
  if (!Array.isArray(records)) throw Error("expected observedTurns array");
  const byTurn = new Map();
  for (const r of records) {
    if (!valid(r?.wave) || !valid(r.handIndex) || !waves[r.wave-1]?.hands[r.handIndex] ||
        !Array.isArray(r.actions) || r.actions.length !== 3) throw Error("invalid observed turn");
    const key = r.wave + "/" + r.handIndex;
    if (byTurn.has(key)) throw Error("duplicate observed turn");
    byTurn.set(key,r.actions);
  }
  let values;
  function apply(wave, handIndex, actions) {
    const rows = byTurn.get(wave + "/" + handIndex);
    if (!actions.length || !rows) return Object.freeze({status:actions.length?"missing":"skipped"});
    const draft = copy(values), hp = draft.enemies[wave-1], changes = [];
    const reject = (i,reason) => Object.freeze({status:"rejected",index:i,reason});
    for (const [i,a] of actions.entries()) {
      const row = rows[i], p = draft.party[a.player];
      if (!row || ["slot","player","type","cell"].some(k=>row[k] !== a[k]))
        return reject(i,"盘位、角色、类型或目标不一致");
      if (!Array.isArray(row.hits)) return reject(i,"缺少命中列表");
      for (const hit of row.hits) {
        const root = waves[wave-1].targets[hit?.cell];
        if (!valid(hit?.cell) || !root || !valid(hp[root]) || !valid(hit.damage))
          return reject(i,"命中格、HP 或伤害无效");
        const before = hp[root];
        hp[root] = Math.max(0,before-hit.damage);
        changes.push(Object.freeze({index:i,stat:"HP",cell:hit.cell,pos:root,before,after:hp[root]}));
      }
      if ("mpBefore" in row || "mpDelta" in row) {
        const before = "mpBefore" in row ? row.mpBefore : p.mp;
        if (!valid(before) || (p.mp !== null && p.mp !== before) ||
            !Number.isSafeInteger(row.mpDelta) || !valid(p.maxMp) || before > p.maxMp)
          return reject(i,"MP 起点、增量或上限无效");
        p.mp = Math.min(p.maxMp,Math.max(0,before+row.mpDelta));
        changes.push(Object.freeze({index:i,stat:"MP",pos:p.pos,before,after:p.mp}));
      }
    }
    values = draft;
    return Object.freeze({status:"applied",changes:Object.freeze(changes)});
  }
  return {reset(){values=copy(initial)}, snapshot:()=>copy(values), apply};
}

// Test host only. A simulated turn can advance the script with no actions.
function createTurnReplay(config) {
  const waves = compilePrologue(config);
  const script = createPrologueRunner(config);
  const ledger = createActionLedger(config,waves);
  const players = config.playerList.map(({pos, cardId}) => ({pos, cardId}));
  let revision = 0, state, wave, handIndex, cell, slots, last;
  const hand = () => waves[wave-1]?.hands[handIndex];
  const available = i => Number.isInteger(i) && !!hand()?.[i] &&
    !state.retired.includes(hand()[i].player);

  function sync(next) {
    state = next;
    revision++;
    const current = ["waiting","paused"].includes(state.status) ? state.step.wave : null;
    if (wave !== current) {
      wave = current;
      handIndex = 0;
      cell = null;
      slots = [];
    }
    slots = slots.filter(available);
    if (state.status === "exited") {last = null; ledger.reset();}
    return snapshot();
  }
  function snapshot() {
    const target = waves[wave-1]?.targets[cell] ?? null;
    const preview = slots.map(slot => {
      const {player, type} = hand()[slot];
      return {slot, player, type, ...players[player], cell, target};
    });
    return {...script.snapshot(), values:ledger.snapshot(), revision, handIndex, cell, target, slots: [...slots], preview, last};
  }
  function start() {
    ledger.reset();
    wave = undefined;
    last = null;
    return sync(script.start());
  }
  function send(event) {
    if (event.revision !== revision) return snapshot();
    const {type, index} = event;
    if (["target","pick","undo"].includes(type)) {
      if (state.status !== "waiting") return snapshot();
      if (type === "target") {
        if (!Number.isInteger(index) || !waves[wave-1].targets[index]) return snapshot();
        cell = index;
      } else if (type === "pick") {
        if (!available(index) || slots.includes(index) || slots.length >= 3) return snapshot();
        slots.push(index);
      } else {
        if (state.cancelLocked || !slots.length) return snapshot();
        slots.pop();
      }
      revision++;
      return snapshot();
    }
    const actions = type === "turn" && cell && slots.length === 3 ? snapshot().preview : [];
    const next = script.send({...event, token:state.token});
    if (next.token === state.token) return snapshot();
    if (type === "turn") {
      const effect = ledger.apply(wave,handIndex,actions);
      last = Object.freeze({wave, handIndex, effect, actions:Object.freeze(actions.map(Object.freeze))});
      slots = [];
      handIndex++;
    }
    return sync(next);
  }
  return {start, send, snapshot};
}
if (typeof module !== "undefined") module.exports = {compilePrologue, createPrologueRunner, createTurnReplay};
