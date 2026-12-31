# SPDX-License-Identifier: GPL-3.0-only
"""Translate only the native battle display projection with the existing CN tables."""

import json
from pathlib import Path
from struct import unpack_from


def _source_index(web, cast):
    """Project just the original display keys from the staged MCATBIN1.

    A subquest can have its own title. Match both section and original text,
    including quest IDs whose final digit cannot simply be stripped. Keep
    card aliases such as 10424 'Drei' separate from the character name.
    """
    data = (web / 'master.bin').read_bytes()
    count, root, size = unpack_from('>III', data, 8)
    if data[:8] != b'MCATBIN1' or size != len(data) - 20 or root >= count:
        raise ValueError('Invalid V61 battle catalog')
    offsets = []
    pos = 20
    for _ in range(count):
        offsets.append(pos)
        tag = data[pos]
        pos += 1
        if tag == 3:
            pos += 8
        elif tag >= 4:
            length = unpack_from('>I', data, pos)[0]
            pos += 4
            if tag == 4:
                pos += length
            elif tag == 5:
                pos += 4 * length
            elif tag == 6:
                pos += (12 if length > 16 else 8) * length
            else:
                raise ValueError('Unknown V61 battle catalog tag')
    if pos != len(data):
        raise ValueError('Unexpected V61 battle catalog length')

    def value(index):
        if index is None:
            return None
        at = offsets[index]
        if data[at] == 3:
            return int(unpack_from('>d', data, at + 1)[0])
        length = unpack_from('>I', data, at + 1)[0]
        if data[at] == 4:
            return data[at + 5:at + 5 + length].decode('utf8')
        if data[at] == 6:
            pairs = (unpack_from('>II', data, p) for p in range(at + 5, at + 5 + length * 8, 8))
            return {value(k): v for k, v in pairs}
        return None

    catalog = value(root)
    tables = value(catalog['tables'])
    aliases = {}
    for card, index in value(tables['card']).items():
        row = value(index)
        name = value(row.get('cardName'))
        if name and name != cast.get(str(value(row.get('charaNo'))), [None])[0]:
            aliases[card] = name
    translations = json.loads((web / 'js/libs/sectionList.json').read_text(encoding='utf8'))
    translated = {str(row['sectionId']): row.get('title') for row in translations}
    titles = {}
    for key, index in value(tables['section']).items():
        title = value(value(index).get('title'))
        if title and translated.get(key) and title != translated[key]:
            titles[key] = title
    sections = {}
    for quest, index in value(tables['questBattle']).items():
        section = value(value(index).get('sectionId'))
        if section and str(section) != quest[:-1]:
            sections[quest] = section
    # Some sections were already translated in the master while the
    # corresponding native scenario retained its Japanese heading. Only use
    # a single unambiguous native title per section and check it at runtime.
    alternatives = {}
    for quest, index in value(value(catalog['battle'])['quests']).items():
        section = str(sections.get(quest, quest[:-1]))
        if section not in translated:
            continue
        native = value(value(index).get('native')) or {}
        scenario = value(native.get('scenario')) or {}
        title = value(scenario.get('title'))
        if title:
            alternatives.setdefault(section, set()).add(title)
    extra = {}
    for section, variants in alternatives.items():
        if len(variants) != 1:
            continue
        title = next(iter(variants))
        if (title != translated[section] and title != titles.get(section)
                and title != 'イベントクエスト'
                and any('ぁ' <= ch <= 'ヶ' for ch in title)
                and (section not in titles or section in ('310424', '311034'))):
            extra[section] = title

    # CN sends the position as formationId, not the place skill ID.
    # Match the exact icon and both source strings before using the dictionary.
    places = {}
    for index in value(tables['formationSheet']).values():
        sheet = value(index)
        for pos in range(1, 10):
            skill = value(sheet.get('placeSkill'+str(pos)))
            if not skill:
                continue
            key = tuple(value(skill.get(k)) for k in ('groupId', 'name', 'shortDescription'))
            ident = value(skill.get('id'))
            if None not in key and ident:
                places[key] = ident if places.get(key, ident) == ident else None
    return {'cast': cast, 'aliases': aliases, 'titles': titles, 'sections': sections,
            'extra': extra, 'places': [[*k, v] for k, v in places.items() if v]}


