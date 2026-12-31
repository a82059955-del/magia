# SPDX-License-Identifier: GPL-3.0-only
"""V50 offline iOS event views. Modify the staged web directory only.

Adapted from HiiragiNemu/ProgettoMagius-1 v1.8.9 (a90ec975).
cn_events50.json contains only edits for the original iOS page sources,
generated from CNRaid1129Opening and CNAccomplishOriginal. Each entry is
[start, end, replacement] in the LF-normalized Unicode input. No network,
Java, or Android environment is needed at build time.
"""
from hashlib import sha256
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
MARKER = '/* MG50 iOS event views */'
SCRIPT = (HERE/'cn_frontend50.js').read_text(encoding='utf8')


CAROUSEL = {
    'carousel50/banner_0119_m.png': 'a8ee40796a9e843a18cbfe99daed29be376856cbd6663e4861df5fc8baaf3f1e',
    'carousel50/banner_0317_m.png': '237d71b029de3c6e5df3f202a6def0b33942db93a7963182dafceab068f87ac7',
    'carousel50/banner_purchase_001_1_m.png': 'a4f78f51d5e92e75b280b974bf3f12f394461d57bfe622d81d013eedd75ee46e',
    'carousel50/gachabanner_0730_m.png': '767ebbfa8acc153d7b7ba91f3115564cf5edbf2700256d4eb3928bf6762723a5',
}


def call(name, args):
    # Inline helpers inside their own expressions. AMD aliases in the retail
    # bundle vary between pages and must not escape into another module.
    m = re.search(r'^function '+name+r'\(.*?^\}', SCRIPT, re.M | re.S)
    if not m:
        raise ValueError('Missing V50 adapter '+name)
    js = m[0]
    if name == 'saveDonor':
        js = js.replace('compactFlags(rebuilt, request)', call('compactFlags','rebuilt,request'))
    return '('+js+')('+args+')'


def formation():
    save = 'var e=f.model.toJSON(),l=t.savePrmCreate(e);'
    flags = 'if("endless"===d&&3>l.userCardIds.length)'
    discard = 'a.rentalReversFlag=!1;c.remove();a.holdDeck=null;'
    move = '20!==g.deckType&&(g=Q(g));g=t.deckDataCreate(g);'
    chapter = 'a.questBattleModel.questBattle.questBattleId+"",A.pageModelGet(this.needModelIdObj,null,b))'
    return [
        (save, save+'var mgTransfers50='+call('transferIds','d,l,a.removeUserCardIdArr')+';'),
        (flags, call('compactFlags','e,l')+';'+flags),
        ('q.startSe(1002),a.removeUserCardIdArr.length)', 'q.startSe(1002),mgTransfers50.length)'),
        ('a.removeUserCardIdArr.indexOf(m["userCardId"+B])','mgTransfers50.indexOf(m["userCardId"+B])'),
        (discard, discard+'a.removeUserCardIdArr=[];'),
        ('delete m["userCardId"+B],v=!0',call('clearSlot','m,B')+',v=!0'),
        ('m=t.deckDataCreate(m),m=t.savePrmCreate(m)','m='+call('saveDonor','m,t,d')),
        (move, call('alignRental','g,this.model.toJSON()')+';'+move),
        # A direct start from a banner can bypass the chapter page.
        (chapter, chapter.replace('this.needModelIdObj',
             '"quest"===d&&!a.hasModel("userChapterList")?this.needModelIdObj.concat([{id:"userChapterList"}]):this.needModelIdObj')),
    ]


def equipment():
    check = 'd.memoriaEventCheck=function(a){if(!a)return!1;'
    skill = 'd=4>e?a.piece.pieceSkill:a.piece.pieceSkill2;'
    base = 'if((e=d.eventId)&&0<=b.indexOf(e))'
    return [
        ('a=e.findWhere({id:a});var c=a.toJSON();c.equipDeck.push(d)',
         'a=e.findWhere({id:a});if(!a)return;var c=a.toJSON();c.equipDeck.push(d)'),
        ('a=e.findWhere({id:a}),b=a.toJSON(),b.equipDeck.push("pieceSet"),a.set(b,{silent:!0})',
         'a=e.findWhere({id:a}),a&&(b=a.toJSON(),b.equipDeck.push("pieceSet"),a.set(b,{silent:!0}))'),
        (check, check+"""var mgPrev50=a.regularEventType==='EXTERMINATION'&&a.regularEventId&&a.regularEventEffect;
          if(mgPrev50){a.regularEventType=a.regularEventId=a.regularEventEffect=null;a.eventDescription='';}"""),
        ('if(0==b.length||!a.piece||!a.piece.pieceSkill)return!1;',
         'if(0==b.length||!a.piece||!a.piece.pieceSkill)return mgPrev50?a:!1;'),
        (skill, skill+'if(!d)return mgPrev50?a:!1;var mgBase50=d;d='+
             call('activePiece','a,d,c,n.getPageJson().offlineExterminationPieces')+';'),
        (base,'d=mgBase50;'+base),
        ('a.regularEventId||a.unprotectLimitFlag?a:!1','a.regularEventId||a.unprotectLimitFlag||mgPrev50?a:!1'),
    ]


