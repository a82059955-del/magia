/* SPDX-License-Identifier: GPL-3.0-only */
(function(factory){if(typeof define==='function'&&define.amd)define([],factory);else if(typeof module==='object'&&module.exports)module.exports=factory();else window.MagiaLostRecordMap=factory();})(function(){
  'use strict';
  var active=null;
  function accepts(event){return !!event&&event.viewParameterMap&&(([1049,1083].indexOf(Number(event.eventId))>=0&&event.viewParameterMap.CN_LOCAL_MAP==='lost-record-source-v1')||(Number(event.eventId)===1058&&event.viewParameterMap.CN_LOCAL_MAP==='branch-source-reuse-v1')); }
  // The retained source chart supplies positions and 17 story edges. This is
  // an HTML renderer of that chart, not fabricated native portrait/icon IDs.
  var recordFrames={"be_connector_arrow_down":{"width":32,"height":16,"originalWidth":32,"originalHeight":16,"x":0,"y":0,"offsetX":0.0,"offsetY":0.0},"be_connector_arrow_left":{"width":16,"height":32,"originalWidth":16,"originalHeight":32,"x":0,"y":18,"offsetX":0.0,"offsetY":0.0},"be_connector_arrow_right":{"width":16,"height":32,"originalWidth":16,"originalHeight":32,"x":34,"y":0,"offsetX":0.0,"offsetY":0.0},"be_connector_arrow_up":{"width":32,"height":16,"originalWidth":32,"originalHeight":16,"x":52,"y":0,"offsetX":0.0,"offsetY":0.0},"be_connector_line":{"width":500,"height":8,"originalWidth":500,"originalHeight":8,"x":0,"y":52,"offsetX":0.0,"offsetY":0.0},"be_connector_line_v":{"width":8,"height":500,"originalWidth":8,"originalHeight":500,"x":0,"y":62,"offsetX":0.0,"offsetY":0.0},"be_connector_outline":{"width":500,"height":8,"originalWidth":500,"originalHeight":8,"x":18,"y":34,"offsetX":0.0,"offsetY":0.0},"be_connector_outline_v":{"width":8,"height":500,"originalWidth":8,"originalHeight":500,"x":10,"y":62,"offsetX":0.0,"offsetY":0.0},"be_connector_start_down":{"width":16,"height":16,"originalWidth":16,"originalHeight":16,"x":20,"y":62,"offsetX":0.0,"offsetY":0.0},"be_connector_start_left":{"width":16,"height":16,"originalWidth":16,"originalHeight":16,"x":86,"y":0,"offsetX":0.0,"offsetY":0.0},"be_connector_start_right":{"width":16,"height":16,"originalWidth":16,"originalHeight":16,"x":20,"y":80,"offsetX":0.0,"offsetY":0.0},"be_connector_start_up":{"width":16,"height":16,"originalWidth":16,"originalHeight":16,"x":38,"y":62,"offsetX":0.0,"offsetY":0.0},"be_mission_clear":{"width":22,"height":24,"originalWidth":22,"originalHeight":24,"x":104,"y":0,"offsetX":0.0,"offsetY":0.0},"be_mission_notclear":{"width":22,"height":24,"originalWidth":22,"originalHeight":24,"x":128,"y":0,"offsetX":0.0,"offsetY":0.0},"evt_branch_icon_again":{"width":28,"height":28,"originalWidth":28,"originalHeight":28,"x":0,"y":994,"offsetX":0.0,"offsetY":0.0},"evt_branch_icon_again_add":{"width":28,"height":28,"originalWidth":28,"originalHeight":28,"x":102,"y":904,"offsetX":0.0,"offsetY":0.0},"evt_branch_icon_new":{"width":62,"height":24,"originalWidth":62,"originalHeight":24,"x":130,"y":818,"offsetX":0.0,"offsetY":0.0}};
function recordMap(host,data,select,focus){
 const doc=host.ownerDocument,id=+data.eventMaster.eventId,rows=data.userEventBranchPointList;
 const by=new Map(rows.map(r=>[r.pointId,r])),battles=new Map(data.userQuestBattleList.map(q=>[q.questBattleId,q]));
 const base='/magica/resource/image_web/',dir=base+'event/branch/'+id+'/',atlas='/magica/resource/image_native/scene/event/evt_branch_anime0.png';
 const add=(parent,tag,cls,x,y,w,h)=>{const a=doc.createElement(tag);a.className=cls;if(x!=null)Object.assign(a.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});parent.appendChild(a);return a};
 const sprite=(parent,n,x,y,w,h)=>{let f=recordFrames[n];let a=add(parent,'i','lr-sprite',x,y,w||f.width,h||f.height);a.style.background='url('+atlas+') -'+f.x+'px -'+f.y+'px no-repeat';return a};
 const wrap=add(host,'div','lr-map-scroll'),canvas=add(wrap,'div','lr-map-canvas');
 const pos=p=>[106+(p.pointX-1)*91,136+(p.pointY-1)*65];
 canvas.style.width=Math.max(...rows.map(r=>pos(r.point)[0]))+190+'px';
 canvas.style.height=Math.max(...rows.map(r=>pos(r.point)[1]))+154+'px';
 let edges=0;
 for(const r of rows)for(let i=1;i<=3;i++){
  const t=by.get(r.point['connectPointId'+i]);if(!t)continue;
  const [x,y]=pos(r.point),[u,v]=pos(t.point),m=(x+u)/2;
  // These two charts have only right-entering paths and one vertical up link.
  const line=(a,b,c,d)=>{if(a===c&&b===d)return;const horiz=a!==c;
   sprite(canvas,horiz?'be_connector_line':'be_connector_line_v',Math.min(a,c)-(horiz?2:4),Math.min(b,d)-(horiz?4:2),Math.abs(a-c)+(horiz?4:8),Math.abs(b-d)+(horiz?8:4))};
  if(x===u){line(x,y,u,v+61);sprite(canvas,'be_connector_arrow_up',u-16,v+48)}
  else{line(x,y,m,y);line(m,y,m,v);line(m,v,u-77,v);sprite(canvas,'be_connector_arrow_right',u-79,v-16)}
  edges++;
 }
 for(const r of rows){
  const p=r.point,[x,y]=pos(p),locked=r.status==='HIDE'||r.status==='DISABLE',q=battles.get(p.questBattleId),color=['pearl','night','gold'].indexOf(p.cnKeyColor);
  if(color<0)throw Error('record key');
  const b=add(canvas,'button','lr-map-node',x-59,y-47,118,94);
  b.type='button';b.dataset.pointId=r.pointId;b.setAttribute('aria-label',(p.cnNodeLabel||p.title)+' '+(locked?'未解锁':r.status));
  const frame=add(b,'i','lr-frame'+(locked?'':' lr-frame-open'),0,0,118,94);
  const crop=[151,260,369][color],source='url('+dir+'navi_01.png) -801px -';
  if(locked){
   frame.style.background=source+crop+'px no-repeat';
   if(color===0){
    // Only the guide's speech pointer, not part of the stamp, crosses this short part of the white rim.
    const top=add(frame,'i','lr-edge',15,0,22,15);
    top.style.background='url('+dir+'navi_01.png) -882px -'+crop+'px no-repeat';
    top.style.transform='scaleX(-1)';
   }
  }else{
   // Use the intact half of the same scalloped frame. No question mark or lock in an open state.
   for(const upper of [false,true]){
    const half=add(frame,'i','lr-rim',0,upper?0:47,118,47);
    half.style.background=source+(crop+47)+'px no-repeat';
    half.style.clipPath='polygon(0 0,14px 0,14px 32px,104px 32px,104px 0,100% 0,100% 100%,0 100%)';
    if(upper)half.style.transform='rotate(180deg)';
   }
   if(p.cnArchiveCharaId){
    // Intrinsic 210x238 detail art; take a 132x94 region, uniformly scaled.
    const pic=add(b,'i','lr-art',14,15,132,94);
    pic.style.background='url('+dir+'bg_quest_'+p.cnArchiveCharaId+'.png) -78px -47px no-repeat';
    pic.style.transform='scale(.682)';pic.style.transformOrigin='0 0';
   }
   const key=add(b,'i','lr-key',13,29,32,40);
   key.style.background='url('+dir+'bg_flgmnt_'+(1001+color)+'.png) -31px 0 no-repeat';
   key.style.clipPath='polygon(55% 4%,100% 4%,100% 46%,75% 48%,37% 99%,0 86%,0 70%,33% 46%,26% 23%)';
   for(let k=1;k<=3;k++)sprite(b,q&&q['missionStatus'+k]==='CLEARED'?'be_mission_clear':'be_mission_notclear',21+(k-1)*26,58);
   if(r.status==='NEW'||r.status==='AGAIN')sprite(b,'evt_branch_icon_'+r.status.toLowerCase(),61,-3);
  }
  b.addEventListener('click',e=>{
   e.preventDefault();e.stopPropagation();
   if(doc.querySelector('#questDetail.open')){select(null);return}
   select({questBattleId:p.questBattleId,pointId:r.pointId,status:locked?'DISABLE':r.status,charId:p.cnArchiveCharaId||0});
  });
 }
 wrap.addEventListener('click',e=>{if(!e.target.closest('.lr-map-node'))select(null)});
 active={wrap:wrap};
 const t=by.get(focus)||rows.find(r=>r.status==='NEW')||rows[0];
 if(t){const [x,y]=pos(t.point);wrap.scrollLeft=Math.max(0,x-wrap.clientWidth*.33);wrap.scrollTop=Math.max(0,y-wrap.clientHeight*.50)}
 return {nodes:rows.length,edges:edges};
}


  var summerFrames={"180": {"be_point_normal_1003": [264, 754, 128, 88], "be_point_normal_1005": [548, 472, 128, 88], "be_point_normal_gray": [546, 562, 128, 88], "be_point_branch_1003": [698, 146, 128, 88], "be_point_branch_1005": [548, 292, 128, 88], "be_point_branch_gray": [130, 810, 128, 88], "be_mini_100300_d": [152, 226, 130, 144], "be_mini_100500_d": [434, 62, 130, 144]}, "190": {"be_point_normal_1001": [548, 236, 128, 88], "be_point_normal_1002": [828, 0, 128, 88], "be_point_normal_1004": [0, 844, 128, 88], "be_point_normal_1010": [548, 326, 128, 88], "be_point_normal_gray": [130, 754, 128, 88], "be_point_branch_1001": [0, 664, 128, 88], "be_point_branch_1002": [698, 0, 128, 88], "be_point_branch_1004": [566, 146, 128, 88], "be_point_branch_1010": [416, 354, 128, 88], "be_point_branch_gray": [130, 664, 128, 88], "be_mini_100200_d": [20, 226, 130, 144], "be_mini_100400_d": [152, 226, 130, 144], "be_mini_101000_d": [152, 372, 130, 144], "be_connector_arrow_left": [0, 18, 16, 32], "be_connector_arrow_right": [34, 0, 16, 32], "be_connector_arrow_up": [52, 0, 32, 16], "be_connector_arrow_down": [0, 0, 32, 16], "be_connector_line": [0, 52, 500, 8], "be_connector_line_v": [0, 62, 8, 500], "be_mission_clear": [104, 0, 22, 24], "be_mission_notclear": [128, 0, 22, 24], "evt_branch_icon_new": [771, 473, 140, 44], "evt_branch_icon_clear": [648, 416, 140, 44], "evt_branch_icon_again": [958, 60, 28, 28]}};
// Original branch atlas rectangles, in unscaled texture pixels. Keep the
// event chart's IDs, prerequisites and directions; only its display changes.
function summerMap(host,data,select,focus,part){
  const doc=host.ownerDocument;
  const rows=data.userEventBranchPointList.filter(r=>r.point.eventPartNo===(part||1));
  const byId=new Map(rows.map(r=>[r.pointId,r]));
  const battles=new Map((data.userQuestBattleList||[]).map(q=>[q.questBattleId,q]));
  function add(tag,cls,parent){
    const node=doc.createElement(tag);
    if(cls)node.setAttribute('class',cls);
    parent.appendChild(node);
    return node;
  }
  function sprite(parent,atlas,key,x,y,scale){
    const f=summerFrames[atlas][key],node=add('i','summerSprite',parent);
    Object.assign(node.style,{
      left:x+'px',top:y+'px',width:f[2]+'px',height:f[3]+'px',
      background:'url(/magica/resource/image_native/scene/event/evt_branch_anime'+atlas+'.png) -'+f[0]+'px -'+f[1]+'px',
      transform:'scale('+(scale||1)+')'
    });
    return node;
  }
  host.closest('#EventBranch').classList.add('summer1058');
  const wrap=add('div','lr-map-scroll',host),canvas=add('div','lr-map-canvas',wrap);
  wrap.setAttribute('aria-label',data.eventMaster.name+'地图');
  const pos=p=>[104+(p.pointX-1)*83,118+(p.pointY-1)*70];
  const width=Math.max(0,...rows.map(r=>pos(r.point)[0]))+112;
  const height=Math.max(0,...rows.map(r=>pos(r.point)[1]))+96;
  canvas.style.width=width+'px';
  canvas.style.height=height+'px';
  // Clip long paths into original 500px line segments. Never stretch an atlas.
  function segment([x,y],[u,v]){
    const horizontal=y===v;
    let left=Math.min(x,u)-(horizontal?2:4),top=Math.min(y,v)-(horizontal?4:2);
    let remaining=Math.abs(horizontal?x-u:y-v)+4;
    while(remaining>0){
      const size=Math.min(remaining,500);
      const line=sprite(canvas,190,horizontal?'be_connector_line':'be_connector_line_v',left,top);
      line.style[horizontal?'width':'height']=size+'px';
      if(horizontal)left+=size;else top+=size;
      remaining-=size;
    }
  }
  let edges=0;
  for(const row of rows){
    const p=row.point,[x,y]=pos(p);
    for(const k of [1,2,3]){
      const next=byId.get(p['connectPointId'+k]);
      if(!next)continue;
      const [u,v]=pos(next.point),horizontal=v===y;
      const path=horizontal?[[x,y],[u+(u>x?-68:68),v]]:
        [[x,y],[x,(v+y)/2],[u,(v+y)/2],[u,v+(v>y?-49:49)]];
      for(let i=1;i<path.length;i++)segment(path[i-1],path[i]);
      const key='be_connector_arrow_'+(horizontal?(u>x?'right':'left'):(v>y?'down':'up'));
      const f=summerFrames[190][key],[ax,ay]=path[path.length-1];
      sprite(canvas,190,key,ax-f[2]*.375,ay-f[3]*.375,.75);
      edges++;
    }
  }
  for(const row of rows){
    const p=row.point,[x,y]=pos(p),locked=row.status==='HIDE',id=p.cnArchiveCharaId;
    const atlas=id===1003||id===1005?180:190;
    const button=add('button','lr-map-node'+(locked?' lr-locked':''),canvas);
    button.type='button';
    button.dataset.pointId=row.pointId;
    button.style.left=x-64+'px';
    button.style.top=y-44+'px';
    button.setAttribute('aria-label',p.cnNodeLabel+' '+(locked?'未解锁':row.status));
    sprite(button,atlas,'be_point_'+(p.branch?'branch':'normal')+'_'+(locked?'gray':id===1101?1001:id),0,0);
    const portrait=add('span','summerPortrait',button);
    if(id===1101){
      // Use the event's swimsuit portrait, not the standard-costume miniature.
      const img=add('img',null,portrait);
      img.src='/magica/resource/image_web/event/branch/1058/bg_quest_1101.png';
      img.alt='';
    }else sprite(portrait,atlas,'be_mini_'+id+'00_d',-1,0,.63);
    add('span','summerLabel',button).textContent=p.cnNodeLabel.split(' ').pop();
    const battle=battles.get(p.questBattleId);
    for(let i=1;i<=3;i++){
      const clear=battle&&battle['missionStatus'+i]==='CLEARED';
      sprite(button,190,'be_mission_'+(clear?'clear':'notclear'),31+(i-1)*22,61,.96);
    }
    if(['NEW','CLEAR','AGAIN'].includes(row.status))
      sprite(button,190,'evt_branch_icon_'+row.status.toLowerCase(),23,-20,.59);
    button.addEventListener('click',e=>{
      e.preventDefault();
      e.stopPropagation();
      if(doc.querySelector("#questDetail.open")){select(null);return;}
      select({questBattleId:p.questBattleId,pointId:row.pointId,status:locked?'DISABLE':row.status,charId:id});
    });
  }
  wrap.addEventListener('click',e=>{if(e.target===canvas||e.target===wrap)select(null)});
  active={wrap};
  const target=byId.get(focus)||rows.find(r=>r.status==='NEW')||rows[0];
  if(target){
    const [x,y]=pos(target.point);
    wrap.scrollLeft=Math.max(0,x-330);
    wrap.scrollTop=target===rows[0]?0:Math.max(0,y-200);
  }
  return {nodes:rows.length,edges};
}

  function mount(host,data,select,focus,part){
    destroy();
    if(!host||!accepts(data.eventMaster))throw Error('lost_record_map_identity');
    if(+data.eventMaster.eventId===1058)return summerMap(host,data,select,focus,part);
    return recordMap(host,data,select,focus);
  }
  function destroy(){
    if(active&&active.wrap.parentNode)active.wrap.parentNode.removeChild(active.wrap);
    active=null;
  }
  var recordCss=[
    "#EventBranch.lr-local-map #chartWrap{left:146px;right:0;width:auto}",
    "#EventBranch.lr-local-map #infoWrap{z-index:12;pointer-events:none}",
    "#EventBranch.lr-local-map .lr-map-scroll{position:absolute;inset:0 0 55px;overflow:auto;scrollbar-width:none;touch-action:pan-x pan-y;-webkit-overflow-scrolling:touch}",
    "#EventBranch.lr-local-map .lr-map-scroll::-webkit-scrollbar{display:none}",
    "#EventBranch.lr-local-map .lr-map-canvas{position:relative}",
    "#EventBranch.lr-local-map .lr-map-node{position:absolute;display:block;margin:0;padding:0;border:0;appearance:none;background:none;overflow:visible}",
    "#EventBranch.lr-local-map .lr-map-canvas i{display:block;position:absolute;pointer-events:none}",
    "#EventBranch.lr-local-map .lr-frame{clip-path:polygon(1% 4%,47% 4%,50% 0%,53% 4%,99% 4%,99% 97%,53% 97%,50% 100%,47% 97%,1% 97%)}",
    "#EventBranch.lr-local-map #chartWrap .chartCautionText{pointer-events:none;z-index:2}"
  ].join("");
  var summerCss=[
    "#EventBranch.summer1058 #chartWrap{overflow:hidden}",
    "#EventBranch.summer1058 .lr-map-scroll{background:transparent;isolation:isolate;scrollbar-width:none}",
    "#EventBranch.summer1058 .lr-map-scroll::-webkit-scrollbar{display:none}",
    "#EventBranch.summer1058 #chartWrap:before{content:\"\";position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;background:url(/magica/resource/image_native/bg/web/web_ev_1032_202510.png) -940px -80px no-repeat}",
    ".summer1058 .lr-map-node{appearance:none;display:block;width:128px;height:88px;background:none;border:none;border-radius:0;box-shadow:none;padding:0;margin:0;overflow:visible;opacity:1;filter:none}",
    ".summer1058 .summerSprite,.summer1058 .summerPortrait,.summer1058 .summerLabel{display:block;position:absolute;pointer-events:none}",
    ".summer1058 .summerPortrait{left:24px;top:11px;width:80px;height:64px;overflow:hidden;border-radius:30px}",
    ".summer1058 .summerPortrait img{position:absolute;width:104px;height:auto;max-width:none;left:-12px;top:0}",
    ".summer1058 .lr-locked .summerPortrait{filter:grayscale(1) brightness(.72)}",
    ".summer1058 .summerLabel{right:-2px;top:-2px;font:900 22px/30px sans-serif;color:#fff;-webkit-text-stroke:4px #743511;paint-order:stroke fill;text-shadow:0 2px 1px #552b12;white-space:nowrap}",
    ".summer1058 .lr-locked .summerLabel{-webkit-text-stroke-color:#393b46;text-shadow:none}",
    "#EventBranch.summer1058 #sideWrap,#EventBranch.summer1058 #eventLogo{opacity:1;animation:none;transform:none}",
    "#EventBranch.summer1058 #infoWrap #flgmntWrap{top:auto!important;bottom:112px!important;opacity:1;transform:none;animation:none}",
    "#EventBranch.summer1058 #infoWrap .flgmnt{top:auto!important;bottom:auto!important;left:0!important;transform:none;animation:none;opacity:1}",
    "#EventBranch.summer1058 #infoWrap{top:auto!important;height:192px;left:-25px!important;width:196px!important}#EventBranch.summer1058 #infoWrap #partLinkBtn{left:25px!important}#EventBranch.summer1058 #infoWrap #flgmntWrap{left:25px!important}#EventBranch.summer1058 #eventLogo{top:46px!important}",
    "#EventBranch.summer1058 #chartWrap{left:146px;right:0;width:auto;pointer-events:none}",
    ".summer1058 .lr-map-scroll{position:absolute;left:0;right:0;top:0;bottom:70px;overflow:auto;touch-action:pan-x pan-y;pointer-events:auto}",
    ".summer1058 .lr-map-canvas{position:relative;min-width:100%;min-height:100%}",
    ".summer1058 .lr-map-node{position:absolute;cursor:pointer}",
    ".summer1058 .summerSprite{transform-origin:0 0}",
    "#EventBranch.summer1058 #questDetail{z-index:20}",
    "#EventBranch.summer1058 .chartCautionText{pointer-events:none}",
    "#EventBranch.summer1058 #infoWrap{position:absolute;left:0;top:0;bottom:0;width:146px;z-index:12;pointer-events:none}#EventBranch.summer1058 #infoWrap #partLinkBtn{position:absolute;left:0;bottom:32px;width:146px;height:60px;z-index:100;pointer-events:auto}#EventBranch.summer1058 #infoWrap #partLinkBtn.close{display:none}#EventBranch.summer1058 #infoWrap #flgmntWrap{position:absolute;left:0;bottom:114px;width:146px}#EventBranch.summer1058 #infoWrap .flgmnt{position:relative;height:40px;width:146px}#EventBranch.summer1058 #infoWrap .flgmnt .count{position:absolute;right:14px;top:11px}"
  ].join("");
  return {recordCss:recordCss,accepts:accepts,mount:mount,destroy:destroy,css:summerCss};
});
