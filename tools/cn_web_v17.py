"""V17 stage transforms for the inspected CN web bundle."""
import re
from pathlib import Path
from cn_web_v16 import stage as previous_stage

MODELS = """user gameUser userStatusList userCharaList userCardList userDoppelList
itemList userItemList giftList userGiftList userDailyChallengeList userTotalChallengeList
userLimitedChallengeList pieceList userPieceList userPieceSetList userDeckList userLive2dList
userQuestAdventureList titleList userTotalForces userTitleList userPatrolList userGachaKindList""".split()


def once(text, before, after):
    if text.count(before) != 1:
        raise ValueError("V17 web source changed near " + before[:60])
    return text.replace(before, after, 1)


def engine_patch(text):
    # MyPage has a dedicated game:70 reply. An earlier {} is taken as a reward serial.
    condition = r"if(reply.status===200&&/^\/magica\/api\/page\//.test(info.path)"
    text = once(text, condition,
                "/* MG17_HOME_CALLBACK */if(info.path.split('?')[0]!=='/magica/api/page/MyPage'&&" + condition[3:])
    # Wrap the synchronous offline transport once for both XHR and fetch.
    return once(text, 'function answer(info,method,body){', """function answer(info,method,body){
      var reply=mgAnswer17(info,method,body);
      if(typeof root.__mgTrace17==='function')root.__mgTrace17('api',method,info.path,reply.status,reply.body,body);
      return reply;
    }
    function mgAnswer17(info,method,body){""")


def stage(root):
    previous_stage(root)
    base = Path(root)/'www'/'magica'
    home = (base/'js/user/MyPage.js').read_text(encoding='utf8')
    keys = re.findall(r'id:"(\w+)"', home.split('needModelIdObj:')[1].split('fetch:function')[0])
    if keys != MODELS or 'getRewardPrm()' not in home:
        raise ValueError("Review V17 MyPage model list or reward callback")
    # Never treat a generic page-completion object as a reward serial.
    # Preserve the dedicated empty-string callback and all nonempty serials.
    page = base/'js/user/MyPage.js'
    reward = 'function(b,c){$("#commandDiv").off();""!==c?l.ajaxPost(a.linkList.rewardReceive'
    hook = """function(b,c){if(window.__mgTrace17)window.__mgTrace17('reward','LOCAL',
        '/magica/api/callback/'+(typeof c!=='string'?'ignored':(c?'serial':'empty')),0);
        if(typeof c!=='string')return;"""
    page.write_text(once(home,reward,hook+reward.split('{',1)[1]),encoding='utf8')
    engine = base/'engine.js'
    engine.write_text(engine_patch(engine.read_text(encoding='utf8')),encoding='utf8')
    ajax = base/'js/_common/ajaxControl.js'
    # Observe the exact request at the popup branch, without consuming the error.
    anchor = 'cnUnconfirmedResult(arguments[2],b,{title:"意外错误"'
    hook = """(window.__mgTrace17&&window.__mgTrace17('popup',req&&req.type,req&&req.url,b.status,b.responseJSON),"""
    text = once(ajax.read_text(encoding='utf8'), anchor,
                'cnUnconfirmedResult('+hook+'arguments[2]),b,{title:"意外错误"')
    ajax.write_text(text,encoding='utf8')
