'use strict';
const assert = require('node:assert/strict');
const read = require('node:fs').readFileSync;
const path = require('node:path');
const view = name => read(path.join(process.argv[2], 'js', name+'.js'), 'utf8');
const code=read(path.join(__dirname,'cn_frontend50.js'),'utf8');
const scope={};
require('node:vm').runInNewContext(code,scope);
const plain=x=>JSON.parse(JSON.stringify(x));
const same=(a,b)=>assert.deepEqual(plain(a),b);

function collection(rows) {
    const wrap=row=>row && {get:key=>row[key]};
    return {length:rows.length, get:id=>wrap(rows.find(x=>x.id===id)),
        findWhere:props=>wrap(rows.find(x=>Object.keys(props).every(k=>x[k]===props[k])))};
}
const old={id:'old',enabled:false,card:{charaNo:50}};
const current={id:'active',userCardId:'active',enabled:true,charaId:50};
const storage={userCardListEx:collection([current]),userCardList:collection([old,current]),
               userPieceList:collection([{id:'exists'}])};
const source=Object.freeze({userCardId1:'old',questEpisodeUserCardId:'old',questPositionId1:3,
    userCardId5:'absent',questPositionId5:8,rentalPieceSetId5:'r',switchNpcFlag5:true,
    userPieceId051:'exists',userPieceId011:'exists',userPieceId012:'missing'});
same(scope.deckSnapshot(source,storage),{userCardId1:'active',questEpisodeUserCardId:'active',
    questPositionId1:3,userPieceId011:'exists'});
const already=scope.deckSnapshot({...source,userCardId2:'active'},storage);
assert.equal(already.userCardId1,undefined);
assert.equal(already.questEpisodeUserCardId,'active');
assert.equal(source.userCardId1,'old');
const moves=['A','B'], owner=['B','C'];
for(const [type,deckType,expected] of [['quest',12,[]],['secondPartLast',105,['B']],
   ['extermination',72,['B']],['extermination',101,[]],['secondPartLast',71,[]]]) {
   same(scope.transferIds(type,{deckType,userCardIds:owner},moves),expected);
}
const sparse={userCardId1:'A',userCardId3:'B',questPositionId1:4,userPieceId014:'x',
    rentalPieceSetId1:'a',switchNpcFlag1:false,questPositionId3:7,rentalPieceSetId3:'b'};
scope.clearSlot(sparse,1);
same(sparse,{userCardId3:'B',questPositionId3:7,rentalPieceSetId3:'b'});
const mockUtil={deckDataCreate:deck=>deck, savePrmCreate:deck=>({
    userCardIds:['B'],questPositionIds:[7],rentalPieceSetIdList:[null,null,deck.rentalPieceSetId3]})};
const donor=scope.saveDonor(sparse,mockUtil,'extermination');
assert.equal(donor.rentalPieceSetIdList[0],'b');
assert.equal(donor.rentalPieceSetIdList[2],null);
assert.deepEqual(donor.questPositionIds,[7]);
const permutation={userCardId1:'B',userCardId2:'C'};
scope.alignRental(permutation,sparse);
assert.equal(permutation.rentalPieceSetId1,'b');
assert.equal(permutation.rentalPieceSetId2,null);
const scripted=view('formation/DeckFormation');
assert.match(scripted,/a\.holdDeck=null;a\.removeUserCardIdArr=\[\]/);
assert.ok(scripted.includes('!a.hasModel("userChapterList")'));

const run={location:'DeckFormation',currentExterminationDeckType:73,exterminationQuestBattleId:222,
    userRegularEventExterminationDifficulty:{regularEventId:2009,difficultyId:11},
    exterminationSectionData:90};
const post={type:'POST',data:'{}'},payload=Object.freeze({questBattleId:'222'});
scope.gearContext(post,run,payload,'#/DeckFormation/extermination');
assert.equal(JSON.parse(post.data).cnRaidDeck,'2009.11.90.73.222');
const get={type:'GET',data:'value=userCardList'};
Object.assign(run,{location:'MemoriaEquip',equipInfo:{},holdDeck:{deckType:71,deckCatType:'extermination'}});
scope.gearContext(get,run,null,'#/MemoriaEquip');
assert.equal(get.data,'value=userCardList');
run.holdDeck.deckType=73;
scope.gearContext(get,run,null,'#/MemoriaEquip');
assert.equal(get.data,'value=userCardList&cnRaidDeck=2009.11.90.73.222');

