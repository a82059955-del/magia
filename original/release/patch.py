"""12-25 网页补丁：在 MagiaWeb46（Build 46 网页）基础上还原 Build 48 内容。

原先是 build_battle_flow.py 在 Build 47 IPA 上单独执行，容易漏跑；
现在折叠进 release/build.py 的组装流程，一次打包全部生效。

锚点与替换内容逐字取自 build_battle_flow.py（其内容此前已按安卓离线版核对），
另补 talk/voice.js 的 Bug 3 钩子（此前该步遗漏）。
"""
from pathlib import Path

HERE = Path(__file__).resolve().parent
IOS = HERE.parent / 'ios'
COMBAT = HERE.parent.parent / 'experiments' / 'magia-native' / 'combat' / 'combat.js'


def once(s, old, new):
    if s.count(old) != 1:
        raise ValueError('anchor not unique: ' + old[:60])
    return s.replace(old, new)


def bind_engine(s):
    # 1) battle_input + quest_runtime（bind_quest_runtime.cjs 等价；必须逐文件截断，拼起来再截会把 runtime 整段切掉）
    source = "\n".join(
        (IOS / f).read_text(encoding='utf-8').split('\nif (typeof module')[0]
        for f in ('battle_input.js', 'quest_runtime.js'))
    s = once(s, 'async function setupGame(P,S,catalog){',
             'async function setupGame(P,S,catalog,acceptBattleRuntime){\n' + source)
    s = once(s, ' window.iosGame={\n   support,', '''
 if (acceptBattleRuntime) acceptBattleRuntime(createQuestRuntime({
   session, store, flush, blocked:()=>blocked, checkPreparation,
   canCancelPreparation, ordinaryPaid, abandonPaid
 }))
 window.iosGame={
   support,''')
    # 2) combat.js + quest_runner + battle_ui（bind_battle_flow.cjs 等价；锚点为 runtime 注入后的签名）
    combat = COMBAT.read_text(encoding='utf-8')
    cut = combat.index('module.exports')
    combat = combat[:cut]
    inject = ('(function(){\n' + combat
              + '\nwindow.resolveNativeBattle=resolveNativeBattle;\nwindow.mgCombat={resolveNativeBattle};\n})();\n')
    runner = (IOS / 'quest_runner.js').read_text(encoding='utf-8').split('if (typeof module')[0]
    ui = (IOS / 'battle_ui.js').read_text(encoding='utf-8').split('if (typeof module')[0]
    s = once(s, 'async function setupGame(P,S,catalog,acceptBattleRuntime){',
             'async function setupGame(P,S,catalog,acceptBattleRuntime){\n' + inject + runner + ui + '\n')
    # 3) setupGame 的调用点接受 runtime（定义签名已改，调用点仍是 P,S,catalog）
    s = once(s, 'setupGame(P,S,catalog)', 'setupGame(P,S,catalog,function(runtime){window.mgQuestRuntime=runtime})')
    # 4) 页面响应后补发 nativeCallback（CN 原生在页面数据就绪时回调它；精神强化等
    #    页面 init 挂在 #commandDiv 的 nativeCallback 事件上，没这个信号就停在转场）
    s = once(s, '''          var reply=options.session.dispatch(method,info.path,body);
          if(reply.status===200&&typeof reply.body.offlinePatrolGeneration==='number')patrolGeneration=reply.body.offlinePatrolGeneration;
          return reply;''',
             '''          var reply=options.session.dispatch(method,info.path,body);
          if(reply.status===200&&typeof reply.body.offlinePatrolGeneration==='number')patrolGeneration=reply.body.offlinePatrolGeneration;
          if(reply.status===200&&/^\\/magica\\/api\\/page\\//.test(info.path)&&typeof root.nativeCallback==='function')setTimeout(function(){try{root.nativeCallback({});}catch(e){}},0);
          return reply;''')
    return s


