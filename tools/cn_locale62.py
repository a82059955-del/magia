# SPDX-License-Identifier: GPL-3.0-only
"""Feed existing CN labels to the independent wardrobe, gallery and page views."""
import json
from pathlib import Path

# StoryCollection skips eventList on later events. Pair its exact recorded
# event title with the CN section / exchange label for that event. Captions
# absent from the original 57-event dictionary include supplemental translations.
# Reissues can share the Japanese text and still need different display titles.
_EVENTS = {
    1071: ('お月見は優雅な茶会のあとで', '赏月就在优雅的茶会后'),
    1074: ('Crimson Resolve～深紅の決断～', 'Crimson Resolve～深红的决断～'),
    1075: ('Rumors in Disguise～魔法少女すずね☆マギカ～', 'Rumors in Disguise～魔法少女铃音～'),
    1078: ('忘却の輪舞曲は久遠に睡る', '遗忘的轮舞曲沉睡于永恒之中'),
    1080: ('聖夜に刻む１ページ～君と、ここから～', '镌刻于圣夜的一页～与你，从此～'),
    1081: ('駆けだしメイド十七夜\u3000闊達自在', '复刻 初出茅庐的女仆十七夜\u3000豁达自在'),
    1082: ('明けまして初まつり！～恋ごころと真ごころと～', '新年的第一场庆典！～恋心与真心～'),
    1083: ('始まりと永遠と', '起始与永恒'),
    1085: ('オマエにずっと手を振る', '一直向你挥手'),
    1087: ('鏡の国のショコラティエ part1', '镜之国的巧克力工匠 Part1'),
    1090: ('第6回 ミラーズランキング', '第6回 镜层排位赛'),
    1091: ('耳を撫でて彼岸の声', '复刻 轻抚耳畔的彼岸之声'),
    1092: ('桜の轍', '樱之辙'),
    1093: ('神フェス 神浜アイドルフェスティバル2020', '神Fes 神滨偶像节2020'),
    1097: ('覇王の生まれ変わりの僕が、“奴ら”の陰謀を華麗に阻止!!', '转生霸王的我，要华丽地阻止“他们”的阴谋！！'),
    1098: ('サマトレ！～火に消えた夏の宝～', '复刻 夏日寻宝！～火中消失的夏之宝物～'),
    1099: ('トリック☆トラブル☆学園祭', 'Trick☆Trouble☆学园祭'),
    1100: ('空ろな心に咲く花は', '空虚的心中绽放之花'),
    1101: ('常夜の国の叛乱者～魔法少女たると☆マギカ～', '常夜之国的叛乱者～魔法少女贞德～'),
    1102: ('伝説の終わり、光の果て～魔法少女たると☆マギカ～', '传说的终结，光芒的尽头～魔法少女贞德～'),
    1105: ('Mixed Summer！～幻のベストショット～', 'Mixed Summer！～梦幻的最佳镜头～'),
    1106: ('アンノウン・ストーリー 〜真夏の魔法と明日の記憶〜', '未知故事～盛夏的魔法与明日的记忆～'),
    1107: ('ウワサアクアリウムへようこそ～思い出は玉手箱に託して～', '欢迎来到谣言水族馆～将回忆寄托在玉手箱中～'),
    1108: ('全神祭で遊ぼう！ ～私たちの小さな休み時間〜', '玩转全神祭！～我们短暂的休息时间～'),
    1109: ('Another Daze～魔法少女かずみ☆マギカ～', 'Another Daze～魔法少女和美～'),
    1111: ('ガールズ・イン・ザ・フッド', 'Girls in the Hood'),
    1112: ('第8回 ミラーズランキング', '第8回 镜层排位赛'),
    1114: ('彼方に届いて希望の一編（かけら） ～魔法少女なりたて物語～', '传达至彼方的希望之诗篇～成为魔法少女之初的故事～'),
    1115: ('祈りと弔いのハロウィン城 ～生者は惑い死者は黙する～', '祈祷与悼念的万圣节城堡～生者迷惘，死者沉默～'),
    1117: ('聖夜に刻む１ページ～君と、ここから～', '复刻 镌刻于圣夜的一页～与你，从此～'),
    1118: ('第9回 ミラーズランキング', '第9回 镜层排位赛'),
    1119: ('Angels on the Road ～トナカイサンタ繁盛記～', 'Angels on the Road～驯鹿圣诞老人繁忙记～'),
    1120: ('Christmas String～指を結んだあの日～', 'Christmas String～指尖相连的那一天～'),
    1121: ('【けふをこえるゆめ】', '超越今天的梦'),
    1122: ('Rumors in Disguise～魔法少女すずね☆マギカ～', 'Rumors in Disguise～魔法少女铃音～'),
    1123: ('Memorable Flower～魔法少女すずね☆マギカ～', 'Memorable Flower～魔法少女铃音～'),
    1124: ('鏡の国のショコラティエ', '镜之国的巧克力匠人（复刻）'),
    1126: ('アシュリー・テイラーのジャパニーズホラーはどこデスカ!?', '日式恐怖在哪里!?'),
    1127: ('ウワサアクアリウムへようこそ～思い出は玉手箱に託して～', '复刻 欢迎来到谣言水族馆～将回忆寄托在玉手箱中～'),
    1128: ('第10回 ミラーズランキング', '第10回 镜层排位赛'),
    1129: ('ディペンデンスブルー', '依存之蓝'),
    1130: ('神浜アルマゲドン', '神滨末日决战'),
    1132: ('はじまりは夢を重ねて', '从重叠的梦开始'),
    1134: ('仮面生徒会の逆襲 ～魔法少女たると☆マギカ（聖乙女学園編）～', '假面学生会的逆袭～魔法少女贞德（圣少女学院篇）～'),
    1135: ('鏡が映すほんとうの私', '镜中映出的真正的我'),
    1136: ('那由他さん家の平和な日常', '那由他小姐家的和平日常'),
    1137: ('梶の葉伝説物語 ～揺れる思いは、重ねて魅せて～', '梶叶传说故事～让摇曳的思绪，在重叠中更迷人～'),
    1138: ('第11回 ミラーズランキング', '第11回 镜层排位赛'),
    1139: ('なだのよびごえ', '海的呼唤'),
    1140: ('ナハトメルヒェン ～水際に君がいた～', '暗夜童话～水滨曾有你～'),
    1141: ('お願い結菜さん ～悩みごとは長女にお任せ～', '拜托了结菜小姐～烦恼就交给长女解决吧～'),
    1142: ('時を越えた大宴会', '穿越时间的盛宴'),
    1144: ('Only Dreamers\u3000～寓話は少女の夢を見る～', 'Only Dreamers～寓言做着少女的梦～'),
    1146: ('祈りと弔いのハロウィン城 ～生者は惑い死者は黙する～', '祈祷与悼念的万圣节城堡～生者迷惘，死者沉默～'),
    1147: ('The Cuddly Despairs ～魔法少女かずみ☆マギカ～', 'The Cuddly Despairs～魔法少女和美～'),
    1148: ('ドリームハロウィンフェスタ ～アリナ先輩！いい子になるの！～', '梦幻万圣节庆典～阿莉娜前辈！要做个好孩子哦！～'),
    1150: ('遊狩ミユリの現在修行中！', '游狩美由利的现在修行中！'),
    1151: ('Angels on the Road ～トナカイサンタ繁盛記～', 'Angels on the Road～驯鹿圣诞老人繁忙记～'),
    1153: ('雪解けのベファーナ', '融雪的贝法娜女巫'),
    1154: ('時女拾遺物語 ～初日の出を呼びませう！～', '时女拾遗物语～唤来元旦日出吧！～'),
    1157: ('Homecoming ～佐倉杏子の３日間～', 'Homecoming～佐仓杏子的3天～'),
    1158: ('伝説の終わり、光の果て～魔法少女たると☆マギカ～', '传说的终结，光芒的尽头～魔法少女贞德～'),
    1159: ('想いを継ぐものたち ～魔法少女たると☆マギカ～', '思念的传承者们～魔法少女贞德～'),
    1161: ('神浜スパアドベンチャー ビーチに渦巻く悪魔の怨嗟', '神滨SPA大冒险 席卷沙滩的恶魔怨叹'),
    1163: ('第14回 ミラーズランキング', '第14回 镜层排位赛'),
    1164: ('うららとナイショと送別会', '丽与秘密与送别会'),
    1165: ('My Only Salvation ～魔法少女おりこ☆マギカ～', 'My Only Salvation～魔法少女织莉子～'),
    1166: ('ナハトメルヒェン ～水際に君がいた～', '暗夜童话～水滨曾有你～（复刻）'),
    1167: ('恋は△ 愛は●', '恋是△ 爱是●'),
    1170: ('七色夏模様～ノートに記された日常～', '七色夏日～笔记本中的日常～'),
    1171: ('星屑のミラージュ', '繁星的幻景'),
    1172: ('むすんでひらいて座談会 ～第2部をまとめて～', '握成拳头然后张开座谈会～第2部的整理总结～'),
    1173: ('サヨナラ・ストレージ', 'Sayonara Storage'),
    1175: ('ドリームハロウィンフェスタ ～アリナ先輩！いい子になるの！～', '梦幻万圣节庆典～阿莉娜前辈！要做个好孩子哦！～'),
    1176: ('闇色ハロウィンは恋の色!?～繋げて・恋の東西最前線！～', '暗夜色万圣节染上恋爱的颜色!?～连起来呀・东西边的恋爱最前线！～'),
    1177: ('第16回 ミラーズランキング', '第16回 镜层排位赛'),
    1178: ('ちぐはぐ!?アルちゃん注意報！', '不对劲!?小阿鲁警报！'),
    1179: ('Winter Recollection～まだ透明な私たちより～古の物語', 'Winter Recollection～来自仍然透明的我们～旧时物语'),
    1180: ('Winter Recollection～まだ透明な私たちより～幻の物語', 'Winter Recollection～来自仍然透明的我们～梦幻物语'),
    1181: ('新春☆初夢スクランブル', '新春☆初梦Scramble'),
    1182: ('想いを継ぐものたち ～魔法少女たると☆マギカ～', '复刻 思念的传承者们～魔法少女贞德～'),
    1184: ('バレンタインメッセージ～思い出は淡いくろ色～', '情人节祝福～回忆是褪色的黑～'),
    1187: ('第17回 ミラーズランキング', '第17回 镜层排位赛'),
    1188: ('神浜スパアドベンチャー ビーチに渦巻く悪魔の怨嗟', '复刻 神滨SPA大冒险 席卷沙滩的恶魔怨叹'),
    1189: ('神浜MVD 環いろはの事件簿', '神滨MVD 环彩羽的事件簿'),
    1192: ('七色夏模様～ノートに記された日常～', '七色夏日～笔记本中的日常～'),
    1193: ('あしたの幸せに花束を', '为明天的幸福献上花束'),
    1195: ('サマーポップフェスティバル！ ～なぎさのアツい夏休み～', 'Summer Pop Festival！～渚的炎炎暑假～'),
    1197: ('かごめの百怪波瀾～炎夏の宴～', '笼目的百怪波澜～炎夏之宴～'),
    1199: ('パラダイスシフト～帰還の物語～', 'Paradise Shift～回归的物语～'),
    1200: ('「普通」でありたい伊並満', '想要「普通」地活着的伊并满'),
    1201: ('Agent Magica\u3000～マギアレコード×リコリス・リコイル～', 'Agent Magica～魔法纪录×Lycoris Recoil～'),
    1202: ('第18回 ミラーズランキング', '第18回 镜层排位赛'),
    1203: ('ハロウィンによみがえる同胞たち', '在万圣夜苏醒的同胞们'),
    1204: ('サヨナラ・ストレージ', '复刻 Sayonara Storage'),
    1205: ('オモイデ・ドロップス', 'Omoide Drops～回忆之滴～'),
    1206: ('明けまして竜突猛進！', '新年龙突猛进！'),
    1208: ('彼方より、あなたへ〜神浜大東団地の黄昏〜', '从远方，寄给你～神滨大东小区的黄昏～'),
    1209: ('あしたの幸せに花束を', '复刻 为明天的幸福献上花束'),
    1210: ('アリナのアトリエ～Factor of Despair～', '阿莉娜的工作室～Factor of Despair～'),
    1211: ('神浜MVD 環いろはの事件簿', '复刻 神滨MVD 环彩羽的事件簿'),
    1212: ('神浜大運動会', '神滨大运动会'),
    1213: ('百江なぎさは願いを叶えた', '复刻 百江渚实现了愿望'),
    1214: ('アリナのアトリエ～Factor of Despair～', '阿莉娜的工作室～Factor of Despair～'),
    1216: ('波打ち際のリボン', '复刻 海边的缎带'),
    1218: ('かごめの百怪波瀾～炎夏の宴～', '笼目的百怪波澜～炎夏之宴～'),
    1219: ('アリナのアトリエ～Factor of Despair～', '阿莉娜的工作室～Factor of Despair～'),
    1220: ('第20回 ミラーズランキング', '第20回 镜层排位赛'),
    2009: ('殲滅戦 魔女たちのパラドクス', '歼灭战 魔女们的悖论'),
    2011: ('殲滅戦 魔女たちのパラドクス', '歼灭战 魔女们的悖论'),
    2016: ('殲滅戦 魔女たちのパラドクス', '歼灭战 魔女们的悖论'),
    2020: ('殲滅戦 魔女たちのパラドクス', '歼灭战 魔女们的悖论'),
    2024: ('殲滅戦 魔女たちのパラドクス', '歼灭战 魔女们的悖论'),
    2038: ('殲滅戦 魔女たちのパラドクス', '歼灭战 魔女们的悖论'),
    1183: ('ピュエラ・ヒストリア 神浜の戦神子編', 'Puella Historia 神滨战神子篇'),
    1186: ('ピュエラ・ヒストリア アレクサンドリアの蜃気楼編', 'Puella Historia 亚历山德里亚的蜃楼篇'),
    1190: ('ピュエラ・ヒストリア ヴィークのワルキューレ編', 'Puella Historia 维京的女武神篇'),
    1191: ('ピュエラ・ヒストリア チベットのラクシャーシー編', 'Puella Historia 藏地的罗刹女篇'),
    1194: ('ピュエラ・ヒストリア 邪馬台国の跡目編', 'Puella Historia 邪马台国的后嗣篇'),
    1196: ('ピュエラ・ヒストリア パクス・ロマーナの恋人編', 'Puella Historia 罗马治世的恋人篇'),
}

