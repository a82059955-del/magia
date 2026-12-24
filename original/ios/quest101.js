;(()=>{
 const page=()=>location.hash.split(/[/?]/)[1]
 let active=false
 async function leave(target){
   await window.iosGame.flush()
   const allowed=['MyPage','MainQuest','StoryCollection','Scene0Top','CharaCollection']
   location.replace('/magica/index.html?return='+Date.now()+'#/'+(allowed.includes(target)?target:'MyPage'))
 }
 function present(request,home=false){
   if(active||!window.iosGame||document.getElementById('magiaStory'))return
   let row,issue=false
   try{row=window.iosGame.checkPreparation()}catch{issue=true}
   if(home&&(!row||page()!=='MyPage'))return
   const id=row?.userQuestBattleResultId
   // 战斗已接线（setupGame 注入 mgQuestRuntime + mgQuestRunner + resolveNativeBattle）：
   // 走 createQuestRuntime.open 的完整流程（加载→入场→战斗→结算→settlement 校验→存档）
   if(!issue&&row&&window.mgQuestRuntime&&window.mgQuestRunner&&typeof window.resolveNativeBattle==='function'){
     active=true
     const busy=document.createElement('div')
     busy.style.cssText='position:fixed;inset:0;width:100%;height:100%;display:grid;place-items:center;background:#190d236e;pointer-events:auto;z-index:2147483647'
     busy.innerHTML='<p style="position:static;width:auto;height:auto;color:#fffcf6;font:17px/1.6 system-ui;margin:0">关卡 '+row.questBattleId+' · 战斗进行中</p>'
     document.body.append(busy)
     window.mgQuestRuntime.open(row,window.mgQuestRunner()).then(()=>{
       busy.remove();active=false
       return leave(request?.retireUrl==='/magica/index.html#/MainQuest'?'MainQuest':'MyPage')
     }).catch(err=>{
       busy.remove();active=false
       showBlocked('战斗未完成，已保留存档。'+String(err&&err.message||''))
     })
     return
   }
   const cancel=window.iosGame.canCancelPreparation(row)&&(home||id===request?.questId)
   active=true
   const panel=document.createElement('section')
   panel.id='questPreparation'
   panel.style.cssText='position:fixed;inset:0;width:100%;height:100%;display:grid;place-items:center;background:#190d236e;pointer-events:auto;z-index:2147483647'
   panel.innerHTML='<div role="dialog" aria-modal="true" style="position:relative;width:min(80vw,520px);height:auto;max-height:85vh;overflow:auto;background:#fffcf6;padding:24px;border-radius:18px;text-align:center"><p style="position:static;width:auto;height:auto;white-space:pre-line;color:#482f44;font:17px/1.6 system-ui;margin:0 0 18px"></p></div>'
   const box=panel.firstChild,msg=box.firstChild
   msg.textContent=cancel?'关卡 '+row.questBattleId+' · 出击准备中\n此版本尚未接入原生战斗，未扣 AP。\n取消准备后可重新选关。':
     issue?'未能核对出击记录，已保留存档。':'原生战斗尚未接入。保留当前记录，不进行结算。'
   let busy=false,committed=false
   function button(title,action){
     const b=document.createElement('button')
     b.style.cssText='position:static;display:inline-block;width:auto;height:auto;pointer-events:auto;touch-action:manipulation;background:#a83c66;color:white;border-radius:22px;padding:11px 20px;font:16px system-ui;margin:5px'
     b.textContent=title
     b.onclick=async e=>{
       e.stopPropagation()
       if(busy)return
       busy=true
       try{await action()}catch(err){
         msg.textContent=committed?'取消记录尚未写入，请重试保存。':('操作未完成，请重试。'+String(err.message||''))
         if(committed){b.textContent='重试保存';keep.hidden=true}
         busy=false
       }
     }
     box.append(b);return b
   }
   const keep=button(home?'暂时保留':'返回主页',async()=>{
     if(!home)return leave('MyPage')
     panel.remove();active=false
   })
   if(cancel)button('取消出击准备',async()=>{
     if(!committed){window.iosGame.cancelPreparation(id);committed=true}
     await leave(request?.retireUrl==='/magica/index.html#/MainQuest'?'MainQuest':'MyPage')
   })
   for(const name of ['touchstart','touchmove','touchend','click'])panel.addEventListener(name,e=>e.stopPropagation())
   document.body.append(panel)
 }
 function showBlocked(message){
   const panel=document.createElement('section')
   panel.id='questPreparation'
   panel.style.cssText='position:fixed;inset:0;width:100%;height:100%;display:grid;place-items:center;background:#190d236e;pointer-events:auto;z-index:2147483647'
   panel.innerHTML='<div role="dialog" aria-modal="true" style="position:relative;width:min(80vw,520px);height:auto;max-height:85vh;overflow:auto;background:#fffcf6;padding:24px;border-radius:18px;text-align:center"><p style="position:static;width:auto;height:auto;white-space:pre-line;color:#482f44;font:17px/1.6 system-ui;margin:0 0 18px"></p></div>'
   const box=panel.firstChild,msg=box.firstChild
   msg.textContent=message
   const b=document.createElement('button')
   b.style.cssText='position:static;display:inline-block;width:auto;height:auto;pointer-events:auto;touch-action:manipulation;background:#a83c66;color:white;border-radius:22px;padding:11px 20px;font:16px system-ui;margin:5px'
   b.textContent='返回主页'
   b.onclick=async e=>{e.stopPropagation();await leave('MyPage')}
   box.append(b)
   for(const name of ['touchstart','touchmove','touchend','click'])panel.addEventListener(name,e=>e.stopPropagation())
   document.body.append(panel)
 }
 function command(c){
   if(c==='game:321,saveDataCallback'){
     setTimeout(()=>{if(page()==='TopPage')window.saveDataCallback?.(null)},0)
     return true
   }
   if(!c.startsWith('game:271,'))return false
   let request
   try{request=JSON.parse(c.slice(9))}catch{}
   present(request)
   return true
 }
 function bind(){
   const check=()=>{if(page()==='MyPage')present(null,true)}
   window.addEventListener('hashchange',check)
   check()
 }
 window.mgQuest101={bind,command,leave:()=>leave(page())}
})()
