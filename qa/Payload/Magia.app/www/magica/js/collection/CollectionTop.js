define("underscore backbone backboneCommon ajaxControl command text!template/collection/CollectionTop.html text!css/collection/CollectionTop.css".split(" "),function(f,l,c,g,d,m,n){function cnCollectionTopCaption(cmd){
  // Use the native caption rectangle; keep the two actors and all buttons in place.
  if(!cmd||c.location!=="CollectionTop"||!c.doc)return cmd;
  var root=c.doc.getElementById("CollectionTop");
  if(!root||!root.getBoundingClientRect||!root.querySelectorAll)return cmd;
  var rr=root.getBoundingClientRect(),ow=root.offsetWidth;
  if(!(rr.width>0&&ow>0))return cmd;
  // DOM rectangles include viewport scaling; native scene coordinates do not.
  var scale=ow/rr.width,buttons=root.querySelectorAll(".collectionBtn"),right=0;
  for(var i=0;i<buttons.length;i++){
    var rect=buttons[i].getBoundingClientRect();
    var left=(rect.left-rr.left)*scale;
    if(rect.width>0&&rect.height>0&&left>200&&(!right||left<right))right=left;
  }
  if(!(right>200)||!isFinite(right))return cmd;
  cmd.textFieldSizeX=Math.min(560,Math.floor(right-45));
  cmd.textFieldSizeY=260;
  cmd.txtAdjustX=Math.floor((right-15)/2)-cmd.x;
  cmd.txtAdjustY=140;
  return cmd;
}
var k={},h,p=l.View.extend({initialize:function(b){this.template=f.template(m);this.createDom()},render:function(){this.$el.html(this.template(g.getPageJson()));return this},createDom:function(){c.setGlobalView();c.content.append(this.render().el);c.ready.hide()}});return{needModelIdObj:[{id:"user"},{id:"gameUser"},{id:"itemList"},
{id:"userItemList"},{id:"userStatusList"},{id:"userCharaList"},{id:"userPatrolList"}],fetch:function(){g.pageModelGet(this.needModelIdObj)},init:function(){k=g.getPageJson();c.setStyle(n);h=new p;var b=k.userCharaList,e=b[Math.floor(Math.random()*b.length)],b=e.chara.doubleUnitFlg,f=e.chara.doubleUnitLive2dDetail,e=e.charaId+"00";d.endL2d();var a={};a.id=e;a.x=b?480:320;a.y=1024===c.displayWidth?Math.floor(c.doc.getElementsByTagName("body")[0].offsetHeight/2):Math.ceil(c.shortSize/2);b&&(a.subId=
f,a.subX=-100,a.subY=0);a.type=1;a.key="idle";d.startL2d(cnCollectionTopCaption(a))},remove:function(b){h&&h.remove();b()},startCommand:function(){d.changeBg("web_0015.ExportJson");d.startBgm("bgm02_anime11")},removeCommand:function(){d.endL2d()}}});