def stages():
    stage = 'this.stageModels[c-1]=new d.Model(f)'
    lock = 'setTimeout(function(){b.androidKeyStop=!0},700)'
    clear = 'stageClear:function(){'
    # A stage whose last mini was unequipped cannot fire webkitAnimationEnd.
    # Keep the normal animation and callback whenever a mini exists.
    return [
        (stage, """if(f.battleStatus==='CONQUERED'){
          if(f.deck && Array.isArray(f.deck.cardList)){
            var mgVisible50=f.deck.cardList.filter(function(row){
              return row && row.card && row.card.miniCharaNo!=null && row.card.miniCharaNo!=='';
            });
            f.deck=mgVisible50.length?Object.assign({},f.deck,{cardList:mgVisible50}):'';
          }
          if(f.deck==='' && r==='start' && m && m.questBattleId===d.clearID && d.clearCount>0)
            this.mgMissing50=m.questBattleId;
        }"""+stage),
        (lock, 'this.mgMissing50?setTimeout(h.bind(this.stageClear,this),1200):'+lock),
        (clear, clear+"""if(this.mgMissing50){
          if(this.mgCleared50||n!==this||!d||!d._clearFlag||!e||e.playedQuestBattleId!==this.mgMissing50||
             !b.doc.documentElement.contains(this.el)||!this.stageModels[this.clearIndex]||
             this.stageModels[this.clearIndex].get('battleStatus')!=='CONQUERED'||
             this.stageModels[this.clearIndex].get('questModel').questBattleId!==this.mgMissing50)return;
          this.mgCleared50=true;b.androidKeyStop=true;
        }"""),
    ]


def changes():
    cards = 'a.storage.userCardListEx||A.createCardList();'
    model = 'console.log("_model.formationSheet", b);'
    once = 'a={url:"/magica/api/page/"+c.location,type:e,dataType:"json",data:t};'
    mission = 'var b=l.findWhere(this.oldQuestBattle,{questBattleId:this.userQuestResult.questBattleId});'
    home = 'this.$el.html(this.template({model:c,'
    side = 'g.each(b,function(b,f){if(!c){f=b.endAt'
    images = 'this.bannaerLength=this.el.getElementsByClassName'
    christmas = ('/*CN_1117_BADGE_SLOT*/if(this.eventType==="DAILYTOWER"&&this.model.get("eventId")===1117)'
                 '{this.el.style.right="390px";this.el.style.top="-webkit-calc(100% - 320px)";}')
    return {
        'formation/DeckFormation':formation(),
        'formation/DeckFormationUtil':[(cards,cards+'c='+call('deckSnapshot','c,a.storage')+';')],
        'event/accomplish/EventAccomplishDeck':[(model,model+'b='+call('deckSnapshot','b,a.storage')+';')],
        'util/CardUtil':equipment(),
        '_common/ajaxControl':[(once,once+call('gearContext','a,c,d,location.hash')+';')],
        'view/quest/QuestResultView':[(mission,mission+'if(!b)b='+call('raidPrevious','this')+';')],
        'regularEvent/extermination/RegularEventExterminationBattleSelect':stages(),
        'view/user/BannerView':[
            (home,'c='+call('eventBanners','c,h.getPageJson()')+';'+home),
            (side,'b='+call('sumoBanner','b,h.getPageJson()')+';'+side),
            (images,call('carouselRetry','this.el,c,b,h,a')+';'+images),
        ],
        'view/user/GlobalMenuView':[(christmas,'')],
    }


def digest(text):
    return sha256(text.encode()).hexdigest()


