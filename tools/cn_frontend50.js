// SPDX-License-Identifier: GPL-3.0-only
// iOS adapters for the historical v1.8.9 page contracts. The build inlines
// only the functions used by each AMD module. No new global callbacks.

// Normalize a *display copy* only, preserving sparse slots and support units.
function deckSnapshot(source, storage) {
    const deck = Object.assign({}, source);
    const { userCardListEx: active, userCardList: owned, userPieceList: pieces } = storage;
    const used = new Set();
    const occupied = new Set();
    for (let i=1; i<=10; i++) occupied.add(source['userCardId'+i]);
    let removed = false;
    for (let i=1; i<=10; i++) {
        const key = 'userCardId'+i;
        const prefix = 'userPieceId'+('0'+i).slice(-2);
        let id = source[key];
        if (id && active && active.length && owned && owned.length && !active.get(id)) {
            const old = owned.get(id);
            if (!old || old.get('enabled') === false) {
                const card = old && old.get('card');
                const next = card && card.charaNo && active.findWhere({charaId:card.charaNo});
                const fresh = next && next.get('userCardId');
                if (fresh && next.get('id')===fresh && owned.get(fresh) &&
                    owned.get(fresh).get('enabled')===true && !used.has(fresh) && !occupied.has(fresh)) {
                    if (source.questEpisodeUserCardId===id) deck.questEpisodeUserCardId=fresh;
                    id = deck[key] = fresh;
                } else {
                    removed = true;
                    delete deck[key];
                    id = null;
                }
            }
        }
        if (id) used.add(id);
        else {
            if (deck['questPositionId'+i]) removed = true;
            for (const field of ['questPositionId','switchNpcFlag','rentalPieceSetId']) delete deck[field+i];
        }
        for (let pos=1; pos<=4; pos++) {
            const piece = deck[prefix+pos];
            if (!id || (piece && pieces && !pieces.get(piece))) delete deck[prefix+pos];
        }
    }
    if (removed && deck.questEpisodeUserCardId && !used.has(deck.questEpisodeUserCardId))
        deck.questEpisodeUserCardId = used.values().next().value;
    return deck;
}

function transferIds(type, body, pending) {
    const base = type === 'extermination' ? 70 : type === 'secondPartLast' ? 100 : 0;
    if (!base || !(body.deckType>base && body.deckType<=base+5)) return [];
    return (pending||[]).filter(id => id && body.userCardIds.indexOf(id)>=0);
}

function clearSlot(deck, i) {
    for (const key of ['userCardId','questPositionId','switchNpcFlag','rentalPieceSetId']) delete deck[key+i];
    const stem='userPieceId'+('0'+i).slice(-2);
    for(let n=1; n<=4; n++) delete deck[stem+n];
}

function alignRental(deck, source) {
    const previous=new Map();
    for (let i=1; i<=10; i++) {
        const id=source['userCardId'+i];
        if (id) previous.set(id, source['rentalPieceSetId'+i]);
    }
    for (let i=1; i<=10; i++) {
        const rental=previous.get(deck['userCardId'+i]);
        deck['rentalPieceSetId'+i]=rental==null ? null : rental;
    }
}

function compactFlags(deck, request) {
    // savePrmCreate packs card owners but leaves these arrays positional.
    for(const key of ['switchNpcFlag','rentalPieceSetId']) {
        const list=request[key+'List'];
        if (!list) continue;
        let slot=0;
        for(let i=1; i<=10; i++) if(deck['userCardId'+i]) list[slot++]=list[i-1];
        while(slot<10) list[slot++]=null;
    }
}

function saveDonor(deck, util, type) {
    const rebuilt=util.deckDataCreate(deck);
    const request=util.savePrmCreate(rebuilt);
    if (type==='extermination') compactFlags(rebuilt, request);
    return request;
}

// Only convey the active run. Admission, inventory ownership and chapter
// checks are performed independently by the offline service.
function gearContext(request, app, payload, hash) {
    const {location:page, currentExterminationDeckType:deck, holdDeck:held,
           exterminationQuestBattleId:q, exterminationSectionData:section,
           userRegularEventExterminationDifficulty:run}=app;
    if (!run || !(deck>=71 && deck<=75) || !Number.isInteger(deck)) return;
    const parts=[run.regularEventId,run.difficultyId,section,deck,q];
    if(!parts.every(Number.isSafeInteger)) return;
    const hint=parts.join('.');
    if(page==='DeckFormation' && request.type==='POST' && hash==='#/DeckFormation/extermination'
        && payload && payload.questBattleId===String(q)) {
        request.data=JSON.stringify(Object.assign({},payload,{cnRaidDeck:hint}));
    } else if(request.type==='GET' && (page==='MemoriaEquip'||page==='MemoriaSetEquip') &&
              hash==='#/'+page && app.equipInfo && held && held.deckCatType==='extermination' && held.deckType===deck) {
        request.data=(request.data ? request.data+'&' : '')+'cnRaidDeck='+hint;
    }
}

