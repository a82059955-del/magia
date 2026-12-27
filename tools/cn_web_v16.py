"""Apply only to a disposable IPA staging copy. Refuse unknown source layouts."""
from pathlib import Path

MARKER = '/* MG16_BACKGROUND */'
PATCH = r"""   /* MG16_BACKGROUND */
   const group=filedir.split('/')[3], key=group+'/'+filename
   const fallback='/magica/resource/image_native/bg/web/web_0002.jpg'
   const choices=filename.endsWith('.ExportJson')?['.jpg','.png'].map(ext=>key.slice(0,-11)+ext):[key]
   window.__mg16bg=1
   async function paint(url,source){
     const img=new Image()
     img.src=url
     try{await img.decode()}catch{return false}
     if(!valid()||!img.naturalWidth||img.naturalWidth<img.naturalHeight)return false
     document.body.style.background='center/cover no-repeat url("'+url+'")'
     window.__mg16bg=source
     return true
   }
   async function resolve(){
     // Keep the UI usable while native I/O or image decoding is pending.
     document.body.style.background='center/cover no-repeat url("'+fallback+'")'
     for(const name of choices){
       if(!valid())return
       try{
         const raw=await call('background',{name})
         if(raw && valid() && await paint('data:'+(name.endsWith('.png')?'image/png':'image/jpeg')+';base64,'+raw,2))return
       }catch{}
     }
     if(valid() && await mgStagePacks.ready('4')){
       try{
         const blob=await load(key,valid)
         if(blob && valid()){
           const url=URL.createObjectURL(blob)
           try{if(await paint(url,3)){active=url;return}}
           finally{if(active!==url)URL.revokeObjectURL(url)}
         }
       }catch{}
     }
     for(const name of choices){
       if(!valid())return
       if(await paint('/magica/resource/image_native/bg/'+name,4))return
     }
     if(valid())window.__mg16bg=5
   }
   resolve().catch(()=>{if(valid())window.__mg16bg=5})
   return true"""

def patch_entry(js):
    block = js.index('function change({filename,filedir})')
    start = js.index("   ready('4').then(", block)
    end = "   return filename.endsWith('.ExportJson')"
    stop = js.index(end, start) + len(end)
    if (MARKER in js or js.count("   ready('4').then(")!=1 or
        'window.mgBackground98=' not in js[stop:stop+100] or
        'return {model,background,local,ready,blob}' not in js or
        'load(key,valid).then' not in js[start:stop]):
        raise ValueError("Unexpected background handler, review entry.js")
    return js[:start] + PATCH + js[stop:]

def patch_engine(js):
    anchor="const native=window.webkit?.messageHandlers?.magiaSaves"
    opened="req.onsuccess=()=>ok(req.result)"
    if js.count(anchor)!=1 or opened not in js[js.index(anchor):js.index(anchor)+650]:
        raise ValueError("Unrecognized connectStorage implementation")
    # No migration or change in selection. Report only the successful backend.
    head,tail=js.split(anchor)
    return head+anchor+";window.__mg16storage=native?1:0"+tail.replace(
        opened,"req.onsuccess=()=>{window.__mg16storage=2;ok(req.result)}",1)

def stage(root):
    web=Path(root)/'www'/'magica'
    for name,patch in [('entry.js',patch_entry),('engine.js',patch_engine)]:
        path=web/name
        path.write_text(patch(path.read_text(encoding='utf-8')),encoding='utf-8')
