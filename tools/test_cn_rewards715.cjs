// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_rewards715.cjs <staged www/magica>
'use strict'
const fs = require('node:fs'), assert = require('node:assert/strict')
const {create,cut,cc,profile,now,r,src,path} = require('./test_cn_special50.cjs')
const read = file => fs.readFileSync(path+'/js/'+file+'.js','utf8')
const top = read('event/accomplish/EventAccomplishTop')
new Function(top)
assert(!top.includes('preloadImage('))
assert(top.includes('rewardPopup715(e,eventMaster.eventId)'))
assert(top.includes('js/view/item/ItemImgPartsView'))
const popup = Function('args','ajax','ItemImgParts715','setTimeout',
  cut(top,'function rewardPopup715(','var ItemImgParts715=arguments[12]')+'return rewardPopup715')
const common = read('_common/backboneCommon')
const imageModel = Function('return '+cut(common,'a.getRewardImgModel=function(a)',';a.itemSet=function(b)').slice('a.getRewardImgModel='.length))()
const badge = Function('k','return '+cut(read('view/user/GlobalMenuView'),'getBadgeText:function(a)',',addEventBadge:function').slice('getBadgeText:'.length))
const periods = Function('require',cut(src,'function periods71(','async function activity71(')+'return periods71')(r)(cc)
const clock = r('./content-clock'), early = r('./event-accomplish-selection').story1027
const three = r('./event-three-accomplish')
const counts = {1019:[0,0],1027:[30,30],1042:[15,25],1085:[14,14],1106:[14,14]}
const events = periods.filter(row=>row.kind==='踏破')
assert.deepEqual(events.map(x=>x.id).sort(),Object.keys(counts).map(Number))

// Use the original image decoder and exercise the actual popup callback
// for a cached image, late load, failure, and dismissal before scroll setup.
function open(page,id,mode) {
  let markup,prevented=false,timer,scroll=[]
  const ajax={getPageJson:()=>page},data=[],calls=[]
  const image={complete:mode==='cached',naturalWidth:mode==='missing'?0:868}
  function node(tag) {
    return {tag,children:[],appendChild(c){this.children.push(c)},
      insertRow(){const r=node('tr');this.appendChild(r);return r},
      insertCell(){const c=node('td');this.appendChild(c);return c}}
  }
  const inner={...node('inner'),ownerDocument:{createElement:node},querySelector:()=>image}
  const header={},el={querySelector:s=>s.includes('popScrollInner')?inner:header}
  const app={doc:{getElementById:()=>({textContent:'<img src="/'+id+'/reward_list.png">'})},
    isScrolled:()=>mode==='scrolled', getNativeObj:()=>({}),
    getRewardImgModel:imageModel,
    PopupClass:function(config,html,cb){
      assert.deepEqual(config,{popupType:'typeB',exClass:'rewardPopup'})
      markup=html;app.g_popup_instance=this;this.popupView={el};cb.call(this)
    },
    scrollSet:(...a)=>scroll.push(a),scrollRefresh:(...a)=>scroll.push(a)}
  class Item {
    constructor(opts){this.el=opts}
    render(){data.push(this.el);return this}
  }
  const show=popup([null,null,app,ajax,{getBaseData:()=>calls.push('images')}],ajax,Item,cb=>{timer=cb})
  show({preventDefault(){prevented=true}},id)
  assert(prevented)
  if(mode==='scrolled'){assert.equal(markup,undefined);return}
  if(id===1027)assert.equal(markup,'')
  else assert(markup.includes('/'+id+(id===1019&&page.offlineHowahowa.challenge===110?'/reward_list_a.png':'/reward_list.png')))
  if(image.onload)image.onload()
  if(mode==='dismissed')app.g_popup_instance=null
  timer()
  assert.deepEqual(scroll,mode==='dismissed'?[]:[['popScrollOuter','popScrollInner'],['popScrollOuter','popScrollInner',true]])
  if(id!==1027 && mode!=='missing'){assert.equal(data.length,0);return}
  if(id===1019){assert.equal(data.length,0);assert.match(inner.textContent,/缺少/);return}
  const sectors=page.userSectionList.map(x=>x.section).filter(s=>s?.eventId===id)
  assert.equal(data.length,sectors.length)
  const table=inner.children.find(x=>x.tag==='table')
  for(const [i,kind] of ['NORMAL','CHALLENGE'].entries()){
    const rows=sectors.filter(s=>s.parameter==='ACCOMPLISHTYPE='+kind).sort((a,b)=>a.sectionId-b.sectionId)
    rows.forEach((s,index)=>{
      const first=page.userQuestBattleList.find(x=>x.questBattle?.sectionId===s.sectionId).questBattleId
      const bound=id===1027?early.bind(cc,true,first):three.bind(cc,first)
      const rule=bound.battle.sectionRules[s.sectionId], code=rule.clearRewardCode
      assert.equal(code,s.clearRewardCode)
      assert.equal(rule.requiredQuestIds.length,5)
      const row=table.children[index].children,item=row[i+1].children[0]
      assert.equal(row[0].textContent,'BATTLE '+(index+1)*5)
      assert.equal(item.type,code.split('_')[0])
      assert.equal(String(item.model.quantity),code.split('_').at(-1))
      if(item.type==='ITEM')assert.equal(item.model.itemCode,code.split('_').slice(1,-1).join('_'))
      if(item.type==='GIFT')assert.equal(item.model.genericId,551)
      if(item.type.endsWith('PIECE'))assert.equal(item.model.piece.pieceId,Number(code.split('_')[1]))
      if(s.sectionId===502701){
        assert.equal(code,'ITEM_COMPOSE_ITEM_ALL_PP_5')
        assert.notEqual(code,bound.tables.questBattle[first].firstClearRewardCodes)
      }
    })
  }
  assert.deepEqual(calls,['images'])
}

for(const row of events)for(const [i,phase] of ['first','last'].entries()){
  const p=structuredClone(profile)
  p.contentClock={version:1,mode:'historical',anchor:row[phase],selectedAt:now}
  const {ctx}=create(p)
  const res=ctx.session.dispatch('GET','/magica/api/page/EventAccomplishTop','{}')
  assert.equal(res.status,200)
  const page=res.body,id=row.id,event=page.eventList.find(e=>e.eventId===id)
  assert.equal(event.endAt,clock.format(row.to))
  assert.match(badge({getPageJson:()=>page})(event.endAt),/为止$/)
  assert.equal((page.userSectionList||[]).filter(x=>x.section?.eventId===id).length,counts[id][i])
  const state=JSON.stringify(page)
  for(const mode of ['cached','delayed','missing','dismissed','scrolled'])open(page,id,mode)
  assert.equal(JSON.stringify(page),state)
}
console.log('V71.5 verified five Accomplish editions, both periods, badge dates, popup lifecycle and section settlement rewards')