// Execute the actual patched memoria filter. One owned entry gets the old
// event effect in this page only. Reusing the list in another period resets it.
const js=view('util/CardUtil');
const filterSource=js.slice(js.indexOf('d.memoriaEventCheck=function'),js.indexOf('d.createCardList=function'));
const page={eventList:[],regularEventList:[{regularEventType:'EXTERMINATION',regularEventId:2009}],
    offlineExterminationPieces:{eventId:2009,owner:'p',owned:{A:17},skills:{
        17:{id:17,basePeriod:2010,regularEventId:2009,pieceId:5,regularEventDescription:'Bonus',
            regularEventArt1:{effectCode:'DAMAGE',effectValue:42}}
    }}};
const filter=Function('d','h','n','l',filterSource+'return d.memoriaEventCheck')(
    {},{each:(rows,fn)=>rows.forEach(fn)},{getPageJson:()=>page},{storage:{}});
const skill=Object.freeze({id:17,regularEventId:2010});
const makePiece=()=>({id:'A',userId:'p',archive:0,pieceId:5,piece:{pieceId:5,pieceSkill:skill},lbCount:0});
for(const mismatch of [{id:'B'},{archive:1},{userId:'other'},{pieceId:7}])
    assert.equal(filter({...makePiece(),...mismatch}),false);
const shown=filter(makePiece());
assert.equal(shown.regularEventEffect.DAMAGE,42);
assert.equal(shown.regularEventId,2009);
assert.equal(skill.regularEventId,2010);
page.regularEventList=[];
assert.equal(filter(shown).regularEventId,null);

const info={eventId:1023,sectionId:1,questBattleId:22};
const result={...info,id:'r',userId:'p',questBattleStatus:'SUCCESSFUL',offlineRaidBefore:{...info,resultId:'r'}};
const viewModel={userQuestResult:result,userQuestBattle:{...info},userQuest:{...info,userId:'p'},model:{gameUser:{userId:'p'}}};
for(let i=1;i<=3;i++){
    viewModel.userQuestBattle['missionMaster'+i]={};
    viewModel.userQuest['missionStatus'+i]=i===2?'NON_CLEAR':'CLEARED';
    result['clearedMission'+i]=i===1;
    result.offlineRaidBefore['missionStatus'+i]=i===3?'CLEARED':'NON_CLEAR';
}
assert.equal(scope.raidPrevious(viewModel),result.offlineRaidBefore);
result.offlineRaidBefore.resultId='stale';
assert.equal(scope.raidPrevious(viewModel),undefined);
const banner=Object.freeze({bannerId:1211,bannerLink:'#/StoryCollection/1212',
    startAt:'2024-04-08 15:10:00',endAt:'2024-04-22 14:59:59',
    imagePath:'/magica/resource/image_web/banner/announce/banner_0738'});
const timing={currentTime:'2024/04/08 16:00:00',eventList:[{eventId:1212,eventType:'DAILYTOWER',
    startAt:'2024/04/08 16:00:00',endAt:'2024/04/22 14:59:59'}]};
assert.equal(scope.eventBanners([banner],timing)[0].bannerLink,'#/EventDailyTowerTop');
timing.currentTime='2024/04/22 15:00:00';
assert.equal(scope.eventBanners([banner],timing)[0].bannerLink,'#/StoryCollection/1212');
console.log('V50 deck snapshots, scoped transfers and memoria, prior missions, event banners passed');
const raw={userSectionList:[{sectionId:502701,section:{sectionId:502701,eventId:1027,message:'JP',title:'I'}}],
           offlineAccomplishSelection:{schema:'accomplish-selection-page/v1',eventId:1027,readOnly:true}};
