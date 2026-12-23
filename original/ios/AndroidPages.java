// Build-only adapter. The transform classes are compiled from the pinned Android archive.
import java.nio.file.*;
import java.util.regex.*;
class AndroidPages {
 static String apply(String p,String s)throws Exception{
   if(CNOfflineTemplateCompat.feedbackRepairPath(p))s=CNOfflineTemplateCompat.feedbackRepairScript(p,s);
   if(p.equals("js/view/user/MyProfilePopup.js")||p.equals("js/_common/ajaxControl.js"))
     s=CNOfflineTemplateCompat.warmPageProjectionScript(CNOfflineTemplateCompat.profileLifecycleScript(p,s));
   if(CNOfflineTemplateCompat.lostRecordBranchPath(p))s=CNOfflineTemplateCompat.lostRecordBranch(p,s);
   if(CNOfflineTemplateCompat.manualModeTimePath(p))s=CNOfflineTemplateCompat.manualModeTimeScript(p,s);
   if(CNOfflineTemplateCompat.groupBattlePath(p))s=CNOfflineTemplateCompat.groupBattle(p,s);
   switch(p){
     case "js/view/memoria/UserMemoriaListPartsView.js":s=CNOfflineMemoriaImages.transform(p,s);break;
     case "js/collection/StoryCollection.js":s=AndroidArchive.order(s);break;
     case "js/view/system/AnnounceView.js":
     case "js/view/user/BannerView.js":s=CNOfflineEventBanners.resilientScript(p,s);break;
     case "js/user/MyPage.js":s=CNOfflineAmbientClock.home(CNOfflineTemplateCompat.myPageScript(s));break;
     case "js/patrol/PatrolTop.js":s=CNOfflineAmbientClock.patrol(s);break;
     case "js/formation/FormationQuest.js":s=CNOfflineTemplateCompat.formationQuestScript(s);break;
     case "js/formation/DeckFormationUtil.js":s=CNOfflineTemplateCompat.recoveryFormationScript(s);break;
     case "js/view/chara/CharaListView.js":s=CNOfflineTemplateCompat.tutorialCharaListScript(s);break;
     case "js/util/CardUtil.js":s=CNOfflineTemplateCompat.limitedMissionMemoriaScript(s);break;
     case "js/view/mission/MissionTopView.js":s=CNOfflineTemplateCompat.limitedMissionStatusScript(s);break;
     case "js/view/mission/MissionTopListView.js":s=CNOfflineTemplateCompat.limitedMissionJumpScript(s);break;
     case "js/view/quest/MainQuestView.js":s=CNOfflineTemplateCompat.mainQuestPage(s);break;
     case "js/view/quest/QuestListPartsView.js":s=CNOfflineTemplateCompat.materialQuestEntry(s);break;
     case "js/quest/scene0/Top.js":s=CNOfflineTemplateCompat.scene0TopScript(s);break;
     case "template/quest/scene0/QuestList.html":s=CNOfflineTemplateCompat.scene0QuestList(s);break;
     case "template/quest/SupportSelect.html":s=CNOfflineTemplateCompat.supportSelect(s);break;
     case "js/quest/SupportSelect.js":s=CNOfflineTemplateCompat.supportSelectScript(s);break;
     case "js/view/quest/QuestResultView.js":s=CNOfflineTemplateCompat.questResultScript(s);break;
     case "template/quest/QuestResult.html":s=CNOfflineTemplateCompat.questResultTemplate(s);break;
     case "js/event/training/EventTrainingTop.js":s=CNOfflineTemplateCompat.trainingQuestRouteScript(s);break;
     case "js/event/tower/EventTowerTop.js":s=CNOfflineTemplateCompat.towerTopScript(s);break;
     case "template/event/dailytower/EventDailyTowerTop.html":s=CNOfflineTemplateCompat.dailyTowerShopLink(s);break;
     case "js/regularEvent/accomplish/RegularEventAccomplishTop.js":s=CNOfflineTemplateCompat.museumPeriodHelpScript(s);break;
     case "js/_common/backboneCommon.js":s=CNOfflineTemplateCompat.shopInventoryScript(s);break;
   }
   if(CNOfflineLocalFriendUi.handles(p))s=CNOfflineLocalFriendUi.transform(p,s);
   if(CNOfflineCharaResultCompat.handles(p))s=CNOfflineCharaResultCompat.transform(p,s);
   if(CNOfflineRemainingDisplay.handles(p))s=CNOfflineRemainingDisplay.transform(p,s);
   return s;
 }
 public static void main(String[] args)throws Exception{
   Path root=Path.of(args[0]),out=Path.of(args[1]);
   try(var paths=Files.walk(root)){
     for(Path file:paths.filter(Files::isRegularFile).toList()){
       String p=root.relativize(file).toString().replace(java.io.File.separatorChar,'/');
       String s=Files.readString(file),next=apply(p,s);
       if(!next.equals(s)){
         System.out.println(p+" "+(next.length()-s.length()));
         Path dest=out.resolve(p);Files.createDirectories(dest.getParent());Files.writeString(dest,next);
       }
     }
   }
 }
}
class CNOfflineEffectiveView {
 static String hash(java.io.InputStream in)throws Exception{
   return java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(in.readAllBytes()));
 }
}