# Later story headings missing from arenaClassList and eventStoryList.
_JS = r'''
    const locale62=__DATA62__;
    const ranks62=[
      ['記憶の鏡、破れて','记忆之镜，破碎'],
      ['コインが示す先','硬币指引的前方'],
      ['数日の障壁','数日的屏障'],
      ['リンクドミラーズ','相连的镜层'],
      ['鏡を壊して','打碎镜子'],
      ['永遠と破滅','永恒与毁灭']
    ];
    const points62=new Map([
      ['プロローグ','序章'],['アオ編','青篇'],['トラブル編','风波篇'],
      ['あやめ編','菖蒲篇'],['このは編','木叶篇'],['ももこ編','桃子篇'],
      ['みたま編','御魂篇'],['きっかけは…','起因是…'],['プロミストブラッド編','Promised Blood篇'],
      ['つつじシスターズ編','杜鹃花三姐妹篇'],['チームななか編','七香小队篇'],
      ['ネオマギウス編','Neo-Magius篇'],['まさら＆こころ編','真良与心篇'],
      ['まどか編','小圆篇'],['アシュリ－＆理子編','阿什莉与理子篇'],
      ['彼岸の少女編','彼岸的少女篇'],['お悩み相談所編','烦恼咨询室篇'],
      ['那由他さん家編','那由他家篇'],['読んでみて…','读一读…'],['読み終えて…','读完后…']
    ]);
    const names62=new Map();
    // Newer event medals repeat known acquisition criteria. Require both
    // the current medal ID and the complete original text, including rank.
    const title62=new Map([
      [6203801,['殲滅戦をエクストラチャレンジまでクリア','通关歼灭战，直至额外挑战关卡']],
      [5218001,['百禍チャレンジクリア【かごめの百怪波瀾】','通关百祸挑战【笼目的百怪波澜】']]
    ]);
    for(const [i,rank] of ['Ｓ','Ａ','Ｂ'].entries()){
      const letter=['S','A','B'][i],jp='【キモチ戦 幸福な魔女】',cn='【心魔战 幸福的魔女】';
      title62.set(6203901+i,[rank+'ランクのグループに配属'+jp,'被分配到'+letter+'等级的小组'+cn]);
      title62.set(6203904+i,['グループランキング【'+rank+'ランク】内で配属されたグループが上位５位に入った'+jp,
        '所在小组进入'+letter+'等级的小组排行榜前5名'+cn]);
      for(let j=0;j<(i===0?3:1);j++)
        title62.set([6203907,6203910,6203911][i]+j,['配属された'+rank+'ランクのグループ内で'+'１２３'[j]+'位のチームになった'+jp,
          '队伍在所属的'+letter+'等级小组中获得第'+(j+1)+'名'+cn]);
    }
    const voice62=new Map([
      [1042,['モ、モキュ…モッ、プイィ…','莫、莫啾…莫、噗咿…']],
      [1121,['ま、たまにはこんなのも悪かねーな…ニヒッ','嘛，偶尔这样也不赖呢…嘻嘻。']],
      [1139,['お母さんお父さん、これからも甘えるね','妈妈、爸爸，以后也让我继续撒娇哦。']],
      [3901,['リストの順番通り進めていくの','按照清单上的顺序进行。']],
      [3902,['ぼくは知った…ぼくの罪と…その罰を','我明白了…我的罪…还有应得的惩罚。']],
      [4014,['デッド・オア・ライス？','要命还是要饭？']]
    ]);
    for(const [id,[jp]] of Object.entries(locale62.actors)){
      const name=cn.charaList[id]?.name;
      if(jp&&name)names62.set(jp,names62.has(jp)&&names62.get(jp)!==name?null:name);
    }
    function mission62(o){
      for(let slot=1;slot<=3;slot++){
        const code=o['mission'+slot],m=o['missionMaster'+slot];
        if(!m||typeof m.description!=='string'||typeof code!=='string')continue;
        const src=m.description;
        if(code.startsWith('ACTION_')){
          const n=code.slice(7);
          if(/^\d+$/.test(n)&&src===n+'ターン以内クリア')m.description=n+'回合内通关';
          continue;
        }
        if(!code.startsWith('MEMBER_CHARA_')||!src.endsWith('を含めてクリア'))continue;
        const id=code.slice(13),c=cn.charaList[id],pair=locale62.actors[id];
        if(!c?.name||!pair)continue;
        const [jp,title]=pair,base=src.slice(0,-'を含めてクリア'.length);
        if(base===jp||id==='1042'&&base==='bst')m.description='包含'+c.name+'通关';
        else if(title&&c.title&&base===jp+'('+title+')')m.description='包含'+c.name+'（'+c.title+'）通关';
      }
    }
    function localizeFields62(o,p){
      // All callers supply the detached presentation copy. Only update
      // existing, identified string fields. Leave parameterMap and story
      // playback metadata (including the original speaker names) intact.
      if(o.questBattleId!==undefined&&o.mission1!==undefined)mission62(o);
      if(p==='charaMessageList'&&o.messageId===12&&typeof o.message==='string'&&/[ぁ-ゖァ-ヶ]/.test(o.message)){
        const source=voice62.get(o.charaNo);
        if(locale62.voice12[o.charaNo])o.message=locale62.voice12[o.charaNo];
        else if(source&&source[0]===o.message)o.message=source[1];
      }
      if(p==='section'&&o.sectionId===505301&&o.title==='見上げるだけの空')o.title='只能仰望的天空';
      if((p==='title'||p==='displayTitle'||p==='titleList')&&typeof o.description==='string'){
        const rule=title62.get(o.id);
        if(rule&&rule[0]===o.description)o.description=rule[1];
      }
      if(typeof o.regularEventDescription==='string'&&(p==='pieceSkill'||p==='pieceSkill2')){
        const m=/^【殲滅戦時追加で(状態異常耐性UP|HP自動回復)(\[[ⅠⅡⅤ]\])】$/.exec(o.regularEventDescription);
        if(m)o.regularEventDescription='【歼灭战时额外'+(m[1]==='状態異常耐性UP'?'异常状态耐性提升':'HP自动回复')+m[2]+'】';
      }
      if((p==='supportUserList'||p==='npcHelpList')&&Number.isSafeInteger(o.cardId)){
        const id=Math.floor(o.cardId/10);
        if(o.charaName&&o.charaName===locale62.actors[id]?.[0]&&cn.charaList[id]?.name&&
           (o.charaId==null||o.charaId===id))o.charaName=cn.charaList[id].name;
      }
      if(typeof o.displayName==='string'&&o.presentType){
        const {genericId:id,displayName:label}=o;
        if(o.presentType==='ITEM'&&o.itemId&&o.item?.itemCode===o.itemId&&label===o.item.name){
          const target=cn.itemList[o.itemId]?.name;
          if(target)o.displayName=target;
        }else if(o.presentType==='DOPPEL'&&p==='clearReward'&&cn.doppelList[id]?.name&&
            /[ぁ-ゖァ-ヶ]/.test(label))o.displayName=cn.doppelList[id].name;
        else if(o.presentType==='LIVE2D'&&p==='clearReward'&&/の衣装【.+】$/.test(label)){
          const c=cn.charaList[id],s=cn.live2dList[id+'_'+o.genericCode];
          if(c?.name&&s?.description)o.displayName=c.name+'的服装【'+s.description+'】';
        }
      }
      if(typeof o.arenaBattleFreeRankClass==='string'&&o.arenaBattleFreeRankClass.startsWith('FREE_RANK_')&&o.storyTitle){
        const rank=ranks62[Number(o.arenaBattleFreeRankClass.slice(10))-31];
        if(rank&&rank[0]===o.storyTitle)o.storyTitle=rank[1];
      }
      if((p==='eventStoryList'||p==='puellaStoryList'||p==='eventList'||p==='eventWitchMaster'||
          p==='regularEventList'||p==='beforeCloseEventList')&&(o.eventId||o.regularEventId)){
        const row=locale62.events[o.eventId??o.regularEventId];
        if(row){
          if(o.eventName===row[0])o.eventName=row[1];
          if(o.name===row[0])o.name=row[1];
          if(o.shortName==='アリナのアトリエ')o.shortName='阿莉娜的工作室';
        }
      }
      if(p==='storyList'&&o.storyIds){
        if(points62.has(o.pointTitle))o.pointTitle=points62.get(o.pointTitle);
        const title=names62.get(o.storyTitle)||points62.get(o.storyTitle);
        if(title)o.storyTitle=title;
      }
      if(p==='openEnemyList'&&typeof o.name==='string'&&window.mgEnemyName62){
        if(o.enemyId===183&&o.name==='破船の魔女')o.name='破船魔女';
        else if(o.enemyId===174&&o.name==='アリナ・イブ')o.name='阿莉娜·伊芙';
        else o.name=window.mgEnemyName62(o.name);
      }
    }
'''


