// SPDX-License-Identifier: GPL-3.0-only
// The archive supplies sections, often without a server pointId, pointList or
// native atlas. Never pass section IDs / screen measurements to scene 381.
// Reuse EventSingleRaidTop's own template, styles and web-map button classes.
function bindRaidMap715(root, cap, reviewing, defs, backgrounds, raidBack) {
  const doc = root.ownerDocument, id = cap.eventId;
  const find = s => root.querySelector(s);
  const owner = find('.rover, .menu, .rworld-scroll, .dbMap');
  const mode = find('[data-act="mode"], [data-a="review"], .dbMode');
  const back = find('[data-act="back"], [data-a="back"], .dbReturn');
  const note = find('.rnote, .foot small, .dbTip');
  const tiled = !!find('.dbWorld');
  if (!owner || !mode || !back || !note || typeof MutationObserver === 'undefined') {
    return {disconnect:function(){}};
  }
  const make = (name, cls, text) => {
    const el = doc.createElement(name);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };
  const shell = make('div', 'raid715');
  const template = make('template');
  const stock = a.storage || {};
  function data(list, match) {
    const row = list && list.findWhere && list.findWhere(match);
    return row && row.toJSON ? row.toJSON() : row;
  }
  const evt = (C.getPageJson().eventList || []).find(e => e.eventId === id) || data(stock.eventList, {eventId:id});
  const shop = evt && Number.isSafeInteger(evt.shopId) && evt.shopId > 0 ? evt.shopId : null;
  const complete = cap.points.filter(p => p && (p.state === '任务已达成' || p.done === true)).length;
  const rumors = id === 1075 || id === 1122;
  const withLogo = rumors || [1008,1015,1023,1061,1063,1065,1072,1096].includes(id);
  template.innerHTML = f.template(R)({
    eventMaster:{eventId:id, shopId:shop}, itemGaugeRatio:null,
    areaCompCount:complete, pointCount:defs ? Object.keys(defs).length : 0
  });
  const top = template.content.querySelector('#EventSingleRaidTop');
  const ui = s => top.querySelector(s);
  const frame = ui('#mapWrap');
  // Don't request nonexistent images while parsing. Some later events have
  // only the actual StoryCollection title and no CN shop / footer artwork.
  function useTitle() {
    ui('#bottomWrap .bg')?.remove();
    ui('#eventLogo img').src = '/magica/resource/image_web/event/singleraid/' + id + '/story_collection_title.png';
    ui('#eventLogo').classList.add('title715');
  }
  if (!withLogo) useTitle();
  else {
    const logo = ui('#eventLogo img');
    logo.addEventListener('error', useTitle, {once:true});
    // The rerun has a 552×54 archive strip but no square HUD logo or
    // footer. Keep eventMaster, inventory, shop and story links on 1122.
    if (id === 1122) {
      logo.src = '/magica/resource/image_web/event/singleraid/1075/logo.png?s';
      ui('#bottomWrap .bg').style.backgroundImage = 'url("/magica/resource/image_web/event/singleraid/1075/bg_footer.png")';
    }
  }
  if (!shop) ui('.shopBtn').remove();
  top.querySelectorAll('.itemWrap').forEach(el => {
    const item = data(stock.userItemList, {itemId:el.dataset.itemid.toUpperCase()});
    if (!item || !Number.isSafeInteger(item.quantity)) { el.remove(); return; }
    const meta = data(stock.itemList, {itemCode:item.itemId});
    const label = meta && meta.name || '兑换物 ' + item.itemId.slice(-1);
    const img = el.querySelector('img');
    el.querySelector('.itemNum').textContent = '×' + item.quantity;
    el.setAttribute('aria-label',label + ' ×' + item.quantity);
    function fallback() {
      img.replaceWith(make('span','itemName715 c_gold',label));
    }
    if (!withLogo && ![1102,1123,1129].includes(id) && item.itemId !== 'EVENT_SINGLERAID_1109_EXCHANGE_1') fallback();
    else img.addEventListener('error',fallback,{once:true});
  });
  // Quest clears alone aren't proof of an area task clear.
  if (!defs || cap.partial || !(cap.phase || cap.maxChapter)) ui('#areaCompleteNum').remove();
  else ui('#areaCompleteNum').setAttribute('aria-label', '区域任务 ' + complete + '/' + Object.keys(defs).length);
  const style = make('style');
  style.textContent = (tiled ? T : '') + '\n' + template.content.querySelector('style').textContent + '\n' + raidMapCss715;
  shell.append(style, top);
  const original = Array.from(root.children).filter(el =>
    el.matches('.rover,.menu,.foot,.rbar,.rindex,.rworld-scroll,.rnote,.rback,.dbMap,.dbMode,.dbTip,.dbReturn'));
  const source = () => Array.from(root.querySelectorAll(
    '.rindex .rgroup button[data-sid],.rindex .rgroup button[data-label],.index .grp button[data-area],.rworld button[data-lock],.dbMap button[data-section]'));
  function key(el) {
    const ds = el.dataset;
    return ds.sid || ds.area || ds.label || ds.section || ds.lock;
  }
  function control(el, label, fn) {
    el.classList.remove('linkBtn');
    el.removeAttribute('data-href');
    el.setAttribute('role','button');
    el.tabIndex = 0;
    el.setAttribute('aria-label',label);
    el.addEventListener('click', e => { e.stopPropagation(); fn(); });
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
    });
    return el;
  }
  function proxy(original, label, cls) {
    const view = make('div',cls || 'sb_gold_02 TE',label);
    const aria = original.getAttribute('aria-label') || label;
    control(view, aria, () => {
      if (owner.hidden || !root.contains(original) || original.disabled || original.hidden) return;
      original.click();
    });
    if (original.title) view.title = original.title;
    return view;
  }
  const bar = make('div','raidNav715');
  const home = proxy(back,'返回','sb_gold_02 TE se_cancel');
  const archive = ui('#archiveBtn'), change = ui('#helpBtn');
  const plus = ui('#scaleChangePlus'), minus = ui('#scaleChangeMinus'), reset = ui('#resetPosition');
  const hint = make('div','hint715 c_white');
  hint.setAttribute('aria-live','polite');
  top.append(home,bar,hint);
  home.classList.add('home715');
  const terrain = make('div','terrain715'), world = make('div','world715');
  const list = make('div','commonFrame1 list715');
  const items = make('div','rows715');
  list.append(make('h2','','关区'),items);
  frame.appendChild(terrain);
  terrain.appendChild(world);
  top.appendChild(list);
  let entries = [], previous = null, focus = null, showingList = false, zoom = 1;
  const replayPoints = id === 1122 ? /* REPLAY_POINTS_7117 */{} : null;
  const sheet = {
    1061:[2048,4096], 1015:[1740,3429], 1075:[2560,1280], 1101:[4096,2048],
    1065:[2600,1168], 1122:[2560,1280]
  }[id] || (tiled ? (id === 1123 ? [4096,2048] : [2048,4096]) : [1440,780]);
  const size = sheet.slice();
  const pad = tiled || rumors || id === 1101 ? 0 : 540;
  // Project the captured terrain as well as the original clickable areas.
  // A map can be repainted on every visit. Don't duplicate its image layers.
  if (rumors) {
    const base = '/magica/resource/image_web/event/singleraid/1075/reconstruction/film_2019_';
    // The archive masks out the captured controls. Preserve its own backing
    // colour in these gaps instead of leaking the active story background.
    frame.style.backgroundColor = '#272b35';
    world.style.backgroundImage = 'url("' + base + '0.png"),url("' + base + '1.png")';
    world.style.backgroundPosition = 'left top,right top';
    world.style.backgroundSize = '50% 100%,50% 100%';
    world.style.backgroundRepeat = 'no-repeat';
  }
  // The CN base 02 pack's evt_raid_anime0.plist defines the common point
  // frames. Use just those sprites, never the map or cast of another event.
  // Leave the existing small CN buttons in place until the atlas decodes.
  const atlas = new Image();
  atlas.onload = () => {
    if (atlas.naturalWidth === 2048 && atlas.naturalHeight === 2048) {
      world.style.setProperty('--pin-atlas','url("' + atlas.src + '")');
      world.classList.add('pinAtlas715');
    }
  };
  atlas.src = '/magica/resource/image_native/scene/event/evt_raid_anime0.png';
  const points = {
    // evt_raid_point_*: width, height, x, y, gray x, gray y
    normal:[74,74,655,1394,154,1941], story:[104,86,731,1394,837,1394],
    challenge:[104,86,1050,938,48,1941], boss:[130,120,872,1117,395,1680]
  };
  function skin(pin, type, locked, xy, placed) {
    const rect = points[type], i = locked ? 4 : 2;
    const [w,h] = rect;
    pin.style.setProperty('--pin-w', w + 'px');
    pin.style.setProperty('--pin-h', h + 'px');
    pin.style.setProperty('--pin-pos', -rect[i] + 'px ' + -rect[i+1] + 'px');
    // Fit the native hit areas between measured neighbours. Do not move
    // a marker or infer the position of a missing one.
    const item = {x:xy.x,y:xy.y,w,h,pin,fit:1};
    for (const p of placed) {
      const fit = Math.max(2*Math.abs(p.x-xy.x)/(w+p.w),2*Math.abs(p.y-xy.y)/(h+p.h));
      if (fit > 0 && fit < 1) {
        p.fit = Math.min(p.fit,fit);
        item.fit = Math.min(item.fit,fit);
        p.pin.style.setProperty('--pin-fit',p.fit);
        pin.style.setProperty('--pin-fit',item.fit);
      }
    }
    placed.push(item);
  }
  function place(x,y) {
    frame.scrollLeft = x * zoom + pad - frame.clientWidth/2;
    frame.scrollTop = y * zoom + pad - frame.clientHeight/2;
  }
  function scale(z, center) {
    const x = (frame.scrollLeft + frame.clientWidth/2 - pad) / zoom;
    const y = (frame.scrollTop + frame.clientHeight/2 - pad) / zoom;
    zoom = Math.min(1.5, Math.max(0.5,z));
    terrain.style.width = size[0] * zoom + 2*pad + 'px';
    terrain.style.height = size[1] * zoom + 2*pad + 'px';
    world.style.transform = 'translate(' + pad + 'px,' + pad + 'px) scale(' + zoom + ')';
    plus.classList.toggle('off',zoom === 1.5);
    minus.classList.toggle('off',zoom === 0.5);
    if (center && focus) place(focus.x,focus.y);
    else place(x,y);
  }
  /* MAP_PAN_715 */
  const stopMapPan = bindPan715(frame), stopListPan = bindPan715(items);
  function toggleList(open) {
    showingList = open || !focus;
    list.hidden = !showingList;
    change.hidden = !focus;
    change.textContent = showingList ? '地图' : '关区';
    change.setAttribute('aria-label',change.textContent);
    plus.hidden = minus.hidden = reset.hidden = showingList;
    frame.hidden = !focus;
  }
  // The CN archive is an actual StoryCollection link. The Android archive's
  // mode button only previews map pins, dialogue and locked combat rows.
  const preview = raidBack ? make('div','sb_gold_02 TE se_tabs preview7112') : archive;
  if (raidBack) list.appendChild(preview);
  control(preview,'回看关区',() => mode.click());
  control(change,'关区',() => toggleList(!showingList));
  control(plus,'放大',() => scale(zoom+0.25));
  control(minus,'缩小',() => scale(zoom-0.25));
  control(reset,'定位',() => scale(1,true));
  function markers(fragments) {
    const positions = new Map();
    if (replayPoints) {
      for (const [k,[x,y]] of Object.entries(replayPoints)) positions.set(k,[{x,y}]);
      return positions;
    }
    function measure(container,selector,offset) {
      container.querySelectorAll(selector).forEach(pin => {
        const x = parseFloat(pin.style.left), y = parseFloat(pin.style.top);
        const k = key(pin);
        if (k && Number.isFinite(x) && Number.isFinite(y)) {
          // A shared endpoint can appear on two independent archive sheets.
          // Keep one index row, but render the endpoint on both sheets.
          if (!positions.has(k)) positions.set(k,[]);
          positions.get(k).push({x:tiled ? x : x*sheet[0]/100, y:tiled ? y : offset+y*sheet[1]/100, pin});
        }
      });
    }
    if (fragments.length) {
      fragments.forEach((graph,i) => measure(graph,'button:not(:disabled)',i*sheet[1]));
    } else {
      measure(root,'.rchart .rmarker,.rworld .rpin,.chart button,.dbWorld button[data-section]',0);
    }
    return positions;
  }
  function rebuild(buttons) {
    entries = buttons;
    // The archive stores independent measured charts, not coordinates in
    // one world. Stack their own viewports, without connecting the gaps.
    const fragments = Array.from(root.querySelectorAll('.dazeGraph,.crossPanel,.crossPane'))
      .filter(p => p.querySelector('button:not(:disabled)'));
    size[1] = sheet[1]*Math.max(1,fragments.length);
    const positions = markers(fragments);
    const last = focus && focus.key;
    focus = null;
    world.replaceChildren();
    items.replaceChildren();
    world.style.width = size[0] + 'px';
    world.style.height = size[1] + 'px';
    if (tiled) {
      root.querySelectorAll('.dbWorld > img').forEach(tile => world.appendChild(tile.cloneNode(false)));
    } else {
      const map = find('.r1101world');
      if (map) for (const style of ['backgroundImage','backgroundPosition','backgroundSize','backgroundRepeat']) {
        world.style[style] = map.style[style];
      }
      if (fragments.length) {
        fragments.forEach((graph,i) => {
          const line = graph.querySelector('svg')?.cloneNode(true);
          if (!line) return;
          line.style.top = i*sheet[1]+'px';
          line.style.height = sheet[1]+'px';
          // The source chart measures pins in percentages of the panel.
          line.setAttribute('preserveAspectRatio','none');
          if (graph.classList.contains('dazeGraph')) line.classList.add('dazeLines715');
          world.appendChild(line);
        });
      } else {
        const line = root.querySelector('.bellCanvas svg,.r1101world svg,.r1065world svg,.chart .world svg');
        if (line) world.appendChild(line.cloneNode(true));
      }
    }
    const groupRows = new Map(), placed = [];
    const records = new Map(cap.points.map(r => [String(r.label || r.key || r.s || r.sectionId),r]));
    let target = null;
    buttons.forEach(b => {
      const k = key(b), section = defs && defs[k];
      const label = b.textContent.trim();
      const group = b.closest('.rgroup,.grp');
      const title = group && group.querySelector('strong,b');
      const chapter = title ? title.textContent : b.dataset.lock ? '未解锁' : '';
      let row = groupRows.get(chapter);
      if (!row) {
        row = make('div','group715');
        groupRows.set(chapter,row);
        if (chapter) row.appendChild(make('p','c_gold',chapter));
        items.appendChild(row);
      }
      const kind = section && section.k;
      const boss = kind === 'BOSS' || /首领|BOSS/.test(label);
      const challenge = kind === 'CHALLENGE' || /^C–/.test(label);
      const cls = (b.dataset.lock ? 'sb_gold_02' : boss ? 'sb_gold_01' :
        challenge ? 'sb_gold_02' : 'sb_pink') + ' TE';
      const button = proxy(b,label,cls);
      button.dataset.area715 = k;
      row.appendChild(button);
      for (const xy of positions.get(k) || []) {
        const pin = proxy(b,label,cls);
        pin.classList.add('pin715');
        pin.dataset.area715 = k;
        pin.style.left = xy.x + 'px';
        pin.style.top = xy.y + 'px';
        // The archive itself treats AREA as LARGE when no pointType
        // was retained. Source an explicit type from the save if present.
        const record = records.get(k);
        const large = (record?.type || section?.type || (kind === 'AREA' ? 'LARGE' : '')) === 'LARGE';
        skin(pin, boss ? 'boss' : challenge ? 'challenge' : large ? 'story' : 'normal',
             !!b.dataset.lock, xy, placed);
        if (xy.pin?.style.backgroundImage.includes('/reconstruction/opening-11.png')) {
          // 1101 supplies this exact first-open marker only in live mode.
          pin.classList.add('opening715');
          pin.setAttribute('aria-label',xy.pin.getAttribute('aria-label'));
          const opening = make('img');
          opening.alt = '';
          opening.addEventListener('error',()=>pin.classList.remove('opening715'),{once:true});
          opening.src = '/magica/resource/image_web/event/singleraid/1101/reconstruction/opening-11.png';
          pin.appendChild(opening);
        } else if (!reviewing() && !b.dataset.lock &&
                   (b.dataset.state === 'NEW' || record?.status === 'NEW' ||
                    record?.state === 'opening' || record?.state === '开放' ||
                    record?.state === 'progress' && !record.done && !record.cleared)) {
          pin.appendChild(make('i','new715'));
        }
        world.appendChild(pin);
        const item = {key:k,x:xy.x,y:xy.y};
        if (!focus || k === last && focus.key !== last) focus = item;
        if (!target && !b.dataset.lock && (b.dataset.state === 'NEW' || b.title === '开放')) target = item;
      }
    });
    if (target && (!focus || focus.key !== last)) focus = target;
    if (!buttons.length) items.appendChild(make('p','c_gold',note.textContent || '暂无已开放的关区'));
    toggleList(!focus || !!raidBack && showingList);
    scale(zoom,true);
  }
  function sync() {
    const wasHidden = shell.hidden;
    shell.hidden = owner.hidden;
    root.classList.toggle('raidVisible715', !owner.hidden);
    if (owner.hidden) return;
    const buttons = source(), review = reviewing();
    // A new GlobalMenu always starts with .off, even when its parent is
    // still fading in. Neither that class nor a zero width means "absent".
    home.hidden = !!doc.getElementById('globalBackBtn');
    preview.hidden = mode.hidden;
    preview.textContent = review ? '返回存档' : raidBack ? '预览关区' : '回看关区';
    preview.setAttribute('aria-label',preview.textContent);
    bar.replaceChildren();
    root.querySelectorAll('[data-act="instructions"],[data-act="prologue"]').forEach(b => {
      if (!b.hidden) bar.appendChild(proxy(b,b.textContent));
    });
    const msg = note.textContent;
    hint.textContent = /未解锁|尚需|请|未登记|失败|重试|未确认播完|跳过|未就绪|未完成|片头|尚未|需通关|无法/.test(msg) ?
      msg : review ? '回看不改变通关进度' : cap.partial ? '仅显示可核对的存档关区' : '';
    if (wasHidden || previous !== review || buttons.length !== entries.length || buttons.some((b,i) => b !== entries[i])) {
      if (previous !== review) focus = null;
      rebuild(buttons);
      if (!tiled && buttons.length && (wasHidden || previous === null)) {
        const k = focus ? focus.key : key(buttons[0]);
        const bg = backgrounds && backgrounds[k] || defs && defs[k] && defs[k].bg;
        const backdrop = mapBackgrounds715[id];
        if (backdrop) d.changeBg(backdrop+'.ExportJson');
        else if (/^\d{5}$/.test(String(bg))) d.changeBg('bg_adv_' + bg + '.jpg');
      }
      previous = review;
    }
  }
  original.forEach(el => el.classList.add('raidSource715'));
  root.appendChild(shell);
  const observer = new MutationObserver(sync);
  original.forEach(el => observer.observe(el, {childList:true,subtree:true,attributes:true,attributeFilter:['hidden']}));
  const visit = a.routeSerial716;
  const current = () => root.isConnected && (!a.onScreen716 || a.onScreen716('EventSingleRaidTop',visit));
  // GlobalMenuView.render() replaces its child nodes. The stock back
  // handler is installed on the button itself, so reattach it on replacement.
  const menu = doc.getElementById('globalMenuContainer');
  let header = doc.getElementById('globalBackBtn');
  function headerChanged() {
    if (!current()) return;
    const btn = doc.getElementById('globalBackBtn');
    if (btn === header) return;
    const active = header && !header.classList.contains('off');
    header = btn;
    root.classList.toggle('raidHeader7112', !!btn);
    home.hidden = !!btn;
    if (btn && a.addBackHandler && a.removeBackHandler) {
      a.addBackHandler(raidBack);
      if (active && !a.tutorialId && doc.getElementById('tapBlock')?.style.display !== 'block')
        btn.classList.remove('off');
    }
  }
  const headerObserver = raidBack && menu && new MutationObserver(headerChanged);
  if (raidBack) root.classList.toggle('raidHeader7112', !!header);
  if (headerObserver) headerObserver.observe(menu, {childList:true,subtree:true});
  function consumeBack(event) {
    if (event) {
      // Prevent GlobalMenuView from also consuming this tap after ret()
      // recreates the detail/map button or clears data-noLink.
      event.preventDefault();
      event.stopPropagation();
      if (!current() || event.currentTarget !== header || header.classList.contains('off') ||
          a.isScrolled() || a.isDoubleTouch()) return true;
      d.startSe(1003);
    }
    if (!owner.hidden && showingList && focus) {
      toggleList(false);
      return true;
    }
    return false;
  }
  sync();
  // At init the router can still have #content at display:none. Scrolling
  // a zero-sized viewport is a no-op in WKWebView and Chromium.
  function recenter() {
    if (focus && !owner.hidden && frame.clientWidth && frame.clientHeight) place(focus.x,focus.y);
  }
  const resize = typeof ResizeObserver !== 'undefined' && new ResizeObserver(recenter);
  if (resize) resize.observe(frame);
  const raf = requestAnimationFrame(recenter);
  return {disconnect:function(){
    observer.disconnect();
    atlas.onload = null;
    stopMapPan();
    stopListPan();
    if (headerObserver) headerObserver.disconnect();
    if (resize) resize.disconnect();
    cancelAnimationFrame(raf);
  },consumeBack};
}
// The event's own web backdrop, not the quest's first dialogue scene.
// It is only used where no map tiles were retained in the archive.
const mapBackgrounds715 = {
  1008:'web_ev_1008_21252', 1015:'web_ev_1015_20111',
  1023:'web_ev_1023_13091', 1065:'web_ev_1065_20121',
  // 1109's .exportjson is lowercase. Both 212520.png sheets are byte-identical.
  1109:'web_ev_1008_21252'
};
const raidMapCss715 = `
.raid715 .dazeLines715 line{stroke:#b36490;stroke-width:2px;vector-effect:non-scaling-stroke}
.raid715 .world715 .pin715.opening715{background:none;color:transparent;text-shadow:none}
.raid715 .pin715.opening715 img{position:absolute;width:122.4px;height:195.6px;left:50%;top:50%;transform:translate(-49.02%,-75.46%);pointer-events:none}
.raid715 .pinAtlas715 .pin715 .new715{position:absolute;left:calc(50% - 32px);bottom:-5px;width:64px;height:26px;background:var(--pin-atlas) -491px -755px no-repeat;pointer-events:none}
.raidVisible715>.raidSource715,.raid715[hidden],.raid715 [hidden]{display:none!important}
.raid715{position:absolute;inset:0;pointer-events:none}
.raid715 #EventSingleRaidTop{margin:auto;pointer-events:none}
.raid715 #EventSingleRaidTop [role=button],.raid715 .shopBtn{pointer-events:auto;cursor:pointer}
.raid715 #EventSingleRaidTop #archiveBtn.linkBtn{pointer-events:auto}
.raidHeader7112>.rback{display:none!important}
.raid715 .list715 .preview7112{position:absolute;right:16px;top:3px;width:112px}
.raid715 #EventSingleRaidTop #mapWrap{inset:0;width:100%;height:100%;padding:0;overflow:auto;pointer-events:auto;touch-action:none;overscroll-behavior:contain}
.raid715 #mapWrap::-webkit-scrollbar,.raid715 .rows715::-webkit-scrollbar{display:none}
.raid715 .terrain715{overflow:hidden;position:relative}
.raid715 .world715{position:absolute;left:0;top:0;transform-origin:0 0}
.raid715 .world715 svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.raid715 .world715 .pin715{position:absolute;transform:translate(-50%,-50%);white-space:nowrap;min-width:82px;font-size:16px}
.raid715 .pinAtlas715 .pin715{display:flex;align-items:center;justify-content:center;padding:0;min-width:0;width:var(--pin-w);height:var(--pin-h);background:var(--pin-atlas) var(--pin-pos) no-repeat;color:white;text-shadow:0 1px 2px #26192f,0 -1px 2px #26192f;transform:translate(-50%,-50%) scale(var(--pin-fit,1))}
.raid715 .pinAtlas715 .pin715:before,.raid715 .pinAtlas715 .pin715:after{display:none}
.raid715 #EventSingleRaidTop #areaCompleteNum{z-index:101}
.raid715 #EventSingleRaidTop #bottomWrap #eventLogo.title715{width:260px;height:80px}
.raid715 #EventSingleRaidTop #bottomWrap #eventLogo.title715 img{object-fit:contain}
.raid715 .itemName715{position:absolute;left:6px;width:68px;font-size:12px;line-height:15px;max-height:45px;overflow:hidden}
.raid715 .raidNav715,.raid715 .home715{position:absolute;top:13px;z-index:10000}
.raid715 .raidNav715{right:390px}
.raid715 .raidNav715 [role=button]{margin-left:8px}
.raid715 .home715{left:15px}
.raid715 .list715{position:absolute;top:20%;height:63%;width:68%;left:16%;pointer-events:auto;z-index:1001}
.raid715 .rows715{position:absolute;inset:40px 20px 18px;overflow-y:auto;touch-action:none}
.raid715 .group715 p,.raid715 .group715 [role=button]{margin:4px}
.raid715 .hint715{position:absolute;bottom:72px;width:62%;left:19%;text-align:center;font-size:16px;text-shadow:0 0 4px #24152b,0 0 4px #24152b;z-index:1002}
`;
