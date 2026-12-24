"""Build 48 from the verified Build 47 IPA: 接入战斗流程（combat.js 自动战斗 → 结算合同）。

改动：
- engine.js：注入 battle_input + quest_runtime（bind_quest_runtime 的 Python 等价）、
  combat.js 的 resolveNativeBattle + quest_runner（bind_battle_flow 的 Python 等价）、
  setupGame 调用接受 runtime → window.mgQuestRuntime。
- entry.js：quest101 的出击停点改为 createQuestRuntime.open 全流程（未接线保留面板兜底）。
- Info.plist/launcher.html 版本号 46 → 47。
"""
from pathlib import Path
import zipfile, subprocess, sys, tempfile, plistlib, shutil
ROOT = 'Payload/Magia.app/'
WEB = ROOT + 'www/magica/'
HERE = Path(__file__).resolve().parent

def once(s, old, new):
    if s.count(old) != 1: raise ValueError('anchor not unique: ' + old[:60])
    return s.replace(old, new)

def bindEngine(s):
    # 1) battle_input + quest_runtime（bind_quest_runtime.cjs 等价；必须逐文件截断，拼起来再截会把 runtime 整段切掉）
    source = "\n".join(
        HERE.joinpath(f).read_text(encoding='utf-8').split('\nif (typeof module')[0]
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
    # 2) combat.js + quest_runner（bind_battle_flow.cjs 等价；锚点为 runtime 注入后的签名）
    combat = HERE.joinpath('..', '..', 'experiments', 'magia-native', 'combat', 'combat.js').read_text(encoding='utf-8')
    cut = combat.index('module.exports')
    combat = combat[:cut]
    inject = ('(function(){\n' + combat
              + '\nwindow.resolveNativeBattle=resolveNativeBattle;\nwindow.mgCombat={resolveNativeBattle};\n})();\n')
    runner = HERE.joinpath('quest_runner.js').read_text(encoding='utf-8').split('if (typeof module')[0]
    ui = HERE.joinpath('battle_ui.js').read_text(encoding='utf-8').split('if (typeof module')[0]
    s = once(s, 'async function setupGame(P,S,catalog,acceptBattleRuntime){',
             'async function setupGame(P,S,catalog,acceptBattleRuntime){\n' + inject + runner + ui + '\n')
    # 3) setupGame 的调用点接受 runtime（定义签名已改，调用点仍是 P,S,catalog）
    s = once(s, 'setupGame(P,S,catalog)', 'setupGame(P,S,catalog,function(runtime){window.mgQuestRuntime=runtime})')
    return s

def patchQuest101(s):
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

def patchCollection(s):
    # 包 2（图鉴图片）补入目录与 keys——构建链的 battle106 步骤曾漏掉（UI 只显示 7 个包）
    if "catalog['2']" not in s:
        s = once(s, "catalog['6']=['⑥ 战斗模型'",
                 "catalog['2']=['图鉴图片','cn_base_02.zip',957669887,'可选补充包 · 按文件路径查找图鉴原图，未匹配时保留缺图提示。']\n"
                 "catalog['6']=['⑥ 战斗模型'")
        s = once(s, "const keys=['5','4','11','12','13','6','9']", "const keys=['5','4','11','12','13','2','6','9']")
    return s

def patchConsent(s):
    # 使用条款确认只弹一次：接受后本地记录（magia_consent），下次直接放行
    s = once(s, 'init:function(a){this.pageJson=a.pageJson;this.endCallback=a.endCallback;return d}',
             'init:function(a){this.pageJson=a.pageJson;this.endCallback=a.endCallback;'
             'if(localStorage.getItem("magia_consent")==="ok"){setTimeout(function(){a.endCallback()},0);return d}return d}')
    s = once(s, 'h.remove(),b.endCallback())',
             'localStorage.setItem("magia_consent","ok"),h.remove(),b.endCallback())')
    return s

def patchHome(s):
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
    return s

def patchMusic(base):
    # 用仓库新版本替换（含 BGM 原生 HCA 通路 + 声音包下载入口），保留构建时注入的 tracks
    old = base.read(WEB + 'music/player.js').decode()
    i = old.find('const tracks=')
    if i < 0: raise ValueError('player tracks layout changed')
    depth = 0; k = i + len('const tracks=')
    started = False
    while k < len(old):
        if old[k] == '{': depth += 1; started = True
        elif old[k] == '}':
            depth -= 1
            if started and depth == 0: break
        k += 1
    tracks = old[i + len('const tracks='):k + 1]
    new = HERE.joinpath('..', 'music', 'player.js').read_text(encoding='utf-8').replace('/*TRACKS*/{}', tracks)
    return new.encode()

def build(base, out):
    if out == base: raise ValueError('input collision')
    d = Path(out).with_name('build47-stage')
    d.mkdir(exist_ok=True)
    try:
        with zipfile.ZipFile(base) as z:
            tmp = d
            meta = plistlib.loads(z.read(ROOT + 'Info.plist'))
            assert meta['CFBundleVersion'] == '47', meta.get('CFBundleVersion')
            meta.update(CFBundleVersion='48', CFBundleShortVersionString='0.9.18')
            patch = {ROOT + 'Info.plist': plistlib.dumps(meta)}
            engine = bindEngine(z.read(WEB + 'engine.js').decode())
            entry = patchQuest101(z.read(WEB + 'entry.js').decode())
            entry = patchHome(entry)
            collection = patchCollection(z.read(WEB + 'collection.js').decode())
            consent = patchConsent(z.read(WEB + 'js/etc/ConsentRules.js').decode())
            launcher = once(z.read(WEB + 'launcher.html').decode(), '0.9.17 · 47', '0.9.18 · 48 Battle')
            for name, data in [(WEB + 'engine.js', engine), (WEB + 'entry.js', entry), (WEB + 'collection.js', collection), (WEB + 'js/etc/ConsentRules.js', consent), (WEB + 'launcher.html', launcher)]:
                patch[name] = data.encode()
            patch[WEB + 'music/player.js'] = patchMusic(z)
            stage = tmp / 'stage'
            for n, data in patch.items():
                if n.endswith('.js'):
                    r = subprocess.run(['node', '--check'], input=data, capture_output=True)
                    if r.returncode: raise ValueError((n, r.stderr[-460:]))
                dest = stage / n
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(data)
            shutil.copyfile(base, out)
            # 纯 Python 重写（无外部 zip）：保留未改条目的原始字节与元数据
            with zipfile.ZipFile(base) as src, zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as dst:
                for item in src.infolist():
                    dst.writestr(item, patch[item.filename] if item.filename in patch else src.read(item.filename))
        with zipfile.ZipFile(out) as a:
            assert a.testzip() is None and len(a.namelist()) == len(zipfile.ZipFile(base).namelist())
            assert all(a.read(n) == data for n, data in patch.items())
            assert all(a.getinfo(n).CRC == zipfile.ZipFile(base).getinfo(n).CRC for n in zipfile.ZipFile(base).namelist() if n not in patch)
            print('Verified', out.stat().st_size)
    finally:
        shutil.rmtree(d, ignore_errors=True)

if __name__ == '__main__':
    build(*(Path(x).resolve() for x in sys.argv[1:]))
