// SPDX-License-Identifier: GPL-3.0-only
// V62. Watch the actual CSS animation on one result element. A detached
// optional element, display:none or an already completed fill has no work
// left to wait for. Never infer a battle outcome from an animation.
;(function(root){
  'use strict';
  const events=['animationend','animationcancel','webkitAnimationEnd','webkitAnimationCancel'];
  const incoming=new WeakSet();
  root.__mgMotion62=function(el,name,done,start){
    const names=Array.isArray(name)?name:name?[name]:[];
    const accepts=n=>!names.length||names.includes(n);
    let live=true,reveal;
    const stop=()=>{
      if(!live)return;
      live=false;
      reveal?.disconnect();
      for(const event of events)el?.removeEventListener?.(event,ended);
    };
    const finish=()=>{
      if(!live)return;
      stop();
      done();
    };
    function ended(e){
      if(e.target!==el||e.pseudoElement||!accepts(e.animationName))return;
      // A class change can cancel the previous animation on the same
      // element. Do not complete the replacement on the old cancel event.
      if(typeof el.getAnimations==='function')observe(true);
      else finish();
    }
    function observe(fromEvent){
      if(!live)return;
      if(!el||el.isConnected===false)return finish();
      // ready.show hides all of #mainContent until the next page is
      // installed. A child animation cannot start until ready.hide reveals
      // it. Only defer for that page-wide transition, not optional sprites.
      const base=el.closest?.('#baseContainer.fadeout #mainContent')?.closest('#baseContainer');
      if(base&&root.MutationObserver){
        if(!reveal){
          reveal=new root.MutationObserver(()=>{
            reveal.disconnect();
            reveal=null;
            observe(false);
          });
          reveal.observe(base,{attributes:true,attributeFilter:['class']});
        }
        return;
      }
      if(typeof el.getAnimations==='function'){
        let pending;
        try{
          pending=el.getAnimations().filter(anim=>
            (!anim.effect?.target||anim.effect.target===el)&&
            !anim.effect?.pseudoElement&&typeof anim.animationName==='string'&&accepts(anim.animationName)&&
            anim.playState!=='finished'&&anim.playState!=='idle'&&
            anim.effect?.getTiming?.().iterations!==Infinity);
        }catch(_){}
        if(pending){
          if(!pending.length)return finish();
          const tasks=pending.map(anim=>anim.finished).filter(p=>typeof p?.then==='function');
          if(tasks.length===pending.length){
            // Cancellation and replacement are different. Recheck after a
            // cancellation, including when WebKit drops the DOM event.
            Promise.all(tasks).then(finish,()=>observe(false));
          }else if(fromEvent)finish();
          return;
        }
      }
      if(fromEvent)return finish();
      // Older WKWebViews have only prefixed CSS events. Never wait for an
      // animation that the current stylesheet or an ancestor has disabled.
      if(typeof root.getComputedStyle!=='function')return;
      const style=root.getComputedStyle(el);
      if(!style||style.display==='none'||(el.getClientRects&&!el.getClientRects().length))return finish();
      const parts=s=>(s||'').split(',').map(x=>x.trim());
      const duration=parts(style.animationDuration||style.webkitAnimationDuration);
      const delay=parts(style.animationDelay||style.webkitAnimationDelay);
      const count=parts(style.animationIterationCount||style.webkitAnimationIterationCount);
      const active=parts(style.animationName||style.webkitAnimationName).some((key,i)=>
        key&&key!=='none'&&accepts(key)&&count[i%count.length]!=='infinite'&&
        (parseFloat(duration[i%duration.length])>0||parseFloat(delay[i%delay.length])>0));
      if(!active)finish();
    }
    if(el&&el.id==='ready'&&names.includes('readyFadeIn')){
      incoming.add(el);
      const base=el.ownerDocument?.getElementById('baseContainer');
      if(base)incoming.add(base);
    }
    for(const event of events)el?.addEventListener?.(event,ended);
    try{if(start)start()}catch(error){stop();throw error}
    // Let the caller finish installing a new page and adding CSS classes.
    Promise.resolve().then(()=>observe(false));
    return stop;
  };
  const resultPage=()=>/^#\/(?:QuestResult|ArenaResult|EventArena(?:RankingResult|Mission(?:Result|Stage|Top))|RegularEvent(?:GroupBattleTop|ExterminationBattleSelect|ExterminationTop|AccomplishTop)|Event(?:Puella|Walpurgis)?RaidTop|SecondPartLastRouter|(?:EventWalpurgisRaid|PuellaHistoriaGroupRaid)QuestResult(?:MainBoss|SubBoss))(?:[/?]|$)/.test(root.location.hash);
  root.__mgReady62=function(app,layer,after){
    const el=layer?app.ready.target:app.ready.content;
    const landing=incoming.delete(el);
    if(!landing&&!resultPage()&&typeof after!=='function')return;
    const target=layer?el:app.doc.getElementById('mainContent');
    const owner=app.pageObj,stamp=app.ready.epoch62,route=root.location.hash;
    const token=el.motion62={epoch:stamp};
    root.__mgMotion62(target,layer?'readyFadeOut':'readyFadeIn',()=>{
      if(el.motion62!==token||stamp!==app.ready.epoch62||owner!==app.pageObj||root.location.hash!==route)return;
      if(layer){
        if(el.className==='fadeout')el.className='';
      }else if(el.classList.contains('fadein')){
        app.tapBlock(false);
        app.scrollRefresh(null,null,null,true);
        if(typeof after==='function')after();
      }
    });
  };
})(window);
