// SPDX-License-Identifier: GPL-3.0-only
// Inserted inside the session so the current router entry, not a hash or
// a movie callback, owns the one-use permission to post whcmClear.
var liveGlass712=null;
function saveFinale712(saved,id,profile){
  var entry=secondPartOpeningEntry,revision=save(id,profile,saved.revision);
  if(entry&&entry.id===id&&entry.owner===profile.state.gameUser.userId&&
      entry.rev===saved.revision&&profile.state.gameUser.isWhcmClear===true)
    entry.rev=revision;
}
async function playGlass712(practice,cmd){
  const page=location.hash,entry=secondPartOpeningEntry,id=store.selected();
  const saved=store.load(id),state=saved.profile.state,owner=state.gameUser.userId;
  const sections=state.userSectionList.filter(s=>s.sectionId===103305);
  const available=sections.length===1&&sections[0].userId===owner;
  const opening=state.userQuestAdventureList.filter(a=>a.adventureId==='103305-1_eP5wU');
  if(liveGlass712||!available||saved.profile.battleSession||saved.profile.scene0Session||
      state.gameUser.userQuestBattleResultId||(
      practice===true?(!/^#\/StoryCollection(?:[/?]|$)/.test(page)||sections[0].cleared!==true):
      (practice!==false||!/^#\/SecondPartLastRouter(?:[/?]|$)/.test(page)||
       !entry||entry.id!==id||entry.owner!==owner||entry.rev!==saved.revision||!entry.open712||
       state.gameUser.isWhcmClear===true||opening.length!==1||opening[0].userId!==owner)))
    throw Error('镜战进度已变化，请重新进入。');
  const token=liveGlass712={},base='/magica/resource/image_native/';
  const active=()=>liveGlass712===token&&location.hash===page&&
    (practice||entry===secondPartOpeningEntry&&entry.rev===saved.revision);
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
  let rules;
  try{
    const response=await fetch(base+'scene/quest/chapter2_battle.json',
      {signal:controller.signal,cache:'no-store'});
    if(!response.ok)throw Error();
    rules=await response.json();
    // These values belong to the original 02 pack. Reject foreign rules
    // instead of letting a missing/zero goal advance the story.
    if(!rules||rules.game_clear!==6||rules.game_over!==6||rules.success_hp!==3||
        rules.failure_hp!==1||rules.bgm!=='bgm22_battle01'||rules.voice_rate!==100||
        !Array.isArray(rules.voice_list)||rules.voice_list.length!==13||
        !rules.voice_list.every((s,i)=>s==='fullvoice/section_103305/vo_full_103305-2-'+(i+1)))throw Error();
  }catch(_){
    liveGlass712=null;
    throw Error('镜战配置无法读取，请检查基础 02 资源包。');
  }finally{clearTimeout(timeout)}
  if(!active()){liveGlass712=null;return false}
  let frame,host,leave;
  try{
    host=document.createElement('div');
    host.id='mgGlass712';
    host.style.cssText='position:fixed;inset:0;z-index:2147483646;overflow:hidden;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;background:#181327';
    host.innerHTML=`<style>
      #mgGlass712 *{box-sizing:border-box;color:#fff;text-shadow:0 1px 2px #160d21}
      #mgGlass712 canvas{position:absolute;left:0;top:0;width:100%;height:100%;touch-action:none}
      #mgGlass712 header{position:absolute;left:5%;right:5%;top:5%;display:flex;align-items:center;gap:20px;color:#fff;font-size:20px;pointer-events:none}
      #mgGlass712 strong{font-size:24px;letter-spacing:2px}
      #mgGlass712 output{background:#130b27b8;padding:8px 20px;border:1px solid #fff5;border-radius:24px;font-variant-numeric:tabular-nums}
      #mgGlass712 button{pointer-events:auto;background:#241d3bea;border:1px solid #f7d7b8;border-radius:26px;padding:10px 32px;font-size:20px}
      #mgGlass712 header button{margin-left:auto}
      #mgGlass712 section{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:min(560px,88%);text-align:center;padding:26px 36px 30px;border-radius:18px;border:1px solid #eac697;background:linear-gradient(145deg,#29223ef5,#150e2cf7)}
      #mgGlass712 h2{font-size:28px;color:#ffe5ab;margin:0}
      #mgGlass712 p{font-size:19px;line-height:1.6;margin:18px 0}
      #mgGlass712 section button{font-weight:bold;background:linear-gradient(#c06199,#8b3164);padding:12px 52px}
    </style><canvas width="1024" height="576"></canvas>
    <header><strong></strong><output></output><button type="button">退出</button></header>
    <section><h2>击碎镜片</h2><p>点击移动的镜片，命中 21 枚即可获胜。<br>漏掉第 7 枚时挑战失败。</p><button type="button">开始挑战</button></section>`;
    const find=s=>host.querySelector(s),canvas=find('canvas'),ctx=canvas.getContext('2d');
    const panel=find('section'),start=find('section button'),counter=find('output');
    find('strong').textContent=practice?'镜之魔女 · 图鉴练习':'镜之魔女';
    const images={};
    // Source rectangles are local atlas metadata from pack 06.
    for(const name of ['bg','boss','marker']){
      const image=new Image();
      image.onload=()=>{images[name]=image};
      image.src=base+'effect/story/'+name+'_mirror_battle0.png';
    }
    const goal=(rules.game_clear+1)*rules.success_hp,limit=(rules.game_over+1)*rules.failure_hp;
    let playing=false,targets=[],flashes=[],hits=0,misses=0,last,clock=0,next=0;
    const random=(lo,hi)=>lo+Math.random()*(hi-lo);
    function display(){counter.textContent='命中 '+hits+' / '+goal+'　 漏掉 '+misses+' / '+limit}
    function draw(){
      const bg=images.bg,boss=images.boss,marker=images.marker;
      ctx.fillStyle='#211936';ctx.fillRect(0,0,1024,576);
      if(bg)ctx.drawImage(bg,0,505,1024,1024,0,-224,1024,1024);
      if(boss)ctx.drawImage(boss,0,0,751,793,222,8,580,612);
      ctx.fillStyle='rgba(17,9,37,0.28)';ctx.fillRect(0,0,1024,576);
      for(const t of targets){
        const ratio=Math.max(0,Math.min(1,(clock-t.time)/1300));
        t.x=t.x0+(t.x1-t.x0)*ratio;t.y=t.y0+(t.y1-t.y0)*ratio;
        ctx.save();ctx.translate(t.x,t.y);
        ctx.shadowColor='#85ffff';ctx.shadowBlur=12;
        if(marker)ctx.drawImage(marker,0,0,173,174,-56,-56,112,112);
        else{
          ctx.beginPath();ctx.moveTo(0,-44);ctx.lineTo(34,0);ctx.lineTo(0,44);ctx.lineTo(-34,0);ctx.closePath();
          ctx.fillStyle='#8df1ffbd';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
        }
        ctx.strokeStyle=t.time>clock?'#fff7':'#a2ffff';ctx.lineWidth=4;
        ctx.beginPath();ctx.arc(0,0,49,-Math.PI/2,(1-ratio)*2*Math.PI-Math.PI/2);ctx.stroke();
        ctx.restore();
      }
      flashes=flashes.filter(p=>clock-p.time<280);
      for(const p of flashes){
        const progress=(clock-p.time)/280;
        ctx.save();ctx.globalAlpha=1-progress;ctx.strokeStyle=p.hit?'#a8ffff':'#ff749c';ctx.lineWidth=5;
        ctx.beginPath();ctx.arc(p.x,p.y,35+progress*42,0,2*Math.PI);ctx.stroke();ctx.restore();
      }
    }
    const done=await new Promise(resolve=>{
      let finished=false;
      leave=()=>{finished=true;resolve(false)};
      window.addEventListener('pagehide',leave);window.addEventListener('hashchange',leave);
      find('header button').onclick=leave;
      start.onclick=e=>{
        if(!e.isTrusted||playing||!active())return;
        playing=true;targets=[];flashes=[];clock=hits=misses=0;next=random(300,800);
        last=performance.now();panel.hidden=true;display();cmd.startBgm(rules.bgm);
      };
      // The two counters are independent. Each third hit advances one
      // success phase, each missed glass advances one failure phase. The
      // engine finishes when a zero-based phase exceeds its last index.
      canvas.addEventListener('pointerdown',e=>{
        if(!playing||finished||!active()||!e.isTrusted||document.hidden||e.button!==0)return;
        e.preventDefault();
        const box=canvas.getBoundingClientRect(),x=1024*(e.clientX-box.left)/box.width,y=576*(e.clientY-box.top)/box.height;
        for(let i=targets.length-1;i>=0;i--){
          const p=targets[i];
          if(clock<p.time||Math.hypot(p.x-x,p.y-y)>56)continue;
          targets.splice(i,1);flashes.push({...p,time:clock,hit:true});++hits;display();
          if(hits%rules.success_hp===0)cmd.startVoice(rules.voice_list[Math.floor(Math.random()*rules.voice_list.length)]);
          if(hits===goal){finished=true;resolve(true)}
          break;
        }
      });
      function tick(now){
        if(!active()||!host.isConnected){leave();return}
        if(finished)return;
        if(playing&&!document.hidden){
          clock+=Math.max(0,Math.min(100,now-last));
          if(clock>=next){
            targets.push({x0:random(100,800),x1:random(100,800),y0:576-random(50,400),y1:576-random(50,400),time:clock+200});
            next=clock+200+random(300,800);
          }
          while(targets.length&&clock-targets[0].time>=1300){
            flashes.push({...targets.shift(),time:clock,hit:false});++misses;display();
            if(misses===limit){
              playing=false;targets=[];panel.hidden=false;
              find('h2').textContent='挑战失败';
              find('p').textContent='本次命中 '+hits+' 枚，漏掉 '+misses+' 枚。';
              start.textContent='再次挑战';break;
            }
          }
        }
        last=now;draw();frame=requestAnimationFrame(tick);
      }
      display();document.body.appendChild(host);frame=requestAnimationFrame(tick);
    });
    if(!done||!active())return false;
    if(store.selected()!==id||store.load(id).revision!==saved.revision)throw Error('存档已切换，请重新进入镜战。');
    if(!practice)entry.earned712=true;
    return true;
  }finally{
    if(leave){window.removeEventListener('pagehide',leave);window.removeEventListener('hashchange',leave)}
    liveGlass712=null;cancelAnimationFrame(frame);host?.remove();cmd.stopVoice();cmd.stopBgm();
  }
}
