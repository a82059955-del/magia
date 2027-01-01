// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_event_labels7111.cjs <staged www/magica>
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const web = require('node:path').resolve(process.argv[2])
const read = path => fs.readFileSync(web + '/' + path,'utf8')
const _ = require(web + '/js/libs/underscore-min.js')
const template = _.template(read('template/tutorial/TutorialNavi.html'))
for (const [type, eventId, words] of [
  ['dailytower',1164,['回忆留言','三种活动关卡','命运之瓶','百祸挑战','有爱丽']],
  ['singleraid',1075,['探索地图','区域任务','区域旗帜']]
]) {
  const model = {type:'event',eventDetail:true,eventType:type,eventId,
                 imgArr:words.map((_,i)=>'navi_0'+(i+1))}
  const raw = template({model})
  const slides = raw.split("<div class='elm'>").slice(1)
  assert.equal(slides.length, words.length)
  assert(raw.includes("id='eventDetailBtn'"))
  slides.forEach((slide,i)=>{
    assert(slide.includes('/'+type+'/'+eventId+'/'+model.imgArr[i]+'.png'))
    assert(slide.includes(words[i]))
  })
  assert(!template({model:{...model,eventId:1199}}).includes('cnGuide7111'))
  assert(!template({model:{...model,type:'tutorial'}}).includes('cnGuide7111'))
}
const css = read('css/event/singleraid/EventSingleRaidTop.css')
assert(css.includes('区域任务\\A完成数') && css.includes('content:"区域任务"'))
const page = read('js/event/dailytower/EventDailyTowerTop.js')
const start = page.indexOf('function showDialogue717(')
const body = page.slice(start,page.indexOf('function cnEndlessReferenceKey(',start))
const nodes = {}, querySelector = n => nodes[n] ??= {querySelector,style:{}}
const show = Function('b','cnAtoms',body+'return showDialogue717')(
  {doc:{querySelector}},require(web+'/js/event/dailytower/EventSelectionAtoms.js'))
const row = {sectionId:516498,charaId:1036,charaName:'丽',message:'甲＠乙'}
const native = {key:'516498',charaId:1036}
show(row,{textCn:'＠',native})
assert.equal(nodes['.serifFont'].innerHTML,'甲<br>乙')
show(row,{textCn:'',native:{...native,charaId:1001}})
assert.equal(nodes['.serifFont'].innerHTML,'')
show({...row,message:''},null)
assert.equal(nodes['.charaName'].textContent,'')
assert.equal(nodes['#EventDailyTower .charaSerif'].style.display,'none')
console.log('8 translated help slides, raid headers and speaker-safe caption fallback passed')
