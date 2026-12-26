"use strict";define(["underscore","backbone","backboneCommon","ajaxControl","js/memoria/MemoriaPopup","cardUtil","command"],function(_,Backbone,common,ajaxControl,popupSet,cardUtil,cmd){var cnMemoriaWeb=/* Web thumbnails stay on their original URL route; no inventory or native bridge changes. */
(function (C) {
    'use strict';
    if (C.__cnMemoriaWebImages) return C.__cnMemoriaWebImages;
    var doc = C.doc, entries = [], timer = null, loading = 0;
    var stats = {marker: 'CN_MEMORIA_WEB_WINDOW_V1', nodes: 0, active: 0,
        sources: 0, loading: 0, maxLoading: 0, requested: 0, released: 0};
    function schedule(delay) {
        if (timer === null) timer = setTimeout(function () { timer = null; refresh(); }, delay);
    }
    function connected(node) { return doc.documentElement.contains(node); }
    function iconOf(node) {
        for (var p = node.parentNode; p && p !== doc; p = p.parentNode)
            if (p.classList && p.classList.contains('userMemoriaIcon')) return p;
        return null;
    }
    function visible(e, clips) {
        if (!connected(e.node)) return false;
        var r = e.icon.getBoundingClientRect();
        if (!r.width || !r.height) return false;
        var l = 0, t = 0, right = window.innerWidth, bottom = window.innerHeight;
        for (var p = e.icon; p && p !== doc.documentElement; p = p.parentNode) {
            if (!p.getBoundingClientRect) continue;
            var clip = null;
            for (var j = 0; j < clips.length; j++) if (clips[j].node === p) { clip = clips[j]; break; }
            if (!clip) {
                var s = window.getComputedStyle(p);
                clip = {node: p, x: /hidden|scroll|auto|clip/.test(s.overflowX),
                    y: /hidden|scroll|auto|clip/.test(s.overflowY), rect: p.getBoundingClientRect(),
                    hidden: s.visibility === 'hidden' || s.display === 'none'};
                clips.push(clip);
            }
            if (clip.hidden) return false;
            if (clip.x) { l = Math.max(l, clip.rect.left); right = Math.min(right, clip.rect.right); }
            if (clip.y) { t = Math.max(t, clip.rect.top); bottom = Math.min(bottom, clip.rect.bottom); }
        }
        return r.right > l && r.left < right && r.bottom > t && r.top < bottom;
    }
    function release(e) {
        // Remove our exact listeners before cancelling a source, so an obsolete
        // load/error cannot consume a later load slot after scroll or navigation.
        if (e.finish) {
            e.node.removeEventListener('load', e.finish);
            e.node.removeEventListener('error', e.finish);
            e.finish = null;
            loading--;
        }
        if (e.node.hasAttribute('src')) { e.node.removeAttribute('src'); stats.released++; }
    }
    function start(e) {
        if (e.failed || e.node.hasAttribute('src') || loading >= 8) return;
        var done = function (event) {
            if (e.finish !== done) return;
            e.node.removeEventListener('load', done);
            e.node.removeEventListener('error', done);
            e.finish = null;
            loading--;
            e.failed = event.type === 'error';
            if (!visible(e, [])) release(e);
            schedule(0);
        };
        e.finish = done;
        e.node.addEventListener('load', done);
        e.node.addEventListener('error', done);
        loading++;
        stats.maxLoading = Math.max(stats.maxLoading, loading);
        stats.requested++;
        e.node.setAttribute('src', e.path);
    }
    function refresh() {
        var found = doc.querySelectorAll('img[data-cn-memoria-web-src]'), i, e;
        for (i = 0; i < found.length; i++) {
            var node = found[i], path = node.getAttribute('data-cn-memoria-web-src'), icon = iconOf(node);
            if (!icon || !/^\/magica\/resource\/image_web\/memoria\/memoria_[0-9]+_s\.png$/.test(path || '')) continue;
            node.removeAttribute('data-cn-memoria-web-src');
            entries.push({node: node, icon: icon, path: path, active: false, failed: false, finish: null});
        }
        var live = [], clips = [], active = 0, sources = 0;
        // Release all old/offscreen sources first, including detached lists.
        for (i = 0; i < entries.length; i++) {
            e = entries[i];
            if (!connected(e.node)) { release(e); continue; }
            live.push(e);
            e.active = visible(e, clips);
            if (e.active) active++;
            else { release(e); e.failed = false; }
        }
        entries = live;
        for (i = 0; i < entries.length; i++) {
            e = entries[i];
            if (e.active) start(e);
            if (e.node.hasAttribute('src')) sources++;
        }
        stats.nodes = entries.length;
        stats.active = active;
        stats.sources = sources;
        stats.loading = loading;
        // Covers original transform-based iScroll, filter classes and icon sizes.
        if (entries.length) schedule(120);
    }
    function defer(html) {
        // Called inside the original PartsView.render BEFORE innerHTML parsing,
        // otherwise detached <img src> nodes already enqueue eager requests.
        html = html.replace(/(<img\s+)src=(['"])(\/magica\/resource\/image_web\/memoria\/memoria_[0-9]+_s\.png)\2/g,
            '$1data-cn-memoria-web-src=$2$3$2');
        schedule(0);
        return html;
    }
    return (C.__cnMemoriaWebImages = {defer: defer, stats: stats});
})
(common);Backbone.Model.extend();return Backbone.View.extend({tagName:"p",className:function(){var model=this.model.toJSON(),classTxt="userMemoriaIcon ";if(model.maxLevel||this.model.set("maxLevel",this.parentView.memoriaUtil.getMaxLevel(model.piece.rank,model.lbCount)),model.effectType||(this.model.set("effectType",this.parentView.memoriaUtil.getEffect(model)),model.effectType=this.parentView.memoriaUtil.getEffect(model)),model.level===model.maxLevel&&(classTxt+=" lvMax"),3<model.lbCount)classTxt+=" lbMax";else{var sameMemoria=common.storage.userPieceList.where({pieceId:model.pieceId}),lbMemoria=common.storage.userPieceList.find(function(_model){var temp=_model.toJSON();return"LIMIT_BREAK"==temp.piece.pieceKind&&temp.piece.rank==model.piece.rank});"LIMIT_BREAK"!=model.piece.pieceKind&&(1<sameMemoria.length||lbMemoria)&&(classTxt+=" canLB")}model.protect&&(classTxt+=" protected"),model.selectFlg&&(classTxt+=" selected"),("formationEquip"!==this.parentView.mode&&model.equipFlag||"formationEquip"==this.parentView.mode&&model.formationEquipFlag)&&(classTxt+=" equiped"),model.eventEffect&&(classTxt+=" effective"),"multipleProtect"==this.parentView.mode&&this.multiSelect&&(classTxt+=" selected");var hideFlg=!1;switch((hideFlg=this.parentView.memoriaSort.isHideFilterType(model))||(hideFlg=this.parentView.memoriaSort.isHideFilterEffect(model)),hideFlg||(hideFlg=this.parentView.memoriaSort.isHideFilterLock(model)),hideFlg||(hideFlg=this.parentView.memoriaSort.isHideFilterRank(model)),hideFlg||(hideFlg=this.parentView.memoriaSort.isHideFilterCompose(classTxt)),this.parentView.mode){case"sell":model.selectFlg&&(hideFlg=!1);break;case"formationEquip":case"equip":this.parentView.equipedPiece&&this.parentView.equipedPiece.cid==this.model.cid&&(hideFlg=!1)}return hideFlg&&(classTxt+=" hide"),classTxt},events:function(){var evtObj={};return evtObj[common.cgti]=this.touchHandler,evtObj.touchstart="popupTimeStart",evtObj},initialize:function(options){this.listenTo(this.parentView,"removeView",this.removeView),this.listenTo(this.parentView,"afterFilter",this.viewUpdate),this.listenTo(this.parentView,"dispChange",this.changeDisp),this.listenTo(this.parentView,"unsetMultiSelect",this.unsetMultiSelect),this.listenTo(this.model,"change",this.viewUpdate);switch(this.parentView.mode){case"sell":this.listenTo(this.parentView,"saleUpdate",this.saleUpdate),this.listenTo(this.parentView,"selectAddArr",this.selectAddArr),this.listenTo(this.parentView,"selectReset",this.selectReset),this.listenTo(this.parentView,"selectCommons",this.selectCommons),this.listenTo(this.parentView,"salePrice",this.salePrice);break;case"equip":case"formationEquip":this.listenTo(this.parentView,"equipFirstSet",this.equipFirstSet),this.listenTo(common.storage.userPieceList,"change",this.equipAddClass),this.listenTo(this.parentView,"equipAddClass",this.equipAddClass)}},render:function(){return this.el.innerHTML=cnMemoriaWeb.defer(this.parentView.memoriaPartsTemplate({model:this.model.toJSON()})),this},saleUpdate:function(){if(_.findWhere(common.selectMemoria,{id:this.model.get("id")})){var removeModel=_.findWhere(common.storage.userPieceList.toJSON(),{id:this.model.get("id")});common.storage.userPieceList.remove(removeModel),common.doc.getElementById("info_memoriaCount").textContent=Number(common.doc.getElementById("info_memoriaCount").textContent)-1,this.remove()}},changeDisp:function(sortPrm){var dispPrm="";switch(sortPrm){case"hp":dispPrm="HP "+this.model.get("hp");break;case"atk":dispPrm="ATK "+this.model.get("attack");break;case"def":dispPrm="DEF "+this.model.get("defense");break;case"get":dispPrm=this.model.get("createdAt").substr(2,8)}this.el.getElementsByClassName("dispPrm")[0].textContent=dispPrm},viewUpdate:function(){var eventCheck=cardUtil.memoriaEventCheck(this.model.toJSON());switch(eventCheck&&this.model.set({eventEffect:eventCheck.eventEffect,eventDescription:eventCheck.eventDescription,silent:!0}),this.parentView.mode){case"equip":case"formationEquip":this.model.get("id")===this.parentView.selectPieceId?this.model.set({selectFlg:!0}):this.model.unset("selectFlg"),this.el.className=this.className(),this.equipAddClass();break;case"multipleProtect":default:this.el.className=this.className()}},equipAddClass:function(){if(this.parentView&&"formationEquip"===this.parentView.mode){var that=this,model=this.model.toJSON(),pView=this.parentView;if(pView.equipedPiece&&pView.equipedPiece.cid==this.model.cid&&common.addClass(this.el,"ownEquip"),2==pView.memoriaAbilityEquipNum&&"ABILITY"==model.piece.pieceType&&common.addClass(this.el,"cantEquip"),2==pView.memoriaSkillEquipNum&&"SKILL"==model.piece.pieceType&&common.addClass(this.el,"cantEquip"),"formationEquip"==this.parentView.mode){if(model.piece.attributeId&&"ALL"!==model.piece.attributeId&&model.piece.attributeId!==pView.equipInfo.charaAtt&&common.addClass(this.el,"cantEquip"),model.piece.charaList){var charaFlg=!1;_.each(model.piece.charaList,function(obj){obj.charaId==pView.equipInfo.charaId&&(charaFlg=!0)}),charaFlg||common.addClass(this.el,"cantEquip")}_.each(pView.hideMemoriaList,function(hideModel){hideModel.pieceId==model.pieceId&&hideModel.id!==model.id&&common.addClass(that.el,"hide")})}}},popupTimeStart:function(e){popupSet.cardDetailPopup(e,this.model.toJSON())},touchHandler:function(e){if(popupSet.popupTimerStop(e),!common.isScrolled()&&!common.detailPopup)switch(e.preventDefault(),cmd.startSe(1002),this.parentView.mode){case"sell":this.touchSellMode();break;case"formationEquip":this.touchEquipMode();break;case"compose":if(this.el.classList.contains("lvMax"))return;common.memoriaComposeTarget=this.model,location.href="#/MemoriaCompose/"+this.parentView.mode;break;case"limitbreak":if(this.el.classList.contains("lbMax"))return;if(!this.el.classList.contains("canLB"))return;common.memoriaComposeTarget=this.model,location.href="#/MemoriaCompose/"+this.parentView.mode;break;case"multipleProtect":this.multiSelect?(this.multiSelect=!1,common.removeClass(this.el,"selected")):(this.multiSelect=!0,common.addClass(this.el,"selected"));break;default:return void popupSet.instantPopup(e,this.model.toJSON())}},selectAddArr:function(){this.model.get("selectFlg")&&common.selectMemoria.push({id:this.model.get("id")})},selectReset:function(){this.model.get("selectFlg")&&(this.model.unset("selectFlg"),common.removeClass(this.el,"selected"))},hideReset:function(){this.model.get("hideFlg")&&this.model.unset("hideFlg")},touchSellMode:function(){if(!this.model.get("protect"))if(this.model.get("equipFlag")){var that=this,popModel=this.model.toJSON();popModel.popupType="typeC",popModel.exClass="sellCautionPop";new common.PopupClass(popModel,$("#formationEquipCautionPop").text(),function(){$(".sellCautionPop .decideBtn").on(common.cgti,function(e){$(".sellCautionPop .decideBtn").off();new common.PopupClass(popModel,$("#formationEquipCautionPop2").text(),function(){var prm={userPieceId:popModel.id},apiCallback=function(res){common.responseSetStorage(res),that.model.set({equipFlag:!1,equipDeck:[]}),common.g_popup_instance.remove()};$(".sellCautionPop .decideBtn").on(common.cgti,function(e){ajaxControl.ajaxPost(common.linkList.userPieceUnequip,prm,apiCallback)})})})})}else{var sellModels=this.parentView.sellModels;this.el.classList.contains("selected")?(this.model.unset("selectFlg"),sellModels.splice(_.findIndex(sellModels,{pieceId:this.model.toJSON().pieceId}),1),common.scrollRefresh()):(this.model.set({selectFlg:!0}),sellModels.push({pieceId:this.model.toJSON().pieceId,rank:this.model.toJSON().piece.rank}))}},salePrice:function(){!this.model.get("selectFlg")||this.model.get("protect")||this.model.get("equipFlag")||common.salePriceArr.push(this.parentView.memoriaUtil.priceCalc(this.model.get("piece").rank,this.model.get("lbCount")))},selectCommons:function(){var _model=this.model.toJSON();"RANK_1"===_model.piece.rank&&(_model.selectFlg||_model.protect||_model.equipFlag||(this.model.set({selectFlg:!0}),common.addClass(this.el,"selected"),this.parentView.sellModels.push({pieceId:this.model.toJSON().pieceId,rank:this.model.toJSON().piece.rank})))},touchEquipMode:function(){if(!this.el.classList.contains("cantEquip")){this.parentView.selectPieceId=this.model.toJSON().id,this.parentView.selectPiece&&this.parentView.selectPiece.unset("selectFlg"),this.parentView.selectPiece=this.model,this.model.set({selectFlg:!0});var setModel=this.parentView.selectPiece?this.parentView.selectPiece.toJSON():{};this.parentView.equipInfoView.model.clear({silent:!0}),this.parentView.equipInfoView.model.set(setModel)}},equipFirstSet:function(equiped){equiped===this.model.toJSON().id&&this.touchEquipMode()},unsetMultiSelect:function(){this.multiSelect=null},removeView:function(){popupSet.popupTimerStop(),this.model.get("selectFlg")&&this.model.unset("selectFlg"),this.off(),this.remove()}})});