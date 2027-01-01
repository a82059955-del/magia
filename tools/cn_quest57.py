# SPDX-License-Identifier: GPL-3.0-only
"""Reduce synchronous WK work on the path between CN quest pages and Qb."""

# A single response can contain 10,000 battles. Keep the original first-match,
# clear/set, add and notification behavior. Never keep an index across batches.
_INDEX = r"""
function questLookup57(collection, field) {
 var index=new Map();
 for(var model of collection.models){
   var key=model.get(field);
   if(!index.has(key))index.set(key,model);
 }
 return index;
}
a.responseSetStorage=function(b){
 var indexes57=Object.create(null);
 function find57(name,query){
   var list=a.storage[name],field=name==='userQuestBattleList'?'questBattleId':
     name==='userSectionList'?'sectionId':name==='userChapterList'?'chapterId':null;
   if(!field||!query||!Number.isSafeInteger(query[field])||Object.keys(query).length!==1||
      b[name].length<32||!Array.isArray(list.models))return list.findWhere(query);
   var key=query[field],cached=indexes57[name];
   if(!cached||cached.list!==list||cached.models!==list.models||cached.length>list.models.length)
     cached=indexes57[name]={list:list,models:list.models,length:list.models.length,rows:questLookup57(list,field)};
   // The original branch appends missing models. Index them before the
   // next lookup, retaining the first entry if incoming IDs repeat.
   while(cached.length<list.models.length){
     var extra=list.models[cached.length++],id=extra.get(field);
     if(!cached.rows.has(id))cached.rows.set(id,extra);
   }
   var item=cached.rows.get(key);
   if(!item||item.get(field)===key&&item.collection===list)return item;
   return list.findWhere(query);
 }
"""

# Warm pages refresh the full progress lists even with value="". Preserve the
# old translated fallback if the service returns only a delta. E() replaces the
# property via its setter without translating yesterday's entire roster.
_WARM = r"""
function cached57(out,key,rows,page){
 if(!window.XMLHttpRequest.mgObjects40||!Array.isArray(rows)||
    !/^(?:MainQuest|QuestBattleSelect)$/.test(page)||
    !/^(?:userChapterList|userSectionList|userQuestBattleList)$/.test(key)){
   out[key]=H(rows,page);
   return;
 }
 function assign(value){
   Object.defineProperty(out,key,{value:value,enumerable:true,writable:true,configurable:true});
   return value;
 }
 Object.defineProperty(out,key,{configurable:true,enumerable:true,
   get:function(){return assign(H(rows,page))},set:assign});
}
"""

# The live profile bridge is private to setupGame. Any bank, head or selection
# write invalidates this small metadata snapshot, including a failed save. Do
# not cache time-dependent event checks, empty results or a view model.
_CHECK = r"""
 let paid57=null
 function checkPreparation(){
   const tick=performance.now()
   if(!blocked&&paid57&&paid57.generation===writes57&&tick-paid57.time<1000)
     return {...paid57.row}
   paid57=null
   const row=recovery('check',{}).pendingBattle
   if(ordinaryPaid(row)&&!row.page50&&!row.eventKind50){
     paid57={generation:writes57,time:tick,row:{...row}}
   }
   return row
 }
"""

# Only frozen master definitions from the compact catalog are eligible.
# The working objects, inventory and progress are always fresh. Cache just
# translated scalar edits and never keep a second set of battle definitions.
_TRANSLATE = r"""
    var questSources57=null, questEdits57=new WeakMap();
    function edits57(raw,shown,path,out){
        if(raw===shown)return true;
        if(typeof raw==='string'&&typeof shown==='string'){
            out.push([path,shown]);return true;
        }
        if(!raw||!shown||typeof raw!=='object'||typeof shown!=='object'||!Object.isFrozen(raw))return false;
        var keys=Object.keys(raw);
        if(keys.length!==Object.keys(shown).length)return false;
        for(var key of keys){
            if(raw[key]!==shown[key]&&!edits57(raw[key],shown[key],path.concat(key),out))return false;
        }
        return true;
    }
    function tr(o,p){
        var raw=p==='questBattle'&&questSources57&&questSources57.get(o);
        if(!raw)return translate57(o,p);
        var changes=questEdits57.get(raw);
        if(!changes){
            translate57(o,p);
            changes=[];
            if(edits57(raw,o,[],changes))questEdits57.set(raw,changes);
            return;
        }
        for(var item of changes){
            var path=item[0],at=o;
            for(var i=0;i<path.length-1;i++)at=at[path[i]];
            at[path[path.length-1]]=item[1];
        }
    }
    function translate57(o,p){
"""

_DISPLAY = r"""
    var questPages57=/^\/magica\/api\/page\/(?:MainQuest|MainQuestSingleRaid|MainQuestBranch|SubQuest|CharaQuest|QuestBattleSelect|QuestBackground|SupportSelect|DeckFormation|QuestResult|EventQuest)(?:[?]|$)/;
    function displayQuest57(body){
      var shown=pageObject40(body),raw=body.userQuestBattleList;
      var sources=new WeakMap();
      if(Array.isArray(raw)){
        for(var i=0;i<raw.length;i++){
          var master=raw[i]&&raw[i].questBattle;
          if(master&&typeof master==='object'&&Object.isFrozen(master))
            sources.set(shown.userQuestBattleList[i].questBattle,master);
        }
      }
      return root.mgTranslatePage40(shown,null,false,sources);
    }
"""

