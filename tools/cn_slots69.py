# SPDX-License-Identifier: GPL-3.0-only
"""Use the active iOS slot for game saves, manual backups and support choices."""
from pathlib import Path


def stage_slots69(web):
    root = Path(web)
    path = (root if (root / "engine.js").exists() else root / "www/magica") / "engine.js"
    source = path.read_text(encoding="utf8")
    def replace_once(anchor, replacement):
        nonlocal source
        if source.count(anchor) != 1:
            raise ValueError("Unexpected V69 save path: " + anchor.splitlines()[0])
        source = source.replace(anchor, replacement)

    # Web48 still links to ?profiles. Let launchSlots33 present the same
    # native manager even on warm launches, without opening a second store.
    if "async function profileStore(" in source:
        replace_once(" if(location.search==='?profiles')return manageProfiles(await profileStore(P,catalog,await connectStorage()))\n", "")
        replace_once("""const profiles=await profileStore(P,catalog,await connectStorage())
 const io=profiles.gameIO""", """const io=window.__mgIO33||(await profileStore(P,catalog,await connectStorage())).gameIO""")

    # The in-game save menu also needs the slot manager's battle checks and
    # reversible restore. Keep the old path for standalone setupGame hosts.
    replace_once("""   async backup(){
     await flush()""", """   async backup(){
     await flush()
     if(blocked)throw Error('正在恢复存档')
     if(io.manage69){
       await io.manage69('backup')
       notice('已保存一份手动备份')
       return
     }""")
    replace_once("""   async restore(){
     const raw=await io('read','backup')""", """   async restore(){
     if(io.manage69){
       await flush()
       if(blocked||staged60||writing60)throw Error('存档正在读写，请稍后重试')
       blocked=true
       try{
         await io.manage69('restoreBackup')
         location.replace('/magica/index.html?restored='+Date.now()+'#/MyPage')
       }catch(e){blocked=false;throw e}
       return
     }
     const raw=await io('read','backup')""")
    read = "const support=supportMode()"
    write = """document.cookie='mgSupport_progress='+mode+'; Path=/magica/; Max-Age=31536000; SameSite=Strict'
     if(supportMode()!==mode)throw Error('支援设置未保存')"""
    if (source.count(read) != 1 or source.count(write) != 1 or
            source.count("window.__mgSupport69=await h.support()") != 1):
        raise ValueError("Missing V69 slot manager or unexpected support preference path")
    source = source.replace(read, """const local69=window.__mgSupport69
 const support=local69?.mode||supportMode()
 if(local69)catalog={...catalog,localQuestSupportPeers:local69.peers}""")
    # Preserve hosts which open setupGame directly without the iOS launcher.
    source = source.replace(write, "if(local69)await local69.set(mode)\n     else{"+write+"}")
    path.write_text(source, encoding="utf8")
