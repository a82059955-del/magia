"""iOS adaptations of the bundled offline 1.8.5 reward views."""
def once(text,old,new):
    if text.count(old)!=1: raise ValueError(old)
    return text.replace(old,new)

def reward_views(read):
    parent='js/view/present/PresentListPageView.js'
    child='js/view/present/PresentListPartsView.js'
    page=once(read(parent),'this.presentCnt=c.presentCount;', 'this.inboxSnapshot=c.offlinePresentToken;this.presentCnt=c.presentCount;')
    page=once(page,'d.presentCnt=b.presentCount;', 'd.inboxSnapshot=b.offlinePresentToken;d.presentCnt=b.presentCount;')
    page=once(page,'d.presentCnt=0;', 'd.inboxSnapshot=null;d.presentCnt=0;')
    start=page.index('receivePresent:function(b){')
    end=page.index('removeHandler:function',start)
    page=page[:start]+'''receivePresent:function(b){
      b.preventDefault();
      if(a.isScrolled()||!this.presentCnt||this.receiving)return;
      if(!this.inboxSnapshot){this.presentListUpdate(1,false);return}
      this.receiving=true;
      this.receiveFunc({receiveType:"ALL",_offlinePresentToken:this.inboxSnapshot})
    },'''+page[end:]
    page=once(page,'d.inboxSnapshot=null;', 'd.receiving=false;d.inboxSnapshot=null;')
    page=once(page,'d.inboxSnapshot=b.offlinePresentToken;', 'd.receiving=false;d.inboxSnapshot=b.offlinePresentToken;')
    part=once(read(child),'if(!a.isScrolled()){a.androidKeyStop=!0;', 'if(!a.isScrolled()&&!this.parentView.receiving){this.parentView.receiving=true;a.androidKeyStop=!0;')
    # The iOS client lacks SCENE_PUSH_PRESENT. Use the original browser
    # completion path after the game confirms the grant.
    return {name:once(src,'b.gachaAnimation&&!window.isBrowser?', 'b.gachaAnimation&&!window.isBrowser&&!window.iosGame?')
            for name,src in [(parent,page),(child,part)]}