_COMPLETE = r"""
          var watch57=info.kind==='api'&&questPages57.test(info.path)&&typeof root.__mgStory18==='function';
          var start57=watch57&&performance.now();
          var response=answer(info,method,body);status=response.status;
          var answer57=watch57&&performance.now();
          result=displayBody485(info,response.body,type==='json');
          if(type!=='json')text=JSON.stringify(result);
          if(watch57){
            var end57=performance.now(),name57=info.path.split('?')[0].split('/').pop();
            if(answer57-start57>=100)root.__mgStory18('loaded','271_ms57_data_'+name57,Math.round(answer57-start57));
            if(end57-answer57>=100)root.__mgStory18('loaded','271_ms57_view_'+name57,Math.round(end57-answer57));
          }
"""


def stage_quest57(web):
    def patch(name, *replacements):
        p = web / name
        code = p.read_text(encoding='utf8')
        for old, new in replacements:
            if code.count(old) != 1:
                raise ValueError('V57 quest patch anchor mismatch in '+name+' '+old[:65])
            code = code.replace(old, new)
        p.write_text(code, encoding='utf8')

    # Completed story-only rows are marked "comp", yet have no mission
    # reward. The CN stylesheet hides .treasure on these rows, but WebKit
    # still requests the hidden image with an empty filename. Omit only
    # that element, retaining the story's completed state and tap target.
    patch('template/quest/QuestBattleSelect.html',
          ('<span class="treasure">',
           r"""<%="<% if(model.questBattle.questBattleType !== 'NONE'){ %\>"%>
		<span class="treasure">"""),
          ('<span class="touchObj"></span>',
           r"""<%="<% } %\>"%>
		<span class="touchObj"></span>"""))
    patch('js/_common/backboneCommon.js',
          ('a.responseSetStorage=function(b){', _INDEX),
          ('d=a.storage[c].findWhere(f);', 'd=find57(c,f);'))
    patch('js/_common/ajaxControl.js',
          ('function H(a,b){', _WARM+'function H(a,b){'),
          ('p[a[h].id]=H(c.storage[a[h].id].toJSON(),c.location);',
           'cached57(p,a[h].id,c.storage[a[h].id].toJSON(),c.location);'),
          ('mgObjects40&&/^(MyPage|CollectionTop|',
           'mgObjects40&&/^(MainQuest|MainQuestSingleRaid|MainQuestBranch|SubQuest|CharaQuest|'
           'QuestBattleSelect|QuestBackground|SupportSelect|DeckFormation|QuestResult|EventQuest|MyPage|CollectionTop|'))
    patch('js/libs/jquery-3.7.1.min.js',
          ('    function tr(o,p){', _TRANSLATE),
          ('window.mgTranslatePage40=function(body,key,fast){',
           'window.mgTranslatePage40=function(body,key,fast,sources57){\n'
           '      var previous57=questSources57;questSources57=sources57;'),
          ('finally{homeLookupFast=previous;page40=oldPage}',
           'finally{homeLookupFast=previous;page40=oldPage;questSources57=previous57}'))
    patch('engine.js',
          ("var response=answer(info,method,body);status=response.status;result=displayBody485(info,response.body,type==='json');if(type!=='json')text=JSON.stringify(result);", _COMPLETE),
          ('    function displayBody485(info,body,asObject){',
           _DISPLAY+'    function displayBody485(info,body,asObject){'),
          ('      return (function eventProjection(path, raw, shown) {',
           "      if(asObject&&body.resultCode==='success'&&questPages57.test(info.path))return displayQuest57(body);\n"
           '      return (function eventProjection(path, raw, shown) {'),
          # load() already returns a fresh tree on each read. Read-only quest
          # pages can project it in place, like the existing collection pages.
          ('if(!disposable39&&!loginEntrySaved)saved.profile=copyPiece(saved.profile);',
           r"""var disposable57=method==='GET'&&/^\/magica\/api\/page\/(MainQuest|SubQuest|CharaQuest|QuestBattleSelect|QuestBackground|EventQuest)$/.test(path);
        // Paid restart writes through commitPaidRestart's independent, verified
        // store.load(). These disposable projections never enter that write.
        if(method==='POST'&&options.compact57&&options.compact57()&&path==='/magica/api/quest/native/recovery/restart')disposable57=true;
        if(!disposable39&&!disposable57&&!loginEntrySaved)saved.profile=copyPiece(saved.profile);"""),
          # The WK bridge uses plain string chunks. Compare the actual read
          # against the just-published JSON before considering the costly
          # compatibility path. Always retain the part read and head CAS.
          ('if(!boundedPart || readBack!==publishedPart) {',
           """var plain57=bridge.memo39&&typeof one.data==='string'&&!('toJSON' in one);
        if((!boundedPart&&!plain57) || readBack!==publishedPart) {"""),
          (' const open=(map,live=false)=>{', ' let writes57=0\n const open=(map,live=false)=>{'),
          ('if(memo39)memo39.entry=null', 'if(memo39){memo39.entry=null;writes57++}'),
          (" const checkPreparation=()=>recovery('check',{}).pendingBattle", _CHECK),
          # Only the private, already committed paid restart needs the original
          # start row and parameters. Public recovery still returns a full page.
          (' const session=S.create({store,catalogs:{progress:catalog},now:()=>Date.now()})',
           ' let compact57=false\n const session=S.create({store,catalogs:{progress:catalog},now:()=>Date.now(),compact57:()=>compact57})'),
          ("     const start=recovery('restart',{userQuestBattleResultId:id,recoveryEpoch:epoch})",
           """     let start
     compact57=true
     try{start=recovery('restart',{userQuestBattleResultId:id,recoveryEpoch:epoch})}
     finally{compact57=false}"""),
          ('      var restart=page(saved.profile.state,catalog,{value:[',
           """      var restart=committedRestart&&!prepared&&options.compact57&&options.compact57()?
        ok({resultCode:'success'}):page(saved.profile.state,catalog,{value:["""))