const translated=plain(raw);
translated.userSectionList[0].section.message='CN';
scope.eventProjection('/magica/api/page/EventAccomplishTop?value=x',raw,translated);
const projection=translated.offlineAccomplishSelection;
same(projection.cnSelectionOriginals[502701],{t:'I',m:'JP'});
assert.equal(raw.offlineAccomplishSelection.cnSelectionOriginals,undefined);
const top=view('event/accomplish/EventAccomplishTop');
const start=top.indexOf('function selectionOriginal(');
const restore=Function('return '+top.slice(start,top.indexOf('function historical(){',start)))();
const row=translated.userSectionList[0].section;
assert.equal(restore(row,projection).message,'JP');
assert.equal(restore({...row,message:'changed'},projection),null);
assert.equal(row.message,'CN');
const ordinary=plain(raw);
scope.eventProjection('/magica/api/quest/native/get',raw,ordinary);
same(ordinary,raw);

// Never change src: the stock carousel compares that literal in its tap guard.
scope.window={__MAGIA_OFFLINE_DOCUMENT__:true};
function carousel(leaf,kind='linkBtn',href='#/GachaTop/STARTDASH',ok=false) {
    const src='/magica/resource/image_web/banner/'+leaf;
    const attrs={src,'data-href':href}, callbacks={};
    const img={srcset:'',complete:ok,naturalWidth:ok?120:0,
        classList:{contains:name=>name==='mypageBanner'||name===kind},
        getAttribute:key=>attrs[key]??null,hasAttribute:key=>key in attrs,
        setAttribute:(key,value)=>{attrs[key]=value},
        addEventListener:(event,fn)=>{callbacks[event]=fn},
        removeEventListener:event=>{delete callbacks[event]}};
    const state={currentTime:'2020/01/10 00:00:00',gameUser:{
        startdashGachaExpiredAt:'2020/01/12 00:00:00',startdashMemoriaGachaExpiredAt:'2020/01/12 00:00:00'}};
    const rows=[{showMypage:true,imagePath:src.slice(0,-6),bannerLink:href,
        startAt:'2020-01-01 00:00:00',endAt:'2020-01-13 00:00:00'}];
    scope.carouselRetry({contains:()=>true,querySelectorAll:()=>[img]},rows,
        {passport:true,startDashGacha:true,startDashGachaMemoria:true},{getPageJson:()=>state},{storage:{}});
    return {img,attrs,callbacks,src,state};
}
for(const args of [['announce/banner_0119_m.png'],['gacha/gachabanner_0730_m.png','linkBtn','#/GachaTop/STARTDASH_MEMORIA'],
        ['common/banner_purchase_001_1_m.png','bannerPassport',null],['announce/banner_0317_m.png','lot2019',null]]) {
    const {attrs,callbacks,src}=carousel(...args);
    callbacks.error();
    assert.equal(attrs.srcset,src+'?cnCarouselRetry=1 1x');
    callbacks.error();
    assert.equal(attrs.srcset,'/magica/carousel50/'+path.basename(src)+' 1x');
    assert.equal(attrs.src,src);
    assert.equal(callbacks.error,undefined);
}
for(const mutate of [r=>r.attrs['data-href']='stale',r=>r.state.currentTime='2020/01/12 00:00:00',
    r=>r.img.hidden=true,r=>r.attrs.src='another.png',r=>r.img.naturalWidth=120]) {
    const r=carousel('announce/banner_0119_m.png');
    r.callbacks.error();
    mutate(r);
    r.callbacks.error();
    assert.equal(r.attrs.srcset,r.src+'?cnCarouselRetry=1 1x');
}
const unpinned=carousel('announce/banner_0730_m.png');
unpinned.callbacks.error();unpinned.callbacks.error();
assert.equal(unpinned.attrs.srcset,unpinned.src+'?cnCarouselRetry=1 1x');
const loaded=carousel('announce/banner_0119_m.png',undefined,undefined,true);
loaded.callbacks.load();
assert.equal(loaded.attrs.srcset,undefined);
assert.equal(loaded.callbacks.error,undefined);
console.log('V50 verified carousel retries and expiry guards passed');