_JS = r'''
    // The native GET bypasses the page translator. Leave the paid session,
    // result roster, story commands and all skill/effect identities untouched.
    window.mgBattleText61=(function(){
      const {cast,aliases,titles,sections,extra,places}=__KEYS61__;
      const placeMap=new Map(places.map(([icon,n,d,id])=>[JSON.stringify([icon,n,d]),id]));
      // The CN enemy book ends at 159. Supplemental labels apply only to
      // enemyList.name, including adversaries with a disguised character ID.
      const otherEnemies=new Map(Object.entries({
        "獄門の魔女":"狱门的魔女","二木市の魔法少女":"二木市的魔法少女",
        "二木市の魔法少女(幹部)":"二木市的魔法少女（干部）",
        "ネオマギウス(黒羽根)":"Neo-Magius（黑羽）","ネオマギウス(白羽根)":"Neo-Magius（白羽）",
        "時女一族の魔法少女":"时女一族的魔法少女","時女一族の魔法少女(幹部)":"时女一族的魔法少女（干部）",
        "鏡の魔女":"镜之魔女","象徴の魔女":"象征魔女","結界の入口":"结界入口",
        "悦ぶ サファイアの唇":"愉悦的蓝宝石之唇","従順な ルビーのへそ":"顺从的红宝石之脐",
        "振動する アクアマリンの踵":"震动的海蓝宝石之踵","陥るは ターコイズの耳":"坠落的绿松石之耳",
        "麗しい 真珠の眼":"美丽的珍珠之眼","健やかなる オパールの首":"健壮的蛋白石之首",
        "漂う ダイヤモンドの髪":"飘荡的金刚石之发","止まる ガーネットの小指":"静止的石榴石之小指",
        "肉焼きの魔女":"烤肉魔女","石中魚の魔女":"石中鱼魔女","うしのモウタロウのウワサ":"小牛哞太郎的传闻",
        "こねこのゴロゴロのウワサ":"小猫咕噜咕噜的传闻","ぶたのピグルスのウワサ":"小猪皮格鲁斯的传闻",
        "覗き見城下町のウワサ":"窥视城下町的传闻","批評家の魔女の手下":"评论家魔女的手下",
        "批評家の魔女":"评论家魔女","くまのこのゆめ":"小熊的梦","やぎのこのゆめ":"小山羊的梦",
        "くるみ割りの魔女":"胡桃夹子之魔女","鳥かごの魔女の手下":"鸟笼魔女的手下",
        "落書きの魔女":"涂鸦魔女","暗闇の魔女の手下":"黑暗魔女的手下","芸術家の魔女の手下":"艺术家魔女的手下",
        "ヨロイの魔物Ⅰ":"铠甲魔物Ⅰ","ヨロイの魔物Ⅱ":"铠甲魔物Ⅱ","銀の魔女":"银之魔女",
        "影の魔女":"影之魔女","ハコの魔女":"箱之魔女","芸術家の魔女":"艺术家魔女","鳥かごの魔女":"鸟笼魔女",
        "暁美ほむら(眼鏡ver.)":"晓美焰（眼镜）","bst/ミラー":"小丘比/镜像"
      }));
      const monsters={
        "委員長の魔女":101,"委員長の魔女の手下":102,"砂場の魔女":103,"砂場の魔女の手下":104,
        "立ち耳の魔女":105,"立ち耳の魔女の手下":106,"羊の魔女":107,"羊の魔女の手下":108,
        "絶交階段のウワサ":109,"絶交南京錠のウワサ":110,"屋上の魔女":111,"屋上の魔女の手下":112,
        "マチビト馬のウワサ":113,"口寄せ絵馬のウワサ":114,
        "象徴の魔女の手下Ⅰ":115,"象徴の魔女の手下Ⅱ":116,"象徴の魔女の手下Ⅲ":117,"象徴の魔女の手下Ⅳ":118,
        "鏡の魔女の手下Ⅰ":119,"鏡の魔女の手下Ⅱ":120,"鏡の魔女の手下Ⅲ":121,"鏡の魔女の手下Ⅳ":122,
        "？？？魔女の手下":123,"ミザリーリュトンのウワサ":124,"ミザリーオウルのウワサ":125,
        "振子の魔女":126,"振子の魔女の手下":127,"名無し人工知能のウワサ":128,"名無しメールのウワサ":129,
        "薔薇園の魔女の手下":130,"子守の魔女":131,"子守の魔女の手下":132,
        "記憶キュレーターのウワサ":133,"記憶スタッフのウワサ":134,"チョコレートの魔女":135,
        "チョコレートの魔女の手下":136,"イキガミの魔女":137,"イキガミの魔女の手下":138,
        "キレートビッグフェリスのウワサ":139,"キレートマスコットのウワサ":140,
        "ゴムの魔女":141,"ゴムの魔女の手下":142,"フラワースピーカーのウワサ":143,
        "女王グマのウワサ":146,"兵隊グマのウワサ":147,"働きグマのウワサ":148,
        "神浜聖女のウワサ":144,"薔薇園の魔女":145,"流浪の魔女":149,"流浪の魔女の手下":150,
        "犬の魔女":151,"犬の魔女の手下":152,"お菓子の魔女":153,"お菓子の魔女の手下":154,
        "幸福の魔女":155,"幸福な魔女":156,"幸福の魔女の手下":157,"幸福な魔女の手下":157,
        "舞台装置の魔女":158,"舞台装置の魔女の手下":159
      };
      const missions=new Map();
      for(const {source,target} of Object.values(cn.questMissionDescriptionMap)){
        if(source&&target)missions.set(source,missions.has(source)&&missions.get(source)!==target?null:target);
      }
      const num=id=>Number.isSafeInteger(id)&&id>0;
      const row=o=>o&&typeof o==="object"&&!Array.isArray(o);
      function fields(o,values){
        let out=o;
        for(const key of Object.keys(values)){
          const next=values[key],old=o[key];
          if(typeof next!=="string"||!next.trim()||typeof old!=="string"||!old.trim()||old===next)continue;
          if(out===o)out={...o};
          out[key]=next;
        }
        return out;
      }
      function list(o,key,project){
        const rows=o[key];
        if(!Array.isArray(rows))return o;
        let out=rows;
        rows.forEach((r,i)=>{
          if(!row(r))return;
          const next=project(r,i);
          if(next===r)return;
          if(out===rows)out=rows.slice();
          out[i]=next;
        });
        return out===rows?o:{...o,[key]:out};
      }
      function exact(type,id,key,source){
        const hit=cn.runtimeEntityFieldMap[JSON.stringify([type,String(id)])]?.[key]?.[source];
        return hit?.source===source?hit?.target:undefined;
      }
      const compact=s=>typeof s==="string"?s.replace(/[\s　]/g,""):"";
      const humanNames=new Map();
      for(const [id,[jp]] of Object.entries(cast)){
        const key=compact(jp),name=cn.charaList[id]?.name;
        if(key&&name)humanNames.set(key,humanNames.has(key)&&humanNames.get(key)!==name?null:name);
      }
      function enemyName(raw){
        if(otherEnemies.has(raw))return otherEnemies.get(raw);
        const [,source,suffix]=/^(.*?)(\/ミラー|\(ミラー\)|（ミラー）|？)?$/.exec(compact(raw))||[];
        const name=humanNames.get(source);
        return name&&name+(suffix||"").replace("ミラー","镜像");
      }
      function actor(o,enemy=false){
        const card=o.cardId,character=o.charId??(num(card)?Math.floor(card/10):o.charaNo??o.charaId);
        const chara=num(character)&&cn.charaList[character];
        if(!chara){
          if(!enemy||typeof o.name!=="string")return o;
          const [,base,suffix]=/^(.*?)(\[[^[\]]+\]|\([白黒]\))?$/.exec(o.name)||[];
          const human=enemyName(base);
          const text=human||cn.enemyList[monsters[base]]?.name;
          return fields(o,{name:text&&text+(suffix||"").replace("闇","暗").replace("黒","黑")});
        }
        if(card!=null&&(!num(card)||Math.floor(card/10)!==character))return o;
        const base=cn.cardList[card]?.cardName||chara.name;
        const [source,title]=cast[character]||[];
        const old=compact(o.name);
        let name;
        if(source&&old===compact(source)||aliases[card]&&o.name===aliases[card])name=base;
        if(!name&&enemy)name=enemyName(o.name);
        if(source&&title&&chara.title&&old===compact(source+title))name=base+" "+chara.title;
        if(source&&title&&chara.title&&old===compact(source+"（"+title+"）"))name=base+"（"+chara.title+"）";
        const id=o.endMessageId;
        const message=num(id)&&id>=43&&id<=45&&cn.charaMessageList[character+"_"+id];
        return fields(o,{name,endMessage:message?.message});
      }
      function skill(o,category,id,table){
        if(!num(id))return o;
        const t=table[id];
        if(!t||t.type&&o.type&&t.type!==o.type&&!(t.type==="ABILITY"&&o.type==="STARTUP"))return o;
        // A rebalanced connect can have the old ID with a new group and
        // effect ranks. Only the exact reviewed text applies to that variant.
        const reviewed=exact(category,id,"shortDescription",o.description)||exact(category,id,"description",o.description);
        if(!runtimeSkillGroupAllowed(category,id,{groupId:o.icon}))
          return reviewed?fields(o,{name:t.name,description:reviewed}):o;
        const hit=cn.runtimeNameMap[JSON.stringify([category,String(id),o.name])];
        const name=exact(category,id,"name",o.name)||hit?.target||t.name;
        const desc=reviewed||t.shortDescription;
        return fields(o,{name,description:desc,shortDescription:t.shortDescription});
      }
      function navi(o){
        return row(o)?list(o,"talk",r=>{
          const who=r.charId??r.charaNo??r.charaId;
          const msg=num(who)&&num(r.messageId)&&cn.charaMessageList[who+"_"+r.messageId];
          return fields(actor(r),{message:msg?.message});
        }):o;
      }
      return function(data,questBattleId){
        if(!row(data))return data;
        let out=list(data,"playerList",p=>actor(p));
        out=list(out,"waveList",w=>list(w,"enemyList",e=>actor(e,true)));
        out=list(out,"connectList",s=>skill(s,"CARD_SKILL",s.connectId,cn.cardSkillMap));
        out=list(out,"magiaList",s=>{
          const id=s.magiaId;
          if(!num(id))return s;
          const level=id%10,base=Math.floor(id/10);
          if(level>=1&&level<=5&&(s.level==null||s.level===level)&&cn.cardList[base])
            return skill(s,"CARD_MAGIA",base,cn.cardMagiaMap);
          return skill(s,"CARD_MAGIA",id,cn.cardMagiaMap);
        });
        out=list(out,"doppelList",s=>num(s.doppelId)&&s.doppelId%100===0?
          skill(s,"DOPPEL_CARD_MAGIA",s.doppelId/10+8,cn.doppelCardMagiaMap):s);
        out=list(out,"memoriaList",s=>s.displayType==="EMOTION"?
          skill(s,"EMOTION_SKILL",s.memoriaId,cn.emotionSkillMap):
          skill(s,"PIECE_SKILL",s.memoriaId,cn.pieceSkillMap));
        out=list(out,"formationJsonObjectList",s=>{
          const id=placeMap.get(JSON.stringify([s.icon,s.name,s.description]));
          return id?fields(s,{name:cn.placeSkillMap[id]?.name,description:cn.placeSkillMap[id]?.shortDescription}):s;
        });
        if(row(data.scenario)){
          const scenario=data.scenario;
          const quest=data.webData?.userQuestBattleResultList?.[0]?.questBattle;
          const id=questBattleId??quest?.questBattleId;
          let title;
          if(num(id)&&(!quest||quest.questBattleId===id)){
            const section=quest?.sectionId??sections[id]??Math.floor(id/10);
            title=exact("QUEST_BATTLE",id,"title",scenario.title);
            if(!title&&scenario.title==="イベントクエスト")title="活动关卡";
            if(!title&&(titles[section]===scenario.title||extra[section]===scenario.title))
              title=cn.sectionList[section]?.title;
          }
          let shown=fields(scenario,{title});
          shown=list(shown,"missionList",m=>fields(m,{description:missions.get(m.description)}));
          if(shown!==scenario)out={...out,scenario:shown};
        }
        const shown=navi(data.navi);
        if(shown!==data.navi)out={...out,navi:shown};
        return out;
      };
    })();
'''


def stage_battle_text61(web):
    web = Path(web)
    path = web / 'js/libs/jquery-3.7.1.min.js'
    code = path.read_text(encoding='utf8')
    anchor = '    window.__MAGIACN_TRANSLATE__=tr;'
    if code.count(anchor) != 1 or 'window.mgBattleText61=' in code:
        raise ValueError('V61 battle translation anchor changed')
    cast = json.loads((web / 'collection/list.json').read_text(encoding='utf8'))
    names = {str(c['id']): [c['name'], c.get('title', '')] for c in cast}
    source = _source_index(web, names)
    patch = _JS.replace('__KEYS61__', json.dumps(source, ensure_ascii=False, separators=(',', ':')))
    path.write_text(code.replace(anchor, patch + anchor), encoding='utf8')
