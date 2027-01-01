// SPDX-License-Identifier: GPL-3.0-only
// Render the shipped CN templates against every 1.8.9 schedule. No draw or save.
'use strict'
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict')
const root = require('node:path').resolve(process.argv[2])
const read = key => fs.readFileSync(root + '/' + key, 'utf8')
const src = read('engine.js')
const end = src.indexOf('async function run(){',src.indexOf('const decode=function readCompactCatalog'))
const decode = eval(src.slice(0,end) + 'return decode})()')
const data = decode(new Uint8Array(fs.readFileSync(root + '/master.bin')).buffer)
const schedules = [data.gacha.schedule, ...['ordinaryGacha','selectableGacha','supportObservedGacha']
    .flatMap(f => Object.values(data[f].pools).map(p => p.schedule))]
assert.equal(schedules.length, 1248)
const env = vm.createContext({})
vm.runInContext(read('js/libs/underscore-min.js'), env)
const _ = env._
function compile(file, id) {
    const html = _.template(read('template/' + file + '.html')).call({gachaScheduleList: schedules}, {})
    const part = html.match(new RegExp('<script[^>]+id="' + id + '"[^>]*>([\\s\\S]*?)</script>'))
    return _.template(part[1])
}
const row = compile('present/GachaHistory', 'gachaParts')
const top = compile('gacha/GachaTop', 'GachaTemp')
let view
env.define = (_,factory) => { view = factory(env._,{View:{extend: spec => spec}}) }
vm.runInContext(read('js/view/present/GachaHistoryPartsView.js'), env)
const images = html => Array.from(html.matchAll(/\bsrc=["']\/magica\/resource\/image_web\/([^"']+\.png)["']/g), m => m[1])
function render(s, fallback) {
    let html
    const receipt = Object.freeze({gachaSchedule: Object.freeze({...s, gachaKindList: []}), gachaScheduleId: fallback})
    view.render.call({model:{toJSON:()=>receipt},template:row,$el:{html:v=>{ html=v }}})
    const keys = images(html)
    assert.ok(keys.length <= 1)
    if (keys[0]?.startsWith('banner/')) assert.match(html,/class="gachaBanner announce"/)
    return keys[0]
}
const result = [], missing = new Set()
let borrowed = 0, blank = 0, replaced = 0
let paid=0, composite=0, posters=0
for (const model of schedules) {
    const {id,gachaType,imageBanner} = model
    const history = render({id,gachaType,imageBanner})
    assert.ok(history, 'Missing history image on ' + id)
    const draw = state => top.call(state,{model:{displayCardList:[], ...model}, campaignLink:false})
    const html = draw({})
    const art = images(html)
    const base=id>=1063&&id<=1067 ? 1063 : id>=1072&&id<=1076 ? 1072 : 0
    if (!base && gachaType==='RARE' && model.imageChara && !model.offlineMissingOriginalChara &&
        /^gacha_[0-9]+_card$/.test(model.imageChara) && !['gacha_001_card','gacha_210_card'].includes(model.imageChara)) {
        assert.doesNotMatch(html, /class=['"]displayCard['"]/)
        assert.ok(art.includes('gacha/'+model.imageChara+'.png'))
        composite++
    }
    assert.doesNotMatch(html,/paidSteps7111/)
    if (base) {
        const i=id-base, price=[30,50,100,200,200][i]
        assert.equal(gachaType,'RARE')
        assert.equal(model.viewParameterMap.IMAGE_DETAIL,undefined)
        assert.match(html,/class='displayCard'/)
        assert.match(html,/id="charaData"/)
        assert.ok(html.includes('card_'+model.displayCardList[0].cardId+'_l.png'))
        assert.deepEqual(art,['gacha/gacha_'+base+'_banner.png','gacha/gacha_'+base+'_card.png'])
        assert.equal(model.gachaKindList.length,1)
        assert.equal(model.gachaKindList[0].needQuantity,price)
        assert.equal(model.gachaKindList[0].displayTitle,'STEP '+(i+1)+'/5 有偿十连')
        paid++
    }
    if (gachaType.startsWith('SELECTABLE')) {
        const selected = draw({selectableCardId:40444,selectablePieceIdList:[1001]})
        art.push(...images(selected))
        if(model.offlineMissingOriginalBanner) {
            assert.ok(images(html).includes('gacha/gacha_'+id+'_card.png'))
            assert.ok(html.includes(_.escape(model.displayTitle)) && selected.includes(_.escape(model.displayTitle)))
            if(gachaType==='SELECTABLE_MEMORIA_PICKUP')assert.match(selected,/src="[/]magica[/]resource[/]image_native[/]memoria[/]memoria_1001_c.png"/)
            posters++
        }
        if (id === 216 && gachaType === 'SELECTABLE_PICKUP') {
            assert.match(html,/id='selectableBtn'/)
            assert.deepEqual(Array.from(html.matchAll(/card_([0-9]+)_m[.]png/g),v=>Number(v[1])),
                             model.displayCardList.map(c=>c.cardId))
            assert.equal(model.displayCardList.length,5)
            const shinobu=draw({selectableCardId:40464})
            assert.match(shinobu,/src='[/]magica[/]resource[/]image_native[/]card[/]image[/]card_40464_l[.]png'/)
            assert.doesNotMatch(shinobu,/lineup7111/)
            assert.match(selected,/card_40444_l\.png/)
            assert.deepEqual(art,[history,history])
            assert.equal(history,'banner/announce/banner_0200_m.png')
        }
    }
    if (id === 210) {
        assert.match(html,/card_40434_l\.png/)
        assert.equal(history,'banner/announce/banner_0194_m.png')
        assert.deepEqual(art,[history])
    }
    if (gachaType === 'STARTDASH') assert.equal(history,'banner/announce/banner_0119_m.png')
    else if (gachaType === 'SELECTABLE_TUTORIAL') assert.equal(history,'gacha/gacha_049_banner_s.png')
    else if (history.startsWith('gacha/')) {
        assert.equal(history, 'gacha/' + imageBanner + '_s.png')
    } else if (!imageBanner) blank++
    else if (imageBanner === 'gacha_001_banner') borrowed++
    else { missing.add(imageBanner); replaced++ }
    if ([407,1573].includes(id)) assert.equal(history,'gacha/gacha_001_banner_s.png')
    if (id >= 1063 && id <= 1067) assert.equal(history,'banner/gacha/gachabanner_1063_m.png')
    if (id >= 1072 && id <= 1076) assert.equal(history,'banner/gacha/gachabanner_1072_m.png')
    if (id === 1181) assert.equal(history,'banner/gacha/gachabanner_0730_m.png')
    result.push({id,gachaType,imageBanner,history,art})
}
assert.deepEqual([paid,composite,posters],[10,25,8])
assert.deepEqual([missing.size,replaced,borrowed,blank],[241,249,480,481])
assert.equal(render({gachaType:'SELECTABLE_PICKUP'},216),'banner/announce/banner_0200_m.png')
assert.equal(render({id:999999,gachaType:'SELECTABLE_PICKUP'}),undefined)
assert.equal(render({id:210,gachaType:'RARE',imageBanner:'gacha_361_banner'}),'gacha/gacha_361_banner_s.png')
assert.equal(render({id:999999,gachaType:'RARE',imageBanner:'../broken'}),undefined)
if (process.argv[3]) fs.writeFileSync(process.argv[3],JSON.stringify(result))
console.log('V71.11 CN views, 10 paid steps, 8 selectors and history:',result.length,'schedules,',missing.size,'absent names,',borrowed,'generic and',blank,'empty names resolved')
