    // SPDX-License-Identifier: GPL-3.0-only
    // Only the probability popup uses this copy. In particular the name of
    // character 1042 is supplied by the client from the player's profile.
    const [cardSources7113,pieceSources7113,variantSources7113]=__PROBABILITY_SOURCES7113__;
    window.mgProbabilityRow7113=function(row){
      const copy={...row};
      if(row.type==='CARD' && Number.isInteger(row.cardId) && row.charaId!==1042 &&
          row.charaId===Math.floor(row.cardId/10) && cardSources7113[row.cardId] &&
          row.displayName===cardSources7113[row.cardId]){
        const name=cn.cardList[row.cardId]?.cardName;
        if(name)copy.displayName=name;
        if(row.subDisplayName && row.subDisplayName===variantSources7113[row.charaId]){
          const title=cn.charaList[row.charaId]?.title;
          if(title)copy.subDisplayName=title;
        }
      }
      if(row.type==='PIECE' && Number.isInteger(row.pieceId) && pieceSources7113[row.pieceId] &&
          row.displayName===pieceSources7113[row.pieceId]){
        const name=cn.pieceList[row.pieceId]?.pieceName;
        if(name)copy.displayName=name;
      }
      return copy;
    };
    // These witch forms and their traits match both fields of the indicated
    // CN Doppel entries. 201 has no matching pair. Keep unknowns verbatim.
    const forms7113 = {
      161: ['卜者の魔女', '占卜师魔女', 'その性質は開示', '其性质为开示'],          // 303700
      162: ['女王の黄昏', '女王的黄昏', 'その性質は支配', '其性质为支配'],        // 412200
      164: ['獄門の魔女の手下', '狱门的魔女的手下'],                            // 163 + enemyList
      168: ['鏡の魔女', '镜之魔女', 'その性質は隠遁', '其性质为隐居'],             // 104400 / 114400
      200: ['ヨダカの魔女', '夜鹰魔女', 'その性質は逃避', '其性质为逃避']          // 104300 / 114300
    };
    // Five unchanged nouns only. Reuse the localized title frames without
    // attempting a general Japanese to Chinese conversion.
    const titles7113 = {
      169: ['その性質は憧憬', '其性质为憧憬'],
      192: ['その性質は自由', '其性质为自由'],
      193: ['その性質は独善', '其性质为独善'],
      194: ['その役割は警戒', '其职责为警戒'],
      197: ['その役割は作品', '其职责为作品']
    };
    // The same credits appear on multiple forms. Use the CN enemyList and
    // doppelList names only here. Do not translate individual artist handles.
    const credits7113 = new Map([
      ['原案：劇団イヌカレー、監修：劇団イヌカレー（泥犬）', '原案：剧团犬咖喱、监修：剧团犬咖喱（泥犬）'],
      ['原案：f4samurai、監修：劇団イヌカレー（泥犬）', '原案：f4samurai、监修：剧团犬咖喱（泥犬）'],
      ['原案・監修：劇団イヌカレー（泥犬）', '原案·监修：剧团犬咖喱（泥犬）'],
      ['原案・監修：PAPA、劇団イヌカレー（泥犬）', '原案·监修：PAPA、剧团犬咖喱（泥犬）'],
      ['原案・監修：枡狐/蛙空', '原案·监修：枡狐/蛙空'],
      ['原案・監修：ムラ黒江', '原案·监修：村黑江'],
      ['原案：f4samurai、監修：ムラ黒江', '原案：f4samurai、监修：村黑江']
    ]);
    // EnemyCollection reads both enemyList and userEnemyList[].enemy.
    function galleryEnemy7113(o,p){
      return (p==='enemyList'||p==='openEnemyList'||p==='enemy') &&
          Number.isInteger(o.enemyId) && o.enemyId>=101 && o.enemyId<=201 &&
          Number.isInteger(o.enemyNo) && typeof o.name==='string';
    }
    function displayLabels7113(o,p){
      if(galleryEnemy7113(o,p)){
        const id=o.enemyId;
        const pair=forms7113[id===175||id===176 ? 168 : id];
        if(pair && (o.name===pair[0] || o.name===pair[1])){
          o.name=pair[1];
          if(pair.length===4 && o.title===pair[2])o.title=pair[3];
        }
        const title=titles7113[id];
        if(title && o.title===title[0])o.title=title[1];
        if(id>=177 && id<=180 && o.title==='その役割は繁殖')
          o.title=cn.enemyList?.[115]?.title||o.title;
        if(credits7113.has(o.designer))o.designer=credits7113.get(o.designer);
      }
      if((p==='doppel'||p==='doppelList') && Number.isInteger(o.id) &&
          cn.doppelList[o.id] && typeof o.designer==='string'){
        o.designer=credits7113.get(o.designer) ||
          o.designer.replace(/^原案・監修：/, '原案·监修：').replace(/^原案：f4samurai、監修：/, '原案：f4samurai、监修：');
      }
      if((p==='userDoppelChallengeList'||p==='userTotalChallengeList') &&
          o.challenge && (o.challenge.id===undefined || o.challenge.id===o.challengeId)){
        const label=o.challenge.displayName;
        if(p==='userDoppelChallengeList' && label && label===cn.missionChallengeMap[p+'_'+o.challengeId] &&
            label.includes('的事件Lv提升至Lv'))o.challenge.displayName=label.replace('的事件Lv提升至Lv','的剧情等级提升至Lv');
        if(p==='userTotalChallengeList' && o.challengeId===8015 && label==='使事件Lv达到最大 15次')
          o.challenge.displayName='使剧情等级达到最大 15次';
      }
      if((p==='pieceSkill'||p==='pieceSkill2') && (o.memoriaId===115800||o.memoriaId===115801) &&
          o.shortDescription==='获得事件经验提升[Ⅱ]')o.shortDescription='获得篇章点提升[Ⅱ]';
      // Mirror the existing CN shop descriptions (12437, 12438, 12576).
      if((p==='item'||p==='shopItem'||p==='shopItemList') && o.name==='透明相册' &&
          o.description==='内有用于强化篇章Lv的透明相册10个的套装')o.description='提升剧情等级所需道具10个套装。';
    }