def patch_quest101(s):
    # 出击停点 → 战斗流程（built 块的 present 内：paid 之后、面板之前插入 open 分支）
    s = once(s, '''   const paid=match&&window.iosGame.ordinaryPaid?.(row)
   active=true''',
             ''' const paid=match&&window.iosGame.ordinaryPaid?.(row)
 if(!issue&&row&&!row.scene0StoryOnly&&window.mgQuestRuntime&&window.mgQuestRunner&&typeof window.resolveNativeBattle==='function'){
   active=true
   const busy=document.createElement('div')
   busy.style.cssText='position:fixed;inset:0;width:100%;height:100%;display:grid;place-items:center;background:#190d236e;pointer-events:auto;z-index:2147483647'
   busy.innerHTML='<p style="position:static;width:auto;height:auto;color:#fffcf6;font:17px/1.6 system-ui;margin:0">关卡 '+row.questBattleId+' · 战斗进行中</p>'
   document.body.append(busy)
   window.mgQuestRuntime.open(row,window.mgQuestRunner()).then(()=>{
     busy.remove();active=false
     return leave(request?.retireUrl==='/magica/index.html#/MainQuest'?'MainQuest':'MyPage')
   }).catch(err=>{
     busy.remove();active=false
     showBlocked('战斗未完成，已保留存档。'+String(err&&err.message||''))
   })
   return
 }
 active=true''')
    # showBlocked 辅助（present 之后；锚点带 command 的首行以排除其他模块的同名函数）
    s = once(s, ''' function command(c){
   if(c==='game:321,saveDataCallback'){''',
             ''' function showBlocked(message){
   const panel=document.createElement('section')
   panel.id='questPreparation'
   panel.style.cssText='position:fixed;inset:0;width:100%;height:100%;display:grid;place-items:center;background:#190d236e;pointer-events:auto;z-index:2147483647'
   panel.innerHTML='<div role="dialog" aria-modal="true" style="position:relative;width:min(80vw,520px);height:auto;max-height:85vh;overflow:auto;background:#fffcf6;padding:24px;border-radius:18px;text-align:center"><p style="position:static;width:auto;height:auto;white-space:pre-line;color:#482f44;font:17px/1.6 system-ui;margin:0 0 18px"></p></div>'
   const box=panel.firstChild,msg=box.firstChild
   msg.textContent=message
   const b=document.createElement('button')
   b.style.cssText='position:static;display:inline-block;width:auto;height:auto;pointer-events:auto;touch-action:manipulation;background:#a83c66;color:white;border-radius:22px;padding:11px 20px;font:16px system-ui;margin:5px'
   b.textContent='返回主页'
   b.onclick=async e=>{e.stopPropagation();await leave('MyPage')}
   box.append(b)
   for(const name of ['touchstart','touchmove','touchend','click'])panel.addEventListener(name,e=>e.stopPropagation())
   document.body.append(panel)
 }
 function command(c){
   if(c==='game:321,saveDataCallback'){''')
    return s


def patch_home(s):
    # Bug 1/2 修复（home 代码内联在 entry.js）：空模型守卫 + 切换不闪立绘
    s = once(s, 'const first=cid=>{const list=data.get(cid).models;return (list.find(m=>m[2])||list[0])[0]}',
             "const first=cid=>{const list=data.get(cid)?.models||[];const m=list.find(x=>x[2])||list[0];return m?m[0]:''}")
    s = once(s, 'const available=cid=>data.get(cid)?.models.filter(m=>m[2]||expanded).map(m=>m[0])||[]',
             'const available=cid=>data.get(cid)?.models?.filter(m=>m[2]||expanded).map(m=>m[0])||[]')
    s = once(s, '''   if(host!==target){host=target;tap=0}
   pending=null;host.dataset.pending='yes'
   mgTalk.stop();active=id;host.dataset.outfit=id
   mgTalk.attach({actor:()=>actor?.outfit===active?actor:null,host:()=>host,id:()=>active,layout:resize})
   engine?.view.remove()
   engine?.stop()
   portrait()''',
             '''   if(host!==target){host=target;tap=0;engine?.view.remove()}
   pending=null;host.dataset.pending='yes'
   mgTalk.stop();active=id;host.dataset.outfit=id
   mgTalk.attach({actor:()=>actor?.outfit===active?actor:null,host:()=>host,id:()=>active,layout:resize})
   // 切换期间保留旧视图（引擎停止即可），失败才切立绘（见 catch）；成功切换不闪立绘
   engine?.stop()''')
    # 背景设置等页面返回主页时重建看板（MutationObserver 不再断开；宿主消失置空，
    # 回到 #/MyPage 且 live2dArea 重新出现时恢复挂载）
    s = once(s, '''       new MutationObserver(()=>{
         if(host&&!host.isConnected){
           ++seq;pending=null;observer?.disconnect()
           host=null;wanted='';engine.stop();mgTalk.stop()
           removePartner()
         }
       }).observe(document.body,{childList:true,subtree:true})''',
             '''       new MutationObserver(()=>{
         if(host&&!host.isConnected){
           ++seq;pending=null
           host=null;wanted='';engine.stop();mgTalk.stop()
           removePartner()
         }else if(!host&&gameModel&&!document.getElementById('magiaStory')&&location.hash.split('?')[0]==='#/MyPage'&&document.querySelector('#MyPage .live2dArea')){
           // 从背景设置等页面返回主页：重建看板场景（与安卓/国服页面返回时重建一致）
           restore()
         }
       }).observe(document.body,{childList:true,subtree:true})''')
    # 主页背景需要包 ④：未安装时提示下载，而不是静默不切换
    s = once(s, ''' function change({filename,filedir}){
   const id=++serial,valid=()=>id===serial
   if(active){URL.revokeObjectURL(active);active=null}
   if(typeof filename!=='string'||!/^resource\\/image_native\\/bg\\/(web|story|quest_top)\\/$/.test(filedir)||!/^[-\\w]+\\.(png|jpg|ExportJson)$/.test(filename))return false
   if(['web_black.jpg','web_0002.jpg'].includes(filename))return false''',
             ''' function change({filename,filedir}){
   const id=++serial,valid=()=>id===serial
   if(active){URL.revokeObjectURL(active);active=null}
   if(typeof filename!=='string'||!/^resource\\/image_native\\/bg\\/(web|story|quest_top)\\/$/.test(filedir)||!/^[-\\w]+\\.(png|jpg|ExportJson)$/.test(filename))return false
   if(['web_black.jpg','web_0002.jpg'].includes(filename))return false
   ready('4').then(ok=>{if(!ok&&id===serial)window.iosGame?.notice('主页背景需要资源包 ④（cn_base_04），请先到资源管理下载')})''')
    return s