def _encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def _replace(text, before, after):
    if text.count(before) != 1:
        raise ValueError('V62 translation anchor mismatch '+before[:65])
    return text.replace(before, after, 1)


def _embedded(text, anchor):
    if text.count(anchor) != 1:
        raise ValueError('V62 missing display data '+anchor)
    pos = text.index(anchor)+len(anchor)
    value, end = json.JSONDecoder().raw_decode(text, pos)
    return value, lambda obj: text[:pos]+_encode(obj)+text[end:]


def stage_locale62(web):
    web = Path(web)
    libs = web/'js/libs'
    def dictionary(name):
        return json.loads((libs/(name+'.json')).read_text(encoding='utf8'))

    chars = {str(r['id']): r for r in dictionary('charaList')}
    clothes = {str(r['charaId'])+r['live2dId']: r['description'] for r in dictionary('live2dList')
               if r.get('description') and len(r['live2dId']) == 2}
    # Collection and the embedded home selector use different lists. Preserve
    # their distinct sets, JP search keys, model identifiers and availability.
    collection = web/'collection/list.json'
    rows = json.loads(collection.read_text(encoding='utf8'))
    actors = {r['id']: [r['name'], r['title']] for r in rows if r.get('name')}
    def localize(items):
        for row in items:
            ident = row['id']
            c = chars.get(ident)
            if c and row.get('name'):
                if not row.get('cn'):
                    row['cn'] = c['name']
                if row.get('title') and c.get('title'):
                    row['title'] = c['title']
            for model in row['models']:
                if model[0][:4] == ident and model[0] in clothes:
                    model[1] = clothes[model[0]]
        return items

    entry = web/'entry.js'
    raw = entry.read_text(encoding='utf8')
    anchor = ' const rows=[{"id":"1001","name":'
    if raw.count(anchor) != 1:
        raise ValueError('V62 home list changed')
    pos = raw.index(anchor)+len(' const rows=')
    home, end = json.JSONDecoder().raw_decode(raw, pos)
    raw = raw[:pos]+_encode(localize(home))+raw[end:]
    # A loose imported Live2D may have a known name but no initial list entry.
    listed = {m[0] for r in home for m in r['models']}
    extras = {k: v for k, v in clothes.items() if k not in listed}
    raw = _replace(raw, ' const data=new Map(rows.map(r=>[r.id,r]))',
                   ' const mgCostume62='+_encode(extras)+'\n const data=new Map(rows.map(r=>[r.id,r]))')
    raw = _replace(raw, "models.push([id,'服装 '+id.slice(4),false])",
                   "models.push([id,mgCostume62[id]||'服装 '+id.slice(4),false])")
    roster = web/'home/roster.js'
    records, write = _embedded(roster.read_text(encoding='utf8'), 'window.roster=')
    for cid, actor in records.items():
        for key in actor.get('labels', {}):
            if key[:4] == cid and key in clothes:
                actor['labels'][key] = clothes[key]

    # The independent voice gallery has the translated #12 line for later
    # characters omitted by charaMessageList. Never borrow a costume bank.
    lines, _ = _embedded((web/'talk/lines.js').read_text(encoding='utf8'), 'window.mgLines=')
    voice = {}
    for cid in chars:
        text = lines.get('vo_char_'+cid+'_00_12', [''])[0]
        if text and text not in ('未定', '（空）'):
            voice[cid] = text.replace('@', '\n').replace('＠', '\n')
    js = _JS.replace('__DATA62__', _encode(dict(actors=actors, events=_EVENTS, voice12=voice)))
    jquery = libs/'jquery-3.7.1.min.js'
    code = jquery.read_text(encoding='utf8')
    if 'localizeFields62' in code:
        raise ValueError('V62 display labels already applied')
    anchor = '    var page40=null, translated40=Object.create(null);'
    code = _replace(code, anchor, js+anchor)
    anchor = '        applyEntityFieldRules(o,p,entityRawValues,false,false);'
    code = _replace(code, anchor, anchor+'\n        localizeFields62(o,p);')
    anchor = '      return function(data,questBattleId){'
    code = _replace(code, anchor, '''      window.mgEnemyName62=name=>actor({name},true).name;
'''+anchor)
    model = web/'js/quest/scene0/Model.js'
    before = 'b=a.questBattle.parameterMap.BOSS_NAME'
    after = 'b=window.mgEnemyName62?.(a.questBattle.parameterMap.BOSS_NAME)||a.questBattle.parameterMap.BOSS_NAME'
    scene = _replace(model.read_text(encoding='utf8'), before, after)
    collection.write_text(_encode(localize(rows)), encoding='utf8')
    entry.write_text(raw, encoding='utf8')
    roster.write_text(write(records), encoding='utf8')
    jquery.write_text(code, encoding='utf8')
    model.write_text(scene, encoding='utf8')
