// In the original quest command adapter. Validate every part before QuestStoryOnly
// admits a side story, since the Android side-story path spends its ticket first.
 async function storyReady(model,run){
   const ids=model?.questBattleModel?.sceneZeroStoryIds
   if(!ids)return run()
   const valid=()=>page()==='QuestStoryOnly'&&window.require('backboneCommon').questStoryOnlyModel===model
   let current=''
   try{
     const cache=new Map()
     for(const id of ids.split(',')){
       current=id
       if(!valid())return
       const data=await scenario(id,cache)
       if(!Array.isArray(data?.group_1)||!data.group_1.length)throw Error('empty')
     }
   }catch{
     if(!valid())return
     const app=window.require('backboneCommon')
     app.androidKeyStop=false
     window.iosGame.notice('缺少 Scene 0 剧情 '+current+'，未提交本次入场请求')
     location.href='#/Scene0Top'
     return
   }
   if(valid())run()
 }
 async function continueScene(row,close){
   const id=row.userQuestBattleResultId
   await window.iosGame.flush()
   if(page()!=='MyPage')throw Error('请返回主页')
   const a=window.require('backboneCommon')
   if(!a.storage?.userSectionList)throw Error('主页正在载入，请稍后重试')
   const reply=window.iosGame.resumeScene(id,row.questBattleId,row.preparationOnly)
   const q=reply.userQuestBattleResultList[0].questBattle
   a.responseSetStorage(reply)
   const section=a.storage.userSectionList.findWhere({sectionId:q.sectionId})
   if(!section)throw Error('章节数据尚未载入')
   a.questStoryOnlyModel={sectionModel:section.toJSON(),questBattleModel:q}
   close()
   location.href='#/QuestStoryOnly'
 }
