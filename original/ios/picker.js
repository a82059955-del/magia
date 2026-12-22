;(function(){
 function panel(title){
  document.getElementById('mgPanel')?.remove()
  const box=document.createElement('section')
  box.id='mgPanel'
  box.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#190e2c91;display:grid;place-items:center;pointer-events:auto'
  box.innerHTML=`<style>
  #mgPanel *{position:static;font:18px system-ui;color:#53334b;box-sizing:border-box;white-space:normal;text-align:center;pointer-events:auto}
  #mgPanel article{width:77vw;height:84vh;background:#fffaf1;border:3px solid #d9b27c;border-radius:22px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 12px 32px #1d002659}
  #mgPanel header{display:flex;align-items:center;justify-content:space-between;background:#633653;padding:12px 20px;color:white}
  #mgPanel strong{font-size:23px;font-weight:600;color:white}
  #mgPanel button{padding:10px 17px;background:white;border:1px solid #ccaf87;border-radius:24px;touch-action:manipulation}
  #mgPanel input{width:40%;height:40px;user-select:text;-webkit-user-select:text;border-radius:28px;background:white;border:0}
  #mgPanel main{height:100%;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:16px 24px}
  #mgPanel main.grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;align-content:start}
  #mgPanel main.grid button{padding:9px 2px;height:138px;min-height:138px;border-radius:14px;line-height:1.1}
  #mgPanel main.grid img{display:block;width:68px;height:68px;border-radius:50%;margin:0 auto 5px}
  #mgPanel main.grid .picked,#mgPanel button.primary{background:#a13468;color:white}
  #mgPanel main.grid small{display:block;color:inherit;font-size:14px;margin-top:4px}
  #mgPanel p{margin:18px;line-height:1.5}
  #mgPanel main:not(.grid) button{margin:8px}
  #mgPanel button:disabled{opacity:.45}
  </style><article><header><strong></strong><button>关闭</button></header><main></main></article>`
  box.querySelector('strong').textContent=title
  box.querySelector('button').onclick=()=>box.remove()
  for(const t of ['touchstart','touchend','touchmove','click'])box.addEventListener(t,e=>e.stopPropagation())
  document.body.append(box)
  return box
 }
 window.pickHome=()=>{
  const box=panel('看板角色'),grid=box.querySelector('main'),search=document.createElement('input')
  const state=iosGame.state()
  const leader=String(state.userCharaList.find(a=>a.userCardId===state.gameUser.leaderId)?.charaId)
  search.placeholder='搜索姓名或编号'
  box.querySelector('strong').after(search)
  grid.className='grid'
  function draw(){
   grid.replaceChildren()
   const keyword=search.value.trim().replace(/\s/g,'')
   for(const id of Object.keys(roster).sort((a,b)=>Number(b===leader)-Number(a===leader))){
    const r=roster[id]
    if(!(id+r.name+r.jp).replace(/\s/g,'').includes(keyword))continue
    const item=document.createElement('button')
    item.dataset.cid=id
    const avatar=document.createElement('img')
    avatar.src='/magica/resource/image_native/card/image/card_'+r.card+'_f.png'
    const sub=document.createElement('small')
    sub.textContent=id===leader?'当前看板':magiaModels.filter(n=>n.startsWith(id)).length+' 套'
    item.append(avatar,r.name,sub)
    if(id===leader)item.className='picked'
    item.onclick=async()=>{
      if(id===leader){box.remove();return}
      grid.querySelectorAll('button').forEach(b=>b.disabled=true)
      search.disabled=true
      box.querySelector('strong').textContent='正在更换…'
      try{await iosGame.leader(id)}catch(e){box.remove();iosGame.notice(e.message||String(e))}
    }
    grid.append(item)
   }
   if(!grid.children.length)grid.textContent='没有匹配的角色'
  }
  search.oninput=draw;draw()
 }
 window.manageSaves=async()=>{
   const box=panel('存档管理'),body=box.querySelector('main')
   try{
    await iosGame.flush()
    const date=await iosGame.info()
    body.innerHTML='<p>当前游戏进度会自动保存在本机。卸载应用会丢失数据。<br>手动备份只有一个位置，服装和序章标记单独记录。</p><p></p><button>保存手动备份</button><button>恢复手动备份</button>'
    body.querySelectorAll('p')[1].textContent=date?'上次备份  '+date:'还没有手动备份'
    const [save,restore]=body.querySelectorAll('button')
    restore.disabled=!date
    function run(btn,action,question){
     return async()=>{
      if(question&&!btn.dataset.confirm){btn.dataset.confirm='yes';btn.className='primary';btn.textContent=question;return}
      save.disabled=restore.disabled=true
      try{await action();box.remove()}catch(e){box.remove();iosGame.notice(e.message||String(e))}
     }
    }
    save.onclick=run(save,iosGame.backup,date?'确认覆盖旧备份':'')
    restore.onclick=run(restore,iosGame.restore,'确认用备份替换当前进度')
   }catch(e){body.textContent='无法读取存档，请勿卸载应用。'}
 }
})()