def patch_collection(s):
    # 包 2（图鉴图片）补入目录与 keys——构建链的 battle106 步骤曾漏掉（UI 只显示 7 个包）
    if "catalog['2']" not in s:
        s = once(s, "catalog['6']=['⑥ 战斗模型'",
                 "catalog['2']=['图鉴图片','cn_base_02.zip',957669887,'可选补充包 · 按文件路径查找图鉴原图，未匹配时保留缺图提示。']\n"
                 "catalog['6']=['⑥ 战斗模型'")
        s = once(s, "const keys=['5','4','11','12','13','6','9']", "const keys=['5','4','11','12','13','2','6','9']")
    return s


def patch_consent(s):
    # 使用条款确认只弹一次：接受后本地记录（magia_consent），下次直接放行
    s = once(s, 'init:function(a){this.pageJson=a.pageJson;this.endCallback=a.endCallback;return d}',
             'init:function(a){this.pageJson=a.pageJson;this.endCallback=a.endCallback;'
             'if(localStorage.getItem("magia_consent")==="ok"){setTimeout(function(){a.endCallback()},0);return d}return d}')
    s = once(s, 'h.remove(),b.endCallback())',
             'localStorage.setItem("magia_consent","ok"),h.remove(),b.endCallback())')
    return s


def patch_music(data):
    # 用仓库新版本替换（含 BGM 原生 HCA 通路 + 声音包下载入口），保留构建时注入的 tracks
    old = data.decode()
    i = old.find('const tracks=')
    if i < 0:
        raise ValueError('player tracks layout changed')
    depth = 0
    k = i + len('const tracks=')
    started = False
    while k < len(old):
        if old[k] == '{':
            depth += 1
            started = True
        elif old[k] == '}':
            depth -= 1
            if started and depth == 0:
                break
        k += 1
    tracks = old[i + len('const tracks='):k + 1]
    new = (HERE.parent / 'music' / 'player.js').read_text(encoding='utf-8').replace('/*TRACKS*/{}', tracks)
    return new.encode()


def patch_voice(s):
    # Bug 3（声音包缺失引导）：原生语音 notInstalled 时挂起游戏内下载入口
    # （player.js 提供 window.mgOfferVoicePack；与安卓离线版一致，缺包提示并引导下载）
    s = once(s, '''    nativePending=false;state=outcome;last={id,state,volume:level}
    notify()''',
             '''    nativePending=false;state=outcome;last={id,state,volume:level}
    if(outcome==='notInstalled')window.mgOfferVoicePack?.()
    notify()''')
    return s