function activePiece(piece, skill, kinds, view) {
    if (!skill || !view || !view.owned || !view.skills || piece.archive!==0 ||
        piece.userId!==view.owner || typeof piece.id!=='string' || !piece.id ||
        view.owned[piece.id]!==skill.id || kinds[view.eventId]!=='EXTERMINATION') return skill;
    const scoped=view.skills[skill.id];
    return scoped && scoped.id===skill.id && scoped.pieceId===piece.pieceId &&
        piece.piece.pieceId===piece.pieceId && scoped.basePeriod===skill.regularEventId &&
        scoped.regularEventId===view.eventId ? scoped : skill;
}

function raidPrevious(view) {
    const result=view.userQuestResult, quest=view.userQuestBattle, state=view.userQuest;
    const old=result.offlineRaidBefore, player=view.model.gameUser;
    if(!old || !quest || !state || !player || !player.userId || player.userId!==result.userId ||
       player.userId!==state.userId || !result.id || old.resultId!==result.id ||
       result.questBattleStatus!=='SUCCESSFUL' || result.questBattleId!==old.questBattleId ||
       result.questBattleId!==quest.questBattleId || result.questBattleId!==state.questBattleId ||
       old.sectionId!==state.sectionId || old.sectionId!==quest.sectionId ||
       old.eventId!==quest.eventId || old.eventId!==state.eventId || ![1023,1075,1122].includes(old.eventId)) return;
    for(let i=1;i<=3;i++){
        const prev=old['missionStatus'+i], cleared=result['clearedMission'+i];
        if(!quest['missionMaster'+i] || !['CLEARED','NON_CLEAR'].includes(prev) || typeof cleared!=='boolean' ||
            state['missionStatus'+i]!==((prev==='CLEARED'||cleared)?'CLEARED':'NON_CLEAR')) return;
    }
    return old;
}

function eventBanners(rows,page) {
    const dates=page.currentTime;
    return rows.map(row=>{
        if(!row || row.bannerId!==1211 || row.announcementId || row.outerBannerLink ||
           row.imagePath!=='/magica/resource/image_web/banner/announce/banner_0738' ||
           row.startAt!=='2024-04-08 15:10:00' || row.endAt!=='2024-04-22 14:59:59' ||
           !['#/StoryCollection/1212','#/EventDailyTowerTop'].includes(row.bannerLink)) return row;
        const active=(page.eventList||[]).some(event=>event.eventId===1212 && event.eventType==='DAILYTOWER' &&
            event.startAt==='2024/04/08 16:00:00' && event.endAt==='2024/04/22 14:59:59' &&
            dates>=event.startAt && dates<=event.endAt);
        return Object.assign({},row,{bannerLink:active?'#/EventDailyTowerTop':'#/StoryCollection/1212'});
    });
}

function sumoBanner(rows,page) {
    if(page.cnSumoPeriod!==1002 || !(page.currentTime>='2023/04/01 00:00:00' &&
       page.currentTime<='2023/04/17 14:59:59')) return rows;
    return rows.map(row=>{
        if(!row || row.bannerId!==1002 || row.announcementId || row.outerBannerLink ||
           row.bannerLink!=='#/CampaignSumoTop' || row.showMypageSub!==true ||
           row.showMypage!==false || row.showAnnounce!==false ||
           row.imagePath!=='/magica/resource/image_web/banner/announce/banner_0656' ||
           row.startAt!=='2024-03-25 16:00:00' || row.endAt!=='2024-03-25 16:10:00') return row;
        return Object.assign({},row,{startAt:'2023-03-31 23:59:59',endAt:'2023-04-17 15:00:00'});
    });
}

