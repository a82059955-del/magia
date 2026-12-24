"use strict";
// 交互战斗界面（浏览器端覆盖层）：每回合抽 3 张盘 → 点选（≤3）→ 出手，
// resolveQuest 的 onTurn 钩子返回所选盘（按选择顺序，顺序加成由引擎结算）。
// 引擎在页面 DOM 上运行；目标选择与技能/Magia 按钮为后续片。
function createBattleUI() {
  const DISCS = { ACCELE: { label: "Accele", color: "#3b82c4" }, BLAST_V: { label: "纵Blast", color: "#d9578f" }, BLAST_H: { label: "横Blast", color: "#d9578f" }, CHARGE: { label: "Charge", color: "#e8934a" }, NORMAL: { label: "Normal", color: "#9a8fb0" } };
  let root = null, picks = [], drawn = [], resolveTurn = null, armed = false, lockPos = null;
  function el(tag, css, text) {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (text != null) e.textContent = text;
    return e;
  }
  function render(state) {
    if (!root) return;
    const box = root.firstChild;
    box.innerHTML = "";
    const head = el("div", "display:flex;justify-content:space-between;gap:8px;margin-bottom:8px;font:15px system-ui;color:#fff");
    head.append(el("span", "", "第 " + state.turn + "/" + state.limit + " 回合 · 波 " + state.wave + "/" + state.waveCount));
    const party = el("span", "text-align:right;white-space:pre-line", state.players.filter(p => p.hp > 0).map(p => "HP " + p.hp + " · MP " + (p.mp || 0)).join("\n"));
    head.append(party);
    box.append(head);
    const grid = el("div", "display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-bottom:10px");
    for (let pos = 1; pos <= 9; pos++) {
      const e = state.enemies.find(x => x.pos === pos);
      const cell = el("div", "min-height:34px;display:grid;place-items:center;border-radius:8px;font:12px system-ui;background:#2b1c3a99;color:#fff");
      if (e && e.hp > 0) {
        cell.style.background = "#7c2b4b";
        cell.textContent = (e.name || ("敌 " + pos)) + "\n" + e.hp;
        if (lockPos === pos) cell.style.outline = "3px solid #ffd75e";
        cell.onclick = ev => {
          ev.stopPropagation();
          lockPos = lockPos === pos ? null : pos;
          render(state);
        };
      } else cell.textContent = e && e.hp <= 0 ? "—" : "";
      grid.append(cell);
    }
    box.append(grid);
    drawn = (typeof drawDiscs === "function" ? drawDiscs : (p, n) => p.slice(0, n))(state.discPool || [], Math.min(3, (state.discPool || []).length));
    picks = [];
    const hand = el("div", "display:flex;gap:6px;margin-bottom:10px");
    drawn.forEach((disc, i) => {
      const d = DISCS[disc] || DISCS.NORMAL;
      const b = el("button", "flex:1;min-height:52px;border-radius:10px;border:2px solid #fff3;background:" + d.color + "cc;color:white;font:14px system-ui;touch-action:manipulation", d.label);
      b.dataset.disc = disc;
      b.onclick = e => {
        e.stopPropagation();
        const at = picks.indexOf(i);
        if (at >= 0) { picks.splice(at, 1); b.style.outline = ""; }
        else if (picks.length < 3) { picks.push(i); b.style.outline = "3px solid #fff"; }
      };
      hand.append(b);
    });
    box.append(hand);
    const fire = el("button", "display:block;width:100%;min-height:46px;border-radius:12px;background:#a83c66;color:white;font:16px system-ui;touch-action:manipulation", picks.length === 3 ? "出手" : "出手（选满 3 张）");
    fire.onclick = e => {
      e.stopPropagation();
      if (picks.length !== 3 || armed || !resolveTurn) return;
      armed = true;
      const chosen = picks.map(i => drawn[i]);
      const target = lockPos;
      picks = [];
      lockPos = null;
      const done = resolveTurn;
      resolveTurn = null;
      done({ discs: chosen, target });
    };
    box.append(fire);
  }
  return Object.freeze({
    onTurn(state) {
      return new Promise(resolve => {
        resolveTurn = resolve;
        armed = false;
        render(state);
      });
    },
    mount() {
      root = el("section", "position:fixed;inset:0;width:100%;height:100%;display:grid;place-items:center;background:#1a0d28e6;pointer-events:auto;z-index:2147483646");
      const box = el("div", "width:min(92vw,560px);padding:12px;border-radius:16px;background:#140a1e;box-shadow:0 8px 40px #0008");
      root.append(box);
      document.body.append(root);
    },
    unmount() {
      if (root) root.remove();
      root = null;
    },
  });
}
if (typeof window !== "undefined") window.mgBattleUI = createBattleUI;
if (typeof module !== "undefined" && module.exports) module.exports = createBattleUI;
