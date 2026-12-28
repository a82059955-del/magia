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
  let soundCount=0;
  window.__mgSound19=function(c) {
    if(typeof c!=='string'||c.length>200||
       !/^game:(?:(?:100|110|120|130),[A-Za-z0-9_./-]+|10[123]|111|121|131|(?:104|114|124),(?:0(?:[.]\d+)?|1(?:[.]0+)?))$/.test(c)||
       c.includes('..')||c.includes(',/'))return false;
    let sent=false;
    try { if(cnPost){cnPost(c);sent=true;} } catch (_) {}
    if(++soundCount<=120)try {
      handlers().mgTrace17.postMessage({kind:'sound',op:Number(c.slice(5,8)),sent,
        section:c.includes('fullvoice/'),available:!!cnPost});
    } catch (_) {}
    return sent;
  };
  if(location.pathname==='/magica/collection.html')return;
  let displayCount=0;
  window.__mgDisplay20=function(c) {
    if(typeof c!=='string'||c.length>2097152)return false;
    const m=/^game:(5|6|7|8|23[13]|251|27|26[1-4]|31[12]|34[123]|35[123]|361|43[0-3]|47[01]|49[01]|41[01]|48[12]|60[01]|61[01]|62[01]|100[0-4])(?:,|$)/.exec(c);
    if(!m)return false;
    const op=Number(m[1]);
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
    if(op>8&&++displayCount<=120)try{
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
  function fileId(path) {
    const name=String(path || '').split(/[?#]/)[0].split('/').pop();
    return files.concat(['entry.js','engine.js','router.js','MyPage.js','nativeCommand.js','QuestBattleSelect.js','QuestListPartsView.js','QuestUtil.js','CreateModel.js','backboneCommon.js','GachaAnimation.js']).indexOf(name)+1;
  }
  function noteAMD(e) {
    if (!e || !e.requireType) return;
    s.amd++;
    const name = Array.isArray(e.requireModules) && e.requireModules[0];
    s.module=modules.indexOf(name)+1;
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
      handlers().mgTrace17.postMessage({kind:'exception21',file:fileId(e.filename),line:e.lineno|0,
        col:e.colno|0,type:name||7,step:window.__mgQuestStep21|0})
    }catch(_){}
    if (++s.errors===1) {
      s.line=e.lineno|0; s.col=e.colno|0; s.file=fileId(e.filename);
    }
    capture(e.error);
    noteAMD(e.error);
  }
  function onLoad(e) {
    if (!e.target || e.target.tagName!=='SCRIPT') return;
    const id=fileId(e.target.src);
    if (id && id<=5) s.loaded |= 1 << (id-1);
    if (id===3 && typeof window.requirejs==='function') {
      const r=window.requirejs, previous=r.onError;
      if (typeof previous==='function') r.onError=function(err) {
        noteAMD(err);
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
    const panel=false;
    try {
      handlers().mgTrace17.postMessage({kind:'story',phase,panel,
        asset:/^[0-9][A-Za-z0-9_-]{0,39}$/.test(String(id))?String(id):'',
        count:count|0});
    } catch (_) {}
  };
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
  // V32.1: only an offline data provider with a staged encounter may take ownership.
  // Never dispatch both the web runner and native engine for one result ID.
  let activeQuest32=null;
  function nativeQuest32(c) {
    if(typeof c!=='string'||!c.startsWith('game:271,')||c.length>16384)return false;
    let req;
    try { req=JSON.parse(c.slice(9)); } catch (_) { return false; }
    const id=req?.questId;
    if(!(typeof id==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(id)||
         Number.isSafeInteger(id)&&id>0))return false;
    if(activeQuest32!==null)return true;
    if(req.resultUrl!=='/magica/index.html#/QuestResult'||
       req.retireUrl!=='/magica/index.html#/MainQuest'||req.questLoop!==false||
       Object.keys(req).some(k=>!['questId','resultUrl','retireUrl','questLoop','tips'].includes(k)))return false;
    let sent=false;
    try {
      const provider=window.mgNativeQuestData32;
      if(!cnPost)return false;
      const row=window.iosGame.checkPreparation();
      if(!row||row.scene0StoryOnly||row.userQuestBattleResultId!==id||
         typeof window.iosGame.inspectQuest32!=='function')return false;
      const info=window.iosGame.inspectQuest32(id,row.questBattleId,row.recoveryEpoch);
      window.__mgStory18?.('loaded','271_'+info.phase,info.waves);
      if(!provider||provider.ready(id,row.questBattleId,row.recoveryEpoch,info.phase)!==true)return false;
      activeQuest32=id;
      cnPost(c);
      sent=true;
      return true;
    } catch (_) {
      activeQuest32=null;
      return false;
    } finally {
      try { handlers().mgTrace17.postMessage({kind:'display',op:271,sent}); } catch (_) {}
    }
  }
  // Release only after the provider confirms settlement or retirement.
  window.__mgQuestClosed32=function(id){
    if(activeQuest32===id&&window.mgNativeQuestData32?.closed(id)===true)activeQuest32=null;
  };
  function attach() {
    const original=window.gameCommand;
    if (typeof original!=='function' || s.wrapped) return;
    const relay=function(c) {
      if(nativeQuest32(c))return true;
      command(c);
      return original.apply(this,arguments);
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
