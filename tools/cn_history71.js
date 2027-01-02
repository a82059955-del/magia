// SPDX-License-Identifier: GPL-3.0-only
// Set a profile's civil clock for ordinary events. The service still admits
// each story, map, team, exchange and claim against the original catalog.
function periods71(c){
 const clock=require('./content-clock'),windows=/* WINDOWS71 */{}
 const story=new Map(c.storyCollection.eventStoryList.map(r=>[r.eventId,r.eventName]))
 const kinds={DAILYTOWER:'剧情活动',TRAINING:'特训',BRANCH:'分支',TOWER:'塔',
   WITCH:'魔女',STORYRAID:'团体战',PUELLA_RAID:'柱战',WALPURGIS:'团体战',
   APRILFOOL2018:'愚人节',ACCOMPLISH:'踏破',SINGLERAID:'单人讨伐'}
 const rows=new Map()
 function add(e,archive=false){
   const id=e.eventId,win=windows[id],kind=kinds[e.eventType]
   if(!kind||rows.has(id)||!Number.isSafeInteger(id))throw Error('活动表不匹配 '+id)
   const from=Math.max(clock.parse(clock.towerStartAt(e)),win?clock.parse(win[0]):0)
   const to=Math.min(clock.parse(e.endAt),win?clock.parse(win[1])-1000:Infinity)
   if(from>=to)throw Error('活动时间不匹配 '+id)
   // Prefer the first evening, after preview/maintenance banners and before
   // second-part unlocks. A second choice opens the last playable day.
   const evening=clock.parse(clock.format(from).slice(0,10)+' 20:00:00')
   const first=Math.min(to,Math.max(from+60000,evening))
   const last=Math.max(first,to-2*3600000)
   const name=String(e.name||story.get(id)||kind).replace(/[@＠\n]/g,' ')
   rows.set(id,{id,name,kind,from,to,first,last,archive,shopId:e.shopId})
 }
 for(const all of [c.dailyTowerEvents,c.eventBranchEvents,c.eventTower.events,c.eventTraining.events,c.eventWitchInstances])
   for(const value of Object.values(all))if(value.routesEnabled)add(value.eventWitchMaster||value.event)
 for(const e of c.activityTimeline.eventList)if(e.eventType==='APRILFOOL2018')add(e)
 for(const e of [c.historicalRaids.last,c.historicalRaids.pillar,c.walpurgis.event])add(e)
 for(const [key,[startAt,stop,eventType]] of Object.entries(windows)){
   if(eventType)add({eventId:Number(key),eventType,startAt,endAt:stop},true)
 }
 return [...rows.values()].sort((a,b)=>b.from-a.from||a.id-b.id)
}

// The period menu selects an active date, while the manual clock remains
// free to visit earlier dates. Reopening at 20:00:00 must not predate a
// settlement at 20:00:01. Only take progress belonging to this edition.
function activityDates7112(row,p){
 const clock=require('./content-clock'),state=p.state,uid=state.gameUser.userId,e=row.id
 let latest=row.from
 function observe(stamp){
   if(typeof stamp!=='string'||!/^\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d$/.test(stamp))return
   let n
   try{n=clock.parse(stamp)}catch{return}
   if(n>latest&&n<=row.to&&clock.format(n)===stamp)latest=n
 }
 if(p.kind!=='full-unlock'&&uid){
   for(const key of ['userQuestBattleList','userSectionList','userEventSingleRaidPointList']){
     for(const r of state[key]||[]){
       if(r?.userId!==uid||r.eventId!==e)continue
       for(const k of ['createdAt','firstClearedAt','lastClearedAt','clearedAt','completedAt'])observe(r[k])
     }
   }
   // Several Android raid handlers also check a failed attempt, partial
   // objective or multi-rank room. The common clear date can be wall time.
   const book={
     1008:p.dazeLocalAreas?.[5008111],1023:p.cross18Point11,1061:p.offlineBell1061FirstClock,
     1063:p.local1063Area11,1065:p.local1065Area11,1072:p.offlineCross1072FirstArea,
     1075:p.localRumors11?.[1075],1096:p.offlineNanoha1096First,1101:p.local1101Area11,
     1102:p.legendFirst1102,1109:p.dazeLocalAreas?.[5109111],1122:p.localRumors11?.[1122],
     1123:p.flower2021,1129:p.localBlue2021,1158:p.legendFirst1158
   }[e]
   function room(r){
     if(!r||r.owner!=null&&r.owner!==uid||r.event!=null&&r.event!==e)return
     for(const k of ['seen','opened','first','last','start','startAt','won','completed','winAt'])observe(r[k])
   }
   if(book?.owner===uid){
     room(book)
     for(const r of Object.values(book.rooms||{}))room(r)
     if(e===1075||e===1122)for(const r of Object.values(p.localRumorsChapter?.[e]||{}))room(r)
     if(e===1109)room(p.dazeLocalAreas?.[5109121])
     if(e===1102||e===1123){
       const trials=e===1102?p.jeanneTrials:p.flowerTrials1123
       for(const r of Object.values(trials||{}))if(r?.owner===uid&&r.event===e)room(r)
     }
     // 1061 records milliseconds. A 0 means undated imported progress.
     if(e===1061&&book.quest===5061011){
       for(const n of [book.seen,book.start,book.winAt].concat(book.killAt,book.starAt))
         if(Number.isSafeInteger(n)&&n>latest&&n<=row.to)latest=n
     }
     // 1096 records map dates separately from the wall-clock receipt.
     if(e===1096)for(const area of [book,book.area12,book.area21]){
       if(area?.owner!==uid)continue
       for(const mark of Object.values(area.cn1096MapTimes||{})){
         if(mark?.event===e&&mark.owner===uid)observe(mark.at)
       }
     }
   }
 }
 return {first:Math.max(row.first,latest),last:Math.max(row.last,latest)}
}

