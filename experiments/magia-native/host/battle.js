/* SPDX-License-Identifier: GPL-3.0-only
 * Local quest admission and native input, not a combat simulator.
 * The native engine still computes battle results. Unsupported mechanics must
 * be implemented before expanding the catalog or enabling an APK release.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./settlement'),require('./native-display-aliases'),require('./ap'),require('./growth'),require('./mental-enhancement'),require('./native-continue'),require('./profiles'));
  else root.MagiaOfflineBattle = factory(root.MagiaOfflineSettlement,root.MagiaNativeDisplayAliases,root.MagiaOfflineAP,root.MagiaOfflineGrowth,root.MagiaOfflineMentalEnhancement,root.MagiaOfflineNativeContinue,root.MagiaOfflineProfiles);
}(this, function (settlement, displayAliases, ap, growth, mentalEnhancement, nativeContinue, profiles) {
  'use strict';
  function clone(x) {
    // Whole profiles clone their data graph without a temporary multi-MB JSON.
    if (x && x.formatVersion === 1 && x.state && typeof MagiaNativeProfileJSON === 'function') return MagiaNativeProfileJSON.clone(x);
    return JSON.parse(JSON.stringify(x));
  }
  // Battle start/get and their callers never modify ordinary lottery history.
  // Own every other mutable branch, including the frozen battle session.
  function battleCopy(profile){
    if(!Object.prototype.hasOwnProperty.call(profile,'ordinaryGacha')||!profile.ordinaryGacha||!Array.isArray(profile.ordinaryGacha.receipts))return clone(profile);
    var history=profile.ordinaryGacha,view={};Object.keys(profile).forEach(function(k){
      Object.defineProperty(view,k,{value:k==='ordinaryGacha'?null:profile[k],writable:true,enumerable:true,configurable:true});
    });
    var out=clone(view);out.ordinaryGacha=history;return out;
  }
  function integer(x) { return typeof x === 'number' && isFinite(x) && Math.floor(x) === x && Math.abs(x) <= 9007199254740991; }
  function natural(x, label) { if (!integer(x) || x < 0) throw Error('invalid_' + label); return x; }
  // Editor values replace one offline contribution, never its equipment or skills.
  function contribution(o,k,fallback){var v=o&&o[k];return o&&Object.prototype.hasOwnProperty.call(o,k)&&integer(v)&&v>=0&&v<=2147483647?v:fallback;}
  // Preserve fractions without ever forming the unsafe base * 1000^3 product.
  function finalPanel(scaled,q,f){
    var den=1000,whole=Math.floor(scaled/den),rem=scaled%den;
    [q,f].forEach(function(b){var rate=natural(1000+b,'battle_rate'),n=natural(whole*rate,'battle_whole');
      rem=natural((n%1000)*den+rem*rate,'battle_fraction');den*=1000;
      whole=Math.floor(n/1000)+Math.floor(rem/den);rem%=den;});
    return Math.min(whole,2147483647);
  }
  function one(rows, key, id, label) {
    var found = (rows || []).filter(function (r) { return r[key] === id; });
    if (found.length !== 1) throw Error('missing_or_duplicate_' + label); return found[0];
  }
  function master(c, table, id) {
    var row = c.tables[table] && c.tables[table][String(id)];
    if (!row) throw Error('missing_battle_master_' + table + '_' + id); return row;
  }
  function canonical(x) {
    if (Array.isArray(x)) return '['+x.map(canonical).join(',')+']';
    if (x && typeof x==='object') return '{'+Object.keys(x).sort().map(function (k) { return JSON.stringify(k)+':'+canonical(x[k]); }).join(',')+'}';
    return JSON.stringify(x);
  }
  function requestKey(params) { var copy=clone(params);delete copy.timeStamp;return canonical(copy); }
  function emptyRecord(s, q, deck, id, stamp) {
    var row = {id:id,questBattleId:q.questBattleId,userId:s.gameUser.userId,level:s.gameUser.level,
      battleType:'QUEST',questBattleStatus:'CREATED',deckType:deck.deckType,follow:false,follower:false,
      formationSheetId:deck.formationSheetId,exp:0,riche:0,helpBondsPt:0,createdAt:stamp};
    if (deck.questPositionHelper !== undefined) row.helpPosition = deck.questPositionHelper;
    if (deck.questEpisodeUserCardId) row.episodeUserCardId = deck.questEpisodeUserCardId;
    for (var i=1;i<=9;i++) row['bondsPt'+i] = 0;
    for (i=1;i<=3;i++) row['clearedMission'+i] = false;
    ['diskAcceleNum','diskBlastNum','diskChargeNum','connectNum','skillNum','magiaNum','doppelNum',
      'deadNum','continuedNum','enemyNum','turns','nativeClearTime','serverClearTime','chargeMax'].forEach(function (k) { row[k]=0; });
    return row;
  }
  function artifacts(skill, arts) {
    var ids=[];
    for (var n=1;n<=10;n++) {
      if (skill['artId'+n] === undefined) continue;
      var art=skill['art'+n], id=skill['artId'+n];
      if (!art || art.artId!==id || !arts[String(id)]) throw Error('unmapped_native_art_' + id);
      // Exact static art definitions are paired during local catalog import.
      ids.push(id);
    }
    return ids;
  }
  function attributeStats(s, attribute) {
    var out={attack:0,defence:0,hp:0};
    [['ATTACK','attack'],['DEFENSE','defence'],['HP','hp']].forEach(function(pair){
      var rows=(s.userStatusList||[]).filter(function(r){return r.statusId===attribute+'_'+pair[0];});
      if(rows.length>1)throw Error('duplicate_battle_attribute_status');
      if(rows.length){
        if(rows[0].userId!==s.gameUser.userId)throw Error('foreign_battle_attribute_status');
        out[pair[1]]=natural(rows[0].point,'battle_attribute_status');
      }
    });
    return out;
  }
  function questStats(equipment, native, questId) {
    var out={attack:0,defence:0,hp:0};
    equipment.forEach(function(id){
      var skill=native.pieceSkills && native.pieceSkills[String(id)];
      if(!skill)return; // Intrinsic skills are not equipped event rewards.
      skill.artList.forEach(function(aid){
        var art=native.arts[String(aid)], key={QUESTBATTLE_ATK:'attack',QUESTBATTLE_DEF:'defence'}[art.sub];
        if(!key || art.param!==questId)return;
        if(art.code!=='OTHER'||(art.target!==undefined&&art.target!=='SELF')||
            (art.growPoint!==undefined&&art.growPoint!==0))throw Error('unsupported_quest_stat_art');
        out[key]=natural(out[key]+natural(art.effect,'quest_stat_effect'),'quest_stat_effect');
      });
    });
    return out;
  }
  function formationEffects(skill, native, attribute) {
    var ids=artifacts(skill,native.arts),bonuses={attack:0,defence:0,hp:0};
    ids=ids.filter(function(id){
      var art=native.arts[String(id)],key={FORMATION_ATTACK_UP:'attack',FORMATION_DEFENSE_UP:'defence',FORMATION_HP_UP:'hp',
          FORMATION_ATTACK_DOWN:'attack',FORMATION_DEFENSE_DOWN:'defence',FORMATION_HP_DOWN:'hp'}[art.sub];
      var passive={AUTO_HEAL:'CONDITION_GOOD',DAMAGE_DOWN:'CONDITION_GOOD',BLAST:'BUFF'}[art.sub];
      // Only these source-bound shop formation arts add new passive families.
      var recovered={700219302:'RESIST',730219302:'RESIST',720220101:'MAGIA',720220103:'MAGIA',730220102:'MAGIA',720220304:'DAMAGE_DOWN_BLAST'};
      if(recovered[id]&&recovered[id]===art.sub)passive=art.sub==='DAMAGE_DOWN_BLAST'?'CONDITION_GOOD':'BUFF';
      if(art.target!=='SELF'||(key?(art.code!=='OTHER'||art.growPoint!==0):(!passive||art.code!==passive||!integer(art.growPoint)||art.growPoint<0)))throw Error('unsupported_formation_art');
      var source=null;for(var n=1;n<=10;n++)if(skill['artId'+n]===id)source=skill['art'+n];
      if(!source)throw Error('missing_formation_master_art');
      var align=source.attributeId||'ALL';
      if(['ALL','FIRE','WATER','TIMBER','LIGHT','DARK'].indexOf(align)<0)throw Error('unsupported_formation_attribute');
      if(align!=='ALL'&&align!==attribute)return false;
      if(key)bonuses[key]+=natural(art.effect,'formation_effect')*(/_DOWN$/.test(art.sub)?-1:1);return true;
    });
    Object.keys(bonuses).forEach(function(k){if(bonuses[k]<=-1000)throw Error('invalid_formation_total');});
    return {ids:ids,bonuses:bonuses};
  }
  // Both cosmetic selectors use the same owned-rank/character allowlist as
  // personalization.visualize. Stale imported selections do not change combat.
  function availableVisualId(id, card, catalog) {
    var visual=catalog.tables.card[String(id)],owner=catalog.tables.chara[String(card.charaNo)],
      rank=/^RANK_([1-5])$/.exec(card.rank),selected=visual&&/^RANK_([1-5])$/.exec(visual.rank);
    if(!integer(id)||id<=0||!visual||!owner||visual.charaNo!==card.charaNo||!rank||!selected||
        Number(selected[1])>Number(rank[1]))return 0;
    if(owner.defaultCardId===id)return id;
    for(var i=1;i<=5;i++)if(owner['evolutionCardId'+i]===id)return id;
    return 0;
  }
  // Native diskId controls only _d art (0 = SD), not detail _m art.
  function diskVisualId(chara, card, catalog) {
    return chara.commandVisualType==='CARD'?availableVisualId(chara.commandVisualId,card,catalog):0;
  }
  function detailVisual(p, owned, card, catalog) {
    // Prototypes and legacy profiles must not smuggle cosmetic overrides into
    // native input. Absence means the original card image, not an error.
    delete p._offlineDisplayCardId;delete p._offlineDisplayCardFallback;
    if(owned.displayCardId===undefined||owned.displayCardId===card.cardId)return;
    var id=availableVisualId(owned.displayCardId,card,catalog);
    if(id)p._offlineDisplayCardId=id;
    else p._offlineDisplayCardFallback=1; // Explicit native warning; retain original.
  }
  function makePlayers(s, catalog, deck, definition, record, switchIds, archivedChara, optionalNoHelper) {
    var sheet=master(catalog,'formationSheet',deck.formationSheetId), native=catalog.battle,
      players=[],seen={},positions={},artMap={},connectMap={},magiaMap={},doppelMap={},memoriaMap={},pieceSeen={},forms=[];
    if (definition.formationSheetIds.indexOf(sheet.id)<0) throw Error('battle_formation_not_supported');
    if (!(s.userFormationSheetList || []).some(function (r) { return r.formationSheetId===sheet.id; })) throw Error('unowned_formation');
    function addArts(ids) { ids.forEach(function (id) { artMap[id]=clone(native.arts[String(id)]); }); }
    for (var slot=1;slot<=10;slot++) {
      var cardId=deck['userCardId'+slot]; if (!cardId) continue;
      var pos=deck['questPositionId'+slot];
      if (!integer(pos) || pos<1 || pos>9 || sheet['placeSkillId'+pos]===undefined || positions[pos]) throw Error('invalid_battle_position');
      if (seen[cardId]) throw Error('duplicate_battle_card'); seen[cardId]=true;positions[pos]=true;
      var card=one(s.userCardList,'id',cardId,'owned_card'), cm=master(catalog,'card',card.cardId);
      var chara=one(s.userCharaList,'charaId',cm.charaNo,'owned_chara'), blueprint=native.players[String(card.cardId)];
      if (!blueprint || card.enabled!==true || !integer(card.magiaLevel) || card.magiaLevel<1 || card.magiaLevel>5 ||
          (card.magiaLevel!==1 && (!native.magiaGrowth || native.magiaGrowth.policy!=='indexed-magia-growth-v1')) ||
          !integer(card.revision) || card.revision<0 || card.revision>3 ||
          (card.revision!==0 && (!native.limitBreak || native.limitBreak.policy!=='indexed-limit-break-v1')) ||
          chara.userCardId!==card.id) throw Error('unsupported_battle_card_state');
      if (canonical(cm)!==canonical(blueprint.cardDefinition)) throw Error('unverified_battle_card_definition');
      // Only the catalog producer supplies archivedChara. Archive profiles expose
      // the resolved spirit board, not spendable cells. Owned saves retain the full check.
      var spirit=archivedChara===chara ? chara : mentalEnhancement.battleState(s,catalog,chara);
      var i, customization=growth.customization(card,cm), awakening=customization.bonus;
      var equipment=[],pieceIds={},counts={SKILL:0,ABILITY:0},pieceStats={attack:0,defence:0,hp:0};
      var rentalId=deck['rentalPieceSetId'+slot],rental=null,memoriaMax=card.revision+1;
      if(rentalId){
        // Rentals are event equipment, never inventory grants or a general
        // override for locked owned slots. The caller binds the exact quest.
        var ex=catalog.extermination,eq=ex&&ex.tables.questBattle[String(record.questBattleId)];
        if(!definition.normalParty||definition.exterminationQuestId!==record.questBattleId||!ex||
            ex.policy!=='indexed-extermination-original-v1'||!ex.rentalNative||
            ex.rentalNative.policy!=='indexed-extermination-rental-v1'||!eq||
            eq.rentalPieceSetId1!==rentalId||deck.deckType!==70+eq.sectionIndex)
          throw Error('battle_rental_not_available');
        rental=ex.rentalPieceSets[String(rentalId)];
        if(!rental||rental.pieceSetId!==rentalId)throw Error('missing_battle_rental_set');
        memoriaMax=4;
      }
      for (i=1;i<=4;i++) {
        var ownedPieceId=deck['userPieceId'+('000'+slot+i).slice(-3)];
        if(rental&&ownedPieceId)throw Error('mixed_owned_and_rental_memoria');
        if(!ownedPieceId&&!rental)continue;
        if(!definition.normalParty)throw Error('battle_memoria_not_implemented');
        if(i>memoriaMax)throw Error('piece_slot_locked');
        if(!rental){if(pieceSeen[ownedPieceId])throw Error('duplicate_equipped_piece');pieceSeen[ownedPieceId]=true;}
        var piece=rental?{pieceId:rental['pieceId'+i],level:rental['pieceLevel'+i],lbCount:rental['pieceLbCount'+i],
          experience:0,attack:rental['pieceAtk'+i],defense:rental['pieceDef'+i],hp:rental['pieceHp'+i],archive:0}:
          one(s.userPieceList,'id',ownedPieceId,'owned_piece'),pm=master(catalog,'piece',piece.pieceId);
        if(pm.pieceKind==='REINFORCEMENT'||pm.pieceKind==='LIMIT_BREAK')throw Error('upgrade_material_not_equipment');
        var pieceGrowth=growth.pieceState(piece,pm);
        if(piece.archive!==0)throw Error('archived_piece_equipped');
        if(pieceIds[piece.pieceId])throw Error('duplicate_piece_definition_on_card');pieceIds[piece.pieceId]=true;
        if(pm.attributeId!=='ALL'&&pm.attributeId!==cm.attributeId)throw Error('piece_attribute_mismatch');
        // Original set 1022 lends a character-specific piece to other
        // characters. That exception belongs only to validated event rentals.
        if(!rental&&pm.charaList && pm.charaList.length && !pm.charaList.some(function(v){return v.charaId===cm.charaNo;}))throw Error('piece_chara_mismatch');
        if(counts[pm.pieceType]===undefined||++counts[pm.pieceType]>2)throw Error('invalid_piece_type_count');
        ['attack','defense','hp'].forEach(function(key){
          pieceStats[key==='defense'?'defence':key]+=contribution(!rental&&!archivedChara&&piece.offlinePieceStats,key,pieceGrowth.stats[key]);
        });
        var ps=pieceGrowth.skill,nm=native.pieceSkills&&native.pieceSkills[String(pieceGrowth.skillId)];
        if(!ps||ps.id!==pieceGrowth.skillId||!nm||nm.memoriaId!==ps.id)throw Error('native_piece_skill_not_available');
        var pa=artifacts(ps,native.arts);
        if(canonical(pa)!==canonical(nm.artList)||nm.type!==pm.pieceType)throw Error('unverified_native_piece_skill');
        addArts(pa);memoriaMap[nm.memoriaId]=clone(nm);equipment.push(nm.memoriaId);
      }
      if(equipment.length>memoriaMax)throw Error('piece_slot_locked');
      // Intrinsic EX abilities do not occupy owned memoria slots or add gear
      // stats. Native archive witnesses select the maximum list at revision3.
      if((cm.pieceSkillList||[]).length){
        if(native.intrinsicSkillPolicy!=='indexed-card-extra-v1')throw Error('battle_passives_not_implemented');
        var intrinsic=card.revision===3?cm.maxPieceSkillList:cm.pieceSkillList;
        if(!intrinsic||!intrinsic.length)throw Error('missing_card_intrinsic_skills');
        intrinsic.forEach(function(ps){
          var nm=native.intrinsicSkills&&native.intrinsicSkills[String(ps.id)],pa=artifacts(ps,native.arts);
          if(!nm||nm.memoriaId!==ps.id||nm.type!==ps.type||nm.displayType!=='EXTRA'||
              (nm.type!=='STARTUP'&&nm.type!=='ABILITY')||canonical(pa)!==canonical(nm.artList))throw Error('unverified_card_intrinsic_skill');
          if(equipment.indexOf(nm.memoriaId)>=0)throw Error('duplicate_card_intrinsic_skill');
          addArts(pa);memoriaMap[nm.memoriaId]=clone(nm);equipment.push(nm.memoriaId);
        });
      }
      // Emotion skills are intrinsic, not owned memoria slots. Native types
      // and art fields come from indexed tree/native schema projections.
      (spirit.emotionSkillList||[]).forEach(function(ps){
        var rules=catalog.mentalEnhancement,nm=rules&&rules.nativeSkills[String(ps.id)],pa=artifacts(ps,native.arts);
        if(!nm||nm.memoriaId!==ps.id||rules.policy!=='indexed-spirit-tree-v1'||
          !(nm.type===ps.type||(ps.type==='ABILITY'&&nm.type==='STARTUP'))||canonical(pa)!==canonical(nm.artList))throw Error('unverified_spirit_native_skill');
        if(equipment.indexOf(nm.memoriaId)>=0)throw Error('duplicate_spirit_native_skill');
        addArts(pa);memoriaMap[nm.memoriaId]=clone(nm);equipment.push(nm.memoriaId);
      });
      if (deck['switchNpcFlag'+slot] && (!switchIds || switchIds.indexOf(cm.charaNo)<0)) throw Error('battle_rental_or_npc_not_implemented');
      var p=clone(blueprint.prototype), skill=sheet['placeSkill'+pos];
      if (!skill) throw Error('missing_formation_skill');
      var formation=formationEffects(skill,native,cm.attributeId),ids=formation.ids;
      p.cardId=card.cardId;p.charId=cm.charaNo;p.miniCharId=cm.miniCharaNo;p.miniMagiaId=cm.magiaCharaNo;
      p.name=cm.cardName;p.align=cm.attributeId;p.rank=Number(cm.rank.replace('RANK_',''));
      p.level=natural(card.level,'battle_card_level');if (!p.level) throw Error('invalid_battle_card_level');
      p.hp=natural(card.hp,'battle_hp');p.attack=natural(card.attack,'battle_attack');p.defence=natural(card.defense,'battle_defense');
      if (!p.hp || !p.attack || !p.defence) throw Error('invalid_battle_stats');
      p.blast+=(awakening.BLAST+(spirit.addendBlastBonus||0))/10;p.charge+=(awakening.CHARGE+(spirit.addendChargeBonus||0))/10;p.mpup+=(awakening.ACCEL+(spirit.addendAccelBonus||0))/10;
      var bonuses=formation.bonuses, attributes=attributeStats(s,cm.attributeId),
        questBonuses=questStats(equipment,native,record.questBattleId);
      // Keep the awakening fraction until the final conversion. Original
      // challenge inputs distinguish this from multiplying a rounded normal
      // stat: gear/attribute totals receive quest and formation bonuses too.
      [['attack','ATTACK'],['defence','DEFENSE'],['hp','HP']].forEach(function(pair){
        // Above this bound the INT32 native result is already saturated,
        // even at this position's debuff. Cap only the intermediate base,
        // never the stored card, equipment or any of the growth bookkeeping.
        var key=pair[0], rate=natural(1000+bonuses[key],'battle_rate'),
          bound=rate?Math.ceil(2147483647*1000/Math.min(1000,rate)):2147483647,
          scaled=natural(Math.min(p[key],bound)*(1000+awakening[pair[1]])+
          (pieceStats[key]+attributes[key]+contribution(!archivedChara&&chara.offlineSpiritStats,key==='defence'?'defense':key,spirit[{attack:'addendAttack',defence:'addendDefense',hp:'addendHp'}[key]]||0))*1000,'scaled_battle_stat');
        p[key]=finalPanel(scaled,questBonuses[key],bonuses[key]);
      });
      p.hpStart=p.hp;p.mpStart=0;p.pos=pos;p.formationId=pos;p.diskId=diskVisualId(chara,cm,catalog);
      detailVisual(p,card,cm,catalog);
      p.rateGainMpAtk=cm.rateGainMpAtk;p.rateGainMpDef=cm.rateGainMpDef;
      p.leader=card.id===s.gameUser.leaderId;p.helper=false;p.friend=false;p.memoriaList=equipment;p.memoriaMax=memoriaMax;
      p.maxMp=card.magiaLevel===5?2000:1000;
      for (i=1;i<=5;i++) { if (!cm['commandType'+i]) throw Error('missing_card_disk'); p['discType'+i]=cm['commandType'+i]; }
      var connect=cm.cardSkill,magia=cm.cardMagia;
      if (!connect || !magia || connect.id!==cm.skillId || magia.id!==cm.magiaId) throw Error('missing_card_skills');
      p.connectId=connect.id;p.magiaId=magia.id*10+card.magiaLevel;
      var ci=artifacts(connect,native.arts),mi=artifacts(magia,native.arts);addArts(ci);addArts(mi);addArts(ids);
      connectMap[p.connectId]={connectId:p.connectId,name:connect.name,icon:connect.groupId,description:connect.shortDescription,artList:ci};
      magiaMap[p.magiaId]={magiaId:p.magiaId,name:magia.name,icon:magia.groupId,level:card.magiaLevel,description:magia.shortDescription,artList:mi};
      // An owned unlock belongs to this profile, not to a native prototype or
      // a temporary tutorial grant. Optional catalog rules bound this feature
      // to skill/asset identities verified against native input witnesses.
      delete p.doppelId;delete p.miniDoppelId;
      var doppelRules=native.ownedDoppels, doppelRule=doppelRules&&doppelRules.byCardId[String(card.cardId)];
      if(doppelRule){
        if(doppelRules.policy!=='indexed-owned-doppel-v1'||!cm.doppel||cm.doppel.id!==doppelRule.doppelId||
            cm.doppelCharaNo!==doppelRule.miniDoppelId)throw Error('invalid_owned_doppel_rule');
        var unlocked=(s.userDoppelList||[]).filter(function(d){return d.doppelId===doppelRule.doppelId;});
        if(unlocked.length>1||(unlocked.length&&unlocked[0].userId!==s.gameUser.userId))throw Error('invalid_owned_doppel');
        if(unlocked.length&&p.rank===5&&card.magiaLevel===5){
          var dm=cm.doppelCardMagia,ds=doppelRule.skill;
          if(!dm||dm.id!==cm.doppelMagiaId||dm.id!==doppelRule.cardMagiaId||!ds||
              ds.doppelId!==cm.doppel.id||ds.level!==5||ds.voice!==40||ds.icon!==dm.groupId)
            throw Error('unverified_owned_doppel_skill');
          var da=artifacts(dm,native.arts);
          if(!da.length||canonical(da)!==canonical(ds.artList))throw Error('unverified_owned_doppel_art');
          addArts(da);var selected=clone(ds);selected.name=dm.name;selected.description=dm.shortDescription;
          if(doppelMap[ds.doppelId]&&canonical(doppelMap[ds.doppelId])!==canonical(selected))throw Error('conflicting_owned_doppel');
          doppelMap[ds.doppelId]=selected;p.doppelId=ds.doppelId;p.miniDoppelId=doppelRule.miniDoppelId;
        }
      }
      if (ids.length) forms.push({formationId:pos,name:skill.name,icon:skill.groupId,description:skill.shortDescription,artList:ids});
      record['userCardId'+pos]=card.id;players.push(p);
    }
    if (!players.length || players.length>(optionalNoHelper===true && definition.maxPlayers===4 ? 5 : definition.maxPlayers)) throw Error('invalid_battle_player_count');
    if (deck.questEpisodeUserCardId && !seen[deck.questEpisodeUserCardId]) throw Error('invalid_episode_card');
    function values(map) { return Object.keys(map).map(function (key) { return map[key]; }); }
    return {playerList:players,artList:values(artMap),connectList:values(connectMap),magiaList:values(magiaMap),
      formationJsonObjectList:forms,memoriaList:values(memoriaMap),doppelList:values(doppelMap),sheetType:sheet.sheetType,
      formationPositionList:Object.keys(sheet).filter(function (k) { return /^placeSkillId[1-9]$/.test(k); }).map(function (k) { return Number(k.slice(-1)); }).sort()};
  }
  // Slot indexes and attribute positions are independent on deck 20.
  var SUPPORT_ATTRIBUTES=['','ALL','FIRE','WATER','TIMBER','LIGHT','DARK'];
  function supportSlots(deck) {
    var out={},counts={};
    for(var i=1;deck&&i<=6;i++){
      var pos=deck['questPositionId'+i],id=deck['userCardId'+i];
      if(!id||!integer(pos)||!SUPPORT_ATTRIBUTES[pos])continue;
      counts[pos]=(counts[pos]||0)+1;out[pos]={index:i,position:pos,id:id};
    }
    Object.keys(counts).forEach(function(pos){if(counts[pos]!==1)delete out[pos];});return out;
  }
  function supportSource(s,c,h){
    if(h.slotSource)return h.slotSource;
    var a=c.archivedFriends&&c.archivedFriends.fullProfiles[h.userId];
    return a&&h.questSlots?{owner:h.userId,deck:a.userDeck,state:a,owned:false}:null;
  }
  // A save is one supporter, with up to six independent positions. An
  // archived companion authorizes ordinary support availability, not identity.
  function slotSupportId(id){return typeof id==='string'&&(id==='save-support:self'||id.indexOf('save-support:peer:')===0);}
  function slotHelpers(s,c,allowed,stamp,only){
    var local=c.battle.localHelpers||{},ids=allowed||Object.keys(local),base=null,out=[];
    for(var i=0;i<ids.length;i++){var h=local[ids[i]];if(h&&h.formationBase&&h.formationBase.policy==='neutral-indexed-formation-v1'&&profiles.localSupportAccess(s,c,h,stamp)){base=h;break;}}
    if(!base)return out;
    function add(id,name,st,avatar){
      if(only&&only!==id||!st||!st.gameUser)return;
      var owner=st.gameUser.userId,decks=(st.userDeckList||[]).filter(function(d){return d.userId===owner&&d.deckType===20;});
      if(!owner||decks.length!==1||!Object.keys(supportSlots(decks[0])).length)return;
      out.push({userId:id,slotSource:{wirePrefix:id==='save-support:self'?'quest-own:':'quest-peer:'+id.slice('save-support:peer:'.length)+':',owner:owner,deck:decks[0],state:st,owned:true,avatar:avatar||null},formationBase:base.formationBase,formationSheetIds:base.formationSheetIds,prerequisites:base.prerequisites,
        policy:'local-save-support-v1',web:{userId:id,userName:name,userRank:st.gameUser.level||1,isNpc:false,follow:true,follower:true,visibleRankingClassType:false,comment:''}});
    }
    if(c.ownQuestSupport)add('save-support:self','我的支援',s);
    if(only!=='save-support:self'&&typeof c.localQuestSupportPeers==='function'){
      var peers=c.localQuestSupportPeers()||[],names=Object.create(null);
      function handle(p){return typeof p.playerName==='string'&&p.playerName.trim()||String(p.name||p.slotId);}
      var labels=Object.create(null);
      peers.forEach(function(p){if(p){var k=handle(p),label=JSON.stringify([k,p.name]);names[k]=(names[k]||0)+1;labels[label]=(labels[label]||0)+1;}});
      peers.forEach(function(p){
        if(!p||typeof p.slotId!=='string')return;
        var name=handle(p),label=p.name;
        if(names[name]>1)name+=' · '+(label&&label!==name&&labels[JSON.stringify([name,label])]===1?label:p.slotId);
        add('save-support:peer:'+p.slotId,p.playerName?name:'存档好友 · '+name,p.state,p.avatar);
      });
    }
    return out;
  }
  // Two support positions may reference one owned unit with different gear.
  // The original CardUtil enumerates all deck rows matching an id, so give
  // each read-only borrowed position an independent wire identity.
  function supportKey(source,sl){return source.owned?source.wirePrefix+sl.position+':'+sl.id:sl.id;}
  function supportCard(source,c,sl,stamp){
    var state=source.state,owner=source.owner;
    var cards=(state.userCardList||[]).filter(function(v){return v.id===sl.id&&v.userId===owner&&v.enabled===true;});
    if(cards.length!==1)return null;
    var card=cards[0],cm=c.tables.card[card.cardId],chars=(state.userCharaList||[]).filter(function(v){return v.userId===owner&&v.userCardId===sl.id&&cm&&v.charaId===cm.charaNo;});
    if(!cm||chars.length!==1||sl.position!==1&&cm.attributeId!==SUPPORT_ATTRIBUTES[sl.position])return null;
    var ch=chars[0],master=c.tables.chara[ch.charaId];if(!master)return null;
    // Deck 20 in the active save or a directly read peer is an owned loadout,
    // not a roster reconstructed for the selected date. Archives still use that date.
    if(!source.owned && stamp && [cm.openDate,master.openDate,card.card&&card.card.openDate,ch.chara&&ch.chara.openDate].some(function(d){return d&&d>stamp;}))return null;
    var pieces=[];for(var j=1;j<=4;j++){
      var id=source.deck['userPieceId0'+sl.index+j];if(!id)continue;
      var rr=(state.userPieceList||[]).filter(function(v){return v.userId===owner&&v.id===id&&v.archive===0;});
      if(rr.length!==1)return null;pieces.push({index:j,row:rr[0]});
    }
    return {card:card,chara:ch,pieces:pieces};
  }
  function generateSupport(source,c,h,sl,raw,questId,archived,partyDeck){
    var b=h.formationBase;if(!b||b.policy!=='neutral-indexed-formation-v1')return null;
    var sheet=partyDeck?partyDeck.formationSheetId:b.sheetId,pos=partyDeck?partyDeck.questPositionHelper:b.position;
    var st=source.state,genState={gameUser:{userId:source.owner},userCardList:[raw.card],userCharaList:[raw.chara],userPieceList:raw.pieces.map(function(x){return x.row;}),
      userStatusList:st.userStatusList||[],userDoppelList:st.userDoppelList||[],userCharaEnhancementCellList:st.userCharaEnhancementCellList||[],userFormationSheetList:[{formationSheetId:sheet}]};
    var deck={formationSheetId:sheet,questPositionId1:pos,userCardId1:sl.id};
    raw.pieces.forEach(function(x){deck['userPieceId01'+x.index]=x.row.id;});
    var made=makePlayers(genState,c,deck,{normalParty:true,formationSheetIds:[sheet],maxPlayers:1},{questBattleId:questId},null,archived?raw.chara:null),p=made.playerList[0];
    p.helper=true;p.leader=false;p.friend=!!h.web.follow;
    return {player:p,placedForms:partyDeck?made.formationJsonObjectList:null,artList:made.artList,connectList:made.connectList,magiaList:made.magiaList,doppelList:made.doppelList,memoriaList:made.memoriaList};
  }
  function resolveRosterSlot(s,c,h,source,sl,stamp,questId,raw,partyDeck){
    raw=raw||supportCard(source,c,sl,stamp);if(!raw)return null;
    var native=source.owned?generateSupport(source,c,h,sl,raw,questId,false,partyDeck):h.questSlots[sl.id];
    if(!native)return null;
    if(native.paired===true)native=h;else if(native.byQuest&&native.byQuest[questId])native=native.byQuest[questId];
    var result={userId:h.userId,userCardId:supportKey(source,sl),placedForms:native.placedForms,formationBase:h.formationBase,formationSheetIds:h.formationSheetIds,
      prerequisites:h.prerequisites,web:h.web,policy:h.policy,slotPosition:sl.position};
    ['player','artList','connectList','magiaList','doppelList','memoriaList'].forEach(function(k){result[k]=native[k];});return result;
  }
  function selectSupport(s,c,h,cid,attr,stamp,questId,partyDeck){
    var source=supportSource(s,c,h);
    if(!source)return h.userCardId===cid?h:null;
    var slots=supportSlots(source.deck),matches=Object.keys(slots).map(function(k){return slots[k];}).filter(function(sl){return supportKey(source,sl)===cid&&(!attr||source.owned&&attr==='ALL'||attr===SUPPORT_ATTRIBUTES[sl.position]);});
    return matches.length?resolveRosterSlot(s,c,h,source,matches[0],stamp,questId,null,partyDeck):null;
  }
  function supportWeb(s,c,h,stamp,hydrate){
    var source=supportSource(s,c,h);if(!source)return clone(h.web);
    var payload,uid=h.userId,slots=supportSlots(source.deck);
    {
      payload={userDeck:{deckType:20,formationSheetId:source.deck.formationSheetId},userCardList:[],userCharaList:[],userPieceList:[],userDoppelList:[]};
      if(source.deck.formationSheet)payload.userDeck.formationSheet=source.deck.formationSheet;
      var charIds={},pieceIds={},allSlots={},loadouts={};
      Object.keys(slots).forEach(function(k){var sl=slots[k],raw=supportCard(source,c,sl,stamp);
        if(!raw)return;
        // Validate an owned slot through precisely the same native compiler used at admission.
        try{if(!resolveRosterSlot(s,c,h,source,sl,stamp,0,raw))return;}catch(e){return;}
        var wire=supportKey(source,sl);
        if(source.owned){var key=JSON.stringify([sl.id,raw.pieces.map(function(x){return [x.index,x.row.id];})]);if(!loadouts[key])allSlots[wire]=true;loadouts[key]=true;}
        payload.userDeck['userCardId'+sl.index]=wire;payload.userDeck['questPositionId'+sl.index]=sl.position;
        if(!charIds[wire]){
          charIds[wire]=true;
          if(source.owned){var card=clone(raw.card),ch=clone(raw.chara);card.id=wire;ch.userCardId=wire;payload.userCardList.push(card);payload.userCharaList.push(ch);}
          else{payload.userCardList.push(raw.card);payload.userCharaList.push(raw.chara);}
          var cm=c.tables.card[raw.card.cardId];if(cm.doppel)(source.state.userDoppelList||[]).forEach(function(d){if(d.userId===source.owner&&d.doppelId===cm.doppel.id&&!payload.userDoppelList.some(function(row){return row.doppelId===d.doppelId;}))payload.userDoppelList.push(d);});
        }
        raw.pieces.forEach(function(x){payload.userDeck['userPieceId0'+sl.index+x.index]=x.row.id;if(!pieceIds[x.row.id]){pieceIds[x.row.id]=true;payload.userPieceList.push(x.row);}});
      });
      if(source.owned){
        ['userCardList','userCharaList','userPieceList','userDoppelList'].forEach(function(k){payload[k]=hydrate(k,payload[k],c);});
        payload.userStatusList=(source.state.userStatusList||[]).filter(function(v){return v.userId===source.owner&&/^(FIRE|WATER|TIMBER|LIGHT|DARK|VOID)_(ATTACK|DEFENSE|HP)$/.test(v.statusId);});
        if(payload.userDeck.formationSheetId)payload.userDeck=hydrate('userDeckList',[payload.userDeck],c)[0];
        payload.userDeck.cnOfflineAllSlots=allSlots;
      }else if(h.questStatusList)payload.userStatusList=h.questStatusList;
    }
    var out={};Object.keys(h.web).forEach(function(k){if(!Object.prototype.hasOwnProperty.call(payload,k))out[k]=h.web[k];});
    // Only support combat rows are projected. The friend, follow relation and original archive remain intact.
    Object.keys(payload).forEach(function(k){if(k==='userDeck'){out[k]={};Object.keys(payload[k]).forEach(function(f){out[k][f]=payload[k][f];});out[k].userId=uid;}
      else out[k]=payload[k].map(function(row){var v={};Object.keys(row).forEach(function(f){v[f]=row[f];});v.userId=uid;return v;});});
    if(source.owned&&out.userCardList.length){
      var leader=out.userCardList[0];out.cardId=leader.cardId;out.displayCardId=leader.displayCardId||leader.cardId;out.level=leader.level;
      out.userPieceList.forEach(function(v){['hp','attack','defense'].forEach(function(k){v[k]=contribution(v.offlinePieceStats,k,v[k]);});});
      out.userCharaList.forEach(function(v){[['hp','addendHp'],['attack','addendAttack'],['defense','addendDefense']].forEach(function(k){v[k[1]]=contribution(v.offlineSpiritStats,k[0],v[k[1]]);});});
      out.attributeId=c.tables.card[leader.cardId].attributeId;
    }
    return out;
  }
  // CHARA genericId identifies the episode owner; charaId may instead be the
  // speaker shown on the map (for example Holy Alina displays ordinary Alina).
  function characterStoryOwner(catalog, section) {
    if(section.questType!=='CHARA'||section.genericId===undefined||section.genericId===section.charaId)return section.charaId;
    var id=section.genericId,definition=catalog.tables.chara&&catalog.tables.chara[String(id)];
    if(!integer(id)||!definition||definition.id!==id)throw Error('invalid_character_story_owner');
    return id;
  }
  // Character episodes are owned content, not an unconditional page unlock.
  // Recheck the master gates at admission as well as in the read projection.
  // A character-page projection supplies this request-owned lookup only. It is
  // never retained with a profile/catalog; mutation routes keep their ordinary
  // scans. Buckets preserve strict IDs, duplicate rows and original gate order.
  function storyCandidates(s,lookups,list,key,id) {
    if(!lookups||(typeof id!=='number'&&typeof id!=='string')||id!==id)return s[list]||[];
    if(!Object.prototype.hasOwnProperty.call(lookups,list)){
      var rows=s[list]||[],index=Object.create(null),usable=true;
      rows.forEach(function(row){
        // Malformed null rows retain the original scan/error behavior.
        if(row===null||row===undefined){usable=false;return;}
        var value=row[key],kind=typeof value;
        if((kind==='number'||kind==='string')&&value===value){
          var k=kind+':'+String(value);(index[k]||(index[k]=[])).push(row);
        }
      });
      lookups[list]=usable?index:null;
    }
    return lookups[list]?(lookups[list][typeof id+':'+String(id)]||[]):s[list]||[];
  }
  // A projection visits hundreds of episodes. Read each compact array once
  // into this projection's private lookup. Admission has no lookup and
  // continues to test the current master directly, with strict indexOf.
  function episodeIds(rules,key,lookups){
    var ids=rules[key];
    if(!lookups||!Array.isArray(ids))return ids;
    var saved=lookups[key];
    if(!saved||saved.source!==ids)saved=lookups[key]={source:ids,values:ids.slice()};
    return saved.values;
  }
  function characterSectionOpen(s,catalog,section,previousSections,storyLookups) {
    var costumes=catalog.battle&&catalog.battle.costumeStories,rule=costumes&&costumes.bySectionId[String(section.sectionId)];
    if(rule){
      if(costumes.policy!=='local-costume-episodes-m292-v1'||section.questType!=='COSTUME'||
        rule.charaId!==section.charaId||String(section.genericId)!==String(rule.charaId)+rule.live2dId)
        throw Error('invalid_costume_story_gate');
      var characters=storyCandidates(s,storyLookups,'userCharaList','charaId',rule.charaId).filter(function(r){return r.charaId===rule.charaId;});
      var outfits=storyCandidates(s,storyLookups,'userLive2dList','charaId',rule.charaId).filter(function(r){return r.charaId===rule.charaId&&r.live2dId===rule.live2dId;});
      if(characters.length>1||outfits.length>1)throw Error('duplicate_costume_story_owner');
      if((characters[0]&&characters[0].userId!==s.gameUser.userId)||(outfits[0]&&outfits[0].userId!==s.gameUser.userId))throw Error('foreign_costume_story_owner');
      return characters.length===1&&outfits.length===1;
    }
    if(section.questType!=='CHARA')return true;
    var ownerCharaId=characterStoryOwner(catalog,section);
    var rows=storyCandidates(s,storyLookups,'userCharaList','charaId',ownerCharaId).filter(function(c){return c.charaId===ownerCharaId;});
    if(rows.length!==1)return false;
    var owned=rows[0];
    if(owned.userId!==s.gameUser.userId)throw Error('foreign_character_story_owner');
    if(section.openConditionSectionId && !storyCandidates(s,storyLookups,'userSectionList','sectionId',section.openConditionSectionId).some(function(r){return r.sectionId===section.openConditionSectionId&&r.cleared===true;}))return false;
    if(section.openConditionCharaBondsPt && growth.episodeLevel(owned.bondsTotalPt,catalog.battle.magiaGrowth.episodeThresholds)<section.openConditionCharaBondsPt)return false;
    if(section.genericIndex===1)return true;
    // Original QuestUtil.openConditionJson also requires the previous episode.
    if(section.genericIndex===4){
      var trials=catalog.battle.doppelTrials,trial=trials&&trials.bySectionId[String(section.sectionId)];
      if(!trial)return false;
      if(trials.policy!=='indexed-doppel-trial-v1'||trial.charaId!==ownerCharaId||trial.sectionId!==section.sectionId||
          section.openConditionRank!=='RANK_5'||section.openConditionMagiaLevel!==5||trial.rank!==5||trial.magiaLevel!==5)
        throw Error('invalid_doppel_trial_gate');
      var cards=storyCandidates(s,storyLookups,'userCardList','id',owned.userCardId).filter(function(c){return c.id===owned.userCardId&&c.enabled===true;});
      if(cards.length!==1)return false;
      var card=cards[0],cm=master(catalog,'card',card.cardId);
      if(card.userId!==s.gameUser.userId||cm.charaNo!==ownerCharaId)throw Error('foreign_doppel_trial_card');
      var prior=master(catalog,'section',trial.previousSectionId);
      if(prior.questType!=='CHARA'||prior.genericId!==section.genericId||prior.genericIndex!==3)throw Error('invalid_doppel_trial_previous');
      if(cm.rank!=='RANK_5'||card.magiaLevel!==5)return false;
      return storyCandidates(s,storyLookups,'userSectionList','sectionId',trial.previousSectionId).some(function(r){return r.sectionId===trial.previousSectionId&&r.userId===s.gameUser.userId&&r.cleared===true;});
    }
    if(section.genericIndex!==2&&section.genericIndex!==3)return false;
    var rules=catalog.battle.characterStories;
    if(!rules)return false;
    var firstAdmitted=rules.laterSectionIds&&episodeIds(rules,'laterSectionIds',storyLookups).indexOf(section.sectionId)>=0;
    // An imported cleared episode may have replay evidence without first-clear
    // evidence. Preserve the ownership, bonds and previous-episode gates; this
    // separate list grants neither a fresh episode nor a first-clear contract.
    var replayAdmitted=rules.replayPolicy==='saved-cleared-character-replay-v1'&&
      Array.isArray(rules.replaySectionIds)&&episodeIds(rules,'replaySectionIds',storyLookups).indexOf(section.sectionId)>=0&&
      storyCandidates(s,storyLookups,'userSectionList','sectionId',section.sectionId).some(function(row){return row.sectionId===section.sectionId&&
        row.userId===s.gameUser.userId&&row.cleared===true;});
    if(!firstAdmitted&&!replayAdmitted)return false;
    var previous=previousSections?(previousSections[typeof section.genericId+':'+String(section.genericId)+'/'+typeof(section.genericIndex-1)+':'+String(section.genericIndex-1)]||[]):Object.keys(catalog.tables.section).map(function(id){return catalog.tables.section[id];}).filter(function(d){
      return d.questType==='CHARA'&&d.genericId===section.genericId&&d.genericIndex===section.genericIndex-1;
    });
    return previous.length===1&&storyCandidates(s,storyLookups,'userSectionList','sectionId',previous[0].sectionId).some(function(row){
      return row.sectionId===previous[0].sectionId&&row.userId===s.gameUser.userId&&row.cleared===true;
    });
  }
  function enableClearedQuestControls(native,q,progress,owner,catalog){
    // Availability is derived from this owner's saved progress, never a start
    // hint or captured account. AUTO needs one clear; triple speed additionally
    // needs every mission. Neither means the saved AUTO/continuous-loop choice.
    // Original WITCH rows 130056/130110 vs 130336/130362 distinguish these gates;
    // Aniplex's 2020-08-21 section 10 confirms the all-missions event rule.
    if(!native||native.battleType!=='QUEST'||!native.scenario||
        native.naviWaveList&&native.naviWaveList.length||!progress||progress.cleared!==true||
        progress.userId!==owner||progress.questBattleId!==q.questBattleId)return false;
    var changed=false;
    if(native.scenario.auto!==true&&q.autoRun===true&&!q.skipHelper&&!q.onlyCharaIds&&!q.containCharaIds){
      native.scenario.auto=true;changed=true;
    }
    // Positive scope for known ordinary quest contracts. Scripted, arena,
    // endless, missing-flag and unclassified inputs retain template rules.
    // A template already permitting first-attempt triple speed stays intact.
    var section=catalog.tables.section[String(q.sectionId)],type=native.scenario.questType;
    if(native.canTripleSpeed===false&&section&&section.questType===type&&
        ['MAIN','SUB','CHARA','COSTUME','ENHANCEMENT_AROUSAL','EVENT_S','DAILYTOWER','BRANCH','WITCH','TOWER','PUELLA_RAID'].indexOf(type)>=0&&
        ['NORMAL','HARD'].indexOf(q.questBattleType)>=0&&[1,2,3].every(function(i){
          return q['mission'+i]&&q['mission'+i]!=='NONE'&&progress['missionStatus'+i]==='CLEARED';
        })){native.canTripleSpeed=true;changed=true;}
    return changed;
  }
  // Offline optional support is a property of this quest's selected native phase.
  // A missing friend by itself must not relax a prescribed party or tutorial.
  function canGoWithoutSupport(s,c,q,d) {
    if(!q||!d||d.normalParty!==true||!Array.isArray(d.localSupportIds)||!d.localSupportIds.length||
       !s.user||['TU997','TU999'].indexOf(s.user.tutorialId)<0||!Array.isArray(d.tutorialIds)||d.tutorialIds.indexOf(s.user.tutorialId)<0||
       d.partyRestriction||d.temporaryDoppel||d.switchCharacter||d.scene0Challenge||d.walpurgisQuestId||d.mirrorFinale||
       q.skipHelper||q.onlyCharaIds||q.containCharaIds||q.switchNpcId1||q.switchCharaId1||
       (d.npcHelpId||d.npcHelpIds&&d.npcHelpIds.length)&&d.optionalNpcSupport!==true||
       !d.native||['QUEST','NO_CONTINUE'].indexOf(d.native.battleType)<0||['NORMAL','HARD'].indexOf(q.questBattleType)<0)return false;
    var section=c.tables.section[q.sectionId];
    return !!(section&&d.native.scenario&&d.native.scenario.questType===section.questType&&
      ['MAIN','SUB','CHARA','COSTUME','ENHANCEMENT_AROUSAL','EVENT_S','DAILYTOWER','BRANCH','TOWER'].indexOf(section.questType)>=0);
  }
  function build(s, catalog, params, id, stamp, now, helperContentTime, missionProfile) {
    if (!catalog.battle || catalog.battle.formatVersion!==1) throw Error('missing_battle_catalog');
    if (!integer(params.questBattleId) || !integer(params.deckType)) throw Error('invalid_quest_request');
    var q=master(catalog,'questBattle',params.questBattleId), definition=catalog.battle.quests[String(q.questBattleId)];
    if (!definition || !definition.native) throw Error('quest_native_data_not_available');
    if(definition.scene0Challenge){
      var sceneRule=definition.scene0Challenge,owner=s.gameUser.userId;
      if(sceneRule.policy!=='scene0-challenge-v1'||sceneRule.filmSectionId!==104201||
          [104240,104250,104260].indexOf(q.sectionId)<0||params.deckType<121||params.deckType>125)
        throw Error('invalid_scene0_challenge_request');
      var film=(s.userSectionList||[]).filter(function(r){return r.sectionId===sceneRule.filmSectionId;});
      if(film.length!==1||film[0].userId!==owner||film[0].cleared!==true)throw Error('scene0_film1_required');
    }
    if(definition.walpurgisQuestId!==undefined&&(!catalog.walpurgis||!catalog.walpurgis.battleReady||
        definition.walpurgisQuestId!==q.questBattleId||q.sectionId!==521710||q.eventId!==1217||params.deckType<111||params.deckType>115))throw Error('invalid_walpurgis_battle');
    var progress=one(s.userQuestBattleList,'questBattleId',q.questBattleId,'quest_progress'),
      section=one(s.userSectionList,'sectionId',q.sectionId,'quest_section');
    if(settlement.isValentine1184(q)){
      var original1184={518490:518430,518495:518440,518498:518450}[q.sectionId];
      function prior1184(r){return r.cleared===true||r.clearCount>0||r.firstClearedAt||r.lastClearedAt||r.rewardDone===true;}
      if(progress.cleared!==true&&prior1184(progress))throw Error('valentine1184_inconsistent_first_clear');
      if(original1184&&(!progress.cleared||!progress.rewardDone)&&s.userQuestBattleList.some(function(r){
        return r.userId===s.gameUser.userId&&r.questBattleId===Number(''+original1184+q.sectionIndex)&&prior1184(r);
      }))throw Error('valentine1184_original_progress_conflict');
    }
    // A repeat observation is not evidence for first-clear input or rewards.
    // Only saved progress selects this phase; request fields grant nothing.
    if(definition.phasePolicy!==undefined){
      if(definition.phasePolicy!=='repeat-only-v1'||Object.keys(definition).length!==2||
          !definition.repeat||typeof definition.repeat!=='object'||Array.isArray(definition.repeat))
        throw Error('invalid_quest_phase_policy');
      if(progress.cleared!==true)throw Error('quest_first_clear_data_not_available');
    }
    definition=settlement.definitionForPhase(catalog,q,progress.cleared===true,s);
    if (section.canPlay!==true) throw Error('quest_section_locked');
    if (!characterSectionOpen(s,catalog,master(catalog,'section',q.sectionId))) throw Error('character_story_locked');
    definition.prerequisites.forEach(function (qid) { if (one(s.userQuestBattleList,'questBattleId',qid,'quest_prerequisite').cleared!==true && !profiles.fullAccess(s,catalog)) throw Error('quest_locked'); });
    if (definition.tutorialIds.indexOf(s.user.tutorialId)<0) throw Error('quest_tutorial_state_not_supported');
    var deck=one(s.userDeckList,'deckType',params.deckType,'quest_deck'), row=emptyRecord(s,q,deck,id,stamp);
    if(definition.partyRestriction){
      var restriction=definition.partyRestriction;
      if(canonical(restriction.onlyCharaIds)!==canonical(String(q.onlyCharaIds).split(',').map(Number)) ||
          restriction.skipHelper!==true || q.skipHelper!==true || definition.npcHelpId ||
          definition.npcHelpIds || definition.localSupportIds)throw Error('invalid_quest_party_restriction');
      for(var slot=1;slot<=10;slot++)if(deck['userCardId'+slot]){
        var owned=one(s.userCardList,'id',deck['userCardId'+slot],'restricted_card');
        if(restriction.onlyCharaIds.indexOf(master(catalog,'card',owned.cardId).charaNo)<0)
          throw Error('quest_character_restriction');
      }
    }
    var npcIds=definition.npcHelpIds || (definition.npcHelpId?[definition.npcHelpId]:[]),npcId=null;
    // Where the archive permits either support kind, choose exactly one.
    // A quest master offering an NPC does not make that NPC compulsory.
    var optionalNpc=definition.optionalNpcSupport===true;
    if(optionalNpc&&(!npcIds.length||!Array.isArray(definition.localSupportIds)||!definition.localSupportIds.length))
      throw Error('invalid_optional_npc_support');
    if(npcIds.length&&(!optionalNpc||params.npcHelpId!==undefined)){
      if(!npcIds.some(function(n){return String(n)===String(params.npcHelpId);}) ||
          String(q.npcHelpId).split(',').indexOf(String(params.npcHelpId))<0)throw Error('quest_npc_selection_required');
      npcId=Number(params.npcHelpId);
    }
    var localHelper=null;
    // Original DeckFormationUtil omits all four selection hints for no helper.
    // Partial, stale or forged selections still follow the existing strict path.
    var noHelper=npcId===null&&params.deckType>=11&&params.deckType<=19&&
       !['helperUserId','helperUserCardId','npcHelpId','helpAttributeId','helperPositionId'].some(function(k){return Object.prototype.hasOwnProperty.call(params,k);})&&
       canGoWithoutSupport(s,catalog,q,definition);
    if(noHelper)delete row.helpPosition;
    if(definition.localSupportIds&&(!optionalNpc||!npcId)&&!noHelper){
      if(slotSupportId(params.helperUserId)){
        localHelper=slotHelpers(s,catalog,definition.localSupportIds,helperContentTime===undefined?stamp:helperContentTime,params.helperUserId)[0];
        if(!localHelper)throw Error('local_support_not_available');
      }else{
        if(definition.localSupportIds.indexOf(params.helperUserId)<0)throw Error('local_support_selection_required');
        localHelper=catalog.battle.localHelpers && catalog.battle.localHelpers[params.helperUserId];
      }
      var donor=localHelper;
      if(donor&&!profiles.localSupportAccess(s,catalog,donor,helperContentTime===undefined?stamp:helperContentTime))throw Error('local_support_not_available');
      if(donor)localHelper=selectSupport(s,catalog,donor,params.helperUserCardId,params.helpAttributeId,helperContentTime===undefined?stamp:helperContentTime,q.questBattleId,deck);
      if(localHelper&&localHelper.policy==='archived-friend-snapshot-v1'&&s.archivedFriendRelations&&typeof s.archivedFriendRelations[localHelper.userId]==='boolean'){localHelper=clone(localHelper);localHelper.web.follow=s.archivedFriendRelations[localHelper.userId];localHelper.player.friend=localHelper.web.follow;}
      if(!localHelper || params.helperUserCardId!==localHelper.userCardId ||
          !profiles.localSupportAccess(s,catalog,donor,helperContentTime===undefined?stamp:helperContentTime))
        throw Error('local_support_not_available');
    }
    // Match DeckFormationUtil.cnFiveOwnedBench: the helper replaces the
    // occupant of its saved square even on a partially filled team. The
    // number of owned cards is neither the bench index nor the quest cap.
    // Only project a real support selection. Never edit the saved deck.
    if((localHelper||npcId) && definition.normalParty===true &&
       (definition.maxPlayers===4||definition.maxPlayers===5) &&
       params.deckType>=11 && params.deckType<=19 && !definition.partyRestriction &&
       !definition.temporaryDoppel && !q.onlyCharaIds && !q.containCharaIds &&
       !q.skipHelper && integer(deck.questPositionHelper) && params.helperPositionId===deck.questPositionHelper){
      var nOwn=0, benchIndex=0, occupied=0, lastSlot=0;
      for(var di=1;di<=10;di++)if(deck['userCardId'+di]){
        nOwn++;lastSlot=di;
        if(deck['questPositionId'+di]===deck.questPositionHelper){benchIndex=di;occupied++;}
      }
      if(nOwn>=2 && lastSlot<=5 && occupied===1){
        var benched=deck['userCardId'+benchIndex],reserve=one(s.userCardList,'id',benched,'owned_card');
        if(deck.userId!==s.gameUser.userId || reserve.userId!==deck.userId || reserve.enabled!==true ||
           deck['rentalPieceSetId'+benchIndex] || deck['switchNpcFlag'+benchIndex])
          throw Error('invalid_battle_reserve');
        for(di=1;di<=lastSlot;di++)if(di!==benchIndex&&deck['userCardId'+di]===benched)
          throw Error('duplicate_battle_card');
        deck=clone(deck);
        delete deck['userCardId'+benchIndex];delete deck['questPositionId'+benchIndex];
        delete deck['rentalPieceSetId'+benchIndex];delete deck['switchNpcFlag'+benchIndex];
        for(var pi=1;pi<=4;pi++)delete deck['userPieceId'+('000'+benchIndex+pi).slice(-3)];
        if(deck.questEpisodeUserCardId===benched){
          for(di=1;di<=10;di++)if(deck['userCardId'+di]){row.episodeUserCardId=deck.questEpisodeUserCardId=deck['userCardId'+di];break;}
        }
      }
    }
    // Frontend sends card/position hints, not permission to replace saved cards.
    var switchIds=[],switchRule=definition.switchCharacter,switchData=catalog.dailyTower&&catalog.dailyTower.switchCharacter;
    Object.keys(params).filter(function(k){return /^switchCharaId/.test(k);}).forEach(function(k){
      if(k!=='switchCharaId1'||params[k]!==1120||!switchRule||!switchData||
          switchRule.policy!=='original-dailytower-switch-1218-v1'||switchData.policy!==switchRule.policy||
          switchRule.eventId!==q.eventId||q.eventId!==1218||switchRule.charaId!==1120||switchRule.npcId!==364||
          q.switchCharaId1!==1120||q.switchNpcId1!==364||q.questBattleType==='ENDLESS')throw Error('invalid_quest_switch_character');
      var slots=[];
      for(var si=1;si<=10;si++)if(deck['userCardId'+si]){
        var sc=one(s.userCardList,'id',deck['userCardId'+si],'switch_owned_card');
        if(master(catalog,'card',sc.cardId).charaNo===1120)slots.push(si);
      }
      if(slots.length!==1||deck['switchNpcFlag'+slots[0]]===false||
          deck.switchNpcEventId!==undefined&&deck.switchNpcEventId!==null&&deck.switchNpcEventId!==1218)throw Error('switch_owned_party_required');
      switchIds.push(1120);
    });
    Object.keys(params).forEach(function (k) {
      if(k==='isBreakItemUse'&&definition.walpurgisQuestId===5217104&&typeof params[k]==='boolean')return;
      if(k==='switchCharaId1'&&switchIds.length===1)return;
      if (k==='questBattleId' || k==='deckType' || k==='timeStamp') return;
      if (k==='npcHelpId' && npcId && String(params[k])===String(npcId)) return;
      if(localHelper && ((k==='helperUserId' && params[k]===localHelper.userId) ||
          (k==='helperUserCardId' && params[k]===localHelper.userCardId)))return;
      if (/^(userCardId|questPositionId)[1-9]$/.test(k) && params[k]===deck[k]) return;
      // Original DeckFormationUtil.questFunc sends equipment and NPC tab/position
      // hints. They may confirm the saved deck, never replace its ownership.
      if (definition.normalParty && /^userPieceId0[1-9][1-4]$/.test(k) &&
          Object.prototype.hasOwnProperty.call(deck,k) && params[k]===deck[k]) return;
      if ((npcId || localHelper) && k==='helperPositionId' && params[k]===deck.questPositionHelper) return;
      if ((npcId || localHelper) && k==='helpAttributeId') {
        var helper=localHelper || catalog.battle.npcHelpers[String(npcId)];
        // Original SupportSelect keeps fixed NPCs visible on every attribute tab.
        // DeckFormationUtil sends that UI tab, not the NPC's native alignment.
        // npcId was already bound to this quest above; the catalog still owns
        // identity, alignment and stats. Borrowed helpers retain their filter.
        if(helper && (npcId && ['ALL','FIRE','WATER','TIMBER','LIGHT','DARK'].indexOf(params[k])>=0 ||
            localHelper && (params[k]==='ALL' || params[k]===helper.player.align)))return;
      }
      throw Error('unsupported_quest_start_parameter_'+k);
    });
    var generated=makePlayers(s,catalog,deck,definition,row,switchIds,null,noHelper), native=nativeContinue.prepare(clone(definition.native),catalog,row.questBattleId),eventBonusPlayers=null;
    function mergeSkills(dependencies,types,label){
      types.forEach(function(type){
        var list=type+'List',idKey=type+'Id';
        dependencies[list].forEach(function(value){
          var existing=generated[list].filter(function(v){return v[idKey]===value[idKey];});
          if(existing.length && canonical(existing[0])!==canonical(value))throw Error('conflicting_'+label+'_'+type);
          if(!existing.length)generated[list].push(clone(value));
        });
      });
    }
    if(switchIds.length){
      // Original requests bind an owned character, but native battle uses the
      // fixed NPC364 body/gear/skills. Rewards remain attached to the owned id.
      var switched=generated.playerList.filter(function(p){return p.charId===1120;});
      if(switched.length!==1||switchData.player.cardId!==11205||switchData.player.helper!==false)throw Error('invalid_switch_native');
      eventBonusPlayers=clone(generated.playerList); // original equipped bonus survives replacement
      var old=switched[0],replacement=clone(switchData.player),sheet=master(catalog,'formationSheet',deck.formationSheetId),skill=sheet['placeSkill'+old.pos],form=formationEffects(skill,catalog.battle,replacement.align);
      ['attack','defence','hp'].forEach(function(k){replacement[k]=Math.floor(natural(replacement[k]*(1000+form.bonuses[k]),'switch_formation_stat')/1000);});
      ['pos','formationId','diskId','leader'].forEach(function(k){replacement[k]=old[k];});replacement.hpStart=replacement.hp;
      generated.playerList[generated.playerList.indexOf(old)]=replacement;
      mergeSkills(switchData,['art','connect','magia','memoria'],'switch');
    }
    if(definition.temporaryDoppel){
      var temporary=definition.temporaryDoppel;
      if(progress.cleared===true || temporary.policy!=='iroha-doppel-teaching-v1' ||
          [1013074,10130754].indexOf(q.questBattleId)<0 ||
          q.consumeType!=='FREE_AT_NOT_CLEAR' || q.onlyCharaIds!=='1001' || q.skipHelper!==true ||
          q.specialLogicAtNotClear!=='ADD_DOPPEL_1001_100100_10019,MOD_ENEMY_1022_81022' ||
          temporary.charaId!==1001 || temporary.doppelId!==100100 || temporary.miniDoppelId!==100100 ||
          !definition.partyRestriction || generated.playerList.length!==1 || generated.playerList[0].charId!==temporary.charaId)
        throw Error('invalid_temporary_doppel');
      var solo=generated.playerList[0];
      solo.doppelId=temporary.doppelId;solo.miniDoppelId=temporary.miniDoppelId;
      // Indexed first-clear rows pair Doppel level with owned Magia level
      // (NORMAL 3/3, HARD 5/5). Those captured levels are not local upgrades.
      // Retain the observed skill/art definitions but derive level from the
      // current player's generated Magia, without writing an owned unlock.
      var teachingSkills=clone(temporary),ownedMagia=one(generated.magiaList,'magiaId',solo.magiaId,'teaching_magia');
      if(!integer(ownedMagia.level)||ownedMagia.level<1||ownedMagia.level>5||
          teachingSkills.doppelList.length!==1||teachingSkills.doppelList[0].doppelId!==100100)
        throw Error('invalid_temporary_doppel_skill');
      teachingSkills.doppelList[0].level=ownedMagia.level;
      if(!generated.doppelList.some(function(d){return d.doppelId===solo.doppelId;}))
        mergeSkills(teachingSkills,['art','doppel'],'temporary_doppel');
      if(!generated.doppelList.some(function(d){return d.doppelId===solo.doppelId && d.artList.length &&
          d.artList.every(function(id){return generated.artList.some(function(a){return a.artId===id;});});}))
        throw Error('temporary_doppel_dependency_missing');
    }
    if(npcId || localHelper){
      var helper=localHelper || (catalog.battle.npcHelpers && catalog.battle.npcHelpers[String(npcId)]);
      if(!helper || helper.formationSheetIds.indexOf(deck.formationSheetId)<0)throw Error('npc_native_definition_missing');
      if(optionalNpc&&!localHelper&&!profiles.fullAccess(s,catalog)&&!helper.prerequisites.every(function(qid){return (s.userQuestBattleList||[]).some(function(row){return row.questBattleId===qid&&row.cleared===true;});}))throw Error('npc_support_locked');
      var npc=clone(helper.player),helperPos=deck.questPositionHelper;
      if(npc.helper!==true || npc.leader!==false || !integer(helperPos) ||
          generated.formationPositionList.indexOf(helperPos)<0 || generated.playerList.some(function(p){return p.pos===helperPos;}))
        throw Error('npc_position_not_supported');
      if(localHelper&&helper.placedForms){
        // Owned support uses the same single rounding and the actual quest/sheet
        // as an owned party member, without adding an owned reward row.
        if(npc.pos!==helperPos||npc.formationId!==helperPos)throw Error('invalid_own_support_position');
        helper.placedForms.forEach(function(f){generated.formationJsonObjectList.push(clone(f));});
      }else if(definition.normalParty===true && helper.formationBase){
        // Helpers are stored at a proven neutral slot. Reposition that base,
        // applying the selected sheet once, rather than carrying captured buffs
        // or keeping a fixed position that the original deck UI lets users move.
        var base=helper.formationBase,sourceSheet=master(catalog,'formationSheet',base.sheetId),
          sourceSkill=sourceSheet['placeSkill'+base.position];
        if(base.position!==npc.pos||npc.formationId!==npc.pos||!sourceSkill||
            sourceSkill.id!==sourceSheet['placeSkillId'+base.position]||npc.hpStart!==npc.hp||npc.mpStart!==0)
          throw Error('invalid_helper_formation_base');
        var sourceArts=artifacts(sourceSkill,catalog.battle.arts);
        if(base.policy==='neutral-indexed-formation-v1'){
          if(sourceArts.length)throw Error('invalid_helper_formation_base');
        }else{
          // Archived 233 was observed in slot 9 of 171, NOT an empty slot. Its only effect
          // is LIGHT-only, whereas this fixed helper is DARK. Never invert rounded stats.
          if(base.policy!=='indexed-inapplicable-source-formation-v1'||npcId!==233||npc.cardId!==20035||
             base.sheetId!==171||base.position!==9||base.sourceAlign!=='DARK'||npc.align!==base.sourceAlign||
             !Array.isArray(base.sourceArtIds)||base.sourceArtIds.length!==1||base.sourceArtIds[0]!==740218602||
             sourceArts.length!==1||sourceArts[0]!==740218602||sourceSkill.id!==10||
             !sourceSkill.art1||sourceSkill.art1.attributeId!=='LIGHT')
            throw Error('invalid_helper_formation_base');
          var atSource=formationEffects(sourceSkill,catalog.battle,npc.align);
          if(atSource.ids.length||atSource.bonuses.attack||atSource.bonuses.defence||atSource.bonuses.hp)
            throw Error('invalid_helper_formation_base');
        }
        var helperSheet=master(catalog,'formationSheet',deck.formationSheetId),helperSkill=helperSheet['placeSkill'+helperPos];
        if(!helperSkill||helperSkill.id!==helperSheet['placeSkillId'+helperPos])throw Error('missing_formation_skill');
        var helperFormation=formationEffects(helperSkill,catalog.battle,npc.align);
        ['attack','defence','hp'].forEach(function(key){
          npc[key]=Math.floor(natural(natural(npc[key],'helper_stat')*(1000+helperFormation.bonuses[key]),'scaled_helper_stat')/1000);
        });
        npc.pos=helperPos;npc.formationId=helperPos;npc.hpStart=npc.hp;
        helperFormation.ids.forEach(function(id){
          var art=catalog.battle.arts[String(id)],existing=generated.artList.filter(function(a){return a.artId===id;});
          if(existing.length&&canonical(existing[0])!==canonical(art))throw Error('conflicting_helper_formation_art');
          if(!existing.length)generated.artList.push(clone(art));
        });
        if(helperFormation.ids.length)generated.formationJsonObjectList.push({formationId:helperPos,name:helperSkill.name,
          icon:helperSkill.groupId,description:helperSkill.shortDescription,artList:helperFormation.ids});
      }else if(!integer(npc.pos)||npc.pos!==helperPos)throw Error('npc_position_not_supported');
      // The NPC is a fixed server-owned character, including its actual memoria
      // and art dependencies. Never treat it as an owned card or reward recipient.
      if(!localHelper&&helper.displayPolicy){
        var display=helper.displayPolicy;
        if(display.policy!=='quest-npc-name-v1'||typeof display.name!=='string'||
            display.hiddenName!=='？？？')throw Error('invalid_npc_name_policy');
        npc.name=q.npcHelpNameQuestHidden===true?display.hiddenName:display.name;
      }
      generated.playerList.push(npc);if(eventBonusPlayers)eventBonusPlayers.push(clone(npc));row.helpPosition=npc.pos;
      if(localHelper){
        row.helpUserId=helper.userId;row.helpUserCardId=helper.userCardId;
        row.helpAttributeId=params.helpAttributeId || 'ALL';row.follow=helper.web.follow;row.follower=helper.web.follower;
        // SupportSelect projects changes to the active owner's archived follows.
        // Freeze the same relationship at admission, not its historical snapshot.
        var archived=catalog.battle.localHelpers&&catalog.battle.localHelpers[helper.userId],relmap=s.archivedFriendRelations;
        if(archived&&archived.policy==='archived-friend-snapshot-v1'&&relmap&&typeof relmap[helper.userId]==='boolean')row.follow=relmap[helper.userId];
      }else row.npcHelpId=npcId;
      mergeSkills(helper,['art','connect','magia','memoria'],'npc');
      if(helper.doppelList)mergeSkills(helper,['doppel'],'npc');
    }
    var enemySkillIds=[];
    if(definition.enemySkills){
      mergeSkills(definition.enemySkills,definition.enemySkills.magiaList?['art','memoria','magia']:['art','memoria'],'enemy');
      definition.enemySkills.memoriaList.forEach(function(m){
        if(!m.artList.length || !m.artList.every(function(id){return generated.artList.some(function(a){return a.artId===id;});}))
          throw Error('enemy_skill_art_missing');
        enemySkillIds.push(m.memoriaId);
      });
    }
    // Field effects are native encounter inputs, not owned-party skills. Their
    // referenced arts must survive replacement of the captured party artList.
    // Validate and merge once at admission; no work is added to battle frames.
    if(native.fieldArtList && native.fieldArtList.length){
      var fields=definition.fieldSkills,fieldSeen={},fieldArts={};
      if(!fields || fields.policy!=='indexed-native-field-v1' || fields.questBattleId!==q.questBattleId ||
          !Array.isArray(fields.artList))throw Error('native_field_dependencies_missing');
      fields.artList.forEach(function(art){
        if(!integer(art.artId)||fieldArts[art.artId])throw Error('invalid_native_field_art');
        fieldArts[art.artId]=true;
      });
      var referencedFieldArts={};
      native.fieldArtList.forEach(function(field){
        if(!integer(field.fieldArtId)||fieldSeen[field.fieldArtId] || field.questBattleId!==q.questBattleId ||
            ['PLAYER','ENEMY'].indexOf(field.side)<0 ||
            ['ALL','FIRE','WATER','TIMBER','LIGHT','DARK','VOID'].indexOf(field.alignment)<0 ||
            !integer(field.wave)||field.wave<1||field.wave>native.waveList.length ||
            !Array.isArray(field.artList)||!field.artList.length)throw Error('invalid_native_field');
        fieldSeen[field.fieldArtId]=true;
        var refs=[];
        for(var fi=1;fi<=10;fi++)if(field['artId'+fi])refs.push(field['artId'+fi]);
        if(canonical(refs)!==canonical(field.artList))throw Error('native_field_reference_mismatch');
        field.artList.forEach(function(artId){
          if(!fieldArts[artId])throw Error('native_field_art_missing');
          referencedFieldArts[artId]=true;
        });
      });
      if(Object.keys(fieldArts).length!==Object.keys(referencedFieldArts).length)throw Error('unreferenced_native_field_art');
      mergeSkills(fields,['art'],'field');
    }
    ['playerList','artList','connectList','magiaList','formationJsonObjectList','memoriaList','doppelList'].forEach(function (key) { native[key]=generated[key]; });
    native.scenario.sheetType=generated.sheetType;native.scenario.formationPositionList=generated.formationPositionList;
    if(definition.walpurgisQuestId){
      if([1,2,3].some(function(i){return q['mission'+i]&&q['mission'+i]!=='NONE';}))throw Error('unexpected_walpurgis_mission');
      native.scenario.missionList=[];
      if(params.isBreakItemUse===true)native.playerList.forEach(function(p){p.attack=natural(p.attack*6,'walpurgis_attack');p.defence=natural(p.defence*6,'walpurgis_defence');});
    }else{
      var marks=progress;
      if(q.eventId===1082||q.eventId===1142||settlement.isRerunStage(q)||settlement.isChocolatEX1124(q)||settlement.isFirstTowerStage(q)||settlement.isKamihama1130(q)||settlement.isWinter1120(q)||settlement.isSummer2021Stage(q)||settlement.isValentine1184(q)){
        // Project before freezing a NEW start. Never rewrite an already paid native response.
        marks=settlement.view1142({missionStatus1:progress.missionStatus1,missionStatus2:progress.missionStatus2,
          missionStatus3:progress.missionStatus3},progress,q,missionProfile);
      }
      native.scenario.missionList=[1,2,3].map(function(i){
        if(!q['missionMaster'+i])throw Error('missing_mission_master');
        return {description:q['missionMaster'+i].description,clear:marks['missionStatus'+i]==='CLEARED'};
      });
    }
    if(q.questBattleId===5061011&&catalog.bell1061First){var scenes=(s.userQuestAdventureList||[]).filter(function(r){return r&&r.adventureId==='506101-2';});if(scenes.length>1||scenes.length&&scenes[0].userId!==s.gameUser.userId)throw Error('bell1061_story_owner');if(scenes.length)delete native.waveList[0].storyId;}
    native.userName=s.user.loginName;native.waveList.forEach(function (wave,wi) { wave.enemyList.forEach(function (enemy,ei) {
      enemy.enemyKey=id+'-w'+wi+'-e'+ei;
    }); });
    // Validate master/base cost independently of the captured encounter. The
    // actual debit stays in the persisted native/get transaction below.
    var cost=ap.questCost(catalog,q,progress.cleared===true,definition);
    if(cost)ap.requireCost(s,catalog,cost,now);
    var built={record:row,native:native,usedAp:cost,quest:clone(q),repeat:progress.cleared===true,enemySkillIds:enemySkillIds,
      nativeStoryIds:clone(definition.nativeStoryIds||[]),eventBonusPlayers:eventBonusPlayers};
    if(localHelper&&donor.slotSource){
      var donorWeb=donor.web,card=localHelper.player.cardId;
      built.slotSupportResult={userId:donor.userId,userName:donorWeb.userName,userRank:donorWeb.userRank,follow:true,follower:true,cardId:card,displayCardId:card,
        gameUser:{userId:donor.userId,level:donorWeb.userRank,comment:''},leaderUserCard:{cardId:card,displayCardId:card},comment:'',followCount:'—',followerCount:'—',lastAccessDate:stamp};
    }
    if(noHelper)built.noSupportSelected=true;
    if(definition.admissionPhase)built.admissionPhase=definition.admissionPhase;
    return built;
  }
  // Native victory voice IDs depend on actual rank: <=3: 43, 4: 43/44,
  // 5: 43/44/45. Nonzero endMessageId bypasses native random selection;
  // choose its matching subtitle here once, before the session is persisted.
  function selectWinVoices(native, catalog, random) {
    var index=catalog.battle.winVoiceIndex;
    if(!index || index.policy!=='native-rank-win-voice-v1')return;
    random=random||Math.random;
    native.playerList.forEach(function(player){
      var card=catalog.tables.card[String(player.cardId)],chara=catalog.tables.chara[String(player.charId)],
        available=index.characters && index.characters[String(player.charId)];
      if(!card || card.charaNo!==player.charId || !chara || !Array.isArray(available) ||
          !integer(player.rank) || player.rank<1 || player.rank>5 || card.rank!=='RANK_'+player.rank)return;
      var messages=chara.charaMessageList||[],candidates=[],last=43+Math.max(player.rank-3,0);
      for(var id=43;id<=last;id++){
        if(available.indexOf(id)<0)continue;
        var rows=messages.filter(function(row){return row.messageId===id && row.charaNo===player.charId;});
        if(rows.length===1 && typeof rows[0].message==='string' && rows[0].message.trim())candidates.push(rows[0]);
      }
      if(!candidates.length)return; // retain the existing paired prototype as fallback
      var selected=0;
      if(candidates.length>1){
        var draw=random();
        if(typeof draw!=='number'||!isFinite(draw)||draw<0||draw>=1)throw Error('invalid_win_voice_random_source');
        selected=Math.floor(draw*candidates.length);
      }
      player.endMessageId=candidates[selected].messageId;
      player.endMessage=candidates[selected].message;
    });
  }
  // 2017-11 first edition: original 5007021.firstClearRewardCode. Freeze
  // this fixed award on a NEW paid start, outside enemy pools and RNG. Never
  // change the quest master embedded in an already-paid legacy session.
  function tower1007FirstChallengeGem(profile,catalog,built,plan){
    var q=built.quest,uid=profile.state.gameUser.userId,s=profile.state,e=catalog.eventTower.events[1007];
    if(built.repeat||!uid||!e||e.calendarKey!=='timeline-358'||q.eventId!==1007||q.sectionId!==19010071||
       q.sectionIndex!==1||q.needItemNum!==35||q.consumeType!=='ITEM'||q.useItemId!=='EVENT_TOWER_1007_KEY'||
       !e.challenge||e.challenge.policy!=='guide-tower1007-challenge-first5-v1'||
       plan.formatVersion!==1||q.firstClearRewardCode||q.firstClearRewardCodes)return;
    // Another owner is not evidence. Missing owner, ambiguous completion, or
    // later owned challenge clears do not establish eligibility for a new award.
    function relevant(r){return r&&(r.userId==null||r.userId===''||r.userId===uid);}
    function challenge(id){return /^(?:500702(?:[1-9]|10)|19010070(?:0[1-9]|10))$/.test(String(id));}
    function cleared(r){
      return r.cleared===true||r.clearCount>0||!!r.firstClearedAt||!!r.lastClearedAt||!!r.clearedAt||r.rewardDone===true||
        r.missionStatus1==='CLEARED'||r.missionStatus2==='CLEARED'||r.missionStatus3==='CLEARED';
    }
    var rows=s.userQuestBattleList||[],proof=profile.tower1007ChallengeProgress;
    function uncertainOriginal(r){
      if(!relevant(r)||String(r.questBattleId)!=='5007021')return false;
      var m=r.questBattle;
      return r.cleared!==false||r.clearCount!=null&&r.clearCount!==0||
        r.eventId!=null&&Number(r.eventId)!==1007||r.sectionId!=null&&Number(r.sectionId)!==500702||
        m!=null&&(m.questBattleId!=null&&Number(m.questBattleId)!==5007021||m.sectionId!=null&&Number(m.sectionId)!==500702||m.eventId!=null&&Number(m.eventId)!==1007);
    }
    if(rows.some(uncertainOriginal)||rows.some(function(r){return relevant(r)&&challenge(r.questBattleId)&&cleared(r);})||
       (s.userSectionList||[]).some(function(r){return relevant(r)&&(Number(r.sectionId)===500702||Number(r.sectionId)===19010071)&&cleared(r);})||
       (proof&&relevant(proof)&&(proof.rewarded||Object.keys(proof.clears||{}).some(challenge))))return;
    function past(r){return relevant(r)&&challenge(r.questBattleId)&&r.questBattleStatus==='SUCCESSFUL';}
    if((s.userQuestBattleResultList||[]).some(past)||(profile.battleReceipts||[]).some(function(r){
      return r&&r.response&&(r.response.userQuestBattleResultList||[]).some(past);
    }))return;
    plan.tower1007FirstGem=true;
  }
  function start(saved, catalog, params, stamp, identity, now, random, helperContentTime) {
    var profile=battleCopy(saved.profile), active=profile.battleSession;
    var intent=JSON.stringify([params.questBattleId,params.deckType]);
    if (active) {
      if (active.intent!==intent) throw Error('another_battle_in_progress');
      // Validate repeated hints against the frozen request, not a changed deck.
      if (requestKey(params)!==active.request) throw Error('battle_start_request_changed');
      return {profile:profile,body:clone(active.startResponse),changed:false};
    }
    var built=build(profile.state,catalog,params,identity,stamp,now,helperContentTime,profile),rewardPlan=null;
    if(catalog.battle.settlementReady===true)rewardPlan=settlement.makePlan(profile.state,catalog,built,now,random);
    if(rewardPlan&&built.quest.questBattleId===1901007001)tower1007FirstChallengeGem(profile,catalog,built,rewardPlan);
    // Reward/outcome selection may replace scenario fields after build.
    enableClearedQuestControls(built.native,built.quest,one(profile.state.userQuestBattleList,'questBattleId',built.quest.questBattleId,'quest_progress'),profile.state.gameUser.userId,catalog);
    selectWinVoices(built.native,catalog,random);
    var publicRow=clone(built.record);publicRow.questBattle=clone(built.quest);
    var body={resultCode:'success',userQuestBattleResultList:[publicRow]};
    if(built.quest.questBattleId===5061011&&catalog.bell1061First){var st=profile.state,sect=clone(one(st.userSectionList,'sectionId',506101,'quest_section')),prog=clone(one(st.userQuestBattleList,'questBattleId',5061011,'quest_progress'));sect.section=clone(catalog.bell1061First.section);prog.questBattle=clone(built.quest);body.userSectionList=[sect];body.userQuestBattleList=[prog];}
    if(built.slotSupportResult)profile.lastSlotSupportResult=built.slotSupportResult;else delete profile.lastSlotSupportResult;
    profile.battleSession={formatVersion:1,id:identity,intent:intent,request:requestKey(params),phase:'CREATED',
      record:built.record,native:built.native,quest:built.quest,usedAp:built.usedAp,startResponse:clone(body)};
    if(built.admissionPhase)profile.battleSession.admissionPhase=built.admissionPhase;
    if(rewardPlan)profile.battleSession.rewardPlan=rewardPlan;
    return {profile:profile,body:body,changed:true};
  }
  function restoreWitchPendingField(profile,catalog) {
    var a=profile.battleSession,qid=a&&a.quest&&a.quest.questBattleId,
      q=catalog.tables&&catalog.tables.questBattle&&catalog.tables.questBattle[String(qid)],
      reg=q&&catalog.eventWitchInstances&&catalog.eventWitchInstances[String(q.eventId)];
    if(!q||[1210,1214].indexOf(q.eventId)<0||!reg||!reg.reconstruction||
        reg.reconstruction.policy!=='witch-independent-reconstruction-v1'||reg.reconstruction.originalEncounterRecovered!==false||
        reg.eventWitchMaster.eventId!==q.eventId||reg.questIds.indexOf(qid)<0)return false;
    var own=Object.prototype.hasOwnProperty,views=[a.native];if(a.nativeResponse)views.push(a.nativeResponse);
    var missing=views.some(function(n){return n&&Array.isArray(n.waveList)&&n.waveList.some(function(w){return !own.call(w,'field');});});
    if(!missing)return false;
    function valid(v,why){if(!v)throw Error('invalid_witch_pending_field_'+why);}
    var owner=profile.state.gameUser.userId,r=a.record,started=a.startResponse&&a.startResponse.userQuestBattleResultList,
      section=catalog.tables.section[String(q.sectionId)],d=catalog.battle&&catalog.battle.quests&&catalog.battle.quests[String(qid)],request;
    valid(!a.kind&&!a.museumEventId&&!a.exterminationEventId&&['CREATED','LOTTERY'].indexOf(a.phase)>=0&&
      typeof a.id==='string'&&a.id.length&&r&&r.id===a.id&&r.userId===owner&&r.questBattleId===qid&&
      r.battleType==='QUEST'&&r.questBattleStatus===a.phase&&a.rewardPlan,'session');
    valid(section&&section.questType==='WITCH'&&section.eventId===q.eventId&&d&&d.normalParty===true&&d.native&&
      q.questBattleType==='NORMAL'&&q.consumeType==='NORMAL'&&canonical(a.quest)===canonical(q)&&
      typeof q.placeId==='string'&&/^[1-9][0-9]*$/.test(q.placeId),'master');
    var field=Number(q.placeId);valid(integer(field)&&field>0&&field<=2147483647,'field');
    try{request=JSON.parse(a.request);}catch(ignored){valid(false,'request');}
    valid(request&&request.questBattleId===qid&&request.deckType===r.deckType&&a.intent===JSON.stringify([qid,r.deckType])&&
      started&&started.length===1&&started[0].id===a.id&&started[0].userId===owner&&started[0].questBattleId===qid&&
      started[0].deckType===r.deckType&&canonical(started[0].questBattle)===canonical(q),'request');
    valid(!(profile.battleReceipts||[]).concat(profile.state.userQuestBattleResultList||[]).some(function(x){return x.id===a.id;}),'completed');
    if(a.phase==='LOTTERY'){
      var web=a.nativeResponse&&a.nativeResponse.webData,rows=web&&web.userQuestBattleResultList;
      valid(profile.state.gameUser.userQuestBattleResultId===a.id&&web&&web.gameUser&&web.gameUser.userId===owner&&
        web.gameUser.userQuestBattleResultId===a.id&&rows&&rows.length===1&&rows[0].id===a.id&&rows[0].userId===owner&&
        rows[0].questBattleId===qid&&rows[0].deckType===r.deckType&&canonical(rows[0].questBattle)===canonical(q),'response');
    }else valid(!a.nativeResponse&&!profile.state.gameUser.userQuestBattleResultId&&!own.call(r,'usedAp'),'preparation');
    // Bind the frozen encounter, not merely a quest number. Ignore only its
    // session key, already-lotted box and display name; never reroll or replace
    // enemies, party, money, reward plan, continue ledger or result receipts.
    function identity(waves){var out=clone(waves);out.forEach(function(w){delete w.field;w.enemyList.forEach(function(e){delete e.enemyKey;delete e.dropItemType;delete e.name;});});return canonical(out);}
    var expected=d.native.waveList;
    valid(Array.isArray(expected)&&expected.length===1&&Array.isArray(expected[0].enemyList),'definition');
    views.forEach(function(n){
      valid(n&&n.battleType==='QUEST'&&n.scenario&&n.scenario.questType==='WITCH'&&Array.isArray(n.waveList)&&n.waveList.length===1&&
        Array.isArray(n.waveList[0].enemyList)&&(!own.call(n.waveList[0],'field')||n.waveList[0].field===field),'native');
      valid(n.waveList[0].enemyList.every(function(e,i){return e.enemyKey===a.id+'-w0-e'+i;})&&identity(n.waveList)===identity(expected),'encounter');
    });
    views.forEach(function(n){if(!own.call(n.waveList[0],'field'))n.waveList[0].field=field;});
    return true;
  }
  function get(saved, catalog, params, now) {
    var source=saved.profile, stored=source.battleSession;
    // A repeated read never charges AP or changes account state. Field/control
    // migrations only own the frozen encounter; retain the full copy on first get.
    var replay=stored&&stored.phase==='LOTTERY'&&stored.nativeResponse;
    var profile,active;
    if(replay){
      profile=Object.create(null);
      Object.keys(source).forEach(function(k){profile[k]=k==='battleSession'?clone(stored):source[k];});
    }else profile=battleCopy(source);
    active=profile.battleSession;
    if (!active || params.userQuestBattleResultId!==active.id) throw Error('unknown_battle_session');
    var fieldRestored=restoreWitchPendingField(profile,catalog);
    var controlRows=(profile.state.userQuestBattleList||[]).filter(function(r){return r.questBattleId===active.quest.questBattleId;});
    var controlProgress=controlRows.length===1?controlRows[0]:null,owner=profile.state.gameUser.userId;
    var controlsRestored=enableClearedQuestControls(active.native,active.quest,controlProgress,owner,catalog);
    if(active.nativeResponse)controlsRestored=enableClearedQuestControls(active.nativeResponse,active.quest,controlProgress,owner,catalog)||controlsRestored;
    if (active.nativeResponse) {var continued=replay?{profile:profile,changed:nativeContinue.restoreOwnedSession(profile,catalog)}:nativeContinue.restore({profile:profile},catalog);return {profile:continued.profile,body:clone(continued.profile.battleSession.nativeResponse),changed:fieldRestored||controlsRestored||continued.changed};}
    var row=active.record;row.questBattleStatus='LOTTERY';row.battleType=active.native.battleType;row.usedAp=active.usedAp;
    if(active.rewardPlan){
      var prior=one(profile.state.userQuestBattleList,'questBattleId',row.questBattleId,'quest_progress');
      var rewards=settlement.displayDrops(active,prior);
      row.dropRewardCodes=rewards.join(',');
    }
    row.enemyNum=settlement.enemyCount(active.native.waveList);
    profile.state.gameUser.userQuestBattleResultId=active.id;
    var publicRow=clone(row);publicRow.questBattle=clone(active.quest);
    publicRow.formationSheet=clone(master(catalog,'formationSheet',row.formationSheetId));
    var body=clone(active.native);body.webData={resultCode:'success',gameUser:clone(profile.state.gameUser),userQuestBattleResultList:[publicRow]};
    // 特殊胜负规则随入场回执下发（iOS 侧 combat.js 引擎按此判胜；与 settlement 的
    // rewardPlan.victoryRule 同一对象，绝不由客户端自造）
    if(active.rewardPlan&&active.rewardPlan.victoryRule)body.victoryRule=clone(active.rewardPlan.victoryRule);
    if(catalog.battle.apRule)body.webData.userStatusList=ap.debit(profile.state,catalog,active.usedAp,now);
    if(active.rewardPlan&&active.rewardPlan.yell){
      var items=profile.state.userItemList||[],matches=items.filter(function(r){return r.itemId==='YELL';}),item=master(catalog,'item','YELL');
      if(matches.length>1)throw Error('duplicate_yell_inventory');
      var yell=matches[0];if(!yell){yell={userId:profile.state.gameUser.userId,itemId:'YELL',environmentId:'COMMON',quantity:0,total:0,createdAt:row.createdAt};items.push(yell);}
      yell.quantity=natural(yell.quantity+active.rewardPlan.yell,'yell');profile.state.userItemList=items;
      var hydratedYell=clone(yell);hydratedYell.item=clone(item);body.webData.userItemList=[hydratedYell];
    }
    // Apply names once, immediately before durable response freezing. Retried
    // gets return the exact frozen body even if a later catalog changes text.
    if(catalog.battle.nativeDisplayAliases){
      if(!displayAliases)throw Error('missing_native_display_alias_module');
      body=displayAliases.applyNativeDisplayAliases(body,displayAliases.buildIndex(catalog.battle.nativeDisplayAliases));
    }
    settlement.begin1142(profile,active.quest,active.id);
    active.phase='LOTTERY';active.nativeResponse=clone(body);
    return {profile:profile,body:body,changed:true};
  }
  return {start:start,get:get,build:build,canGoWithoutSupport:canGoWithoutSupport,characterSectionOpen:characterSectionOpen,characterStoryOwner:characterStoryOwner,makePlayers:makePlayers,emptyRecord:emptyRecord,slotSupportId:slotSupportId,slotHelpers:slotHelpers,supportSlots:supportSlots,supportCard:supportCard,generateSupport:generateSupport,supportWeb:supportWeb,selectSupport:selectSupport};
}));
