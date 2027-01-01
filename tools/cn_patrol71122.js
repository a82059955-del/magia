// SPDX-License-Identifier: GPL-3.0-only
// Inside the original PatrolResult / PatrolLumpResult AMD factory.
// Only the cut-in owns these animations. Reward and battle views are separate.
function patrolCutin71122(view,mode){
  const tracks=/* PATROL_TRACKS */{};
  const root=view.el.querySelector('#PatrolCutin');
  const screen=a.location, serial=a.routeSerial716;
  const left=root.querySelector('#curtainWrapL'), right=root.querySelector('#curtainWrapR');
  const plate=root.querySelector('#textBg2');
  const running=new Set();
  let stopped=false, frame, pause;
  const live=()=>!stopped && root.isConnected && a.onScreen716(screen,serial);
  const visible=()=>!document.hidden && root.getClientRects().length>0;
  function trace(phase,part,value){
    window.__mgStory18?.(phase,'71122_patrol_'+part,Math.round(value));
  }
  function scale(node){
    const width=root.getBoundingClientRect().width;
    return width ? 1024*node.getBoundingClientRect().width/(width*node.offsetWidth) : 0;
  }
  function detach(){
    if(stopped)return;
    stopped=true;
    cancelAnimationFrame(frame);
    clearTimeout(pause);
    for(const cancel of running)cancel();
    running.clear();
    view.off();
    view.remove();
  }
  // ready.show hides #mainContent. Starting on the next visible layout
  // also works when there was no page fade to generate a ready event.
  function reveal(){
    if(!live())return;
    if(!visible()){frame=requestAnimationFrame(reveal);return}
    trace('requested',mode,view.sdCharaList.length);
    root.classList.add('open71122');
    Promise.all([play(left,'curtain'),play(right,'curtain')]).then(()=>{
      if(!live())return;
      trace('finish','doors',scale(left)*1000);
      view.animationTrigger({currentTarget:left});
      return Promise.all([
        play(plate,'textBg2_2'), play(root.querySelector('.bg2:not(.effect)'),'textBg2_1'),
        play(root.querySelector('.bg1'),'textBg1'), play(root.querySelector('.text'),'text')
      ]).then(()=>{
        if(!live())return;
        trace('finish','title',1000*Number(getComputedStyle(root.querySelector('.text')).opacity));
        view.animationTrigger({currentTarget:plate});
      });
    }).catch(()=>{if(live())trace('failed','play',0)});
  }
  // Observe actual animations, not estimated end times. Missing CSS must
  // not be interpreted as a finished door (optional effects may do that).
  function play(node,key){
    const name='patrolResult_'+key, spec=tracks[key];
    const label=node===left?'left':node===right?'right':key;
    return new Promise((resolve,reject)=>{
      let animation, sample, done=false, recovered=false;
      function cleanup(){
        done=true;
        cancelAnimationFrame(sample);
        running.delete(cancel);
        node.removeEventListener('animationend',ended);
        node.removeEventListener('webkitAnimationEnd',ended);
      }
      function cancel(){
        cleanup();
        if(recovered)animation?.cancel();
      }
      function finish(){
        if(done || !live())return;
        cleanup();
        resolve();
      }
      function ended(e){
        if(e.target===node && e.animationName===name && !recovered &&
           (!animation || animation.playState==='finished'))finish();
      }
      function observe(current){
        // WebKit may omit the bubbling end event. An old rejected promise
        // must not complete or cancel the replacement on the same node.
        current.finished.then(()=>{
          if(current===animation)finish();
        },()=>{
          if(current===animation && !done && live())recover(2);
        });
      }
      function recover(reason){
        if(done || !live())return;
        if(!visible()){
          cancelAnimationFrame(sample);
          sample=requestAnimationFrame(()=>recover(reason));
          return;
        }
        trace('fallback',label,reason);
        recovered=true;
        node.style.animation='none';
        try{
          animation=node.animate(spec.frames,{duration:spec.duration,delay:spec.delay,fill:'both'});
          observe(animation);
        }catch(error){
          cleanup();
          reject(error);
        }
      }
      running.add(cancel);
      node.addEventListener('animationend',ended);
      node.addEventListener('webkitAnimationEnd',ended);
      const style=getComputedStyle(node);
      const registered=(style.animationName||style.webkitAnimationName)===name;
      try{
        animation=node.getAnimations?.().find(anim=>anim.animationName===name && !anim.effect?.pseudoElement);
      }catch(_){ /* Older WebKit can expose the method but reject a style query. */ }
      if(node===left)trace('live','css',Number(registered)+2*Number(!!animation));
      if(!animation && node.animate)recover(1);
      else if(animation?.playState==='paused' && node.animate)recover(3);
      else if(animation?.finished)observe(animation);
      // Measure the actual door width and timeline once during motion.
      // Only recover a stalled effect; no frame count can advance the view.
      if(key!=='curtain' || !animation)return;
      let start;
      const initial=scale(node);
      if(node===left)trace('live','initial',initial*1000);
      function inspect(now){
        if(done || !live())return;
        if(!visible())start=undefined;
        else{
          if(start===undefined)start=now;
          const elapsed=animation.currentTime||0;
          if(elapsed>=spec.duration*.33 || now-start>=spec.duration*.5){
            const width=scale(node);
            if(node===left){
              trace('live','elapsed',elapsed);
              trace('live','scale',width*1000);
            }
            const frozen=width>0 && Math.abs(width-initial)<.001;
            if(!recovered && (elapsed<=0 || animation.playState==='paused' || frozen))recover(3);
            return;
          }
        }
        sample=requestAnimationFrame(inspect);
      }
      sample=requestAnimationFrame(inspect);
    });
  }
  frame=requestAnimationFrame(reveal);
  // Original reading pause, only after the plate has actually finished.
  return {live,detach,read(ms){
    pause=setTimeout(()=>{if(live())view.removeView()},ms);
  }};
}