// The sidecar and clock share the same atomic auto-slot publication. The
// mirror, shop and special selections survive a date change independently.
async function activity71({arg,catalog,now,p,m,obj,store,revision,id,next,values,observed,commit,encode,read,date,fail}){
 const control=mirrorControl64(m,store,catalog,now),view=control.request('get')
 if(view.status!==200)fail('活动设置与档案不匹配')
 const state=view.body
 if(state.pending||p.nativePrologue?.phase==='opening')fail('请先完成当前战斗或剧情')
 if(!arg.axis)return {...state,slot:id,bank:revision,version71:observed}
 if(arg.slot!==id||arg.version71!==observed||arg.bank!==revision||arg.revision!==state.revision)
   fail('存档或活动已变更，请重新选择')
 let axis=arg.axis,selectionId=arg.selectionId,changed=false
 if(axis==='period'){
   const row=periods71(catalog).find(r=>r.id===arg.eventId)
   if(!row||!['first','last'].includes(arg.when))fail('无效的活动时间')
   if(p.state.user.tutorialId!=='TU997')fail('请先完成新手教学')
   const anchor=date(new Date(activityDates7112(row,p)[arg.when]).toISOString().slice(0,19))
   p.contentClock={version:1,mode:'historical',anchor,selectedAt:now()}
   axis='ordinary'
   selectionId='auto'
   changed=true
 }
 if(!['ordinary','special','shop'].includes(axis))fail('无效的活动类型')
 const row=state[axis].options.find(r=>r.id===selectionId)
 if(!row||!row.selectable||row.disabled&&!['group:default'].includes(row.id))
   fail(row?.reason||'未解锁或未收录该活动')
 if(state[axis].selectionId!==selectionId){
   const result=control.request('set',{axis,selectionId,expectedRevision:state.revision})
   if(result.status!==200)fail('活动条件已变化，请重新选择')
 }else if(!changed)return false
 if(changed)store.save('progress',p,revision)
 const raw=encode(m,obj)
 read(raw)
 values['auto_'+id]=raw
 await commit(values,next,observed,id)
 return true
}

// Keep native alert pages small on landscape phones. Always resolve an item
// against the filtered page, never against the unfiltered catalog index.
async function list71(ask,title,rows,caption,search){
 let page=0,filter=''
 const size=6
 for(;;){
   const items=filter?rows.filter(r=>search(r).toLowerCase().includes(filter)):rows
   const start=page*size,visible=items.slice(start,start+size)
   const choices=visible.map(caption)
   if(start+size<items.length)choices.push('下一页')
   if(page)choices.push('上一页')
   choices.push('搜索','返回')
   const picked=await ask(title,(items.length?'第 '+(page+1)+' / '+Math.ceil(items.length/size)+' 页':'没有匹配项')+
     (filter?' · '+filter:''),choices)
   if(visible[picked.index])return visible[picked.index]
   switch(choices[picked.index]){
     case '下一页':page++;break
     case '上一页':page--;break
     case '搜索':{
       const q=await ask('搜索'+title,'输入名称、类型或编号。清空可查看全部。',['查找','取消'],filter)
       if(q.index===0){filter=q.text.trim().toLowerCase();page=0}
       break
     }
     default:return
   }
 }
}

