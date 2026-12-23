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
  const state=iosGame.state(),owned=new Set(state.userCharaList.map(a=>String(a.charaId)))
  const leader=String(state.userCharaList.find(a=>a.userCardId===state.gameUser.leaderId)?.charaId)
  const current=mgHome.selected||leader
  const rows=mgHome.rows.slice().sort((a,b)=>Number(b.id===current)-Number(a.id===current)||Number(b.id===leader)-Number(a.id===leader)||a.id.localeCompare(b.id))
  search.placeholder='搜索姓名、角色或服装编号'
  box.querySelector('strong').after(search)
  const bar=document.createElement('nav')
  bar.innerHTML='<button class="wardrobe">当前服装</button><button class="filter">全部角色</button><small></small>'
  grid.before(bar)
  const style=document.createElement('style')
  style.textContent=`#mgPanel nav{display:flex;gap:10px;align-items:center;padding:8px 18px;border-bottom:1px solid #ebd8cd}
  #mgPanel nav button{padding:6px 14px;font-size:16px}
  #mgPanel nav small{flex:1;text-align:right;font-size:14px}
  #mgPanel main{min-height:0;flex:1;overflow-y:auto}
  #mgPanel main.grid button{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:16px}
  #mgPanel main.grid button small{font-size:13px}
  #mgPanel main.suits{display:grid;grid-template-columns:1fr 1fr;align-content:start;gap:8px}
  #mgPanel main.suits button{margin:0;padding:9px;border-radius:13px;font-size:16px}
  #mgPanel main.suits small{display:block;color:inherit;font-size:13px}
  @media(max-width:740px){#mgPanel article{width:90vw;height:94vh}#mgPanel main.grid{grid-template-columns:repeat(4,minmax(0,1fr))}#mgPanel nav small{font-size:12px}}`
  box.append(style)
  let mode=0,suits=false,changing=false
  const filter=bar.querySelector('.filter'),wardrobe=bar.querySelector('.wardrobe'),note=bar.querySelector('small')
  const clean=s=>s.replace(/\s/g,'').toLowerCase()
  function draw(){
   if(changing||!box.isConnected)return
   grid.replaceChildren();grid.scrollTop=0
   search.hidden=filter.hidden=suits
   wardrobe.textContent=suits?'返回角色':'当前服装'
   grid.className=suits?'suits':'grid'
   const keyword=clean(search.value)
   if(suits){
    const r=rows.find(x=>x.id===current)
    if(!r)return
    note.textContent=(r.cn||r.name)+' · 灰色服装需安装 Live2D 包'
    for(const [id,label,local] of r.models){
     const b=document.createElement('button'),sub=document.createElement('small')
     b.disabled=!mgHome.available(current).includes(id)
     if(mgHome.outfit===id)b.className='primary'
     sub.textContent=id+' · '+(local?'内置':b.disabled?'未安装':'扩展')
     b.append(label||'服装 '+id.slice(4),sub)
     b.onclick=()=>{mgHome.dress(id);box.remove()}
     grid.append(b)
    }
    return
   }
   for(const r of rows){
    const id=r.id,has=owned.has(id)
    if((mode===1&&!has)||(mode===2&&has))continue
    const name=r.cn||roster[id]?.name||r.name
    if(!clean([id,name,r.name,r.title,...r.models.map(m=>m[0])].join(' ')).includes(keyword))continue
    const item=document.createElement('button'),avatar=document.createElement('img'),sub=document.createElement('small')
    item.dataset.cid=id;avatar.loading='lazy';avatar.src='/magica/'+r.image
    sub.textContent=(id===current?'当前看板':id===leader?'存档队长':has?'已持有':'仅展示')+' · '+mgHome.available(id).length+' 套'
    item.append(avatar,name,sub)
    if(id===current)item.className='picked'
    item.onclick=async()=>{
     if(changing)return
     if(id===current){suits=true;draw();return}
     changing=true
     try{await mgHome.select(id,leader,has);box.remove();if(!has)iosGame.notice('仅更换看板展示，队长不变')}
     catch(e){changing=false;iosGame.notice(e.message||String(e));draw()}
    }
    grid.append(item)
   }
   note.textContent=grid.children.length+' 人 · 仅展示不改变队长'
   if(!grid.children.length)grid.textContent='没有匹配的角色'
  }
  wardrobe.onclick=()=>{suits=!suits;draw()}
  filter.onclick=()=>{mode=(mode+1)%3;filter.textContent=['全部角色','已持有','仅展示'][mode];draw()}
  search.oninput=draw;draw();mgHome.expansion.then(draw)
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
