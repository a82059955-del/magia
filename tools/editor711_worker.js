// SPDX-License-Identifier: GPL-3.0-only
// Only this disposable worker sees the mobile editor's Python process.
'use strict'
const base=new URL('../',self.location.href)
importScripts(new URL('runtime/pyodide.js',base).href)
let ready,py,answer
async function load(name){
 const result=await fetch(new URL(name,base),{credentials:'same-origin'})
 if(!result.ok)throw Error('编辑器文件读取失败 '+name)
 return result
}
async function boot(spec){
 py=await loadPyodide({indexURL:new URL('runtime/',base).href,fullStdLib:false})
 py.unpackArchive(await (await load('core.zip')).arrayBuffer(),'zip',{extractDir:'/editor'})
 // Build the same selected-slot archive as MagiaSlots.mm inside MEMFS. No
 // archive is published on the local server, even during an edit.
 py.globals.set('_spec711',JSON.stringify(spec))
 spec=null
 py.runPython(`
import json, hashlib, zipfile
def _selected711(s):
    manifest=dict(schema='MagiaOfflineSlotArchive/v1',version=1,template=s['preset'],label=s['label'],entries=[])
    with zipfile.ZipFile('/selected.zip','w') as out:
        for key, text in s['files'].items():
            data=text.encode('utf8')
            manifest['entries'].append(dict(path=key,bytes=len(data),sha256=hashlib.sha256(data).hexdigest()))
            out.writestr(key,data)
        out.writestr('manifest.json',json.dumps(manifest,ensure_ascii=False))
_selected711(json.loads(_spec711))
del _spec711
`)
 await py.runPythonAsync(await (await load('static/session.py')).text())
 answer=py.globals.get('answer')
}
self.onmessage=async({data})=>{
 if(data.open){
   if(!ready)ready=boot(data.open)
   try{await ready;self.postMessage({loaded:true})}
   catch(e){self.postMessage({fatal:String(e?.message||e).trim().split('\n').pop()})}
   return
 }
 const {id,path,body}=data
 try{
   await ready
   const result=JSON.parse(answer(JSON.stringify({path,body})))
   if(!result.ok)throw Error(result.error||'操作失败')
   if(path==='/game/commit'){
     // Upstream has serialized and validated the proposed archive. Send only
     // its profile back. iOS owns the live revision, companions and settings.
     const text=py.runPython("json.dumps(session.editor.profile, ensure_ascii=False, allow_nan=False, separators=(',',':'))")
     py.FS.unlink('/updated.zip')
     self.postMessage({id,result,text})
   }else self.postMessage({id,result})
 }catch(e){self.postMessage({id,error:String(e?.message||e).trim().split('\n').pop()})}
}
