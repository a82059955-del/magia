// SPDX-License-Identifier: GPL-3.0-only
// node tools/cn_gacha_calendar7111.cjs <staged www/magica> "2022-08-01 12:00:00" | --all
// --all lists eligible intervals, grouping steps. A date queries the actual
// GachaTop API against a new in-memory progress fixture (no user save I/O).
'use strict'
const fs=require('node:fs')
const first='2017/08/22 00:00:00', last='2024/07/31 14:59:59'
const format=ms=>new Date(ms).toISOString().slice(0,19).replaceAll('-','/').replace('T',' ')
function time(at) {
  const ms=Date.parse(at.replaceAll('/','-').replace(' ','T')+'Z')
  if (!Number.isFinite(ms) || format(ms)!==at) throw Error('Expected YYYY-MM-DD HH:MM:SS')
  return ms
}
function load(web) {
  const engine=fs.readFileSync(web+'/engine.js','utf8')
  const start=engine.indexOf('const permanentCards7111 =')
  const end=engine.indexOf('    function dispatch(method, url, input, committedRestart)',start)
  const run=engine.indexOf('async function run(){',engine.indexOf('const decode=function readCompactCatalog'))
  if (start<0 || end<start || run<end) throw Error('Expected a staged V71.11 engine')
  const scope=Function(engine.slice(start,end)+'\nreturn calendar7111')()
  const {r,decode}=Function('return '+engine.slice(0,run)+'return {r:require,decode}})()')()
  const catalog=decode(new Uint8Array(fs.readFileSync(web+'/master.bin')).buffer)
  return {catalog,scope,r}
}
function service({r,catalog},random,rows=new Map(),wall=Date.UTC(2026,11,1,12)) {
  const P=r('./profiles'), S=r('./session')
  const store=P.createStore({get:k=>rows.get(k)??null,set(k,v){rows.set(k,v);return true},list:()=>JSON.stringify([...rows.keys()])})
  if (!rows.size) {
    store.save('progress',P.createInitial(catalog,'progress',wall),0)
    store.select('progress')
  }
  const session=S.create({store,catalogs:{progress:catalog},now:()=>wall,random:random||Math.random})
  const read=()=>store.load('progress')
  function edit(fn) {
    const saved=read()
    fn(saved.profile)
    store.save('progress',saved.profile,saved.revision)
  }
  const clock=at=>edit(p=>{p.contentClock={version:1,mode:'historical',selectedAt:wall,anchor:time(at)}})
  function request(path,params={}) {
    const reply=session.dispatch(path.startsWith('page/')?'GET':'POST','/magica/api/'+path,JSON.stringify(params))
    if(reply.status!==200) throw Error(reply.body.errorCode||reply.status)
    return reply.body
  }
  const restart=(elapsed=0)=>service({r,catalog},random,new Map(rows),wall+elapsed)
  return {clock,request,edit,read,restart}
}
function label(c,s) {
  if (s.gachaType==='NORMAL') return '普通扭蛋（支援点）'
  if (s.id===385) return '★4魔法少女必得扭蛋'
  return s.displayTitle || c.calendar.gacha.find(r=>r.id===s.id)?.name || s.gachaKindList[0]?.name
}
function row(c,s) {
  const local=s.offlineSimulation?.policy==='cn-dated-permanent-gap-v1'
  const support=s.gachaType==='NORMAL'
  const rare=s.gachaGroupId===1 && s.gachaKindList.some(k=>k.beanKind==='RARE')
  return {ids:[s.id],name:label(c,s),type:s.gachaType,
    kind:support?'支援点':rare?'稀有常驻':s.gachaType.startsWith('STARTDASH')?'新手限定':
      s.gachaType.startsWith('SELECTABLE_MEMORIA')?'记忆自选':s.gachaType.startsWith('SELECTABLE')?'角色自选':'限时',
    startAt:s.startAt,endAt:s.endAt||null,source:local?'离线补位':'安卓 1.8.9'}
}
function all({catalog:c,scope}) {
  const ordinary=c.ordinaryGacha, groups=new Map()
  const active=ordinary.activeScheduleIds.map(id=>ordinary.pools[id])
    .concat(Object.values(c.selectableGacha.pools),Object.values(c.supportObservedGacha.pools))
  for (const p of active) {
    const s=p.schedule, h=p.historicalContract
    const steps=h?.kind==='STEPUP' ? h.stepCount : p.historicalStepup?.steps.length
    const key=h?.kind==='STEPUP' ? h.periodKey : s.id
    if (groups.has(key)) {
      const group=groups.get(key)
      if (!steps || group.startAt!==s.startAt || group.endAt!==s.endAt || group.steps!==steps)
        throw Error('Ambiguous schedule '+s.id)
      group.ids.push(s.id)
    } else {
      const rec=row(c,s)
      if (steps) { rec.kind='阶梯';rec.steps=steps }
      groups.set(key,rec)
    }
  }
  const rows=Array.from(groups.values())
  // A fallback is an interval of uncovered time. Separate those intervals
  // from archived periods even if they use the same transaction route.
  for (const kind of ['稀有常驻','支援点']) {
    const windows=rows.filter(r=>r.kind===kind).sort((a,b)=>a.startAt.localeCompare(b.startAt))
    const gap=(startAt,endAt)=>{
      if(startAt>endAt || startAt>last) return
      const view=scope(c,startAt,true)
      const family=kind==='稀有常驻'?view.ordinaryGacha:view.supportObservedGacha
      const matches=Object.values(family.pools).filter(p=>p.schedule.offlineSimulation?.policy==='cn-dated-permanent-gap-v1')
      if(matches.length!==1) throw Error('Uncovered '+kind+' at '+startAt)
      rows.push({...row(c,matches[0].schedule),startAt,endAt})
    }
    let cursor=first
    for (const w of windows) {
      gap(cursor,format(time(w.startAt)-1000))
      cursor=format(time(w.endAt)+1000)
    }
    gap(cursor,last)
  }
  return rows.sort((a,b)=>a.startAt.localeCompare(b.startAt)||a.ids[0]-b.ids[0])
}
if (require.main===module) {
  const [web,arg]=process.argv.slice(2)
  if (!web || !arg) throw Error('Usage: node cn_gacha_calendar7111.cjs www/magica YYYY-MM-DD|--all')
  const game=load(web)
  if (arg==='--all') console.log(JSON.stringify(all(game)))
  else {
    const at=arg.replaceAll('-','/')+(arg.length===10?' 12:00:00':'')
    if (at<first || at>last) throw Error('Outside the iOS historical clock')
    const api=service(game)
    api.clock(at)
    const top=api.request('page/GachaTop')
    const windows=all(game).filter(row=>row.startAt<=at && (!row.endAt || at<=row.endAt))
    const offers=top.gachaScheduleList.map(s=>{
      const rec=windows.find(w=>w.ids.includes(s.id))
      if (!rec) throw Error('Missing interval for '+s.id+' at '+at)
      return {...rec,currentId:s.id,enabled:s.enable!==false}
    })
    console.log(JSON.stringify({at:top.currentTime,offers},null,2))
  }
}
module.exports={load,all,service,time,format,first,last}