def raid_supplements(root):
    """Restore the missing GroupRaid AMD imports from the supplied CN bundle."""
    target = root/'js/quest/puellaHistoria/lastBattle'
    source = root/'js/event/EventWalpurgis'
    supplied = {}
    if not (target/'parts/GroupRaid/NativeMain.js').is_file():
        # The repository's reduced QA directory omits both group view trees.
        return supplied
    popup = 'parts/GroupRaid/MainBossPopup.js'
    if not (target/popup).exists():
        code = (source/popup).read_text(encoding='utf8')
        code = code.replace('event/EventWalpurgis/','quest/puellaHistoria/lastBattle/')
        code = code.replace('EventWalpurgisRaidPrm','PuellaHistoriaLastBattleGroupRaidPrm')
        code = code.replace('exClass:"MainBossPopup"','exClass:"puellaHistoriaLastBattleMainBossPopup"')
        code = code.replace('.MainBossPopup .popupTextArea','.puellaHistoriaLastBattleMainBossPopup .popupTextArea')
        code = code.replace('startQuest({battleType:"main"','startQuest({pageType:"groupRaid",battleType:"main"')
        if digest(code.replace('\n',''))!='5f40563c6d901dce7beb4e3771e4097ea5e1799d68f21ad208cc0cc8689e35c1':
            raise ValueError('Group raid main popup source changed')
        supplied[target/popup] = code
    template = root/'template/quest/puellaHistoria/lastBattle/SubBossPopup.html'
    if not template.exists():
        supplied[template]=(root/'template/event/EventWalpurgis/SubBossPopup.html').read_text(encoding='utf8')
    # Keep the 202 period-appropriate stamps. The later 1212 additions remain
    # available in the original list. Use the local edition's eight messages.
    stamps = 'json/stamp/list.json'
    if not (target/stamps).exists():
        released=json.loads((source/stamps).read_bytes())['stampList'][:202]
        text=json.dumps({'stampList':released},indent=2)
        if digest(text)!='cce2735c94e3195d0b5880cf693a9548fbf5899e554c8c52fbffbe471d20576f':
            raise ValueError('Group raid stamp references changed')
        supplied[target/stamps]=text
    messages = 'json/stamp/commentList.json'
    if not (target/messages).exists():
        text=(source/messages).read_text(encoding='utf8')
        if len(json.loads(text)['commentList'])!=8:
            raise ValueError('Group raid comment list changed')
        supplied[target/messages]=text
    return supplied


def accomplish_display(text):
    comparison='var shown=JSON.parse(JSON.stringify(copy));'
    if text.count(comparison)!=1:
        raise ValueError('V50 historical event comparison changed')
    text=MARKER+'\n'+text.replace(comparison, """var bound=cap.mgShown50&&cap.mgShown50[s.sectionId];
  var shown=bound?{charaName:bound.n,title:bound.t,message:bound.m}:copy;""")
    return text


def stage_frontend50(root):
    root=Path(root)
    # Imported images always have priority on /magica/resource/. Keep the
    # four verified local fallbacks on a separate, package-only route.
    backups={}
    for relative,expected in CAROUSEL.items():
        path=root/relative
        raw=(HERE.parent/'original/cn-offline/Carousel50'/path.name).read_bytes()
        if sha256(raw).hexdigest()!=expected:
            raise ValueError('V50 carousel image mismatch: '+relative)
        if not path.exists() or path.read_bytes()!=raw:
            backups[path]=raw
    changed=raid_supplements(root)
    data=json.loads((HERE/'cn_events50.json').read_bytes())
    # Keep CN display localization separate from historical source checks.
    # The Android adapter assumes a global JSON.parse hook. iOS V48.5 only
    # translates explicit display copies. Compare the bound presentation,
    # not a second pass through the translator.
    engine=root/'engine.js'
    if engine.is_file():
        code=engine.read_text(encoding='utf8')
        anchor='return root.mgTranslatePage40(pageObject40(body),null,asObject);'
        if 'function eventProjection(' not in code:
            if code.count(anchor)!=1:
                raise ValueError('V50 historical display path changed')
            changed[engine]=code.replace(anchor, 'return '+call('eventProjection',
                'info.path,body,root.mgTranslatePage40(pageObject40(body),null,asObject)')+';')
    for name,rule in data.items():
        path=root/name
        source=path.read_text(encoding='utf8')
        if name.endswith('/EventAccomplishTop.js') and source.startswith(MARKER):
            continue
        if digest(source)==rule['target']:
            if name.endswith('/EventAccomplishTop.js'):
                changed[path]=accomplish_display(source)
            continue
        if digest(source)!=rule['source']:
            raise ValueError('V50 historical source mismatch: '+name)
        out=[]
        pos=0
        for start,end,addition in rule['edits']:
            if not pos<=start<=end<=len(source):
                raise ValueError('Bad V50 event edit: '+name)
            out.extend((source[pos:start],addition))
            pos=end
        text=''.join(out)+source[pos:]
        if digest(text)!=rule['target']:
            raise ValueError('V50 historical result mismatch: '+name)
        if name.endswith('/EventAccomplishTop.js'):
            text=accomplish_display(text)
        changed[path]=text
    for name,replacements in changes().items():
        path=root/'js'/(name+'.js')
        source=path.read_text(encoding='utf8')
        if source.startswith(MARKER):
            continue
        for old,new in replacements:
            if source.count(old)!=1:
                raise ValueError('V50 user interface anchor changed: '+name+' '+old[:60])
            source=source.replace(old,new,1)
        changed[path]=MARKER+'\n'+source
    for path,source in changed.items():
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_text(source,encoding='utf8')
    for path,raw in backups.items():
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(raw)
    print('V50 staged event views:',len(changed),'carousel backups:',len(backups))
    return len(changed)
