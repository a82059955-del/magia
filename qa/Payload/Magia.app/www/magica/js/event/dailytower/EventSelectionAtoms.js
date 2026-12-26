/* SPDX-License-Identifier: GPL-3.0-only */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else if(typeof define==='function'&&define.amd)define([],factory);else root.MagiaEventSelectionAtoms=factory();}(this,function(){
 'use strict';
 // Do not mutate catalog masters. All randomization occurs once, over whole atoms.
 var progressPolicy='first-uncleared-type-section-v1',normalPolicy='first-uncleared-normal-story-range-project-v1';
 // NORMAL project reconstruction is opt-in; online/no-policy sections stay unchanged.
 function isNormal(s){return !!(s&&s.cnSelectionAtoms&&s.cnSelectionAtoms.selectionPolicy===normalPolicy);}
 function winterJoin(s,q){
  var tails={512010:10,512020:10,512110:5,512120:10,512130:10},n=tails[s.sectionId];
  if(!n||s.eventId!==Math.floor(s.sectionId/100)-4000||q.sectionIndex!==n||q.questBattleId!==Number(String(s.sectionId)+n)||q.startStory!==undefined||q.endStory!==s.sectionId+'-'+n)return null;
  return q.endStory;
 }
 function normalShape(s){
  var r=s&&s.cnSelectionAtoms;
  if(!isNormal(s)||s.questType!=='DAILYTOWER'||s.parameter!=='DAILYTOWERTYPE=NORMAL'||r.eventId!==s.eventId||r.sectionId!==s.sectionId||r.parameter!==s.parameter||!(r.progressOnly===true&&r.phase===null&&Array.isArray(r.atoms)&&r.atoms.length===0||r.progressOnly===undefined&&(['front','back'].indexOf(r.phase)>=0||(r.phase==='numbered-normal'&&(r.eventId===1033||r.eventId===1069&&[506901,506902,506904,506905,506906,506907,506908,506909].indexOf(r.sectionId)>=0)&&r.parameter==='DAILYTOWERTYPE=NORMAL'&&r.selectionPolicy==='first-uncleared-normal-story-range-project-v1'&&r.selectionRange&&r.selectionRange.first===r.selectionRange.last)))||r.originalServerTriggerRecovered!==false||!Array.isArray(r.selectionQuests)||!r.selectionQuests.length||!r.selectionRange||!Array.isArray(r.selectionRange.questBattleIds))return false;
  var prev=0,index=0,ids={},ok=r.selectionQuests.every(function(q){if(!q||!Number.isSafeInteger(q.questBattleId)||ids[q.questBattleId]||!Number.isSafeInteger(q.sectionIndex)||q.sectionIndex<=index||!Number.isSafeInteger(q.storyNumber)||q.storyNumber<=prev||(typeof q.startStory!=='string'&&!winterJoin(s,q)))return false;ids[q.questBattleId]=true;index=q.sectionIndex;prev=q.storyNumber;return true;});
  var range=r.selectionRange,selected=r.selectionQuests.filter(function(q){return q.storyNumber>=range.first&&q.storyNumber<=range.last;});
  return ok&&Number.isSafeInteger(range.first)&&Number.isSafeInteger(range.last)&&range.first>0&&selected.length===range.last-range.first+1&&selected.every(function(q,i){return q.storyNumber===range.first+i&&q.questBattleId===range.questBattleIds[i];})&&selected.length===range.questBattleIds.length;
 }
 function questState(s,id,list){
  if(!normalShape(s)||!Array.isArray(list))return null;
  var q=s.cnSelectionAtoms.selectionQuests.filter(function(q){return q.questBattleId===id;});
  if(q.length!==1)return null;q=q[0];
  var rows=list.filter(function(u){return u&&String(u.questBattleId)===String(id);});
  if(rows.length!==1)return null;var u=rows[0],m=u.questBattle;
  if(u.questBattleId!==id||typeof u.cleared!=='boolean'||!m||m.questBattleId!==id||m.sectionId!==s.sectionId||m.sectionIndex!==q.sectionIndex||(q.endStory!==undefined?!winterJoin(s,q)||winterJoin(s,m)!==q.endStory:m.startStory!==q.startStory)||(m.eventId!==undefined&&m.eventId!==s.eventId))return null;
  return u.cleared;
 }
 function questCleared(s,id,list){return questState(s,id,list)===true;}
 function normalCursor(s,list,time){
  if(!normalShape(s))return {status:'unknown'};
  var r=s.cnSelectionAtoms;
  if(r.notBefore&&(typeof time!=='string'||time<r.notBefore))return {status:'not_open'};
  for(var i=0;i<r.selectionQuests.length;i++){var q=r.selectionQuests[i],state=questState(s,q.questBattleId,list);if(state===null)return {status:'unknown',questBattleId:q.questBattleId};if(state===false)return {status:'active',questBattleId:q.questBattleId};}
  return {status:'complete'};
 }
 function normalSelection(users,list,time){
  var sections=users.slice().sort(function(a,b){return a.section.genericIndex-b.section.genericIndex;}),last=null,prev=0,eid=sections[0].section.eventId,anchor=users.filter(function(u){return isNormal(u.section);})[0]||users[0];
  for(var j=0;j<sections.length;j++){var candidate=sections[j],master=candidate.section;if(!normalShape(master)||master.eventId!==eid||candidate.sectionId!==master.sectionId||!Number.isSafeInteger(master.genericIndex)||master.genericIndex<=prev)return {status:'unknown',section:anchor};prev=master.genericIndex;}
  prev=0;
  for(var i=0;i<sections.length;i++){
   var u=sections[i],s=u.section;
   if(!normalShape(s)||s.eventId!==eid||u.sectionId!==s.sectionId||!Number.isSafeInteger(s.genericIndex)||s.genericIndex<=prev)return {status:'unknown',section:u};
   prev=s.genericIndex;var cursor=normalCursor(s,list,time);
   if(u.canPlay===false||cursor.status==='not_open')continue;
   last=u;if(cursor.status!=='complete')return {status:cursor.status,section:u,questBattleId:cursor.questBattleId};
  }
  // All available quests cleared: F() lists the final quest first for replay.
  // Only that terminal quest's own proven range may supply a body; never search backwards.
  var tail=last&&last.section.cnSelectionAtoms.selectionQuests;
  return {status:last?'complete':'not_open',section:last||sections[0],questBattleId:tail&&tail[tail.length-1].questBattleId};
 }

 function selectSection(userSections,userQuestBattleList,time){
  if(!Array.isArray(userSections)||!userSections.length)return null;
  if(userSections.some(function(u){return isNormal(u.section);})){var normal=normalSelection(userSections,userQuestBattleList,time);return normal.section;}
  if(!userSections.some(function(u){return u.section&&u.section.cnSelectionAtoms&&u.section.cnSelectionAtoms.selectionPolicy===progressPolicy;}))return userSections[userSections.length-1];
  var historic=userSections.filter(function(u){var s=u.section,r=s&&s.cnSelectionAtoms;return u.canPlay===true&&r&&typeof u.cnSameEditionChallengeAfter==='number'&&r.selectionPolicy===progressPolicy&&s.parameter==='DAILYTOWERTYPE=CHALLENGE'&&r.selectionRange&&r.selectionRange.first===11&&r.selectionRange.last===20&&r.atoms&&r.atoms.length===1&&r.atoms[0].native&&r.atoms[0].native.key===String(u.cnSameEditionChallengeAfter)&&r.eventId===s.eventId&&r.sectionId===u.sectionId&&s.sectionId===u.sectionId&&s.openDate&&typeof time==='string'&&time>=s.openDate;});
  if(historic.length===1)return historic[0];
  var sections=userSections.slice().sort(function(a,b){return a.section.genericIndex-b.section.genericIndex;}),states={};
  (Array.isArray(userQuestBattleList)?userQuestBattleList:[]).forEach(function(q){if(q&&q.questBattleId!==undefined){var key=String(q.questBattleId);(states[key]||(states[key]=[])).push(q);}});
  for(var i=0;i<sections.length;i++){
   var u=sections[i],s=u.section,r=s.cnSelectionAtoms,range=r&&r.selectionRange;
   // Unknown or missing progress stops at this earliest unresolved section.
   if(!r||r.selectionPolicy!==progressPolicy||s.parameter!=='DAILYTOWERTYPE=CHALLENGE'||!range||!Array.isArray(range.questBattleIds)||!range.questBattleIds.length)return u;
   for(var j=0;j<range.questBattleIds.length;j++){
    var matches=states[String(range.questBattleIds[j])];
    if(!matches||matches.length!==1||!matches[0].questBattle||matches[0].questBattle.sectionId!==s.sectionId||matches[0].cleared!==true)return u;
   }
  }
  return sections[sections.length-1];
 }
 // The JP sections each have a fixed named header for ten quests. Keep workbook bounds.
 function winter1121NativeHeader(section,r,cursor,progress,sections,time){
  var id=section.sectionId,rear=id===512130,completed=rear&&cursor.status==='complete';
  if(section.eventId!==1121||(!rear&&id!==512120)||section.message!==''||r.policy!=='reviewed-event-selection-complete-atoms-project-v1')return false;
  var u=cursor.section,range=r.selectionRange,qs=r.selectionQuests,a=r.atoms.length===1&&r.atoms[0],n=a&&a.native;
  var first=rear?16:6,actor=rear?1401:1015,model=rear?140101:101502,slot=rear?'C51#speaker1':'B51#speaker2';
  if(r.phase!==(rear?'back':'front')||section.charaId!==actor||(!completed&&cursor.status!=='active')||!u.userId||u.canPlay!==true||(completed?u.cleared!==true:u.cleared===true))return false;
  if(section.openDate!=='2021/01/01 00:00:00'||typeof time!=='string'||time<section.openDate||time>'2021/01/12 14:59:59')return false;
  if(range.first!==first||range.last!==first+4||qs.length!==10||!n||a.stableId!=='XLSX_SELECTION|quest-serifu-collection|总表!'+slot||a.nativeSourceSectionId!==id||n.key!==String(id)||n.modelId!==model||n.outfitId!==(rear?'01':'02')||n.motion!==100||n.face!=='mtn_ex_011.exp.json')return false;
  var index=qs.findIndex(function(q){return q.questBattleId===cursor.questBattleId;});
  if(index<5||(completed&&index!==9)||!sections.every(function(s){return s.userId===u.userId;})||!Array.isArray(progress))return false;
  function ownedPrior(sid,count){
   var prior=sections.filter(function(s){return s.sectionId===sid;});
   if(prior.length!==1||!normalShape(prior[0].section)||prior[0].section.cnSelectionAtoms.selectionQuests.length!==count)return false;
   for(var k=1;k<=count;k++){
    var qid=Number(String(sid)+k),rows=progress.filter(function(p){return p&&p.questBattleId===qid;});
    if(rows.length!==1||rows[0].userId!==u.userId||questState(prior[0].section,qid,progress)!==true)return false;
   }
   return true;
  }
  if(!ownedPrior(512110,5)||(rear&&!ownedPrior(512120,10)))return false;
  return qs.every(function(q,i){
   var local=i+1,qid=Number(String(id)+local),state=questState(section,qid,progress),rows=progress.filter(function(p){return p&&p.questBattleId===qid;});
   return q.questBattleId===qid&&q.sectionIndex===local&&q.storyNumber===first+i&&(q.startStory||winterJoin(section,q))===id+'-'+local&&rows.length===1&&rows[0].userId===u.userId&&state===(completed||i<index)&&(rows[0].clearCount==null||(Number.isSafeInteger(rows[0].clearCount)&&(state?rows[0].clearCount>0:rows[0].clearCount===0)));
  });
 }
 // NA FM Kamihama menu: BATTLE 4 NEW, 1-3 cleared. Preserve the workbook's 1-2 range independently.
 function observedFM1021NewFour(section,r,cursor,progress){
  if(!cursor||cursor.status!=='active'||cursor.questBattleId!==5021014||section.eventId!==1021||section.sectionId!==502101||r.phase!=='front'||r.selectionPolicy!==normalPolicy||section.parameter!=='DAILYTOWERTYPE=NORMAL')return false;
  var range=r.selectionRange,qs=r.selectionQuests,atom=r.atoms.length===1&&r.atoms[0];
  if(!range||range.first!==1||range.last!==2||range.questBattleIds.join(',')!=='5021011,5021012'||!Array.isArray(qs)||qs.length!==4||!atom||atom.stableId!=='XLSX_SELECTION|quest-serifu-collection|总表!B9#speaker1'||atom.nativeSourceSectionId!==502101||!atom.native||atom.native.key!=='502101'||atom.native.modelId!==210200)return false;
  var record=cursor.section,owner=record&&record.userId,n=atom.native;
  if(!owner||!record||record.canPlay===false||record.cleared===true||atom.speakerName!=='圆前辈'||atom.speakerNameJa!=='まどか先輩'||n.outfitId!=='00'||n.face!=='mtn_ex_050.exp.json'||n.motion!==400)return false;
  return qs.every(function(q,i){var rows=progress.filter(function(u){return u&&u.questBattleId===q.questBattleId;});if(rows.length!==1||rows[0].userId!==owner)return false;
   var count=rows[0].clearCount;if(count!=null&&(!Number.isSafeInteger(count)||(i<3?count<1:count!==0)))return false;
   return q.storyNumber===i+1&&q.sectionIndex===i+1&&q.questBattleId===5021011+i&&q.startStory==='502101-'+(i+2)&&questState(section,q.questBattleId,progress)===(i<3);});
 }
 // These two North American menu screens add Chinese captions only. Keep the native headers/oneShots.
 function observed1045Caption(s,ids,time,quests,sections){
  if(!s||s.eventId!==1045||(s.sectionId!==504503&&s.sectionId!==504504)||s.questType!=='DAILYTOWER'||s.parameter!=='DAILYTOWERTYPE=NORMAL'||s.message!==''||s.cnSelectionAtoms!==undefined||!Array.isArray(ids)||!Array.isArray(sections)||!Array.isArray(quests))return null;
  var tail=s.sectionId===504504,last=tail?4:3,speaker=tail?'阿莉娜·格雷':'天音月夜';
  var dates=['2018/12/11 16:00:00','2018/12/14 16:00:00','2018/12/17 16:00:00','2018/12/21 16:00:00'];
  if(typeof time!=='string'||!/^2018\/12\/(1[1-9]|2[0-5]) ([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(time)||time<dates[last-1]||(tail?time>'2018/12/25 14:59:59':time>=dates[3])||sections.length!==last||ids.length!==last||s.charaName!==speaker||s.charaId!==(tail?1008:1018)||s.defaultCardId!==(tail?10084:10184))return null;
  var stories=[[1,2,4,5,7],[9,11,12,14,16],[18,19,20,21,23],[25,26,27]],owner=null;
  for(var i=0;i<last;i++){
   var id=504501+i,matches=sections.filter(function(u){return u&&u.sectionId===id;});
   if(matches.length!==1||ids.indexOf(id)<0)return null;
   var u=matches[0],m=u.section;
   if(!m||m.sectionId!==id||m.eventId!==1045||m.questType!=='DAILYTOWER'||m.parameter!==s.parameter||m.genericIndex!==i+1||m.openDate!==dates[i]||u.canPlay!==true||u.cleared!==(i<3)||typeof u.userId!=='string'||!u.userId||owner&&u.userId!==owner||id===s.sectionId&&m!==s)return null;
   owner=u.userId;
  }
  var wanted={};for(var j=0;j<last;j++)for(var k=0;k<stories[j].length;k++)wanted[(504501+j)*10+k+1]=[504501+j,k+1,stories[j][k],j<3];
  var seen={};for(var t=0;t<quests.length;t++){
   var p=quests[t],q=p&&p.questBattle;if(!p)continue;
   var mark=wanted[p.questBattleId],related=q&&q.sectionId>=504501&&q.sectionId<=504504;
   if(!mark&&!related)continue;
   if(!mark||seen[p.questBattleId]||typeof p.questBattleId!=='number'||!q||q.questBattleId!==p.questBattleId||q.sectionId!==mark[0]||q.eventId!==1045||q.sectionIndex!==mark[1]||q.startStory!==mark[0]+'-'+mark[2]||p.userId!==owner||p.cleared!==mark[3]||p.clearCount!=null&&(!Number.isSafeInteger(p.clearCount)||(mark[3]?p.clearCount<1:p.clearCount!==0)))return null;
   // The three prior cards visible in both capture states are crowned. In particular, a merely cleared B15 is not this waiting screen.
   if(p.questBattleId>=5045033&&p.questBattleId<=5045035&&(p.missionStatus1!=='CLEARED'||p.missionStatus2!=='CLEARED'||p.missionStatus3!=='CLEARED'))return null;
   if(mark[0]===504504&&(p.missionStatus1==='CLEARED'||p.missionStatus2==='CLEARED'||p.missionStatus3==='CLEARED'))return null;
   seen[p.questBattleId]=true;
  }
  if(Object.keys(seen).length!==Object.keys(wanted).length)return null;
  return {stableId:tail?'NA_MENU|1045|NEW:16':'NA_MENU|1045|WAIT:15',sectionId:s.sectionId,eventId:1045,
   textCn:tail?'管他是谁，从此过得幸福又怎样？\n我阿莉娜对那种事可是一点兴趣都没有。':'从小时候起，我就一直憧憬着那身圣诞姐姐的装扮呢！',
   speakerName:speaker,native:{type:1,id:'0',key:String(s.sectionId),modelId:tail?100801:101850,charaId:s.charaId,outfitId:tail?'01':'50',motion:tail?100:1,face:tail?'mtn_ex_050.exp.json':'mtn_ex_011.exp.json'}};
 }
 function selectionCalendarStamp(v){
   var m=typeof v==='string'&&/^(\d{4})([-\/])(\d{2})\2(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(?:Z|([+-])(\d{2}):?(\d{2}))?$/.exec(v);
   if(!m||+m[1]<1000||+m[3]<1||+m[3]>12||+m[4]<1||+m[5]>23||+m[6]>59||+m[7]>59||m[9]&&(+m[10]>23||+m[11]>59))return null;
   var t=Date.UTC(+m[1],+m[3]-1,+m[4],+m[5],+m[6],+m[7]);if(new Date(t).getUTCDate()!==+m[4])return null;
   var off=m[9]?(m[9]==='-'?-1:1)*(60*(+m[10])+(+m[11])):v.slice(-1)==='Z'?0:540;
   return new Date(t-60000*off).toISOString().slice(0,19)+'.'+((m[8]||'')+'000000000').slice(0,9);
  }
 // JP first-edition event guide shows B4 NEW, 1-3 won. Same entire atom as B1.
 // Modern wall time alone is not evidence that an imported save had won in 2018.
 function ribbon1030WinTime(p,lo,view,end){
  var stamp=selectionCalendarStamp,w=p.cnRibbon1030FirstWin,a=stamp(p.firstClearedAt),z=stamp(p.lastClearedAt),c=stamp(p.clearedAt);
  if(!lo||!view||!end||p.firstClearedAt!=null&&!a||p.lastClearedAt!=null&&!z||p.clearedAt!=null&&!c)return null;
  var ts=[a,c,z].filter(function(x){return x!=null;});
  for(var i=0;i<ts.length;i++){if(ts[i]<lo||i&&ts[i]<ts[i-1]||p.clearCount===1&&ts[i]!==ts[0])return null;}
  var first=ts[0];
  if(w!==undefined){
   if(!w||w.edition!==1030||w.quest!==p.questBattleId||w.user!==p.userId||typeof w.at!=='string'||!/^\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d$/.test(w.at))return null;
   var own=stamp(w.at);if(!own||own<lo||own>view||a&&a<=end&&a!==own||first&&first<=end&&first<own)return null;
   return own;
  }
  return first&&first<=view?first:null;
 }
 // NA first-run menu, story B1 NEW. Reuse the matching project caption, never the rerun's section or key.
 function ribbonOpening1030(s,ids,time,quests,sections){
  if(s.questType!=='DAILYTOWER'||s.parameter!=='DAILYTOWERTYPE=NORMAL'||s.genericIndex!==1||s.charaId!==2300||s.defaultCardId!==23004||s.charaName!=='晓美焰'||s.message!==''||s.openDate!=='2018/07/20 16:00:00'||typeof time!=='string'||time<s.openDate||time>'2018/08/02 14:59:59')return null;
  if(!Array.isArray(ids)||ids.length!==1||ids[0]!==503010||!Array.isArray(sections)||sections.length!==1||!Array.isArray(quests))return null;
  var u=sections[0];if(!u||u.section!==s||u.sectionId!==503010||u.canPlay!==true||u.cleared!==false||typeof u.userId!=='string'||!u.userId.trim()||u.userId!==u.userId.trim())return null;
  var stories=[1,3,5,7,8,10,12,14,15,16,18,19],seen={},count=0,wins={},fourClean=u.clearedAt==null&&(u.eventId==null||u.eventId===1030);
  for(var i=0;i<quests.length;i++){
   var p=quests[i];if(!p)continue;var m=p.questBattle,id=p.questBattleId,key=String(id),idx=Number(key.slice(6));
   if(!(key.slice(0,6)==='503010'||m&&m.sectionId===503010))continue;
   if(!Number.isInteger(idx)||idx<1||idx>stories.length||id!==Number('503010'+idx)||seen[id]||p.userId!==u.userId||p.sectionId!=null&&p.sectionId!==503010||p.eventId!=null&&p.eventId!==1030||!m||m.questBattleId!==id||m.eventId!==1030||m.sectionId!==503010||m.sectionIndex!==idx||m.startStory!=='503010-'+stories[idx-1])return null;
   if(p.cleared===true){
    if(idx>3||!Number.isSafeInteger(p.clearCount)||p.clearCount<1)return null;
    var w=ribbon1030WinTime(p,selectionCalendarStamp(s.openDate),selectionCalendarStamp(time),selectionCalendarStamp('2018/08/02 14:59:59'));
    if(!w)return null;wins[idx]=w;
   }else if(p.cleared!==false||p.clearCount!=null&&p.clearCount!==0||p.missionStatus1==='CLEARED'||p.missionStatus2==='CLEARED'||p.missionStatus3==='CLEARED')return null;
   if(m.questBattleType!=='NORMAL'||p.sectionIndex!=null&&p.sectionIndex!==idx||p.questBattleType!=null&&p.questBattleType!=='NORMAL'||p.canPlay===false&&idx<=4||p.canPlay!=null&&typeof p.canPlay!=='boolean'||p.cleared===false&&(p.firstClearedAt!=null||p.lastClearedAt!=null||p.clearedAt!=null||p.rewardDone===true||p.cnRibbon1030FirstWin!=null)||p.cnOriginalQuestClearId!=null)fourClean=false;
   if(idx>=10&&idx<=12&&p.cnOriginalQuestClearId===5030100+idx&&p.cnRibbon1030PastWin===true)return null;
   seen[id]=true;count++;
  }
  if(count!==stories.length)return null;
  var started=Object.keys(wins).length;if(started&&(!fourClean||started!==3||!wins[1]||!wins[2]||!wins[3]||wins[1]>wins[2]||wins[2]>wins[3]))return null;
  return {stableId:started?'JP_NOTICE|1030|NEW:4':'NA_MENU|1030|NEW:1',eventId:1030,sectionId:503010,textCn:'没想到有一天，\n我也能和大家一起来海边……\n我真的好开心。',speakerName:'晓美焰',native:{type:1,id:'0',key:'503010',modelId:230000,charaId:2300,outfitId:'00',motion:100,face:'mtn_ex_010.exp.json'}};
 }

 // g.normal is created once by this page's P() and is replaced on the next view.
 // Only revisit the four reviewed undetermined Valentine pools. Explicit sampling remains stateless.
 var sameValentineView=typeof WeakMap==='function'?new WeakMap():null;
 function valentineViewSignature(r,section,pool,visible,time,quests,sections){
  if(!sameValentineView||!Array.isArray(sections)||!Array.isArray(quests)||pool.length<2||r.parameter!=='DAILYTOWERTYPE=NORMAL')return null;
  var cell=(r.eventId===1014?(r.phase==='front'?'B6':r.phase==='back'?'C6':''):(r.eventId===1050?(r.phase==='front'?'B23':r.phase==='back'?'C23':''):''));
  if(!cell)return null;
  var prefix='XLSX_SELECTION|quest-serifu-collection|总表!'+cell+'#speaker',ids=[];
  for(var i=0;i<pool.length;i++){var a=pool[i];if(typeof a.stableId!=='string'||a.stableId.indexOf(prefix)!==0)return null;ids.push([a.stableId,a.native.key]);}
  var self=sections.filter(function(x){return x&&x.sectionId===section.sectionId&&x.section===section;});
  if(self.length!==1||!self[0].userId)return null;
  var uid=self[0].userId,state=quests.filter(function(w){return w&&w.userId===uid&&w.questBattle&&w.questBattle.eventId===r.eventId;}).map(function(w){return [w.questBattleId,w.cleared,w.clearCount];});
  return JSON.stringify([uid,r.eventId,r.sectionId,cell,time,visible,ids,state]);
 }
 // Initial JP: witnessed frontiers only. First clears, not mission stars or repeat wins, advance a section.
 // The Chinese is an editorial translation of the recorded Japanese, not a verified mainland transcript.
 function ui1057Opening(s,ids,time,quests,users){
  if(s.questType!=='DAILYTOWER'||s.parameter!=='DAILYTOWERTYPE=NORMAL'||s.genericIndex!==1||s.charaId!==1015||s.defaultCardId!==10154||s.charaName!=='环忧'||s.message!==''||s.openDate!=='2019/04/26 16:45:00'||typeof time!=='string'||!/^2019\/(?:04\/(?:26|27|28|29|30)|05\/01) (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)||time<s.openDate||time>='2019/05/01 16:00:00')return null;
  if(!Array.isArray(ids)||ids.length!==1||ids[0]!==505710||!Array.isArray(users)||users.length!==1||!Array.isArray(quests))return null;
  var u=users[0];if(!u||u.section!==s||u.sectionId!==505710||u.eventId!=null&&u.eventId!==1057||u.canPlay!==true||typeof u.cleared!=='boolean'||typeof u.userId!=='string'||!u.userId.trim()||u.userId!==u.userId.trim())return null;
  var story=[1,3,4,5,6,7,8,9,10,12],seen={},completed={},count=0,done=0;
  for(var i=0;i<quests.length;i++){
   var w=quests[i];if(!w)continue;
   var q=w.questBattle,id=w.questBattleId,idx=q&&q.sectionIndex;
   if(String(id).slice(0,6)!=='505710'&&w.sectionId!==505710&&!(q&&(q.sectionId===505710||String(q.questBattleId).slice(0,6)==='505710')))continue;
   if(!q||w.userId!==u.userId||seen[id]||w.sectionId!=null&&w.sectionId!==505710||w.eventId!=null&&w.eventId!==1057||q.eventId!==1057||q.sectionId!==505710||!Number.isInteger(idx)||idx<1||idx>10||id!==Number('505710'+idx)||q.questBattleId!==id||q.startStory!=='505710-'+story[idx-1])return null;
   var isClear=w.cleared===true,stars=[w.missionStatus1,w.missionStatus2,w.missionStatus3];
   if(stars.some(function(v){return v!=='CLEARED'&&v!=='NON_CLEAR';})||w.rewardDone!==stars.every(function(v){return v==='CLEARED';}))return null;
   if(isClear){if(!Number.isSafeInteger(w.clearCount)||w.clearCount<1)return null;}
   else if(w.cleared!==false||w.clearCount!==0||w.clearedAt!=null||stars.indexOf('CLEARED')>=0)return null;
   // Display-only historical tenth win. Keep the local row's own zero
   // count, star validation and untouched battle progression.
   var originalTail=idx===10&&u.cleared===true&&w.cnOriginalQuestClearId===5057110&&w.cnUi1057OriginalFinish===true;
   seen[id]=true;if(isClear||originalTail){completed[idx]=true;done++;}count++;
  }
  if(count!==10||u.cleared!==(done===10)||(done!==10&&[1,2,3,4,5,6,7,8,10].indexOf(done+1)<0))return null;
  for(var n=1;n<=done;n++)if(!completed[n])return null;
  return {stableId:'JP_MENU|1057|505710|NEW:1-2',eventId:1057,sectionId:505710,speakerName:'环忧',textJa:'明日は大切な日なのに\nずっとモヤモヤ…\nわたしはどうしたいのかな…',textCn:'明天明明是个重要的日子，\n我心里却一直乱糟糟的……\n我到底想怎么做呢……',native:{type:1,id:'0',key:'505710',modelId:101501,charaId:1015,outfitId:'01',motion:300,face:'mtn_ex_030.exp.json'}};
 }
 function choose(section,visibleSectionIds,time,random,userQuestBattleList,userSections){
  if(section&&section.eventId===1057&&section.sectionId===505710&&section.cnSelectionAtoms===undefined)return ui1057Opening(section,visibleSectionIds,time,userQuestBattleList,userSections);
  if(section&&section.eventId===1030&&section.sectionId===503010&&section.cnSelectionAtoms===undefined)return ribbonOpening1030(section,visibleSectionIds,time,userQuestBattleList,userSections);
  if(section&&section.eventId===1045&&(section.sectionId===504503||section.sectionId===504504)&&section.cnSelectionAtoms===undefined)return observed1045Caption(section,visibleSectionIds,time,userQuestBattleList,userSections);
  var r=section&&section.cnSelectionAtoms;
  if(!r||r.formatVersion!==1||(r.policy!=='reviewed-event-selection-complete-atoms-project-v1'&&r.policy!=='reviewed-event-tower-complete-atoms-project-v1')||r.eventId!==section.eventId||r.sectionId!==section.sectionId||r.parameter!==section.parameter||!Array.isArray(r.atoms))return null;
  var tower=r.policy==='reviewed-event-tower-complete-atoms-project-v1';
  if(tower&&(section.questType!=='TOWER'||r.questType!=='TOWER'||r.genericIndex!==section.genericIndex||!Array.isArray(r.allowedNativeKeys)))return null;
  if(r.notBefore&&(typeof time!=='string'||time<r.notBefore))return null;
  if(r.selectionPolicy&&r.selectionPolicy!==normalPolicy&&(r.selectionPolicy!==progressPolicy||r.phase!=='CHALLENGE'||r.parameter!=='DAILYTOWERTYPE=CHALLENGE'||!r.selectionRange||!Array.isArray(r.selectionRange.questBattleIds)||r.selectionRange.questBattleIds.length!==r.selectionRange.last-r.selectionRange.first+1))return null;
  if(r.selectionPolicy===normalPolicy){if(!Array.isArray(userSections)||!userSections.length)return null;var cursor=normalSelection(userSections,userQuestBattleList,time);if((cursor.status!=='active'&&cursor.status!=='complete')||cursor.section.sectionId!==section.sectionId||!normalShape(section)||(r.selectionRange.questBattleIds.indexOf(cursor.questBattleId)<0&&!observedFM1021NewFour(section,r,cursor,userQuestBattleList)&&!winter1121NativeHeader(section,r,cursor,userQuestBattleList,userSections,time))||r.phase==='numbered-normal'&&cursor.status!=='active')return null;}
  var seen={},pool=r.atoms.filter(function(a){
   if(!a||a.eventId!==r.eventId||a.sectionId!==r.sectionId||a.phase!==r.phase||a.parameter!==r.parameter||typeof a.textCn!=='string'||!a.textCn.trim()||!a.speakerName||!a.native||a.native.type!==1||a.native.id!=='0'||!/^\d{6}$/.test(a.native.key)||(tower?r.allowedNativeKeys.indexOf(a.native.key)<0:String(a.native.key).slice(0,4)!==String(r.eventId+4000))||Math.floor(a.native.modelId/100)!==a.native.charaId)return false;
   if(r.selectionPolicy&&(!a.rangeEvidence||a.rangeEvidence.first!==r.selectionRange.first||a.rangeEvidence.last!==r.selectionRange.last))return false;
   if(a.nativeSourceSectionId!==null&&visibleSectionIds.indexOf(a.nativeSourceSectionId)<0)return false;
   // Repeated workbook coordinates do not increase an identical atom's weight.
   var k=JSON.stringify([a.textCn,a.speakerName,a.native]);if(seen[k])return false;seen[k]=true;return true;
  });
  // BEGIN observed-valentine-1014-pool
  var observed1014=r.eventId===1014?observedValentine1014(section,time,userQuestBattleList,userSections):null;
  if(r.eventId===1014)pool=pool.filter(function(a){return a.stableId!=='XLSX_SELECTION|quest-serifu-collection|总表!D6#speaker2'||observed1014===a.stableId;});
  // END observed-valentine-1014-pool
// Only the offline 1081 challenge carrier merges the two original sections. This is
// a project progress equivalent, not a recovered Japanese server unlock equation.
  if(r.eventId===1081 && r.sectionId===508190 && r.phase==='CHALLENGE'){
    var target=maid1081Selection(section,time,userQuestBattleList,userSections);
    if(!target)return null;
    var hit=pool.filter(function(a){return a.native.key===target[0]&&a.stableId===target[1];});
    return hit.length===1?hit[0]:null;
  }
  if(!pool.length)return null;
  // Explicit photographed quest priorities take precedence over a rendered-view choice.
  var sig=random||observed1014?null:valentineViewSignature(r,section,pool,visibleSectionIds,time,userQuestBattleList,userSections);
  if(sig){var prior=sameValentineView.get(userSections);if(prior&&prior.sig===sig)return pool[prior.index];}
  var n=(random||Math.random)();if(typeof n!=='number'||!isFinite(n)||n<0||n>=1)return null;
  // BEGIN observed-valentine-1014-choice
  if(observed1014){var observed=pool.filter(function(a){return a.stableId===observed1014;});if(observed.length===1)return observed[0];}
  // END observed-valentine-1014-choice
  var idx=Math.floor(n*pool.length);if(sig)sameValentineView.set(userSections,{sig:sig,index:idx});return pool[idx];
 }
 // BEGIN observed-valentine-1014-20261118
 // Narrow project display preference at twelve photographed menu contexts.
 // No new quests; no claim that a screenshot recovers server-side random weights.
 function observedValentine1014(s,time,list,users){
  if(!s||s.eventId!==1014||s.questType!=='DAILYTOWER'||typeof time!=='string'||!/^\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d$/.test(time)||!Array.isArray(list)||!Array.isArray(users))return null;
  var proof={"sections":{"501401":{"genericIndex":1,"openDate":"2018/02/05 17:00:00"},"501402":{"genericIndex":2,"openDate":"2018/02/05 17:00:00"},"501403":{"genericIndex":3,"openDate":"2018/02/06 16:00:00"},"501404":{"genericIndex":4,"openDate":"2018/02/07 16:00:00"},"501405":{"genericIndex":5,"openDate":"2018/02/08 16:00:00"},"501406":{"genericIndex":6,"openDate":"2018/02/09 16:00:00"},"501407":{"genericIndex":7,"openDate":"2018/02/10 16:00:00"},"501408":{"genericIndex":8,"openDate":"2018/02/11 16:00:00"},"501409":{"genericIndex":9,"openDate":"2018/02/12 16:00:00"},"501410":{"genericIndex":10,"openDate":"2018/02/13 16:00:00"},"501490":{"genericIndex":1,"openDate":"2018/02/05 17:00:00"},"501491":{"genericIndex":2,"openDate":"2018/02/09 16:00:00"}},"normal":[{"questBattleId":5014011,"sectionId":501401,"sectionIndex":1,"startStory":"501401-1"},{"questBattleId":5014012,"sectionId":501401,"sectionIndex":2,"startStory":"501401-2"},{"questBattleId":5014013,"sectionId":501401,"sectionIndex":3,"startStory":"501401-3"},{"questBattleId":5014014,"sectionId":501401,"sectionIndex":4,"startStory":"501401-4"},{"questBattleId":5014015,"sectionId":501401,"sectionIndex":5,"startStory":"501401-5"},{"questBattleId":5014016,"sectionId":501401,"sectionIndex":6,"startStory":"501401-6"},{"questBattleId":5014021,"sectionId":501402,"sectionIndex":1,"startStory":"501402-1"},{"questBattleId":5014022,"sectionId":501402,"sectionIndex":2,"startStory":"501402-3"},{"questBattleId":5014023,"sectionId":501402,"sectionIndex":3,"startStory":"501402-4"},{"questBattleId":5014031,"sectionId":501403,"sectionIndex":1,"startStory":"501403-1"},{"questBattleId":5014032,"sectionId":501403,"sectionIndex":2,"startStory":"501403-3"},{"questBattleId":5014033,"sectionId":501403,"sectionIndex":3,"startStory":"501403-4"},{"questBattleId":5014041,"sectionId":501404,"sectionIndex":1,"startStory":"501404-1"},{"questBattleId":5014042,"sectionId":501404,"sectionIndex":2,"startStory":"501404-2"},{"questBattleId":5014043,"sectionId":501404,"sectionIndex":3,"startStory":"501404-4"},{"questBattleId":5014044,"sectionId":501404,"sectionIndex":4,"startStory":"501404-7"},{"questBattleId":5014045,"sectionId":501404,"sectionIndex":5,"startStory":"501404-9"},{"questBattleId":5014051,"sectionId":501405,"sectionIndex":1,"startStory":"501405-1"},{"questBattleId":5014052,"sectionId":501405,"sectionIndex":2,"startStory":"501405-2"},{"questBattleId":5014053,"sectionId":501405,"sectionIndex":3,"startStory":"501405-4"},{"questBattleId":5014054,"sectionId":501405,"sectionIndex":4,"startStory":"501405-6"},{"questBattleId":5014061,"sectionId":501406,"sectionIndex":1,"startStory":"501406-1"},{"questBattleId":5014062,"sectionId":501406,"sectionIndex":2,"startStory":"501406-3"},{"questBattleId":5014063,"sectionId":501406,"sectionIndex":3,"startStory":"501406-4"},{"questBattleId":5014064,"sectionId":501406,"sectionIndex":4,"startStory":"501406-6"},{"questBattleId":5014065,"sectionId":501406,"sectionIndex":5,"startStory":"501406-7"},{"questBattleId":5014071,"sectionId":501407,"sectionIndex":1,"startStory":"501407-1"},{"questBattleId":5014072,"sectionId":501407,"sectionIndex":2,"startStory":"501407-3"},{"questBattleId":5014073,"sectionId":501407,"sectionIndex":3,"startStory":"501407-4"},{"questBattleId":5014081,"sectionId":501408,"sectionIndex":1,"startStory":"501408-1"},{"questBattleId":5014082,"sectionId":501408,"sectionIndex":2,"startStory":"501408-3"},{"questBattleId":5014083,"sectionId":501408,"sectionIndex":3,"startStory":"501408-4"},{"questBattleId":5014091,"sectionId":501409,"sectionIndex":1,"startStory":"501409-1"},{"questBattleId":5014092,"sectionId":501409,"sectionIndex":2,"startStory":"501409-3"},{"questBattleId":5014093,"sectionId":501409,"sectionIndex":3,"startStory":"501409-5"},{"questBattleId":5014094,"sectionId":501409,"sectionIndex":4,"startStory":"501409-6"},{"questBattleId":5014101,"sectionId":501410,"sectionIndex":1,"startStory":"501410-1"},{"questBattleId":5014102,"sectionId":501410,"sectionIndex":2,"startStory":"501410-2"},{"questBattleId":5014103,"sectionId":501410,"sectionIndex":3,"startStory":"501410-3"},{"questBattleId":5014104,"sectionId":501410,"sectionIndex":4,"startStory":"501410-5"},{"questBattleId":5014105,"sectionId":501410,"sectionIndex":5,"startStory":"501410-6"}],"challenge":[{"questBattleId":5014901,"sectionId":501490,"sectionIndex":1},{"questBattleId":5014902,"sectionId":501490,"sectionIndex":2},{"questBattleId":5014903,"sectionId":501490,"sectionIndex":3},{"questBattleId":5014904,"sectionId":501490,"sectionIndex":4},{"questBattleId":5014905,"sectionId":501490,"sectionIndex":5},{"questBattleId":5014911,"sectionId":501491,"sectionIndex":1},{"questBattleId":5014912,"sectionId":501491,"sectionIndex":2},{"questBattleId":5014913,"sectionId":501491,"sectionIndex":3},{"questBattleId":5014914,"sectionId":501491,"sectionIndex":4},{"questBattleId":5014915,"sectionId":501491,"sectionIndex":5}],"normalSeen":{"501401":5014011,"501402":5014021,"501403":5014031,"501404":5014041,"501405":5014051,"501406":5014061,"501407":5014071,"501408":5014082,"501409":5014091,"501410":5014101},"lateAt":"2018/02/09 16:00:00"},P='XLSX_SELECTION|quest-serifu-collection|总表!',own=users.filter(function(u){return u&&u.sectionId===s.sectionId;}),uid;
  if(own.length!==1||!(uid=own[0].userId)||typeof uid!=='string'||own[0].canPlay===false)return null;
  var seen={},valid=users.every(function(u){var m=u&&u.section,p=m&&proof.sections[m.sectionId];if(!p||seen[u.sectionId]||u.userId!==uid||u.sectionId!==m.sectionId||m.eventId!==1014||m.questType!=='DAILYTOWER'||m.parameter!==s.parameter||m.genericIndex!==p.genericIndex||typeof u.cleared!=='boolean')return false;seen[u.sectionId]=true;return true;});
  if(!valid)return null;
  function state(q){var found=list.filter(function(u){return u&&u.questBattleId===q.questBattleId;});if(found.length!==1)return null;var u=found[0],m=u.questBattle;if(u.userId!==uid||typeof u.cleared!=='boolean'||!m||m.eventId!==1014||m.questBattleId!==q.questBattleId||m.sectionId!==q.sectionId||m.sectionIndex!==q.sectionIndex||m.startStory!==q.startStory)return null;if(u.clearCount!==undefined&&(!Number.isSafeInteger(u.clearCount)||u.clearCount<0||u.clearCount>0&&!u.cleared))return null;return u.cleared;}
  if(s.parameter==='DAILYTOWERTYPE=CHALLENGE'){
   if(s.sectionId!==501491||time<proof.lateAt||users.length!==2||!seen[501490]||!seen[501491]||users.some(function(u){return u.cleared!==true||u.canPlay===false;}))return null;
   var challengeRows=list.filter(function(u){return u&&u.questBattle&&u.questBattle.eventId===1014&&u.questBattle.sectionId>=501490&&u.questBattle.sectionId<=501499;});
   // D6 speaker 2 is an all-cleared witness. A saved win in the future does not establish a clear at this screen time.
   // Keep undated legacy rows and ignore a later replay when an earlier first win is proved.
  var stamp=selectionCalendarStamp;
   var readAt=stamp(time),endAt=stamp('2018/02/15 14:59:59');
   // Section completion and battle records can independently disprove the all-cleared view.
   // A modern wall-clock stamp on a local save is not a 2018 content-clock timestamp.
   if(!readAt||readAt>endAt||users.some(function(u){
    if(u.clearedAt==null)return false;
    var date=stamp(u.clearedAt),open=stamp(proof.sections[u.sectionId].openDate);
    return !date||date<open||(date<=endAt&&date>readAt);
   })||challengeRows.length!==10||!proof.challenge.every(function(q){
    if(state(q)!==true)return false;
    var row=challengeRows.filter(function(u){return u.questBattleId===q.questBattleId;})[0];
    if(row.clearCount===0||row.eventId!=null&&row.eventId!==1014||row.sectionId!=null&&row.sectionId!==q.sectionId)return false;
    var f=row.firstClearedAt,l=row.lastClearedAt,lo=stamp(proof.sections[q.sectionId].openDate);
    var a=stamp(f),z=stamp(l),w=row.cn1014FirstWin;
    if(f!==undefined&&!a||l!==undefined&&!z)return false;
    if(a&&z&&(z<a||row.clearCount===1&&z!==a))return false;
    if(a&&a<lo||z&&z<lo||a&&a<=endAt&&a>readAt)return false;
    if(w!==undefined){
      if(!w||w.edition!==1014||w.quest!==q.questBattleId||w.user!==row.userId||
        typeof w.at!=='string'||!/^\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d$/.test(w.at))return false;
      var at=stamp(w.at);
      if(!at||at<lo||at>endAt||at>readAt)return false;
      if(z&&z<=endAt&&(z<at||row.clearCount===1&&z>readAt))return false;
      return true;
    }
    if(a&&a<=endAt)return a<=readAt;
    if(z&&z<=endAt)return z<=readAt;
    return true;
   }))return null;
   return P+'D6#speaker2';
  }
  // Same visible normal pool only. A later save can already be past the photographed
  // cursor. Recover it only from this player's ordered first-win receipts, never wall time.
  // No quest, clear badge, reward, unlock or selection list is rewritten.
  function photographedRewind(){
   var stamp=selectionCalendarStamp,at=stamp(time),end=stamp('2018/02/15 14:59:59');
   if(!at||at>end||s.parameter!=='DAILYTOWERTYPE=NORMAL'||!proof.normalSeen[s.sectionId])return;
   if(users.length!==s.sectionId-501400)return;
   for(var j=501401;j<=s.sectionId;j++)if(!seen[j])return;
   var rows={},count=0,ok=true,next=null,prior=null,future=false,ended=false,full={},last={};
   list.forEach(function(u){
    var b=u&&u.questBattle;
    if(!b||b.eventId!==1014||!seen[b.sectionId])return;
    if(rows[u.questBattleId])ok=false;
    rows[u.questBattleId]=u;count++;
   });
   if(!ok)return;
   for(var i=0;i<proof.normal.length;i++){
    var q=proof.normal[i],id=q.sectionId,u=rows[q.questBattleId],open=stamp(proof.sections[id].openDate);
    if(!seen[id])continue;
    if(!u||u.questBattle.questBattleType!=='NORMAL'||!open||open>at||state(q)===null||u.eventId!=null&&u.eventId!==1014||u.sectionId!=null&&u.sectionId!==id)return;
    count--;
    var w=u.cn1014FirstWin,won=null;
    if(u.cleared){
     if(ended||!w||w.edition!==1014||w.quest!==q.questBattleId||w.user!==uid||
        !Number.isSafeInteger(u.clearCount)||u.clearCount<1||typeof w.at!=='string'||
        !/^2018\/02\/\d\d \d\d:\d\d:\d\d$/.test(w.at))return;
     won=stamp(w.at);
     var f=stamp(u.firstClearedAt),l=stamp(u.lastClearedAt);
     if(!won||won<open||won>end||prior&&won<prior||!f||!l||l<f||f<open||
        u.clearCount===1&&f!==l||f<=end&&f!==won||l<=end&&l<won)return;
     prior=last[id]=won;
     if(won>at)future=true;
    }else{
     if(w!==undefined||u.clearCount>0||u.firstClearedAt!=null||u.lastClearedAt!=null)return;
     ended=true;
    }
    full[id]=u.cleared;
    if(!next&&(!won||won>at))next=q;
   }
   if(!future||count||!next)return;
   // Sections 1 and 2 open together. The current tab can point at 2 while
   // the historical cursor was still in 1. Never switch tabs or expand the pool.
   var target=next.sectionId;
   if(!seen[target]||(target<501406)!==(s.sectionId<501406))return;
   if(!users.every(function(r){
    if(r.canPlay!==true||r.cleared!==full[r.sectionId])return false;
    if(r.clearedAt==null)return true;
    var t=stamp(r.clearedAt);
    return r.cleared&&t&&t>=stamp(proof.sections[r.sectionId].openDate)&&(t>end||t===last[r.sectionId]);
   }))return;
   if(next.questBattleId!==proof.normalSeen[target])return null;
   // choose() still requires exactly one matching, already visible, complete atom.
   return P+(target<501406?'B6#speaker'+(target-501400):'C6#speaker'+(target-501405));
  }
  var historical=photographedRewind();if(historical!==undefined)return historical;
  if(s.parameter!=='DAILYTOWERTYPE=NORMAL'||!proof.normalSeen[s.sectionId]||own[0].cleared!==false||time<proof.sections[s.sectionId].openDate)return null;
  var next=proof.normalSeen[s.sectionId],found=false;
  for(var i=0;i<proof.normal.length;i++){var q=proof.normal[i],st=state(q);if(q.questBattleId===next){if(st!==false)return null;found=true;}else if(!found&&st!==true)return null;else if(found&&st===true)return null;}
  if(!found)return null;
  return P+(s.sectionId<501406?'B6#speaker'+(s.sectionId-501400):'C6#speaker'+(s.sectionId-501405));
 }
 // END observed-valentine-1014-20261118
 function maid1081Selection(s,time,quests,users){
   if(!s||s.eventId!==1081||s.sectionId!==508190||s.questType!=='DAILYTOWER'||s.parameter!=='DAILYTOWERTYPE=CHALLENGE'||!Array.isArray(quests)||!Array.isArray(users)||users.length!==1)return null;
   var owner=users[0];if(!owner||owner.sectionId!==508190||!owner.userId||owner.section!==s||owner.canPlay!==true)return null;
   if(typeof time!=='string'||time<'2019/11/22 16:00:00'||time>'2019/11/29 14:59:59')return null;
   var ids=[5081901,5081902,5081903,5081904,5081905,5081906,5081907,5081908,5081909,50819010,50819011,50819012,50819013,50819014,50819015,50819016,50819017,50819018,50819019,50819020];
   var part=quests.filter(function(u){return u&&(ids.indexOf(u.questBattleId)>=0||u.questBattle&&u.questBattle.sectionId===508190);});
   if(part.length!==20)return null;
   var first=21,opened=false;
   for(var i=0;i<20;i++){
     var found=part.filter(function(q){return q.questBattleId===ids[i];});
     if(found.length!==1)return null;
     var u=found[0],q=u.questBattle;
     if(!q||q.sectionId!==508190||q.eventId!==1081||q.questBattleId!==ids[i]||q.sectionIndex!==i+1||u.userId!==owner.userId||typeof u.cleared!=='boolean')return null;
     if(u.clearCount!==undefined&&(!Number.isSafeInteger(u.clearCount)||u.clearCount<0||(u.clearCount>0)!==u.cleared))return null;
     if(!u.cleared){if(!opened)first=i+1;opened=true;}
     else if(opened)return null;
   }
   // An authenticated, visible archived section is a stronger source than reconstructed quest progress.
   // It selects the header only; it never unlocks or clears a challenge.
   var source=owner.cnMaid1081OriginalHeader;
   if(source!==undefined&&(source!==508111&&source!==508112))return null;
   var a=source===508112?2:source===508111?1:first<=10?1:2;
   return [a===1?'508111':'508112','XLSX_SELECTION|quest-serifu-collection|总表!D14#speaker'+a];
 }
 function html(text){return text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\r\n?/g,'\n').replace(/\n|＠/g,'<br>');}
 return {choose:choose,selectSection:selectSection,html:html,isNormalProgress:isNormal,normalSelection:normalSelection,questCleared:questCleared};
}));