// Leave the DOM, route checks, and literal src intact. An imported image
// can become ready while the first view is still on screen.
function carouselRetry(root, rows, add, page, app) {
    if (window.__MAGIA_OFFLINE_DOCUMENT__!==true) return;
    const prefix='/magica/resource/image_web/banner/';
    const pins={
        'announce/banner_0119_m.png':'#/GachaTop/STARTDASH',
        'gacha/gachabanner_0730_m.png':'#/GachaTop/STARTDASH_MEMORIA',
        'common/banner_purchase_001_1_m.png':'bannerPassport',
        'announce/banner_0317_m.png':'lot2019'
    };
    for (const img of root.querySelectorAll('img.mypageBanner')) {
        const raw=img.getAttribute('src'), src=(raw||'').trim(), href=img.getAttribute('data-href');
        const leaf=src.slice(prefix.length), pin=pins[leaf];
        if (!src.startsWith(prefix) || !/^(announce|gacha|common|mainStory)\/[a-zA-Z0-9_]+_m\.png$/.test(leaf)
            || img.hasAttribute('srcset') || !('srcset' in img) || img.mgCarousel50) continue;
        let prior=null;
        function eligible() {
            if (!root.contains(img) || img.hidden || img.getAttribute('aria-hidden')==='true' ||
                img.getAttribute('src')!==raw || img.getAttribute('data-href')!==href ||
                img.getAttribute('srcset')!==prior || !img.classList.contains('mypageBanner')) return false;
            const state=page.getPageJson(), now=Date.parse(state.currentTime);
            if (!Number.isFinite(now)) return false;
            if (pin==='lot2019') return img.classList.contains(pin) &&
                Date.parse('2020/01/01 00:00:00')<now && now<Date.parse('2020/01/18 00:00:00');
            if (pin==='bannerPassport') return add.passport && img.classList.contains(pin);
            if (pin) {
                if (!img.classList.contains('linkBtn') || href!==pin) return false;
                const user=app.storage.gameUser ? app.storage.gameUser.toJSON() : state.gameUser;
                const memoria=pin==='#/GachaTop/STARTDASH_MEMORIA';
                return user && (memoria?add.startDashGachaMemoria:add.startDashGacha) &&
                    Date.parse(memoria?user.startdashMemoriaGachaExpiredAt:user.startdashGachaExpiredAt)>now;
            }
            return rows.some(r=>r.showMypage && r.imagePath+'_m.png'===raw &&
                Date.parse(r.startAt.replace(/-/g,'/'))<now && now<Date.parse(r.endAt.replace(/-/g,'/')) &&
                ((href && r.bannerLink===href && img.classList.contains('linkBtn')) ||
                 (r.announcementId && img.classList.contains('announceOpen') &&
                  img.getAttribute('data-newsId')===String(r.announcementId)) ||
                 (r.outerBannerLink && img.classList.contains('mypageBannerOuterlink') &&
                  img.getAttribute('data-outlink')===r.outerBannerLink)));
        }
        function stop() {
            img.removeEventListener('error',retry);
            img.removeEventListener('load',stop);
        }
        function retry() {
            if (img.naturalWidth || !eligible()) return stop();
            if (prior) {
                stop();
                // Only these four verified paths have a packaged second source.
                if (!pin) return;
                prior='/magica/carousel50/'+leaf.split('/')[1]+' 1x';
            } else prior=src+'?cnCarouselRetry=1 1x';
            img.setAttribute('srcset',prior);
        }
        img.mgCarousel50=true;
        img.addEventListener('error',retry);
        img.addEventListener('load',stop);
        if(img.complete && !img.naturalWidth) retry();
    }
}

// The event catalog verifies a particular edition's original lines. Keep
// only its three text fields alongside the translated *page copy*. Neither
// the profile nor a battle response gets these presentation receipts.
function eventProjection(path, raw, shown) {
    if (!/^\/magica\/api\/page\/EventAccomplishTop(?:\?|$)/.test(path) ||
        !shown || raw===shown || !Array.isArray(raw.userSectionList)) return shown;
    const key=raw.offlineHistoricalAccomplish?'offlineHistoricalAccomplish':'offlineAccomplishSelection';
    const cap=raw[key], out=shown[key];
    if (!cap || !out || cap===out || out.eventId!==cap.eventId ||
        !(cap.schema==='historical-accomplish-native-display/v1' && [1042,1085,1106].includes(cap.eventId) ||
          cap.schema==='accomplish-selection-page/v1' && cap.eventId===1027 && cap.readOnly===true)) return shown;
    const fields=row=>({n:row.charaName,t:row.title,m:row.message});
    const originals={}, display={};
    for (const [i,row] of raw.userSectionList.entries()) {
        const line=row && row.section, copy=shown.userSectionList[i] && shown.userSectionList[i].section;
        if (!line || !copy || !Number.isSafeInteger(line.sectionId) || line.sectionId!==row.sectionId ||
            line.eventId!==cap.eventId || copy.sectionId!==line.sectionId || copy.eventId!==cap.eventId) continue;
        originals[line.sectionId]=fields(line);
        display[line.sectionId]=fields(copy);
    }
    out.cnSelectionOriginals=originals;
    out.mgShown50=display;
    return shown;
}
