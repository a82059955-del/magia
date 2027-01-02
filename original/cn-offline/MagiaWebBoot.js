// Main-frame bootstrap for the packaged page only. Do not export error text,
// URLs, command arguments, save values or rejection payloads to native logs.
(function () {
  'use strict';
  if (location.origin !== 'http://127.0.0.1:8982' ||
      !['/magica/index.html','/magica/collection.html'].includes(location.pathname) || window.__mg15) return;
  // Capture the client's WK handler before entry.js can install its JS shim.
  // Transport success is not an acknowledgement of audible playback.
  const cnHandler=handlers().gameCommand;
  const cnPost=typeof cnHandler?.postMessage==='function' ? cnHandler.postMessage.bind(cnHandler) : null;
  const diagnostics56=/* MG_DIAGNOSTICS56 */false;
  let soundCount=0;
  window.__mgSound19=function(c) {
    if(typeof c!=='string'||c.length>200||
       !/^game:(?:(?:100|110|120|130),[A-Za-z0-9_./-]+|10[123]|111|121|131|(?:104|114|124),(?:0(?:[.]\d+)?|1(?:[.]0+)?))$/.test(c)||
       c.includes('..')||c.includes(',/'))return false;
    let sent=false;
    try { if(cnPost){cnPost(c);sent=true;} } catch (_) {}
    if((diagnostics56||!sent)&&++soundCount<=120)try {
      handlers().mgTrace17.postMessage({kind:'sound',op:Number(c.slice(5,8)),sent,
        section:c.includes('fullvoice/'),available:!!cnPost});
    } catch (_) {}
    return sent;
  };
  if(location.pathname==='/magica/collection.html')return;
  let displayCount=0;
  window.__mgDisplay20=function(c) {
    if(typeof c!=='string'||c.length>2097152)return false;
    const m=/^game:(5|6|7|8|23[13]|251|27|26[1-4]|30[12]|31[12]|331|34[123]|35[123]|361|36[3-9]|37[1-3]|38[1-5]|39[123567]|43[0-3]|47[01]|49[01]|41[01]|48[12]|60[01]|61[01]|62[01]|100[0-4])(?:,|$)/.exec(c);
    if(!m)return false;
    const op=Number(m[1]);
    // Only the packaged launch surface may own a CN Top scene. The
    // in-game tutorial also uses #/TopPage, so a hash check is insufficient.
    if((op===301||op===302)&&(c!=='game:'+op||window.__MAGIA_OFFLINE_DOCUMENT__||
       !document.getElementById('launchTitle7119')))return false;
    // The native prologue owns three local battles. Only the current
    // opening checkpoint can push it, never an arbitrary page argument.
    if(op===331){
      const start=window.iosGame?.openingId68?.();
      if(location.hash!=='#/TopPage'||!/^OP0[2-8]0$/.test(start)||
         c!=='game:331,'+JSON.stringify({beginningId:start}))return false;
    }
    if([351,353,361].includes(op)&&!/^game:(351|353|361),(?:resource\/movie\/(?:[a-zA-Z0-9_-]+\/)*)?[a-zA-Z0-9_-]+\.usm$/.test(c))return false;
    if(op===27&&c!=='game:27,saveDataCallback')return false;
    if(op===264&&c!=='game:264')return false;
    if(op>=261&&op<=263){
      try{
        const data=JSON.parse(c.slice(9));
        if(!data||typeof data!=='object'||Array.isArray(data)||!Object.keys(data).length)return false;
        if(op!==263&&!/^[A-Za-z0-9_-]{1,180}$/.test(String(data.storyId??'')))return false;
      }catch(_){return false}
    }
    if(op===431&&c!=='game:431')return false;
    if(op===231||op===430){
      try{
        const d=JSON.parse(c.slice(9));
        if(!d||typeof d!=='object'||Array.isArray(d)||!Object.keys(d).length)return false;
        if(op===430&&(!/^\d{6}$/.test(String(d.id))||
          [d.x,d.y].some(v=>v!==undefined&&(!Number.isFinite(v)||Math.abs(v)>4096))))return false;
      }catch(_){return false}
    }
    if(op===342&&c!=='game:342')return false;
    if(op>=363&&op<=397){
      // Only commands registered by the CN92 map scenes. 386, 394, 398
      // and the newer Puella scene numbers have no corresponding handler.
      if([364,367,372,373,382,383,384,392,393,396].includes(op)){
        if(c!=='game:'+op)return false;
      }else{
        let d;
        try{d=JSON.parse(c.slice(9))}catch(_){return false}
        if(!d||typeof d!=='object'||Array.isArray(d))return false;
        const rows=k=>Array.isArray(d[k])&&d[k].length<=4096&&d[k].every(x=>x&&typeof x==='object'&&!Array.isArray(x));
        const size=n=>Number.isSafeInteger(n)&&n>0&&n<=65536;
        if([363,381,391].includes(op)&&(!size(d.mapWidth)||!size(d.mapHeight)))return false;
        if(((op===363||op===397)&&!rows('enemyList'))||((op===363||op===366)&&!rows('bossList'))||
           (op===365&&!rows('rewardList'))||(op===368&&typeof d.message!=='string')||
           (op===369&&!/^[\w-]{1,100}$/.test(String(d.id??'')))||
           (op===371&&!rows('questList'))||([381,391].includes(op)&&!rows('pointList'))||
           (op===385&&typeof d.enable!=='boolean')||(op===395&&(!Number.isFinite(d.hp)||
            !Number.isFinite(d.hpStart)||typeof d.state!=='string')))return false;
      }
    }
    if([251,341,343].includes(op)){
      try{
        const data=JSON.parse(c.slice(9));
        const area=n=>[2001,2002,2004,2005,2006].includes(n);
        if(op===341&&(!Array.isArray(data)||data.length!==5||!data.every(area)||new Set(data).size!==5))return false;
        if(op===343&&(!area(data.focusId)||typeof data.isRightRotation!=='boolean'))return false;
        if(op===251){
          const m=data.memoria;
          if(!/^\d{1,9}$/.test(String(m?.memoriaId))||!m.status?.current||!m.status.result||
             !Array.isArray(m.materialList)||m.materialList.length>100||!m.materialList.every(n=>/^\d{1,9}$/.test(String(n))))return false;
        }
      }catch(_){return false}
    }
    let sent=false;
    try {if(cnPost){cnPost(c);sent=true}}catch(_){}
    if(op>8&&(diagnostics56||!sent||op===231||op===233||op===301||op===302||op===311||[432,433,600,601,620,621].includes(op))&&++displayCount<=120)try{
      handlers().mgTrace17.postMessage({kind:'display',op,sent})
    }catch(_){}
    return sent;
  };
  const files = ['replacement.js','jquery-3.7.1.min.js','require.js','baseConfig.js','base.js'];
  const modules = ['jquery','underscore','backbone','router','backboneCommon','ajaxControl',
    'command','apiPathMapping','searchPathMapping','backboneCustom','commonEvent',
    'js/user/MyPage','text!template/user/MyPage.html','text!css/user/MyPage.css'];
  const s = {open:0,loaded:0,failed:0,errors:0,rejections:0,line:0,col:0,file:0,
    amd:0,module:0,wrapped:0,commands:0,show:0,hide:0,last:0,dom:0,alias:0};
  const bit = name => 1 << modules.indexOf(name);
  // Preserve file IDs 1..16. WebKit may report an empty source for a
  // template. Record the active screen separately, never a URL or query.
  const screens715=['MyPage','EventAccomplishTop','EventAccomplishEnemyDetail','EventAccomplishDeck',
    'EventSingleRaidTop','EventDailyTowerTop','EventTowerTop','EventTrainingTop','EventTrainingCharaSelect',
    'EventBranchTop','EventStoryRaidTop','EventPuellaRaidTop','EventWalpurgisRaidTop','EventWitchTopPage',
    'EventAprilFoolTop','QuestBackground','QuestResult','ShopTop','MissionTop'];
  const sources715=files.concat(['entry.js','engine.js','router.js','MyPage.js','nativeCommand.js','QuestBattleSelect.js','QuestListPartsView.js','QuestUtil.js','CreateModel.js','backboneCommon.js','GachaAnimation.js'],
    screens715.slice(1).map(page=>page+'.js'),['GlobalMenuView.js','ItemImgPartsView.js','QuestResultView.js',
      'commonEvent.js','StoryCollection.js','MirrorPartsView.js','CommonStoryBtnView.js']);
  // Append after generating file ids so older log mappings stay valid.
  screens715.push('PuellaHistoriaTop','StoryCollection');
  function fileId(path) {
    const name=String(path || '').split(/[?#]/)[0].split('/').pop();
    return sources715.indexOf(name)+1;
  }
  // Keep the startup bitmask and its ordinals intact. Additional module
  // IDs are diagnostic only. Unknown IDs (including generated URLs) are 0.
  const amdModules52=modules.concat([
    'js/quest/QuestBackground','js/quest/QuestResult','js/view/quest/QuestResultView',
    'js/quest/QuestBattleSelect','js/quest/CharaQuest','js/quest/SupportSelect',
    'js/formation/DeckFormation','QuestUtil','js/view/quest/QuestListPartsView',
    'js/quest/puellaHistoria/CreateModel','js/view/quest/ClearAnimationsView',
    'text!template/quest/QuestBackground.html','text!template/quest/QuestResult.html',
    'text!css/quest/QuestResult.css','text!template/quest/QuestBattleSelect.html',
    'text!css/quest/QuestBattleSelect.css','text!css/quest/QuestCommon.css',
    'text!template/quest/CharaQuest.html','text!css/quest/CharaQuest.css',
    'js/view/user/BannerView','cardUtil','text!template/etc/EtcPopup.html',
    'js/etc/ConsentRules','js/quest/puellaHistoria/lastBattle/Utility',
    'js/view/user/ProfileLocalState','text','routes','eRoutes','bRoutes'
  ]);
  function noteAMD(e,source) {
    try {
      const kind=e?.requireType;
      if(!kind)return;
      s.amd++;
      const ids=e.requireModules;
      s.module=Array.isArray(ids)?amdModules52.indexOf(ids[0])+1:0;
      if(s.amd<=16){
        const types=['timeout','scripterror','mismatch','nodefine','define','require',
          'notloaded','invalidrequire','importscripts','requireargs'];
        const label=types[types.indexOf(kind)]||'unknown';
        window.__mgStory18?.('failed','271_amd52_'+source+'_'+label,s.module);
      }
    }catch(_){} // Never replace an exception from RequireJS's own handler.
  }
  function noteResultError52(type) {
    // Read the existing callback window without changing its timer. count
    // is milliseconds after the acknowledgement, or -1 if not observed.
    if(!receipt46)return;
    const t=transition47?.saved===receipt46?transition47:null;
    const phase=t?.wait492?'wait':t?.ack492?'ack':t?'handoff':'receipt';
    const route=route48();
    const page=route==='#/QuestBackground'?'bg':route==='#/QuestResult'?'result':
      eventRoute50(receipt46)?'event':'other';
    const delay=t?.ack492?Math.max(0,Math.min(60000,Date.now()-t.until492+100)):-1;
    window.__mgStory18?.('failed','271_err52_'+page+'_'+phase+'_'+type,delay);
  }
  let errorType=0;
  const frames=Array(9).fill(0);
  // Only known script ordinals and coordinates may leave the web process.
  function capture(error) {
    if (errorType) return;
    errorType=7;
    try {
      const names=['TypeError','ReferenceError','SyntaxError','RangeError','Error','DOMException'];
      errorType=names.indexOf(error.name)+1 || 7;
      let i=0;
      for (const line of String(error.stack || '').slice(0,4096).split('\n')) {
        const m=line.match(/\/([A-Za-z0-9_.-]+\.js)(?:\?[^:\s]*)?:(\d+):(\d+)\)?$/);
        if (!m || !fileId(m[1])) continue;
        frames[i++]=fileId(m[1]); frames[i++]=Number(m[2])|0; frames[i++]=Number(m[3])|0;
        if (i===9) break;
      }
    } catch (_) {}
  }
  function onError(e) {
    const tag=e.target;
    if (tag && tag.tagName==='SCRIPT') {
      const id=fileId(tag.src);
      if (id && id<=5) s.failed |= 1 << (id-1);
      if (!s.file) s.file=id;
      return;
    }
    if (tag && tag!==window) return;
    if(s.errors<24)try{
      const name=['TypeError','ReferenceError','SyntaxError','RangeError','Error','DOMException'].indexOf(e.error?.name)+1
      // Do not log messages, paths, user data or arbitrary exception names.
      const type=name || (e.error!=null ? 7 : /^Script error[.]?$/i.test(e.message||'') ? 8 :
        !e.message ? 9 : /^(?:Uncaught )?SyntaxError:/.test(e.message) ? 10 : 11)
      handlers().mgTrace17.postMessage({kind:'exception21',file:fileId(e.filename),line:e.lineno|0,
        col:e.colno|0,type,step:window.__mgQuestStep21|0,
        screen:screens715.indexOf(String(window.location?.hash||'').split(/[/?]/)[1])+1})
      noteResultError52(type);
    }catch(_){}
    if (++s.errors===1) {
      s.line=e.lineno|0; s.col=e.colno|0; s.file=fileId(e.filename);
    }
    capture(e.error);
    noteAMD(e.error,'window');
  }
  function onLoad(e) {
    if (!e.target || e.target.tagName!=='SCRIPT') return;
    const id=fileId(e.target.src);
    if (id && id<=5) s.loaded |= 1 << (id-1);
    if (id===3 && typeof window.requirejs==='function') {
      const r=window.requirejs, previous=r.onError;
      if (typeof previous==='function') r.onError=function(err) {
        noteAMD(err,'hook');
        return previous.apply(this,arguments);
      };
    }
  }
  function rejected(e) { s.rejections++; capture(e.reason); }
  function listen() {
    window.addEventListener('error',onError,true);
    window.addEventListener('unhandledrejection',rejected);
    document.addEventListener('load',onLoad,true);
  }
  function handlers() { return window.webkit && window.webkit.messageHandlers || {}; }
  // The 24 fixed model bits follow MyPage.needModelIdObj, in order.
  const models=('user gameUser userStatusList userCharaList userCardList userDoppelList '+
    'itemList userItemList giftList userGiftList userDailyChallengeList userTotalChallengeList '+
    'userLimitedChallengeList pieceList userPieceList userPieceSetList userDeckList userLive2dList '+
    'userQuestAdventureList titleList userTotalForces userTitleList userPatrolList userGachaKindList').split(' ');
  let seq=0;
  window.__mgTrace17=function(kind,method,url,status,data,input){
    try {
      const parsed=new URL(url,location.href);
      let path=parsed.pathname;
      const home=path==='/magica/api/page/MyPage';
      if (path.startsWith('/magica/api/')) {
        // Only fixed Scene 0 page names. Keep IDs and arbitrary segments redacted.
        path=path.replace(/^\/magica\/api\/page\/Scene0(Top|StorySelectBeforeFilm1|StorySelectAfterFilm1|BattleSelect|SideStorySelect)$/,
          (_,name)=>'/magica/api/page/SceneZero'+name.replace('Film1','FilmOne'));
        path=path.split('/').map(part=>/^[a-zA-Z][a-zA-Z_]{0,39}$/.test(part)?part:(part?'_':'')).join('/');
        if(path.startsWith('/magica/api/friend/user/')) path='/magica/api/friend/user/_';
      } else path=path==='/search/friend_search/_search'?path:'static';
      let requested=0,missing=0;
      if(home){
        let names=parsed.searchParams.get('value');
        if(names===null && input) names=(typeof input==='string'?JSON.parse(input):input).value;
        if(typeof names==='string') names=names.split(',');
        models.forEach((key,i)=>{
          if(Array.isArray(names)&&names.includes(key)){
            requested|=1<<i;
            if(!data||!Object.prototype.hasOwnProperty.call(data,key))missing|=1<<i;
          }
        });
      }
      const code=data && (data.errorCode||data.error);
      const reason=typeof code==='string' && /^[a-z][a-z_]{1,64}$/.test(code)?code:'none';
      const verb=String(method).toUpperCase();
      handlers().mgTrace17.postMessage({seq:++seq,kind,path,
        method:['GET','POST','HEAD','LOCAL'].includes(verb)?verb:'OTHER',
        status:status|0,reason,requested,missing});
    } catch (_) {} // Diagnostics never change transport or popup behavior.
  };
  // Diagnostics never change native scene visibility.
  window.__mgStory18=function(phase,id,count) {
    // Keep errors, quest boundaries, receipts, recovery and home binding.
    // Skip successful per-resource and per-art bridge traffic in normal play.
    if(!diagnostics56){
      if(['voiceShow261','voiceHide261','voiceMap','miniSent','shopSent','models','drawn'].includes(phase))return;
      if(phase==='loaded'&&(!String(id).startsWith('271_')||
         /^271_(?:project531|superior53|noReceiver53|slots496|emotionSlot497|emotionReserve497|rateGainMpAtk44|rateGainMpDef44|duplicate44|wide37|pruned37)$/.test(id)))return;
    }
    const panel=false;
    try {
      handlers().mgTrace17.postMessage({kind:'story',phase,panel,
        asset:/^[0-9][A-Za-z0-9_-]{0,39}$/.test(String(id))?String(id):'',
        count:count|0});
    } catch (_) {}
  };
  // iOS can resume on the slot picker, before the CN page has a menu.
  // base.js assigns this global directly. Never replay a pre-game resume.
  if (!window.__MAGIA_OFFLINE_DOCUMENT__ && !('suspendAwake' in window)) {
    let earlyResumes=0;
    window.suspendAwake=function() {
      if (earlyResumes<4) window.__mgStory18('skip','716_prebootAwake',++earlyResumes);
    };
  }
  function command(c) {
    if (typeof c!=='string') return;
    const id=['20','21','23','30','400'].indexOf(c.split(',',1)[0].replace(/^game:/,''));
    if (id>=0) s.commands |= 1 << id;
    if (c!=='game:400,true' && c!=='game:400,false') return;
    const show=c==='game:400,true';
    if (show) s.show++; else s.hide++;
    s.last=show ? 1 : -1;
    try { handlers().mgWebVisibility15.postMessage(show ? 'show' : 'hide'); } catch (_) {}
  }
  // CN 2.2.1 fallback based on SkillDataPackTable and the native sub tables.
  // Match both fields: e.g. WEAK_WATER and MP_PLUS_BLAST exist on CN.
  const suspect32={
    BUFF:/^ATTACK_(FIRE|WATER|TIMBER|LIGHT|DARK)$/,
    DEBUFF:/^(WEAK_(FIRE|TIMBER|LIGHT|DARK|VOID)|ADD_DAMAGE)$/,
    CONDITION_GOOD:/^(BARRIER|NO_COST_CHARGE|MP_PLUS_DAMAGED|IMITATE_ATTRIBUTE|REFLECT_DEBUFF)$/,
    CONDITION_BAD:/^DAMAGE_UP_BAD_NUM$/,
    IGNORE:/^CONDITION_BAD$/,
    DAMAGE:/^ALLY$/,
    TURN_ALLY:/^BUFF$/,
    TURN_ENEMY:/^DEBUFF$/
  };
  // The 1.8.5 roster uses either H/V or S/B per owner, never both.
  // Keep a complete five-disc pool on CN92, which stops at an unknown
  // disc. Native targeting recovers the axis from the original disc owner.
  function discs66(unit){
    if(!unit||![1033,1042,1133].includes(unit.charId))return unit;
    let result=unit;
    for(let n=1;n<=5;++n){
      const key='discType'+n,value=unit[key];
      if(value!=='RANGE_S'&&value!=='RANGE_B')continue;
      if(result===unit)result={...unit};
      result[key]=value==='RANGE_S'?'RANGE_H':'RANGE_V';
    }
    return result;
  }
  function questEffects32(data,quest,active=false,hits={}){
    if(!Array.isArray(data?.artList)){
      // A disc-only encounter need not carry any skill definitions.
      if(!data||(!Array.isArray(data.playerList)&&!Array.isArray(data.waveList)))return data;
      const out={...data};
      if(Array.isArray(data.playerList))out.playerList=data.playerList.map(discs66);
      if(Array.isArray(data.waveList))out.waveList=data.waveList.map(w=>
        Array.isArray(w?.enemyList)?{...w,enemyList:w.enemyList.map(discs66)}:w);
      return out;
    }
    const arts=new Map(data.artList.filter(Boolean).map(a=>[String(a.artId),a]));
    const dropped=new Set(),out={...data};
    // Remove isolated elemental definitions as well as references. An elemental
    // attack can still be valid for another owner, so defer until all lists.
    const isolated37=new Set(),used37=new Set();
    const trace=(tag,id)=>window.__mgStory18?.(tag==='missing'?'failed':'loaded','271_'+tag,id);
    trace('quest',quest);
    // Android QbUnit::applyBuffPower adds the matching element's attack
    // points to ordinary attack points before scaling. Let Qb do growth,
    // duration, dispel and rounding. Never increase a unit's base attack.
    const players=Array.isArray(data.playerList)?data.playerList.filter(Boolean):[];
    const enemies=Array.isArray(data.waveList)?data.waveList.flatMap(w=>w?.enemyList||[]).filter(Boolean):[];
    const units=players.concat(enemies),mapped=new Map();
    function nativeHit(a){
      if(active!==true||a?.code!=='CONDITION_GOOD'||hits?.[a.artId]!==a.sub||
         !['SELF','ALL','CONNECT'].includes(a.target))return false;
      if(a.rate!==1000&&!(a.rate===32767&&a.sub==='BARRIER'&&[8215,8216,8220,8223].includes(a.artId)&&
         a.effect===1000&&a.target==='SELF'&&a.turn===(a.artId===8223?2:3)))return false;
      const key=a.artId, growth=a.growPoint??0, param=a.param??0;
      if(a.sub==='IMITATE_ATTRIBUTE'){
        if(key===8227)return param===1&&!growth&&a.target==='SELF'&&!(a.turn??0)&&!(a.effect??0);
        return [610220700,610320700,630220700].includes(key)&&
          a.target===(key===610320700?'ALL':'SELF')&&a.turn===(key===630220700?3:1)&&
          growth===0&&(a.effect??0)===0;
      }
      if(a.sub==='NO_COST_CHARGE'){
        // Guaranteed markers only. Permanent 690220900 has no turn field.
        const types={610220900:'SELF',610320900:'ALL',610420900:'CONNECT',620220900:'SELF',
          620320900:'ALL',630220900:'SELF',630320900:'ALL',690220900:'SELF'};
        return a.target===types[key]&&(a.turn??0)===(key===690220900?0:Math.floor(key/10000000)%10)&&
          growth===0&&param===0&&(a.effect??0)===0;
      }
      if(a.sub==='REFLECT_DEBUFF'){
        const charges={630222501:1,630222502:2,630322501:1,9799:3,920130630:3,920130634:3};
        return Number.isInteger(a.effect)&&a.effect===charges[key]&&a.turn===3&&
          a.target===(key===630322501?'ALL':'SELF')&&param===(charges[key]===3?1:0)&&growth===0;
      }
      if(a.sub==='BARRIER'){
        if(param!==1||growth!==0)return false;
        // These are whole enemy pools, not individual attack amounts.
        const pool={8074:[20000000,0],8123:[20000000,0],920130631:[10000000,3],8188:[10000000,3],
          920130485:[5000000,1],9898:[5000000,5],8190:[5000000,3]}[key];
        if(pool)return a.effect===pool[0]&&a.target==='SELF'&&(a.turn??0)===pool[1];
      }else if(a.sub!=='MP_PLUS_DAMAGED'||param!==0||![0,100].includes(growth))return false;
      return Number.isInteger(a.effect)&&a.effect>0&&a.effect<=1000000;
    }
    // CN has separate immunity handlers for every supported ailment. Reuse
    // those handlers for the unlimited, guaranteed offline blanket guard.
    const guards=new Map(),added=[];
    const blanket=[600320800,610420800,630220800,630320800,650220800,650320800,690220800,
      920130215,920130216,920200117,920200118];
    function nativeGuard(a){
      if(active!==true||a?.code!=='IGNORE'||a.sub!=='CONDITION_BAD'||a.rate!==1000||
         !blanket.includes(a.artId)||
         a.genericValue!=='NONE'||a.effect||a.param||!['ALL','SELF','CONNECT'].includes(a.target))return;
      if(guards.has(a.artId))return guards.get(a.artId);
      const types=['POISON','CHARM','STUN','RESTRAINT','BURN','CURSE','FOG','DARKNESS','BLINDNESS','BAN_MAGIA','BAN_SKILL',
        'INVALID_HEAL_HP','INVALID_HEAL_MP'];
      // Reserve a separate block for the Android-only condition. Never
      // broaden a normal IGNORE/DEBUFF into immunity to bad conditions.
      const index=blanket.indexOf(a.artId),bad=1800000100+index;
      const keys=types.map((_,i)=>1800000200+13*index+i);
      if(hits?.[bad]==='GUARD_BAD532'){types.push('DEBUFF');keys.push(bad)}
      if(keys.some(k=>arts.has(String(k))))return;
      types.forEach((sub,i)=>{
        const row={...a,artId:keys[i],sub};
        delete row.genericValue;
        added.push(row);
      });
      isolated37.add(String(a.artId));
      guards.set(a.artId,keys);
      return keys;
    }
    const knownAlign=u=>['FIRE','WATER','TIMBER','LIGHT','DARK','VOID'].includes(u.align);
    const camps=[players,...(Array.isArray(data.waveList)?data.waveList.map(w=>(w?.enemyList||[]).filter(Boolean)):[])];
    function nativeAttack(art,list,skill){
      if(art.code!=='BUFF'||!suspect32.BUFF.test(art.sub)||!Number.isInteger(art.effect))return false;
      const element=art.sub.slice(7);
      let target=art.target,limitedValue;
      if(target==='SELF'){
        const field={memoriaList:'memoriaId',magiaList:'magiaId',doppelList:'doppelId',
          formationJsonObjectList:'formationId'}[list];
        if(!field||skill[field]==null)return false;
        const id=String(skill[field]);
        const owners=units.filter(u=>list==='memoriaList'?
          Array.isArray(u.memoriaList)&&u.memoriaList.some(m=>String(m)===id):String(u[field])===id);
        // A mismatched self bonus (e.g. fire memoria on a Void mirror)
        // has no eligible target. Other effects in the skill still apply.
        if(owners.length&&owners.every(u=>knownAlign(u)&&u.align!==element))return 'noReceiver53';
        // A shared memoria can be worn on both sides. V66 resetParameter
        // gates each recipient separately, so retain the matching owner's
        // buff even when another holder has a different alignment.
        if(!owners.length||owners.some(u=>!knownAlign(u))||
           (active!==true&&owners.some(u=>u.align!==element)))return false;
      }else if(target==='ALL'){
        // QbArtUtility::getAlignmentFromTarget -> QbLogicTarget::getTargetAll.
        target=element;
      }else if(target==='CONNECT'&&list==='connectList'){
        // LIMITED is the native Connect receiver check (e.g. art 9056).
        // Keep CONNECT for a mono team. Never retarget the disc to all allies.
        // Either camp can use the same Connect. A receiver must share
        // the caster's side and wave. Combine eligible IDs across both sides.
        const teams=camps.filter(team=>team.some(u=>u.connectId===skill.connectId));
        if(!teams.length&&players.length)teams.push(players);
        if(!teams.length)return false;
        const matches=teams.flatMap(team=>{
          const casters=team.filter(u=>u.connectId===skill.connectId);
          return team.filter(u=>u.align===element&&(casters.length!==1||u!==casters[0]));
        });
        const roster=teams.flat();
        if(!matches.length&&Number.isSafeInteger(skill.connectId)&&roster.every(knownAlign))return 'noReceiver53';
        if(!roster.every(u=>u.align===element)){
          if(!matches.length||matches.some(u=>!Number.isSafeInteger(u.charId)||u.charId<=0))return false;
          const ids=new Set(matches.map(u=>String(u.charId)));
          if(roster.some(u=>ids.has(String(u.charId))&&u.align!==element))return false;
          target='LIMITED';
          limitedValue=Array.from(ids).join(',');
        }
      }else return false;
      const row={...art,sub:'ATTACK',target};
      if(limitedValue)row.limitedValue=limitedValue;
      mapped.set(String(art.artId),row);
      return true;
    }
    const lists40=['memoriaList','connectList','magiaList','doppelList','formationJsonObjectList','fieldArtList'];
    for(const list of lists40){
      if(!Array.isArray(data[list]))continue;
      out[list]=[];
      for(const skill of data[list]){
        if(!skill)continue;
        const memoria=list==='memoriaList';
        let row=skill;
        // Only skills serviced by the CN active-skill adapter. OTHER is the
        // native inert behavior until the per-cast handler is attached.
        const owns=u=>Array.isArray(u.memoriaList)&&u.memoriaList.includes(skill.memoriaId);
        // Arena opponents use player skills, including the same memoria on
        // both sides. Native binding identifies the camp as well as charId.
        const special=active===true&&memoria&&skill.type==='SKILL'&&Array.isArray(skill.artList)&&
          units.some(owns)&&(!enemies.some(owns)||camps.length===2)&&camps.every(team=>
            team.filter(owns).every(u=>Number.isInteger(u.hp)&&u.hp>0&&u.hp<=1000000&&
              Number.isInteger(u.charId)&&u.charId>0&&team.filter(p=>p.charId===u.charId&&owns(p)).length===1));
        const hpCost=special && [201600,201601,1113113,3902113,1021113,1121113,1216113].includes(skill.memoriaId) &&
          skill.artList.includes(100022215) && skill.artList.every(id=>{
            const a=arts.get(String(id));
            return a&&(a.sub!=='BARRIER'||nativeHit(a));
          }) &&
          !skill.artList.slice(0,skill.artList.indexOf(100022215)).some(id=>arts.get(String(id)).code==='OTHER');
        const enemyTurn=skill.memoriaId===2203113?410322701:410022701;
        const enemyArt=arts.get(String(enemyTurn));
        const extend=special && [197700,197701,2203113].includes(skill.memoriaId) &&
          skill.artList.join(',')==='310322601,'+enemyTurn && enemyArt?.code==='TURN_ENEMY' &&
          enemyArt.sub==='DEBUFF' && !enemyArt.growPoint && enemyArt.effect===1 && enemyArt.target===(skill.memoriaId===2203113?'ALL':'TARGET');
        if(Array.isArray(skill.artList)&&skill.artList.length){
          const keep=skill.artList.flatMap(key=>{
            const guard=list!=='fieldArtList'&&nativeGuard(arts.get(String(key)));
            return guard||[key];
          }).filter(key=>{
            if(added.some(a=>a.artId===key))return true;
            const art=arts.get(String(key));
            if(!art){trace('missing',key);return false}
            if(Object.prototype.hasOwnProperty.call(suspect32,art.code)&&suspect32[art.code].test(art.sub)){
              const attack=nativeAttack(art,list,skill);
              if(attack===true)return true;
              if(attack==='noReceiver53'){
                isolated37.add(String(key));
                trace(attack,key);
                return false;
              }
              const modifier=hits?.[art.artId];
              if(active===true&&modifier?.sub===art.sub&&modifier?.effect===art.effect&&
                 (art.code==='DEBUFF'||art.code==='CONDITION_BAD')&&!art.growPoint){
                // Preserve the bad-condition class through targeting, resistance,
                // dispel and save. Only ordinary weakness uses CN's inert debuff.
                const bad=art.sub==='DAMAGE_UP_BAD_NUM';
                if(bad!==(art.code==='CONDITION_BAD'))return false;
                mapped.set(String(key),bad?{...art,sub:'DEBUFF'}:{...art,sub:'WEAK_WATER',effect:0});
                return true;
              }
              if(nativeHit(art)){
                // CN supplies targeting, growth and lifetime. Its Blast trigger
                // is replaced at construction only for these exact art IDs.
                const projected={...art,sub:'MP_PLUS_BLAST'};
                // Both guaranteed markers use CN's per-unit scalar lookup.
                if(art.sub==='IMITATE_ATTRIBUTE'||art.sub==='NO_COST_CHARGE'){
                  projected.effect=1;
                  projected.growPoint=0;
                }
                trace(art.sub==='IMITATE_ATTRIBUTE'?'superior53':'project531',key);
                mapped.set(String(key),projected);
                return true;
              }
              if((hpCost&&art.artId===100022215&&art.code==='DAMAGE'&&art.sub==='ALLY'&&!art.growPoint&&art.effect===801&&art.target==='SELF')||
                 (extend&&art.artId===310322601&&art.code==='TURN_ALLY'&&art.sub==='BUFF'&&!art.growPoint&&art.target==='ALL'&&art.effect===1)){
                mapped.set(String(key),{artId:art.artId,code:'OTHER',target:'SELF',effect:0});
                return true;
              }
              if(extend&&art.code==='TURN_ENEMY'){isolated37.add(String(key));return false} // paired marker
              if(art.code==='BUFF'||art.sub==='IMITATE_ATTRIBUTE')isolated37.add(String(key));
              trace('isolated',key);
              return false;
            }
            return true;
          });
          // V66 keeps elemental and ordinary attack IDs separate. The native
          // reset applies the ordinary cap before adding matching bonuses.
          // A mandatory command needs at least one valid native behavior.
          // Preserve its animation with the existing inert OTHER behavior.
          if(active===true&&!keep.length&&['connectList','magiaList','doppelList'].includes(list)){
            const marker=skill.artList.find(id=>{
              const a=arts.get(String(id));
              return a?.code==='CONDITION_GOOD'&&a.sub==='IMITATE_ATTRIBUTE'&&
                [610220700,610320700,630220700].includes(a.artId);
            });
            if(marker!=null){
              mapped.set(String(marker),{artId:marker,code:'OTHER',target:'SELF',effect:0});
              keep.push(marker);
              trace('inert37',marker);
            }
          }
          if(!keep.length){
            if(memoria){dropped.add(String(skill.memoriaId));trace('inactive',skill.memoriaId);continue}
            if(list==='fieldArtList'||list==='formationJsonObjectList')continue;
            // Never send a dangling or empty mandatory command to the renderer.
            trace('unresolved',skill.connectId||skill.magiaId||skill.doppelId);
            throw Error('unsupported native command');
          }else if(keep.length!==skill.artList.length||keep.some((key,i)=>key!==skill.artList[i])){
            row={...skill,artList:keep};
            if(list==='fieldArtList'||Object.keys(skill).some(k=>/^artId[1-9][0-9]*$/.test(k))){
              for(const k of Object.keys(row))if(/^artId[1-9][0-9]*$/.test(k))delete row[k];
              keep.forEach((id,i)=>{row['artId'+(i+1)]=id});
            }
          }
        }
        if(Array.isArray(row.artList)){
          for(const key of row.artList)used37.add(String(key));
          if(row.artList.length>10)trace('wide37',row.artList.length);
        }
        // Only fold missing rank/width glyphs when the staged font contains
        // every replacement character. Do not translate skill or save objects.
        if(window.mgGlyphs57){
          for(const field of ['name','description']){
            const text=row[field];
            if(typeof text!=='string')continue;
            const label=text.replace(/[Ⅰ-Ⅻ！-～]/g,c=>window.mgGlyphs57[c]||c);
            if(label!==text)row={...row,[field]:label};
          }
        }
        out[list].push(row);
      }
    }
    // Some encounter banks include unused alternate levels. A raw Android
    // condition without a consumer must not enter the CN behavior factory.
    if(active===true)for(const a of arts.values()){
      if(Object.prototype.hasOwnProperty.call(suspect32,a.code)&&suspect32[a.code].test(a.sub)&&
         !mapped.has(String(a.artId))&&!used37.has(String(a.artId)))
        isolated37.add(String(a.artId));
    }
    if(mapped.size||added.length)out.artList=data.artList.map(a=>mapped.get(String(a?.artId))||a).concat(added);
    if(isolated37.size){
      out.artList=out.artList.filter(a=>!isolated37.has(String(a?.artId))||used37.has(String(a?.artId)));
      trace('pruned37',Array.from(isolated37).filter(id=>!used37.has(id)).length);
    }
    // A CN art definition is keyed by artId. Share definitions, never skill instances.
    const byId44=new Map();
    out.artList=out.artList.filter(a=>{
      if(!Number.isSafeInteger(a?.artId))return true;
      const prev=byId44.get(a.artId);
      if(!prev){byId44.set(a.artId,a);return true}
      const same=Object.keys(prev).length===Object.keys(a).length&&Object.keys(prev).every(k=>prev[k]===a[k]);
      trace(same?'duplicate44':'conflict44',a.artId);
      return !same;
    });
    const defs38=new Map((Array.isArray(out.memoriaList)?out.memoriaList:[]).map(m=>[String(m.memoriaId),m]));
    function owners(units,player=false){
      if(!Array.isArray(units))return units;
      return units.map(raw=>{
        const u=discs66(raw);
        if(!Array.isArray(u?.memoriaList)||!Array.isArray(data.memoriaList))return u;
        const ids=u.memoriaList.filter(id=>!dropped.has(String(id)));
        if(!player)return {...u,memoriaList:ids};
        // QbJsonUtilityUnit constructs a QbArtUnit per reference. Do not
        // create a second active instance for a repeated equipment ID.
        // Android enumerates equipment before intrinsic EMOTION. Repeat
        // that priority for resumed rosters in a different order. Keep
        // passive order, shared definitions and saved loadouts unchanged.
        const seen=new Set(), selected=new Set(), equipped=[], intrinsic=[];
        ids.forEach((id,index)=>{
          const key=String(id),m=defs38.get(key);
          if(!m){trace('missing',id);return}
          if(m.type!=='SKILL'){selected.add(index);return}
          if(!Array.isArray(m.artList)||!m.artList.length){trace('skipSkill38',id);return}
          (m.displayType==='EMOTION'?intrinsic:equipped).push(index);
        });
        for(const index of equipped.concat(intrinsic)){
          const id=ids[index],key=String(id),emotion=defs38.get(key).displayType==='EMOTION';
          if(seen.has(key)){trace('skipSkill38',id);continue}
          if(seen.size>=2){trace(emotion?'emotionReserve497':'overflow496',id);continue}
          seen.add(key);
          selected.add(index);
          if(emotion)trace('emotionSlot497',id);
        }
        const memoriaList=ids.filter((_,index)=>selected.has(index));
        trace('slots496',seen.size);
        return {...u,memoriaList};
      });
    }
    if(data.playerList)out.playerList=owners(data.playerList,true);
    if(Array.isArray(data.waveList))out.waveList=data.waveList.map(w=>
      w?.enemyList?{...w,enemyList:owners(w.enemyList)}:w);
    return out;
  }
  // The web translator never walks the combat model. Localize only the
  // display fields of the final native reply, after the skill projection.
  function battleText61(data,quest){
    try{
      if(typeof window.mgBattleText61==='function')return window.mgBattleText61(data,quest)||data;
    }catch(_){}
    window.__mgStory18?.('failed','271_text61',Number(quest)||0);
    return data;
  }
  async function prepareBattle32(data){
    const packs=handlers().magiaPacks;
    if(!packs?.postMessage)return;
    const requests=new Map();
    function collect(unit,op){
      for(const [bit,key] of [[1,'miniCharId'],[2,'miniMagiaId'],[4,'miniDoppelId']]){
        // 699999 is the invisible cell of a multi-tile enemy. 699900
        // is its empty Magia slot, never the actual boss model. Do not
        // request a fictitious skeleton or rewrite any combat fields.
        if(op==='enemyMini'&&unit?.miniCharId===699999&&key==='miniMagiaId'&&unit[key]===699900)continue;
        const id=String(unit?.[key]);
        if(!/^[1-9][0-9]{5}$/.test(id))continue;
        const request=requests.get(op+id)||{key:'22',op,id,forms:0};
        request.forms|=bit;
        requests.set(op+id,request);
      }
    }
    for(const player of data.playerList||[])collect(player,'playerMini');
    for(const wave of data.waveList||[])for(const enemy of wave?.enemyList||[])collect(enemy,'enemyMini');
    await Promise.all(Array.from(requests.values(),async request=>{
      try{
        if(await packs.postMessage(request))return;
      }catch(_){}
      window.__mgStory18?.('failed',request.op==='enemyMini'?'271_enemy':'271_player_sd',Number(request.id));
    }));
  }
  let battle=null,ending=null,resumed35=false,epoch37=0;
  let roster38=null;
  let resume46=null,receipt46=null,restart483=null;
  function trace46(tag){
    try{window.__mgStory18?.('loaded','271_'+tag,46)}catch(_){}
  }
  // QuestBackground is already mounted for a normal launch. Keep its model
  // reference until the result view consumes the very same committed receipt.
  let page47=null,transition47=null,replay48=false;
  const route48=()=>{
    const route=location.hash.split('?')[0];
    // The original router needs its TU argument. Only normalise the
    // matching live result for the existing receipt/animation guards.
    return battle?.tutorialPreparation&&route==='#/QuestResult/'+battle.tutorialResult68?
      '#/QuestResult':route;
  };
  // Mirrors spectator sessions have no reservation and cannot enter submit32.
  // Keep the native scene on the current history route until the signed build
  // reports a verified finish, a user cancellation, or a mismatch.
  let spectator60=null,committed60=null;
  const format60='60.0.1';
  const history60=()=>/^#\/ArenaHistory(?:\/[^?]*)?$/.test(route48());
  async function pack60(op,id,fields={}){
    const packs=handlers().magiaPacks;
    if(!packs?.postMessage)throw Error('当前客户端没有可用的回放接口。');
    let timeout;
    try{
      const pending=packs.postMessage({key:'60',op,id,...fields});
      if(op==='state'||op==='popped')return await pending;
      return await Promise.race([pending,
        new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('回放接口超时。')),10000)})]);
    }catch(_){throw Error('回放接口没有响应，请重试。')}
    finally{clearTimeout(timeout)}
  }
  window.__mgSaveReplay60=async model=>{
    const game=window.iosGame,proof=committed60,a=model?.userArenaBattleResultList?.[0];
    if(!game?.saveReplay60||!proof||game!==proof.game||spectator60||route48()!=='#/ArenaResult'||
       !battle||proof.epoch!==epoch37||proof.id!==battle.userQuestBattleResultId||
       !mirrorReply59(model,battle)||proof.outcome!==a.arenaBattleStatus||
       model.userQuestBattleResultList[0].questBattleStatus!==proof.status)
      throw Error('本场没有可用的完整回放记录。');
    if(proof.pending)return proof.pending;
    proof.pending=(async()=>{
      const data=await pack60('save',proof.id,{outcome:proof.outcome});
      if(typeof data!=='string'||!data.length)throw Error('战斗记录不完整或与结算不符，未保存。');
      if(committed60!==proof||epoch37!==proof.epoch||window.iosGame!==game)
        throw Error('战斗或存档已切换，未保存。');
      return game.saveReplay60({userQuestBattleResultId:proof.id,replayId:proof.replayId,
        replayVersion:format60,replayData:data});
    })();
    try{return await proof.pending}finally{proof.pending=null}
  };
  function canWatch60(game){
    return window.iosGame===game&&!!game?.loadReplay60&&!!window.__mgQuestWK&&!!cnPost&&history60()&&
      !battle&&!resume46&&!receipt46&&!game.checkPreparation()&&!game.readResult48?.();
  }
  function matchesReplay60(x,payload){
    if(payload?.status!==200||payload.body?.resultCode==='error')return false;
    const b=payload.body,w=b?.webData;
    const units=list=>Array.isArray(list)&&list.length>0&&list.length<=9&&list.every(u=>
      u&&Number.isSafeInteger(u.hp)&&u.hp>0&&Number.isSafeInteger(u.pos)&&u.pos>=1&&u.pos<=9)&&
      new Set(list.map(u=>u.pos)).size===list.length;
    return b?.battleType==='ARENA'&&mirrorReply59(w,x)&&
      w.gameUser.userId===x.userId&&w.gameUser.userQuestBattleResultId===x.userQuestBattleResultId&&
      w.userQuestBattleResultList[0].questBattleStatus==='LOTTERY'&&
      w.userQuestBattleResultList[0].questBattle?.questBattleId===undefined&&
      units(b.playerList)&&Array.isArray(b.waveList)&&b.waveList.length===1&&units(b.waveList[0].enemyList)&&
      ['artList','memoriaList'].every(k=>Array.isArray(b[k])&&b[k].every(v=>v&&typeof v==='object'));
  }
  window.__mgPlayReplay60=async replayId=>{
    const game=window.iosGame;
    if(spectator60||!canWatch60(game))throw Error('请先结束当前战斗，再播放回放。');
    const current=spectator60={game,route:location.hash};
    let pushed=false,opened=false,notified=false;
    try{
      const x=await game.loadReplay60(replayId);
      if(!canWatch60(game)||location.hash!==current.route)return;
      if(x.replayVersion!==format60)throw Error('当前国服引擎不支持这份回放的版本。');
      if(x.replayId!==replayId||!['WIN','LOSE'].includes(x.arenaBattleStatus)||
         !['FREE_RANK','SIMULATE'].includes(x.arenaBattleType)||game.state().gameUser.userId!==x.userId)
        throw Error('回放与当前存档不符。');
      const id=current.id=x.userQuestBattleResultId;
      opened=true;
      const reply=await pack60('open',id,{data:x.replayData,version:x.replayVersion,outcome:x.arenaBattleStatus});
      let frozen;
      try{if(typeof reply==='string')frozen=JSON.parse(reply)}catch(_){}
      if(!matchesReplay60(x,frozen))throw Error('回放数据不完整或与本场记录不符。');
      await prepareBattle32(frozen.body);
      if(location.hash!==current.route||!canWatch60(game))return;
      current.reply=reply;
      handlers().mgTrace17.postMessage({kind:'questSession',id,replay60:true});
      notified=true;
      command('game:400,false');
      const back='/magica/index.html#/ArenaHistory/replay';
      cnPost('game:271,'+JSON.stringify({questId:id,replayId,retireUrl:back,resultUrl:back,questLoop:false,tips:{type:2}}));
      pushed=true;
      // Pausing in the native menu does not end playback.
      for(;;){
        await new Promise(resolve=>setTimeout(resolve,350));
        if(game!==window.iosGame||location.hash!==current.route)return;
        const status=await pack60('state',id);
        if(!current.failed&&(status==='cancel'||status==='done'))return;
        if(current.failed||!['loading','playing'].includes(status))
          throw Error('回放与原战斗不一致，已停止播放。');
      }
    }finally{
      if(pushed)try{
        cnPost('game:272');
        // Keep writes blocked until SceneLayerManager has actually popped
        // the quest and loading layers. No second pop on a delayed frame.
        while(spectator60===current&&window.iosGame===game){
          await new Promise(resolve=>setTimeout(resolve,100));
          const popped=await pack60('popped',current.id);
          if(popped==null||popped)break;
        }
      }catch(_){}
      if(notified)try{handlers().mgTrace17.postMessage({kind:'questSession',id:''})}catch(_){}
      if(opened)try{await pack60('cancel',current.id)}catch(_){}
      if(spectator60===current)spectator60=null;
      if(notified)command('game:400,true');
    }
  };
  function ranked64(kind){
    return kind==='LOCAL_ARENA_RANKING'||kind==='ORIGINAL_ARENA_RANKING';
  }
  function mirrors64(kind){
    return kind==='ARENA'||kind==='ARENA_MISSION'||ranked64(kind);
  }
  function mirrorTicket64(game,row){
    const kind=row?.recoveryKind;
    if(ranked64(kind))return game.rank64?.(row)===true;
    if(kind==='ARENA_MISSION')return game.mission64?.(row)===true;
    return kind==='ARENA'&&game.arena59?.(row)===true;
  }
  function resultRoute50(kind,quest){
    if(ranked64(kind))return '#/EventArenaRankingResult';
    if(kind==='ARENA_MISSION')return '#/EventArenaMissionResult';
    if(kind==='ARENA')return '#/ArenaResult';
    if(kind==='GROUP_BATTLE_EVENT')return '#/RegularEventGroupBattleTop/'+quest;
    if(kind==='EXTERMINATION_EVENT')return '#/RegularEventExterminationBattleSelect/'+quest;
    if(kind==='REG_ACC')return '#/RegularEventAccomplishTop/'+quest;
    if(kind==='RAID')return '#/EventRaidTop';
    if(kind==='SECONDPARTLAST')return '#/SecondPartLastRouter/'+(quest===1033044?'forceLoseBattle/':'battleWin/')+quest;
    if(kind==='PUELLA_RAID'&&(/^(519810|521710)[1-4]$/).test(String(quest))){
      const route=quest>=5217101?'EventWalpurgisRaid':'PuellaHistoriaGroupRaid';
      return '#/'+route+'QuestResult'+(quest%10===4?'MainBoss':'SubBoss');
    }
    return '#/QuestResult';
  }
  function eventRoute50(saved){
    return !!saved?.kind&&route48()===resultRoute50(saved.kind,saved.quest);
  }
  // FormationQuest falls back to QuestResult for some MAIN and PUELLA
  // stages. Use the same reservation that will validate the launch URL.
  window.__mgFormation70=(row,urls)=>{
    const quest=row?.questBattleId;
    if(!urls||!row?.id||!(quest===1033044||quest>=1033051&&quest<=1033055||
        /^(519810|521710)[1-4]$/.test(String(quest))))return;
    const p=window.iosGame.checkPreparation();
    if(!p||p.userQuestBattleResultId!==row.id||p.questBattleId!==quest||
        !['SECONDPARTLAST','PUELLA_RAID'].includes(p.page50))return;
    urls.resultUrl='/magica/index.html'+resultRoute50(p.page50,quest);
  };
  // The event pages consume their own model directly on fetch, before
  // endQuest. Keep it available across the router's hashchange event.
  window.__mgEventResult50=app=>{
    const saved=receipt46;
    if(!eventRoute50(saved)||!app||!matches48(app.questNativeResponse?.userQuestBattleResultList?.[0],saved))return;
    if(!replay48&&(battle?.userQuestBattleResultId!==saved.id||saved.epoch!==epoch37))return;
    transition47={saved,app};
    app.questNativeResponse=model493(saved,app);
  };
  function matches48(row,saved){
    if(mirrors64(saved.kind)&&row)
      return row.id===saved.id&&row.battleType===(saved.kind==='ARENA_MISSION'?'ARENA_EVENT':'ARENA')&&
        row.questBattleId===undefined;
    return (!row?.id||row.id===saved.id)&&(!row?.questBattleId||row.questBattleId===saved.quest);
  }
  function mirrorPage59(row){
    if(ranked64(row.recoveryKind))return '#/EventArenaRankingTop';
    if(row.recoveryKind==='ARENA_MISSION')return '#/EventArenaMissionTop';
    return row.arenaBattleType==='SIMULATE'?'#/ArenaSimulate':'#/ArenaFreeRank';
  }
  // Mirrors has no numbered quest. Bind both halves of its native reply to
  // the exact match, including the selected opponent and replay identity.
  function mirrorReply59(web,row){
    const q=web?.userQuestBattleResultList?.[0],a=web?.userArenaBattleResultList?.[0];
    const mission=row.recoveryKind==='ARENA_MISSION';
    if(mission){
      const rows=web?.userEventArenaMissionBattleResultList,e=rows?.[0];
      if(rows?.length!==1||e?.userQuestBattleResultId!==row.userQuestBattleResultId||
         e.eventId!==1006||e.stageId!==row.stageId||e.userId!==q?.userId)return false;
    }
    return web?.userQuestBattleResultList?.length===1&&web.userArenaBattleResultList?.length===1&&
      q?.id===row.userQuestBattleResultId&&q.battleType===(mission?'ARENA_EVENT':'ARENA')&&q.questBattleId===undefined&&
      q.replayId===row.replayId&&q.deckType===(mission?22:21)&&a?.userQuestBattleResultId===q.id&&
      a.userId===q.userId&&q.userId===web.gameUser?.userId&&a.replayId===row.replayId&&
      a.arenaBattleType===row.arenaBattleType&&a.opponentUserId===row.opponentUserId;
  }
  // CN sends getExternInfo() after opening the result URL, including an
  // empty string for ordinary and resumed battles. It is a notification,
  // separate from questRetire. The reservation already owns the exit URL.
  if(typeof window.getRetireUrlByBattle==='undefined'){
    window.getRetireUrlByBattle=function(info){
      const saved=receipt46,t=transition47;
      if(!saved||!t||t.saved!==saved||t.extern521||saved.epoch!==epoch37||
         battle?.userQuestBattleResultId!==saved.id)return;
      t.extern521=true;
      trace46(typeof info==='string'&&info.length?'externPresent521':'externEmpty521');
    };
  }
  window.__mgBackground47=app=>{
    if(route48()!=='#/QuestBackground')return;
    page47=app;
    if(receipt46&&battle&&receipt46.epoch===epoch37)deliver47(receipt46);
  };
  // Keep CN's item, purchase and webData callbacks. Avoid dereferencing a
  // missing array and reject results from another native scene.
  window.__mgCallback48=b=>{
    // Qb echoes the response as JS. A receipt notice is never a page model,
    // even if delivered twice, after scene pop, or during the next quest.
    if(b?.mgReceipt491!==undefined){
      if(receipt46 && b.mgReceipt491===receipt46.epoch && b.quest===receipt46.quest &&
         receipt46.epoch===epoch37 && battle?.userQuestBattleResultId===receipt46.id){
        const t=transition47;
        if(t?.saved===receipt46 && !t.ack492 && receipt46.status==='SUCCESSFUL'){
          t.ack492=true;
          t.until492=Date.now()+100;
        }
        trace46('callback491');
      }
      return false;
    }
    if(spectator60)return false;
    if(!battle&&!receipt46)return true;
    if(b==='purchasePopup')return true;
    if(!b||typeof b!=='object')return false;
    const rows=b.webData?.userQuestBattleResultList??b.userQuestBattleResultList;
    if(rows===undefined)return !receipt46||Array.isArray(b.userItemList);
    if(!Array.isArray(rows)||!rows[0])return false;
    if(mirrors64(battle?.recoveryKind)&&b.webData&&!mirrorReply59(b.webData,battle))return false;
    return matches48(rows[0],receipt46||{id:battle.userQuestBattleResultId,quest:battle.questBattleId,kind:battle.recoveryKind})&&
      !(receipt46&&b.webData);
  };
  // WebKit's opaque Script error immediately after the Qb echo can race
  // the result route. Keep the error event logged, defer only its reload UI.
  window.__mgWaitResult492=(args,report)=>{
    const [message,source,line,col,error]=args;
    const t=transition47;
    if(!t?.ack492 || t.wait492 || Date.now()>t.until492 || t.saved!==receipt46 ||
       !battle || t.saved.epoch!==epoch37 || t.saved.id!==battle.userQuestBattleResultId ||
       !['#/QuestBackground','#/QuestResult'].includes(route48()) ||
       !/^Script error[.]?$/i.test(message) || source || line || col || error!=null)return false;
    t.wait492=true;
    trace46('wait492');
    t.timer492=setTimeout(()=>{
      if(t!==transition47 || epoch37!==t.saved.epoch || receipt46!==t.saved)return;
      trace46('timeout492');
      report.apply(window,args);
    },5000);
    return true;
  };
  // Keep the same committed model from background to fetch and view.
  // A partial or altered response can never become the new source of truth.
  function model493(saved,app){
    const t=transition47;
    if(t?.saved===saved && t.model && app.questNativeResponse===t.model){
      try{if(JSON.stringify(t.model)===saved.body)return t.model}catch(_){}
    }
    const model=JSON.parse(saved.body);
    if(t?.saved===saved)t.model=model;
    return model;
  }
  function deliver47(saved){
    // A late WK injection may have missed QuestBackground.init.
    if(!page47&&['#/QuestBackground','#/QuestResult'].includes(route48())){
      try{page47=window.require('backboneCommon')}catch(_){}
    }
    const app=page47;
    if(!app||saved.epoch!==epoch37)return;
    if(transition47?.saved===saved){transition47.app=app;app.questNativeResponse=model493(saved,app);return}
    const previous=app.questNativeResponse?.userQuestBattleResultList?.[0];
    if(!matches48(previous,saved)){trace46('foreign47');return}
    const body=JSON.parse(saved.body),r=body.userQuestBattleResultList[0];
    if((!mirrors64(saved.kind)&&!r.questBattle)||!['SUCCESSFUL','FAILED'].includes(r.questBattleStatus))return;
    app.questNativeResponse=body;
    trace46('handoff47');
    transition47={saved,app,model:body};
  }
  window.__mgBeforeView47=app=>{
    const t=transition47;
    if(!t||t.app!==app)return;
    const existing=app.questNativeResponse?.userQuestBattleResultList?.[0];
    if(!matches48(existing,t.saved))return;
    app.questNativeResponse=model493(t.saved,app);
    trace46('viewModel47');
  };
  window.__mgShown47=model=>{
    const t=transition47;
    const row=model?.userQuestBattleResultList?.[0];
    const saved=t?.saved||receipt46;
    if(!saved||row?.id!==saved.id||row.questBattleId!==saved.quest)return;
    if(ending&&battle?.userQuestBattleResultId===saved.id){
      ending.shown482=true;
      if(saved.status==='FAILED'){
        try{handlers().mgTrace17.postMessage({kind:'questShown62',id:saved.id})}catch(_){}
      }
    }
    receipt46=null;
    window.iosGame.ackResult48?.(saved.id).catch(()=>trace46('ackFailed48'));
    if(t?.wait492){clearTimeout(t.timer492);trace46('confirmed492')}
    trace46('shown47');
    transition47=null;
  };
  // Never let a cancelled animation from a previous view pop the next
  // native scene. A cold receipt has no scene and uses navigation only.
  window.__mgArenaExit62=model=>{
    if(spectator60)return false;
    if(!battle)return replay48&&['#/ArenaResult','#/EventArenaRankingResult','#/EventArenaMissionResult'].includes(route48());
    return mirrors64(battle.recoveryKind)&&route48()===resultRoute50(battle.recoveryKind)&&ending?.shown482===true&&
      model?.userQuestBattleResultList?.[0]?.id===battle.userQuestBattleResultId;
  };
  // Both a defeat and menu retirement have a FAILED receipt. Only the
  // latter removes QuestBattle itself without opening QuestResult.
  let retiring481=null;
  function retirementPage59(){
    return ['#/QuestBackground','#/MyPage'].includes(route48())||
      (battle?.tutorialPreparation&&route48()==='#/TopPage')||
      (mirrors64(battle?.recoveryKind)&&route48()===mirrorPage59(battle));
  }
  window.__mgRetired481=async(id,epoch)=>{
    const saved=receipt46;
    if(!saved||saved.id!==id||saved.epoch!==epoch||epoch!==epoch37||
       saved.status!=='FAILED'||retiring481||!ending||battle?.userQuestBattleResultId!==id||
       !retirementPage59())return false;
    retiring481=saved;
    try{
      await window.iosGame.ackResult48(id);
      await window.iosGame.flush();
      if(receipt46!==saved||epoch37!==epoch||!battle||!retirementPage59())return false;
      const destination=mirrors64(saved.kind)?mirrorPage59(battle):battle.tutorialPreparation?'#/TopPage':'#/MyPage';
      transition47=null;
      receipt46=null;
      closeSession481();
      trace46('retired481');
      command('game:400,true');
      if(destination==='#/MyPage'||route48()!==destination)location.replace(destination);
      return true;
    }catch(_){
      trace46('retireSaveFailed481');
      window.iosGame.notice?.('退出保存失败，请保留当前页面');
      return false;
    }finally{retiring481=null}
  };
  function keep46(current,result){
    const body=result?.body,rows=body?.userQuestBattleResultList;
    if(current!==battle||result?.status!==200||body?.resultCode!=='success'||
       !Array.isArray(rows)||rows.length!==1||rows[0]?.id!==current.userQuestBattleResultId||
       rows[0].questBattleId!==current.questBattleId)return;
    // Capture the committed, complete reply, never the raw score sent by Qb.
    const kind=current.recoveryKind||current.page50;
    if(mirrors64(kind)&&!mirrorReply59(body,current))return;
    receipt46={id:rows[0].id,quest:current.questBattleId,kind:kind==='ACCOMPLISH'?undefined:kind,epoch:epoch37,status:rows[0].questBattleStatus,body:JSON.stringify(body),resumed:resumed35};
    if(kind==='ARENA')committed60={game:window.iosGame,id:receipt46.id,epoch:epoch37,replayId:current.replayId,
      status:receipt46.status,outcome:body.userArenaBattleResultList[0].arenaBattleStatus};
    trace46('receipt46');
    if(receipt46.status==='FAILED'){
      try{handlers().mgTrace17.postMessage({kind:'questExitCheck481',id:receipt46.id,epoch:epoch37})}
      catch(_){trace46('exitCheckFailed481')}
    }
    try{deliver47(receipt46)}catch(_){trace46('handoffFailed47')}
    return receipt46;
  }
  window.__mgBindResult46=app=>{
    const saved=receipt46;
    if(!saved||!app)return;
    const row=app.questNativeResponse?.userQuestBattleResultList?.[0];
    if(!matches48(row,saved)){
      if(route48()!=='#/QuestResult')receipt46=null;
      trace46('foreign48');return;
    }
    if(transition47?.saved===saved)transition47.app=app;
    else if(route48()==='#/QuestResult')transition47={saved,app};
    const body=model493(saved,app),r=body.userQuestBattleResultList[0];
    app.questNativeResponse=body;
    // A warm pageModelGet reuses cached collections. Compact Qb replies do
    // not run QuestBackground's item handler. Update only its display cache,
    // never dispatch a second settlement or share rows with the saved reply.
    const t=transition47;
    if(t?.saved===saved && t.compact && !t.items493 && Array.isArray(body.userItemList) &&
       body.userItemList.length){
      t.items493=true;
      try{
        app.responseSetStorage({userItemList:JSON.parse(JSON.stringify(body.userItemList))});
        trace46('items493');
      }catch(_){
        t.refreshItems493=true;
        trace46('itemsFailed493');
      }
    }
    trace46(row?.id===saved.id && row?.questBattleId===saved.quest ? 'bound491' : 'restore46');
    if(saved.resumed&&r.questBattle&&(!app.questBattleModel||app.questBattleModel.questBattle?.questBattleId!==r.questBattleId)){
      // The original team-selection screen did not run in this process.
      // Do not enable auto-repeat without the previous deck request.
      app.questBattleModel={...r.questBattle,questBattle:r.questBattle,cleared:false};
    }
    if(route48()!=='#/QuestResult')receipt46=null;
    return t?.saved===saved && t.refreshItems493===true;
  };
  let offering48=false;
  window.__mgOfferResult48=()=>{
    const game=window.iosGame;
    if(battle||resume46||route48()!=='#/MyPage'||!game?.readResult48)return false;
    if(offering48)return true;
    let saved;
    try{saved=game.readResult48()}catch(_){trace46('invalidReceipt48')}
    if(!saved)return false;
    offering48=true;
    let attempts=0;
    const show=()=>{
      if(++attempts>75){offering48=false;trace46('popupTimeout48');return}
      if(route48()!=='#/MyPage'||battle||resume46){offering48=false;return}
      let app;
      try{app=window.require('backboneCommon')}catch(_){}
      if(!app?.PopupClass||app.g_popup_instance||!document.getElementById('popupTemp')||
         !document.getElementById('popupArea')||!document.getElementById('popupCurtain')){
        setTimeout(show,200);return;
      }
      let deciding=false;
      const popup=new app.PopupClass({
        popupId:'offlineResult48',popupType:'typeC',title:'战斗已结算',
        content:'上次战斗的结果已保存。是否查看结算画面？',
        decideBtnText:'查看结果',closeBtnText:'留在主页',
        decideBtnEvent:event=>{
          event?.preventDefault();
          if(deciding||app.isScrolled()||app.g_popup_instance!==popup)return;
          deciding=true;popup.remove();offering48=false;
          if(route48()!=='#/MyPage'||battle||resume46)return;
          let current;
          try{current=game.readResult48()}catch(_){trace46('invalidReceipt48');return}
          if(!current||current.id!==saved.id||current.quest!==saved.quest)return;
          transition47=null;
          replay48=true;receipt46=current;
          app.questNativeResponse=null;
          location.hash=resultRoute50(current.kind,current.quest);
        }
      },null,null,()=>{
        if(deciding)return;
        offering48=false;
        game.ackResult48(saved.id).catch(()=>trace46('ackFailed48'));
      });
    };
    show();return true;
  };
  function home46(){
    command('game:400,true');
    location.replace('#/MyPage');
  }
  window.__mgResultHome46=async()=>{
    const current=battle,epoch=epoch37;
    try{await window.iosGame.flush()}catch(_){trace46('flushError46');window.iosGame.notice?.('存档写入失败，请保留当前页面');return}
    if(epoch!==epoch37||current!==battle)return;
    if(current)nativeQuest32('game:272');
    if(current?.tutorialPreparation){
      command('game:400,true');
      location.replace('#/TopPage');
      return;
    }
    home46();
  };
  function resultBody38(body,current,metrics,mirror){
    let report=JSON.parse(body);
    const id=current.userQuestBattleResultId;
    // Some CN sends wrap the complete native receipt in one JSON value.
    // Never interpret a scalar outcome, a foreign ID or a partial score as a win.
    for(let depth=0;depth<2&&report&&typeof report==='object'&&!Array.isArray(report);depth++){
      const keys=Object.keys(report);
      if(keys.length!==1||keys[0]==='userQuestBattleResultId')break;
      let inner=report[keys[0]];
      if(typeof inner==='string'&&inner.trimStart().startsWith('{'))inner=JSON.parse(inner);
      if(!inner||typeof inner!=='object'||Array.isArray(inner))break;
      report=inner;body=JSON.stringify(report);
      window.__mgStory18?.('loaded','271_envelope40',Object.keys(report).length);
    }
    if(!report||Array.isArray(report)||typeof report!=='object')throw Error('invalid result');
    const explicit=report.userQuestBattleResultId===id;
    // Do not redirect another battle's explicit ID or infer a win.
    if(!explicit&&report.userQuestBattleResultId!=null&&report.userQuestBattleResultId!=='')throw Error('foreign result');
    // Read the CN aggregate before the offline service can default an
    // absent field to zero. Never edit or add fields to the receipt for this.
    if(metrics&&Number.isInteger(report.skillNum)&&report.skillNum>=0&&report.skillNum<=0x7fffffff)
      metrics.skills=report.skillNum;
    const rows=report.playerList;
    const same=roster38&&roster38.epoch===epoch37&&roster38.id===id;
    if(explicit&&(!same||!Array.isArray(rows)))return body;
    const bound=same&&['SUCCESSFUL','FAILED'].includes(report.result)&&Array.isArray(report.waveList)&&
      Array.isArray(rows)&&rows.length>0&&rows.length===roster38.players.length&&
      new Set(rows.map(r=>r?.pos)).size===rows.length&&
      rows.every(r=>Number.isInteger(r?.pos)&&Number.isInteger(r.cardId)&&
        roster38.players.some(p=>p.pos===r.pos&&p.cardId===r.cardId&&p.hp===r.hp));
    if(!explicit&&!bound)throw Error('unbound result');
    // CN92 serializes FAILED without Android's failedType. finishType is
    // the finishing attack, not a reason. Only classify the current full
    // roster: a menu exit can leave survivors, a wipe cannot. Keep explicit
    // reasons, scores and the original service's settlement checks intact.
    // Mirrors compares the original envelope when a result is replayed.
    if(!mirror&&bound&&report.result==='FAILED'&&!('failedType' in report)&&
       rows.every(r=>Number.isSafeInteger(r.hpRemain)&&r.hpRemain>=0&&r.hpRemain<=r.hp)){
      report.failedType=rows.some(r=>r.hpRemain>0)?'RETIRE':'GAMEOVER';
      window.__mgStory18?.('loaded','271_failed7118_'+report.failedType,rows.length);
    }
    // These two immutable coefficients come from the original quest snapshot.
    // Native receipts can omit or round them. Never replace a combat outcome.
    for(const row of rows){
      const unit=roster38.players.find(p=>p.pos===row?.pos&&p.cardId===row.cardId&&p.hp===row.hp);
      if(!unit)continue;
      for(const key of ['rateGainMpAtk','rateGainMpDef']){
        if(row[key]===unit[key])continue;
        if(unit[key]===undefined&&![0,1,null].includes(row[key]))continue;
        if(unit[key]!==undefined&&!Number.isFinite(unit[key]))continue;
        window.__mgStory18?.('loaded','271_'+key+'44',row.pos);
        if(unit[key]===undefined)delete row[key];else row[key]=unit[key];
      }
    }
    return JSON.stringify({...report,userQuestBattleResultId:id});
  }
  // Keep an identical result retry on the same session until native scene pop.
  function submit32(path,body,current,metrics){
    if(ending){
      if(ending.body!==body)throw Error('conflicting quest result');
      return ending.promise;
    }
    const pending={body};
    ending=pending;
    pending.promise=Promise.resolve().then(async()=>{
      if(ending!==pending||battle!==current)throw Error('quest closed');
      const result=await window.iosGame.questAPI(path,body,current);
      const saved=keep46(current,result);
      // A duplicate request shares the original promise. No count for
      // rejected, foreign or uncommitted results, or for an absent counter.
      if(saved&&metrics?.skills!==undefined){
        try{window.__mgStory18?.('loaded','271_skillNum56',metrics.skills)}catch(_){}
      }
      window.__mgStory18?.(result.status===200&&result.body?.resultCode==='success'?'loaded':'failed',
        '271_result38_'+String(result.body?.errorCode||'reply').replace(/[^a-zA-Z0-9_]/g,'').slice(0,48),result.status);
      if(result.status!==200||result.body?.resultCode!=='success'){
        if(ending===pending)ending=null;
      }
      // QbSceneJsonSendServer checks resultCode then evaluates
      // nativeCallback(<response>). Keep the committed data in this web view.
      // Bind the item delta before QuestResult queries its local cache.
      // Preserve defeat/retirement, unbound responses and error contracts.
      if(saved?.status==='SUCCESSFUL' && !saved.kind && saved===receipt46 && transition47?.saved===saved &&
         Number.isSafeInteger(saved.quest) && Number.isSafeInteger(saved.epoch)){
        transition47.compact=true;
        trace46('compact491');
        return JSON.stringify({...result,body:{resultCode:'success',mgReceipt491:saved.epoch,quest:saved.quest}});
      }
      return JSON.stringify(result);
    }).catch(e=>{if(ending===pending)ending=null;throw e});
    return pending.promise;
  }
  let opening59=null;
  window.__mgBattleAPI=async function(path,body,active=false,hits={}){
    if(spectator60){
      const p=spectator60;
      if(path==='/magica/api/quest/native/get'&&p.reply&&p.game===window.iosGame&&
         location.hash===p.route&&JSON.parse(body)?.userQuestBattleResultId===p.id)return p.reply;
      p.failed=true;
      throw Error('read-only replay');
    }
    const row=battle;
    const event70=row?.preparationOnly&&(row.recoveryKind==='GROUP_BATTLE_EVENT'||row.eventKind50==='EXTERMINATION_EVENT');
    if(path!=='/magica/api/quest/native/get'||
       (!row?.tutorialPreparation&&(!(mirrors64(row?.recoveryKind)||event70)||!row.preparationOnly)))
      return battleRequest59(path,body,active,hits);
    // One native scene owns the initial BP or attempt charge. A concurrent read must
    // await the same preparation, never close the scene as a stale request.
    if(JSON.parse(body)?.userQuestBattleResultId!==row.userQuestBattleResultId)
      throw Error(mirrors64(row.recoveryKind)?'foreign arena request':'foreign battle request');
    if(opening59?.row===row)return opening59.reply;
    const pending=opening59={row,reply:battleRequest59(path,body,active,hits)};
    try{return await pending.reply}
    finally{
      if(opening59===pending)opening59=null;
      // Success replaces row with the paid reservation. If the first load
      // failed, restore the web view and let MyPage inspect the actual save.
      if(battle===row&&row.tutorialPreparation){
        // A failed read keeps the exact CREATED/LOTTERY snapshot. Let the
        // tutorial router rebuild its UI; MyPage cannot resume a guided quest.
        nativeQuest32('game:272');
        command('game:400,true');
        window.iosGame.notice?.('教学战载入失败，已保留进度。');
        location.replace('#/TopPage');
      }else if(battle===row){
        trace46(event70?'eventReadFailed70':'mirrorReadFailed59');
        nativeQuest32('game:272');
        home46();
        window.iosGame.notice?.((event70?'活动':'镜界')+'战斗载入失败，请在首页核对出击记录。');
      }
    }
  };
  async function battleRequest59(path,body,active,hits){
    const current=battle,epoch=epoch37;
    if(!current)throw Error('no active quest');
    const mirror=mirrors64(current.recoveryKind);
    if(path==='/magica/api/quest/native/result/send'){
      if(mirror&&current.preparationOnly)throw Error('mirror not started');
      let bound;
      const metrics={};
      try{bound=resultBody38(body,current,metrics,mirror)}catch(e){
        window.__mgStory18?.('failed','271_unbound38',0);throw e;
      }
      return submit32(path,bound,current,metrics);
    }
    if(ending)throw Error('quest ending');
    const getting=path.endsWith('/native/get');
    let ready=false;
    try{
      let result;
      if(getting&&restart483?.battle===current){
        const id=JSON.parse(body).userQuestBattleResultId;
        if(id!==current.userQuestBattleResultId)throw Error('restart id mismatch');
        result=restart483.reply;
        restart483=null;
      }else result=await window.iosGame.questAPI(path,body,current);
      if(getting&&result.status!==200)window.__mgStory18?.('failed','271_get483',result.status);
      if(getting&&epoch!==epoch37)throw Error('quest closed');
      if(getting&&result.status===200&&result.body&&result.body.resultCode!=='error'){
        const payload=battleText61(questEffects32(result.body,current.questBattleId,active,hits),current.questBattleId);
        await prepareBattle32(payload);
        if(epoch!==epoch37||battle!==current)throw Error('quest closed');
        const reply=JSON.stringify({...result,body:payload});
        const id=current.userQuestBattleResultId;
        if(mirror){
          const game=window.iosGame,next=game.checkPreparation(),web=payload.webData;
          if(!mirrorTicket64(game,next)||next.preparationOnly||next.userQuestBattleResultId!==id||
             next.recoveryKind!==current.recoveryKind||next.eventId!==current.eventId||next.stageId!==current.stageId||
             next.replayId!==current.replayId||next.arenaBattleType!==current.arenaBattleType||
             next.opponentUserId!==current.opponentUserId||payload.battleType!==(next.recoveryKind==='ARENA_MISSION'?'ARENA_EVENT':'ARENA')||
             !mirrorReply59(web,next)||web.gameUser.userQuestBattleResultId!==id||
             web.userQuestBattleResultList[0].questBattleStatus!=='LOTTERY'||
             !payload.playerList?.length||!payload.waveList?.[0]?.enemyList?.length)
            throw Error('mirror native reservation mismatch');
          battle=Object.freeze({...next});
          trace46(next.arenaBattleType==='SIMULATE'?'practice59':
            next.recoveryKind==='ARENA_MISSION'?'mission64':ranked64(next.recoveryKind)?'ranking64':'mirror59');
        }else if(current.tutorialPreparation){
          const game=window.iosGame,next=game.checkPreparation();
          const rows=payload.webData?.userQuestBattleResultList,r=rows?.[0];
          if(!game.tutorial68(next)||next.preparationOnly||next.userQuestBattleResultId!==id||
             next.questBattleId!==current.questBattleId||next.tutorialResult68!==current.tutorialResult68||
             payload.battleType!=='TUTORIAL'||payload.webData?.gameUser?.userQuestBattleResultId!==id||
             rows?.length!==1||r?.id!==id||r.questBattleId!==current.questBattleId||
             r.battleType!=='TUTORIAL'||r.questBattleStatus!=='LOTTERY'||!payload.playerList?.length||
             !payload.waveList?.[0]?.enemyList?.length)throw Error('tutorial native reservation mismatch');
          battle=Object.freeze({...next});
        }else if(current.recoveryKind||current.eventKind50){
          // First native/get commits the charge. Re-bind to the committed
          // revision, never assume a fixed epoch for a heart attempt.
          const game=window.iosGame,next=game.checkPreparation(),kind=current.recoveryKind||current.eventKind50;
          const rows=payload.webData?.userQuestBattleResultList,r=rows?.[0];
          if(!game.special50(next)||next.preparationOnly||next.recoveryKind!==kind||
             next.userQuestBattleResultId!==id||next.questBattleId!==current.questBattleId||
             next.recoveryEpoch<current.recoveryEpoch||(current.preparationOnly&&next.recoveryEpoch===current.recoveryEpoch)||
             payload.webData?.gameUser?.userQuestBattleResultId!==id||rows?.length!==1||
             r?.id!==id||r.questBattleId!==current.questBattleId||r.questBattleStatus!=='LOTTERY'||
             r.battleType!==payload.battleType||
             payload.battleType!==(kind==='GROUP_BATTLE_EVENT'&&!next.attemptCharged?'SIMULATE_GROUP_BATTLE_EVENT':kind))
            throw Error('event native reservation mismatch');
          battle=Object.freeze({...next});
        }
        roster38=payload.webData?.gameUser?.userQuestBattleResultId===id&&
          (mirror||payload.webData?.userQuestBattleResultList?.some(r=>r.id===id&&r.questBattle?.questBattleId===current.questBattleId))&&
          Array.isArray(payload.playerList)?{id,epoch,players:result.body.playerList.map(({pos,cardId,hp,rateGainMpAtk,rateGainMpDef})=>({pos,cardId,hp,rateGainMpAtk,rateGainMpDef}))}:null;
        ready=true;
        return reply;
      }
      return JSON.stringify(result);
    }catch(error){
      if(getting)window.__mgStory18?.('failed','271_read483',current.questBattleId);
      throw error;
    }finally{
      if(getting&&epoch===epoch37&&!ready&&resumed35&&current===battle)nativeQuest32('game:272');
    }
  }
  // jsonMode 0 skips native/get. Rebuild its bindings and result roster
  // from the paid reservation before sending Qb its load command.
  async function checkpoint532(game,req,row,restored){
    const packs=handlers().magiaPacks;
    if(!packs?.postMessage||battle||row.preparationOnly)return null;
    const message={key:'532',id:req.id,quest:req.quest};
    try{
      const hits=await packs.postMessage({...message,op:'probe'});
      if(!hits||typeof hits!=='object')return null;
      let reply=restored?.reply;
      if(!reply&&row.canResumeNative===true&&game.special50?.(row))
        reply=await game.questAPI('/magica/api/quest/native/get',JSON.stringify({userQuestBattleResultId:req.id}),row);
      const body=reply?.body,web=body?.webData,rows=web?.userQuestBattleResultList,r=rows?.[0];
      if(reply?.status!==200||!body||body.resultCode==='error'||web?.gameUser?.userQuestBattleResultId!==req.id||
         rows?.length!==1||r?.id!==req.id||r.questBattleStatus!=='LOTTERY'||
         (r.questBattleId??r.questBattle?.questBattleId)!==req.quest||!body.playerList?.length)return null;
      if(!restored)req.paidReply532=reply;
      const payload=battleText61(questEffects32(body,req.quest,true,hits),req.quest);
      await prepareBattle32(payload);
      if(resume46!==req||battle||route48()!=='#/QuestBackground')return null;
      const players=body.playerList.map(({pos,cardId,hp,rateGainMpAtk,rateGainMpDef})=>({pos,cardId,hp,rateGainMpAtk,rateGainMpDef}));
      const response=JSON.stringify({status:200,body:payload});
      if(await packs.postMessage({...message,op:'arm',response})!==1)return null;
      req.armed532=true;
      return players;
    }catch(_){return null}
  }
  function nativeQuest32(c,checkpoint=null){
    if(spectator60)return typeof c==='string'&&(c==='game:272'||c.startsWith('game:271,'));
    // The read-only result view did not push a native quest scene.
    if(c==='game:272'&&!battle)return true;
    if(c==='game:272'&&battle&&cnPost){
      cnPost(c);
      trace46('pop62');
      closeSession481();
      return true;
    }
    if(!window.__mgQuestWK||!cnPost||typeof c!=='string'||!c.startsWith('game:271,')||c.length>16384)return false;
    let sent=false;
    try{
      const req=JSON.parse(c.slice(9)),game=window.iosGame;
      if(!game?.questAPI||!req?.questId)return false;
      const row=game.checkPreparation();
      if(!row||row.userQuestBattleResultId!==req.questId||!ordinaryRoute481(req,row)||
         !nativeTicket50(game,row))return false;
      if(typeof req.questId!=='string'||!req.questId||req.questId.length>180)return false;
      if(battle){
        if(battle.userQuestBattleResultId===req.questId)return battle.recoveryEpoch===row.recoveryEpoch;
        // CN autoQuest starts the next reservation directly, unlike manual
        // retry which calls endQuest. Keep CN in control of the scene stack.
        if(!req.questLoop||!ending?.shown482||route48()!=='#/QuestResult')return false;
        closeSession481();
      }
      // A page-supplied command must never select a different native save.
      delete req.jsonMode;
      if(checkpoint)req.jsonMode=0;
      // Only free and practice matches record a replay. The other Mirrors
      // ledgers use the CN menu without recording actions or random draws.
      handlers().mgTrace17.postMessage({kind:'questSession',id:req.questId,checkpoint532:!!checkpoint,
        mirror60:row.recoveryKind==='ARENA',menu62:ranked64(row.recoveryKind)||row.recoveryKind==='ARENA_MISSION'});
      ending=null;
      ++epoch37;
      roster38=checkpoint?{id:req.questId,epoch:epoch37,players:checkpoint}:null;
      transition47=null;
      if(route48()!=='#/QuestBackground')page47=null;
      receipt46=null;
      replay48=false;
      battle=Object.freeze({...row});
      // A retired Mirrors match returns to its own lobby. Always derive
      // the destination from the verified reservation.
      req.retireUrl='/magica/index.html'+(mirrors64(row.recoveryKind)?mirrorPage59(row):row.tutorialPreparation?'#/TopPage':'#/MyPage');
      try{cnPost('game:271,'+JSON.stringify(req))}catch(e){battle=null;handlers().mgTrace17.postMessage({kind:'questSession',id:''});return false}
      sent=true;
      return true;
    }catch(_){return false}
    finally{try{handlers().mgTrace17.postMessage({kind:'display',op:271,sent})}catch(_){}}
  }
  // FormationQuest and DeckFormationUtil choose a return URL by section.
  // The result contract and the validated reservation determine the engine.
  function nativeTicket50(game,row){
    if(row.scene0StoryOnly)return false;
    if(row.tutorialPreparation)return game.tutorial68?.(row)===true;
    if(mirrors64(row.recoveryKind))return row.preparationOnly===true&&mirrorTicket64(game,row);
    if(row.recoveryKind||row.eventKind50)return game.special50?.(row)===true;
    return game.canCancelPreparation(row)||game.ordinaryPaid(row);
  }
  function ordinaryRoute481(req,row){
    if(row?.tutorialPreparation){
      return req.questLoop===false&&req.retireUrl==='/magica/index.html'&&
        req.resultUrl==='/magica/index.html#/QuestResult/'+row.tutorialResult68&&
        !(req.replayId||row.recoveryKind||row.eventKind50);
    }
    // Never forward the caller's retirement destination. Allow new local
    // section names without maintaining a list of chapters or event IDs.
    const kind=row?.recoveryKind||row?.eventKind50||row?.page50;
    if(mirrors64(kind)){
      const page=mirrorPage59(row);
      const from=kind==='ARENA_MISSION'?'#/EventArenaMissionStage/'+row.stageId:page;
      return route48()===from&&req.questLoop===false&&req.replayId===row.replayId&&
        req.resultUrl==='/magica/index.html'+resultRoute50(kind)&&req.retireUrl==='/magica/index.html'+page;
    }
    // The shared formation view conflates historical ACCOMPLISH with
    // REG_ACC. Its dedicated deck and QuestResultView use QuestResult.
    if(kind==='ACCOMPLISH'&&req.resultUrl==='/magica/index.html#/RegularEventAccomplishTop/'+row.questBattleId)
      req.resultUrl='/magica/index.html#/QuestResult';
    return req?.resultUrl==='/magica/index.html'+resultRoute50(kind,row?.questBattleId)&&
      typeof req.questLoop==='boolean'&&(!kind||!req.questLoop)&&
      typeof req.retireUrl==='string'&&/^\/magica\/index\.html#\/[A-Za-z][A-Za-z0-9_]*(?:\/[A-Za-z0-9_-]+)*$/.test(req.retireUrl);
  }
  function closeSession481(){
    committed60=null;
    restart483=null;
    page47=null;
    roster38=null;
    ++epoch37;
    battle=null;
    ending=null;
    if(resumed35){
      resumed35=false;
      command('game:400,true');
    }
    handlers().mgTrace17.postMessage({kind:'questSession',id:''});
  }
  let forwarding482=null;
  if(window.__mgQuestWK&&cnPost){
    // Some clients call mgQuest101.command directly instead of gameCommand.
    window.__mgNativeQuest482=c=>typeof c==='string'&&c.startsWith('game:271,')&&
      forwarding482!==c&&nativeQuest32(c);
    window.__mgResumeQuest32=questId=>{
      if(spectator60)return false;
      if(battle)return resumed35&&battle.userQuestBattleResultId===questId;
      if(resume46)return resume46.id===questId;
      const row=window.iosGame.checkPreparation();
      if(!row||row.tutorialPreparation||mirrors64(row.recoveryKind)||row.userQuestBattleResultId!==questId||!nativeTicket50(window.iosGame,row))return false;
      const req=resume46={id:questId,quest:row.questBattleId,epoch:row.recoveryEpoch};
      // QuestBackground owns the CN nativeCallback subscription. MyPage must
      // finish removing its handlers before Qb starts consuming commands.
      req.timer=setTimeout(()=>{
        if(resume46!==req)return;
        resume46=null;
        if(location.hash.split('?')[0]==='#/QuestBackground')home46();
      },15000);
      location.hash='#/QuestBackground';
      return true;
    };
    window.__mgReady46=async()=>{
      const req=resume46,game=window.iosGame;
      if(!req||req.loading||route48()!=='#/QuestBackground')return;
      req.loading=true;
      try{
        const row=game.checkPreparation();
        if(!row||row.questBattleId!==req.quest||row.recoveryEpoch!==req.epoch||
          row.userQuestBattleResultId!==req.id)throw Error('stale reservation');
        const restored=game.restartQuest483&&game.ordinaryPaid(row)?await game.restartQuest483(row):null;
        if(resume46!==req||route48()!=='#/QuestBackground')return;
        if(restored){
          const next=game.checkPreparation();
          if(next?.userQuestBattleResultId!==req.id||next.questBattleId!==req.quest||
             next.recoveryEpoch!==req.epoch+1)throw Error('restart changed');
          if(page47){
            const q=restored.quest,store=page47.storage;
            // Restore the formation's transient raid rows after a cold launch.
            // Home and QuestBackground don't necessarily carry the raid master.
            if(restored.section713&&!game.bindRaid713(page47,restored,next.recoveryEpoch))
              throw Error('stale raid section');
            const section=store?.userSectionList?.findWhere?.({sectionId:q.sectionId})?.toJSON()?.section;
            const progress=store?.userQuestBattleList?.findWhere?.({questBattleId:req.quest})?.toJSON();
            page47.questBattleModel={...q,...progress,questBattle:q,questType:section?.questType??q.questType,
              ap:q.ap??section?.ap,isLoop:false,cleared:restored.section713?progress?.cleared===true:false};
            page47.resumeData=null;
            page47.questHelperId=restored.params.helperUserId||null;
            page47.apiQuestPrm=restored.params;
          }
        }
        let checkpoint=null;
        if(restored||(!row.preparationOnly&&row.canResumeNative===true&&game.special50?.(row))){
          const now=game.checkPreparation();
          checkpoint=await checkpoint532(game,req,now,restored);
          const current=game.checkPreparation();
          if(resume46!==req||route48()!=='#/QuestBackground'||battle)return;
          if(current?.userQuestBattleResultId!==req.id||current.questBattleId!==req.quest||
             current.recoveryEpoch!==req.epoch+(restored?1:0))throw Error('stale checkpoint');
        }
        if(!nativeQuest32('game:271,'+JSON.stringify({
          questId:req.id,resultUrl:'/magica/index.html'+resultRoute50(row.recoveryKind||row.eventKind50||row.page50,req.quest),
          retireUrl:'/magica/index.html#/MyPage',questLoop:false
        }),checkpoint))throw Error('restart rejected');
        req.armed532=false;
        const paid=restored?.reply||req.paidReply532;
        if(paid&&!checkpoint)restart483={battle,reply:paid};
        resumed35=true;
        command('game:400,false');
        trace46('resume46');
      }catch(_){
        if(resume46===req){
          window.__mgStory18?.('failed','271_restart483',req.quest);
          window.__mgFailedRestart484=req.id;
          home46();
        }
      }finally{
        if(req.armed532){
          try{await handlers().magiaPacks.postMessage({key:'532',op:'cancel',id:req.id,quest:req.quest})}catch(_){}
        }
        clearTimeout(req.timer);
        if(resume46===req)resume46=null;
      }
    };
    window.__mgQuestRoute481=()=>{
      if(receipt46?.status==='FAILED'&&battle&&route48()!=='#/QuestBackground'&&retirementPage59())return;
      if(route48()!=='#/QuestBackground')page47=null;
      if(route48()!=='#/QuestBackground'&&route48()!=='#/QuestResult'&&!eventRoute50(receipt46)){
        replay48=false;
        if(route48()==='#/MyPage'&&battle&&ending&&receipt46)nativeQuest32('game:272');
        transition47=null;
        receipt46=null;
      }
      if(resume46&&location.hash.split('?')[0]!=='#/QuestBackground'){
        clearTimeout(resume46.timer);resume46=null;
      }
    };
    window.addEventListener('hashchange',window.__mgQuestRoute481);
  }
  function attach() {
    const original=window.gameCommand;
    if (typeof original!=='function' || s.wrapped) return;
    const relay=function(c) {
      if(nativeQuest32(c))return true;
      if(resumed35&&c==='game:400,true'&&['#/MyPage','#/QuestBackground'].includes(location.hash?.split('?')[0]))return true;
      command(c);
      if(typeof c!=='string'||!c.startsWith('game:271,'))return original.apply(this,arguments);
      const previous=forwarding482;
      forwarding482=c;
      try{return original.apply(this,arguments)}finally{forwarding482=previous}
    };
    window.gameCommand=relay;
    s.wrapped=+(window.gameCommand===relay);
    // Keep the package's JS fallback in sync. Never replace a native handler.
    const fallback=handlers().gameCommand;
    if (fallback && fallback.postMessage===original) fallback.postMessage=relay;
  }
  window.__mg15=function() {
    const r=window.requirejs, ctx=r && r.s && r.s.contexts && r.s.contexts._;
    let defined=0,waiting=0,broken=0;
    if (ctx) for (const name of modules) {
      if (Object.prototype.hasOwnProperty.call(ctx.defined,name)) defined |= bit(name);
      const row=ctx.registry[name];
      if (row) waiting |= bit(name);
      if (row && row.error) broken |= bit(name);
    }
    const has=id=>!!document.getElementById(id);
    if (has('MyPage')) s.dom=1;
    const h=handlers();
    const flags=[window.fileTimeStamp,window.jQuery,r,ctx && ctx.config.paths.router,
      window.nativeCallback,has('baseContainer'),has('commandDiv'),document.hidden,
      h.magiaSaves,h.magiaPacks,h.gameCommand,h.mgWebVisibility15,window.gameCommand];
    const mask=flags.reduce((v,f,i)=>f ? v|(1<<i) : v,0);
    return [s.open,s.loaded,s.failed,mask,defined,waiting,broken,s.errors,s.rejections,
      s.file,s.line,s.col,s.amd,s.module,s.wrapped,s.commands,s.show,s.hide,s.last,s.dom,s.alias,
      errorType,window.__mg16bg|0,window.__mg16storage|0,...frames];
  };
  listen();
  // The engine replaces the initial HTML via document.open/write/close.
  // open() clears listeners. Reattach before the second parser runs scripts.
  const open=document.open;
  document.open=function() {
    const result=open.apply(this,arguments);
    if (arguments.length<3 && window.__MAGIA_OFFLINE_DOCUMENT__===true) {
      s.open++;
      listen();
      if(window.__mgQuestRoute481)window.addEventListener('hashchange',window.__mgQuestRoute481);
      try { attach(); } catch (_) {}
      // base.js reads this legacy Navigator alias even in WebKit.
      if (!window.clientInformation && window.navigator) {
        try { Object.defineProperty(window,'clientInformation',{value:window.navigator,configurable:true}); s.alias=1; } catch (_) {}
      }
      const observer=new MutationObserver(function() {
        if (document.getElementById('MyPage')) { s.dom=1; observer.disconnect(); }
      });
      observer.observe(document,{childList:true,subtree:true});
      setTimeout(()=>observer.disconnect(),60000);
    }
    return result;
  };
})();