async function chooseHistory71(h,ask,catalog,p){
 const state=await h.manage('activity71'),clock=require('./content-clock')
 const label=r=>r.id.startsWith('shop:')?r.id.slice(5)+' · '+r.label:r.label
 const current=axis=>label(state[axis].options.find(r=>r.id===state[axis].selectionId))
 const token={slot:state.slot,bank:state.bank,version71:state.version71,revision:state.revision}
 const save=arg=>h.manage('activity71',{...token,...arg})
 const all=periods71(catalog),at=clock.time(p,Date.now())
 const active=all.filter(r=>r.from<=at&&at<=r.to)
 const ordinary=state.ordinary.selectionId==='none'?'已关闭':active.map(r=>r.id+' '+r.name).join('、')||'跟随档案时间'
 const title='历史活动'
 const choice=await ask(title,'普通活动 · '+ordinary+'\n特殊活动 · '+current('special')+'\n商店 · '+current('shop'),
   ['按日期选活动','特殊活动','活动商店','普通活动开关','返回'])
 if(choice.index===0){
   const row=await list71(ask,'选择活动',all,r=>r.id+' · '+r.name,r=>[r.id,r.name,r.kind,clock.format(r.from).slice(0,10)].join(' '))
   if(!row)return
   const gate=[1053,1198].includes(row.id)&&!require('./historical-raids').gate(p,catalog,row.id)
   const note=gate?'\n尚未满足主线前置条件。切换日期不会跳过前置关卡。':
     row.id===1015?'\n本期仅可回顾地图和已有进度，不能出击。':
     row.id===1019?'\n可回顾活动与已有进度，不能出击。完成教学的新号档首次进入时可看片头。':
     row.id===1020?'\n请从主页右上方的轮播横幅进入愚人节摄影页。同期剧情活动为 1019。':
     [1008,1023,1061,1063,1065,1072,1101,1129].includes(row.id)?'\n本期仅收录首个区域的首战。其他区域可按存档进度回顾。':
     row.id===1109?'\n本期收录前两个区域的首战。后续区域可按存档进度回顾。':
     row.id===1096?'\n本期收录第 1 章区域 1、2 的首战和第 2 章区域 1 的三档难度。':
     row.kind==='单人讨伐'?'\n可从剧情页的活动标签或主页活动横幅进入。关卡按档案时间、剧情和区域目标开放，部分仅供回顾。':
     row.archive?'\n历史关卡按已收录的地图和本档进度开放，部分仅供回顾。':''
   const times=activityDates7112(row,p)
   const dates=times.last>times.first?['first','last']:['first']
   const ok=await ask(row.name,row.kind+' · '+row.id+'\n将开启普通活动并修改本档时间。已有进度、镜界、特殊活动和指定商店保留。'+note+
     (times.first>row.first?'\n已按本档的活动进度调整可选时间。':''),
     [...dates.map(k=>clock.format(times[k])),'取消'])
   if(dates[ok.index])await save({axis:'period',eventId:row.id,when:dates[ok.index]})
   return
 }
 const axis=[null,'special','shop','ordinary'][choice.index]
 if(!axis)return
 const view=state[axis]
 const caption=r=>(r.id===view.selectionId?'✓ ':'')+(r.disabled?'未解锁 · ':'')+label(r)
 let row
 if(axis==='ordinary'){
   const v=await ask('普通活动开关','关闭后保留进度和档案时间。',[...view.options.map(caption),'返回'])
   row=view.options[v.index]
 }else{
   row=await list71(ask,axis==='special'?'特殊活动':'活动商店',view.options,caption,
     r=>[r.id,r.label,r.regularEventId,r.museumPeriodKey].join(' '))
 }
 if(!row||row.id===view.selectionId)return
 if(!row.selectable)throw Error(row.reason||'暂未开放')
 const note=axis==='shop'?[row.completionLabel,row.reason,'仅影响本档。兑换仍需对应货币，部分商品重新进店后会刷新限购次数。'].filter(Boolean).join('\n'):
   '仅影响本档，不改变游戏时间。'+(row.reason||'')
 const ok=await ask(label(row),note,['应用','取消'])
 if(ok.index===0)await save({axis,selectionId:row.id})
}
