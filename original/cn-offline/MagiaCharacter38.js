// Character dialogue only. Never match an unrelated bank by its last two digits.
const mgCharacter38=(()=>{
 let serial=0,timer,node,current=''
 const route=()=>location.hash.slice(2).split(/[/?]/)[0]
 function stop(){
   ++serial;if(timer!=null)clearTimeout(timer);timer=null;node?.remove();node=null;current=''
 }
 // Baseline voice-refs plus JS102 recordings verified against VoiceKeys43 and staged general scripts.
 // Do not infer a voice from a translated message or the editor's grouped character name.
 const slots={"1001_00":"1-46,63-66","1001_03":"24-41","1001_04":"24-41","1001_50":"24-41","1001_53":"24-41","1002_00":"1-46,63-66","1002_02":"24-41","1002_50":"24-41","1002_51":"24-41","1003_00":"1-46,63-66","1003_03":"24-41","1003_50":"24-41","1003_51":"24-41","1003_52":"24-41","1003_54":"24-41","1004_00":"1-46,63-66","1004_02":"24-41","1004_51":"24-41","1004_52":"24-41","1005_00":"1-46,63-66","1005_02":"24-41","1005_03":"24-41","1005_50":"24-41","1005_52":"24-41","1006_00":"1-46,63-66","1006_50":"24-41","1006_51":"24-41","1007_00":"1-46,63-66","1007_02":"24-41","1007_50":"24-41","1008_00":"1-46,63-66","1008_50":"24-41","1008_51":"24-41","1009_00":"1-46,63-66","1009_50":"24-41","1009_51":"24-41","1010_00":"1-46,63-66","1010_51":"24-41","1011_00":"1-46,63-66","1011_50":"24-41","1011_52":"24-41","1012_00":"1-46,63-66","1012_50":"24-41","1013_00":"1-46,63-66","1014_00":"1-46,63-66","1014_02":"24-41","1014_50":"24-41","1015_00":"1-46,63-66","1015_50":"24-41","1015_51":"24-41","1016_00":"1-46,63-66","1016_51":"24-41","1017_00":"1-46,63-66","1017_50":"24-41","1018_00":"1-46,63-66","1018_50":"24-41","1019_00":"1-46,63-66","1019_51":"24-41","1020_00":"1-46,53-55,63-72","1021_00":"1-46,48-55,57,59-60,62-64,66,68-71,652","1021_05":"24-41","1021_06":"24-41","1022_00":"1-46,63-66","1022_02":"24-41","1022_03":"24-41","1022_50":"24-41","1023_00":"1-46,63-66","1023_03":"24-41","1023_50":"24-41","1024_00":"1-46,53-54,63-65,68-70,72,75","1024_02":"24-41","1024_03":"24-41","1025_00":"1-46,63-66","1025_02":"24-41","1025_51":"24-41","1026_00":"1-46,63-66","1026_02":"24-41","1026_50":"24-41","1026_51":"24-41","1027_00":"1-46,63-66","1027_02":"24-41","1027_50":"24-41","1027_51":"24-41","1028_00":"1-46,48-51,54,56-59,61-70,72,75","1028_50":"24-41","1029_00":"1-46,63-66","1029_50":"24-41","1030_00":"1-46,64-66","1030_50":"24-41","1031_00":"1-50,52-54,57-72,75","1031_50":"24-41","1032_00":"1-46,63-66","1032_50":"24-41","1033_00":"1-46,63-66","1033_50":"24-41","1034_00":"1-46,53,55,63-67,69-72,75","1034_50":"24-41","1035_00":"1-51,54-59,61,63-71,75","1035_50":"24-41","1036_00":"1-50,52-57,60,63-64,66-69,71-72,75,651-652","1036_50":"24-41","1037_00":"1-46,48,50-55,57-58,61-69,71-73,75","1038_00":"1-49,51-57,59-63,65-66,68-69,71-72,75","1039_00":"1-46,63-66","1039_02":"21-41","1039_03":"21-41","1039_50":"24-41","1039_51":"24-41","1040_00":"1-46,63-66","1040_50":"24-41","1040_51":"24-41","1041_00":"1-46,63-66","1042_00":"1-46","1042_01":"24-41","1042_02":"24-41","1042_03":"24-41","1042_04":"24-41","1043_00":"1-46,49-56,58-71,73,75","1044_00":"1-48,50-56,59-72,75","1045_00":"1-52,54-57,61-64,66-67,69-72,75","1046_00":"1-53,55-60,62-72,75","1047_00":"1-46,49-51,53-56,59,61,63-66,68-72,74","1048_00":"1-72,74-75","1049_00":"1-46,50-53,56-57,59,61,63-66,68-70,72,74","1050_00":"1-49,51-53,55-57,59-73,75","1051_00":"1-54,56-58,60-61,63-69,71-72,75","1052_00":"1-50,52-60,62-69,71-72,75","1053_00":"1-54,56-57,60,62-64,66-72,75","1053_02":"24-41","1101_00":"1-46,63-66","1102_00":"1-46,48-49,51-56,58,60-64,66,68-72,80-82,91-94,653,655","1102_01":"24-41","1102_02":"24-41","1103_00":"1-46,63-66","1104_00":"1-56,59-61,63,65-66,68-70,75,91-94,641","1104_01":"24-41","1105_00":"1-46,63-66","1106_00":"1-46,49-56,58,61,63-69,71-73,75","1107_00":"1-48,50-61,63-66,68-69,71,75,81,87-88,91-93","1107_01":"24-41","1107_02":"24-41","1108_00":"1-46,63-66","1109_00":"1-46,63-66","1110_00":"1-46,51-55,59-60,62-71,74-75","1112_00":"1-46,48-49,52,54-55,59-61,63,65-66,69,71,81,83,85,91,93,641-642","1112_01":"24-41","1112_02":"24-41","1113_00":"1-48,51-55,61,63-72,74-75","1116_00":"1-46,48-59,61,63-69,71-72,75","1117_00":"1-46,63-66","1118_00":"1-46,63-66,68-70","1118_01":"24-41","1118_02":"24-41","1120_00":"1-49,51-55,57-66,69-71,75,91-95","1121_00":"1-46,49-56,59-60,62-66,68-71,80,91-94,97,951","1121_01":"24-41","1121_02":"24-41","1125_00":"1-46,48-50,52-55,63-71,74-75","1133_00":"1-46,51-54,61,63-67,70,75","1137_00":"1-46,63,65-66","1137_01":"24-41","1137_02":"24-41","1139_00":"1-46,63-66","1139_02":"24-41","1143_00":"1-46,63-66","1144_00":"1-46,63-66","1201_00":"1-46,63-66","1201_50":"24-41","1201_51":"24-41","1201_52":"24-41","1202_00":"1-46,63-66","1203_00":"1-46,63-65","1203_01":"24-41","1203_02":"24-41","1209_00":"1-46,63-66","1209_01":"24-41","1209_02":"24-41","1210_00":"1-46,63,65-66","1210_03":"24-41","1210_04":"24-41","1216_00":"1-46,63-66","1217_00":"1-46,63-66","1301_00":"1-46,63-66","1301_01":"24-41","1301_02":"24-41","1302_00":"1-46,63-66","1303_00":"1-46,63-66","1309_00":"1-46,63-66","1401_00":"1-46,63,65-66","1401_01":"24-41","1401_02":"24-41","1402_00":"1-46,63-66","1501_00":"1-46,63-66","1502_00":"1-46,63-64,66","1601_00":"1-46,63-64,66","1701_00":"1-46,63-66","1801_00":"1-46,63,65-66","1801_01":"24-41","1801_02":"24-41","2001_00":"1-46,63-66","2001_51":"24-41","2001_52":"24-41","2002_00":"1-22,24-45,63","2003_00":"1-46,63-66","2003_50":"24-41","2003_52":"24-41","2004_00":"1-46,63-66","2004_51":"24-41","2004_52":"24-41","2005_00":"1-46,63-66","2005_50":"24-41","2005_51":"24-41","2005_53":"24-41","2006_00":"1-46,63-66","2006_02":"24-41","2006_50":"24-41","2006_51":"24-41","2006_53":"24-41","2007_00":"1-46,63-66","2007_50":"24-41","2007_51":"24-41","2009_00":"1-46,63-66","2100_00":"1-46,63-66","2101_00":"1-22,24-46,63-66","2102_00":"1-46,63-66","2102_50":"24-41","2102_51":"24-41","2102_52":"24-41","2103_00":"1-46,63-64","2104_00":"1-46,63-66","2104_01":"24-41","2104_02":"24-41","2105_00":"1-4,6-46,63-66","2106_00":"1-46,63-66","2107_00":"1-46","2107_01":"24-41","2107_02":"24-41","2201_00":"1-46,63-66","2202_00":"1-22,24-46,63-66","2203_00":"1-46,63-66","2203_50":"24-41","2300_00":"1-46,63-66","2301_00":"1-4,6-46,63-66","2400_00":"1-46,63-66","2401_00":"1-46,63-66","2402_00":"1-4,6-46,63-64,66","2500_00":"1-46,63-66","2500_01":"24-41","2501_00":"1-46,63-66","2502_00":"1-46,63-66","2503_00":"1-4,6-46,63-66","2600_00":"1-46,63-66","2601_00":"1-4,6-46,63-66","2602_00":"1-22,24-46,63-66","2700_00":"1-46,63-66","2701_00":"1-46,63-66","3001_00":"1-46,63-66","3002_00":"1-46,63-66","3002_50":"24-41","3002_51":"24-41","3003_00":"1-46,63-66","3003_51":"24-41","3004_00":"1-46,63-66","3005_00":"1-46,63-66","3006_00":"1-46,63-66","3006_51":"24-41","3007_00":"1-46,63-66","3007_50":"24-41","3008_00":"1-46,63-66","3008_50":"24-41","3009_00":"1-46,63-66","3010_00":"1-46,63-66","3010_51":"24-41","3011_00":"1-46,63-66","3011_50":"24-41","3011_51":"24-41","3012_00":"1-46,63-66","3013_00":"1-46,63-66","3014_00":"1-46,63-66","3015_00":"1-46,63-66","3015_50":"24-41","3016_00":"1-46,63-66","3016_50":"24-41","3017_00":"1-46,63-66","3018_00":"1-46,63-66","3019_00":"1-46,63-66","3019_50":"24-41","3020_00":"1-46,63-66","3021_00":"1-46,63-66","3022_00":"1-46,63-66","3023_00":"1-46,63-66","3024_00":"1-46,63-66","3025_00":"1-46,63-66","3025_51":"24-41","3026_00":"1-46,63-66","3027_00":"1-46,63-66","3028_00":"1-46,63-66","3028_50":"24-41","3029_00":"1-46,63-66","3029_50":"24-41","3030_00":"1-46,63-66","3030_51":"24-41","3031_00":"1-46,63-66","3032_00":"1-46,63-66","3032_50":"24-41","3033_00":"1-46,63-66","3033_50":"24-41","3034_00":"1-46,63-66","3035_00":"1-46,63-66","3035_51":"24-41","3036_00":"1-46,63-66","3037_00":"1-46,63-66","3037_51":"24-41","3038_00":"1-46,63-66","3039_00":"1-46,63-66","3040_00":"1-46,63-66","3041_00":"1-46,63-66","3042_00":"1-46,63-66","3043_00":"1-46,63-66","3044_00":"1-46,63-66","3045_00":"1-46,63-66","3046_00":"1-46,63-66","3046_50":"24-41","3046_51":"24-41","3047_00":"1-46,63-66","3047_50":"24-41","3048_00":"1-46,63-66","3049_00":"1-46,63-66","3049_50":"24-41","3050_00":"1-46,63-66","3051_00":"1-11,13-46,63-66","3052_00":"1-46,63-66","3052_51":"24-41","3053_00":"1-46,63-66","3053_50":"24-41","3054_00":"1-46,63-66","3055_00":"1-46,63-66","3056_00":"1-46,63-66","3057_00":"1-46,63-66","3057_01":"24-41","3058_00":"1-46,63-66","3058_50":"24-41","3059_00":"1-46,63-66","3059_50":"24-41","3501_00":"1-46,63-66","3501_01":"24-41","3501_02":"24-41","3502_00":"1-46,63-66","3503_00":"1-46,63,66","3503_01":"24-41","3503_02":"24-41","3503_03":"24-41","3504_00":"1-46,63,65-66","3504_01":"24-41","3504_02":"24-41","3505_00":"1-46,63,65-66","3505_01":"24-41","3505_02":"24-41","3505_03":"24-41","3900_00":"53-62,70-71","3901_00":"1-46,63-66","3901_01":"24-41","3902_00":"1-46,63-66","3902_01":"24-41","4001_00":"1-46,63-66","4002_00":"1-46,63-66","4003_00":"1-46,63-66","4004_00":"1-46,63-66","4011_00":"1-46,63-66","4012_00":"1-46,63-66","4013_00":"1-46,63-66","4014_00":"1-46,63-66","4021_00":"1-46,63-66","4021_50":"24-41","4022_00":"1-46,63-66","4022_50":"24-41","4023_00":"1-46,63-66","4023_50":"24-41","4024_00":"1-46,63-66","4024_50":"24-41","4024_51":"24-41","4025_00":"1-46,63-66","4026_00":"1-46,63-66","4026_50":"24-41","4027_00":"1-46,63-66","4028_00":"1-46,63-66","4029_00":"1-46,63-66","4031_00":"1-46,63-66","4032_00":"1-46,63-66","4033_00":"1-46,63-66","4034_00":"1-46,63-66","4035_00":"1-46,63-66","4036_00":"1-46,63-66","4041_00":"1-11,13-46,63-66","4042_00":"1-11,13-46,63-66","4043_00":"1-11,13-52,54,56,58-59,61,63-67,71-72,75","4044_00":"1-46,63-66","4045_00":"1-46,63-66","4046_00":"1-46,63-66","4051_00":"1-46,63-66","4052_00":"1-46,63-66","4053_00":"1-46,63-66","4061_00":"1-46,63-66","4062_00":"1-46,63-66","4121_00":"1-46,63-66","4121_03":"24-41","4122_00":"1-46,63-66"}
 const verified=new Set()
 for(const [bank,ranges] of Object.entries(slots)){
   for(const range of ranges.split(',')){
     const [lo,hi=lo]=range.split('-').map(Number)
     for(let n=lo;n<=hi;n++)verified.add('vo_char_'+bank+'_'+String(n).padStart(2,'0'))
   }
 }
 function known(key){return verified.has(key)||!!window.mgVoiceIndex?.cues?.[key]}
 function hydrate(key){
   if(!verified.has(key)||!window.mgLines||line(key))return
   const id=key.slice(8,12),n=Number(key.slice(16))
   let text=''
   if(key.slice(13,15)==='00'){
     const copy=window.mgMessage485?.(id,n)
     if(copy){
       try{window.__MAGIACN_TRANSLATE__?.(copy,null)}catch{}
       if(typeof copy.message==='string'&&!['未定','（空）'].includes(copy.message.trim()))text=copy.message
     }
   }
   const old=window.mgLines[key]
   window.mgLines[key]=[text,old?.[1]||'',old?.[2]??null]
 }
 function line(key){
   const raw=window.mgLines?.[key]?.[0]
   return typeof raw==='string'&&!['（空）','未定'].includes(raw)?
     raw.replace(/[@＠]/g,'\n').replace(/\[text\w+:(.*?)\]/g,'$1').trim():''
 }
 // If an entire costume bank is absent, resolve one canonical cue for
 // text, expression, motion and HCA together. Keep explicit recorded lines.
 let banks
 function resolve(key){
   if(typeof key==='string'&&Object.prototype.hasOwnProperty.call(window.mgVoiceAliases43||{},key)){
     const base=window.mgVoiceAliases43[key]
     hydrate(base)
     return base
   }
   // A three-digit battle slot (e.g. 951) is never a two-digit alias.
   if(/^vo_char_\d{4}_\d{2}_\d{3}$/.test(key)){hydrate(key);return key}
   const m=/^vo_char_(\d{4})_(\d{2})_(\d{2})$/.exec(key)
   if(m)hydrate(key)
   if(!m||known(key)||m[2]==='00'||!window.mgVoiceIndex?.cues||window.mgLines?.[key])return key
   banks??=new Set(Object.keys(window.mgVoiceIndex.cues).map(k=>k.slice(0,-3)))
   if(slots[key.slice(8,-3)]||banks.has(key.slice(0,-3)))return key
   const base='vo_char_'+m[1]+'_00_'+m[3]
   hydrate(base)
   return known(base)?base:key
 }
 function command(c){
   if(typeof c!=='string'||!['MyPage','CharaCollection','CollectionTop','BackgroundSet'].includes(route()))return c
   if(c.startsWith('game:120,vo_char_'))return c.replace(/^game:120,(vo_char_\d{4}_\d{2}_\d{2,3})(?=,|$)/,(_,key)=>'game:120,'+resolve(key))
   if(!/^game:(311|481),/.test(c))return c
   try{
     const data=JSON.parse(c.slice(9))
     let changed=false
     for(const field of ['voice','key']){
       const key=resolve(data[field])
       if(key!==data[field]){data[field]=key;changed=true}
     }
     if(changed)return c.slice(0,9)+JSON.stringify(data)
   }catch{}
   return c
 }
 // General scripts contain timed poses even when the translation omits textHome.
 const scripts=new Map()
 let playback=0,stepTimer
 function cancelMotion(){
   ++playback;clearTimeout(stepTimer)
 }
 async function loadStory42(id){
   const paths=['/magica/resource/scenario/json/general/']
   if(window.mgGeneral42?.includes(id)){
     // The installed base may already be readable and still lack JS102's
     // exact actor/key pairs. Prioritize the staged copy for those 37 models.
     const staged='/magica/talk/general42/'
     if(window.mgGeneral50?.has(id))paths.unshift(staged)
     else paths.push(staged)
   }
   for(const path of paths){
     try{
       const response=await advLoad(path+id+'.json')
       if(!response.ok)continue
       const story=(await response.json())?.story
       if(story&&Object.values(story).some(Array.isArray))return story
     }catch{}
   }
   return {}
 }
 function script(id){
   if(!scripts.has(id)){
     if(scripts.size>=8)scripts.delete(scripts.keys().next().value)
     const pending=loadStory42(id)
     scripts.set(id,pending)
     pending.then(story=>{
       if(!Object.keys(story).length&&scripts.get(id)===pending)scripts.delete(id)
     })
   }
   return scripts.get(id)
 }
 async function animate(key,id,apply,sub=true,cast=[]){
   hydrate(key)
   cancelMotion()
   const ticket=playback,page=location.hash,start=performance.now()
   const cue=/^vo_char_(\d{4})_(\d{2})_\d{2,3}$/.exec(key)
   if(!cue||!/^\d{6}$/.test(id)||String(id).slice(0,4)!==cue[1]||typeof advLoad!=='function')return
   const valid=()=>ticket===playback&&location.hash===page&&!document.hidden
   for(const model of new Set([String(id),cue[1]+cue[2],cue[1]+'00'])){
     const story=await script(model)
     if(!valid())return
     for(const group of Object.values(story)){
       if(!Array.isArray(group))continue
       const first=group.findIndex(row=>Array.isArray(row?.chara)&&row.chara.some(c=>c?.voice===key))
       if(first<0)continue
       const speaker=group[first].chara.find(c=>c?.voice===key)
       // Some duos share both a cue and a bank. Advance both actors on one
       // clock, even in later rows with no repeated voice field.
       const actors=new Set(cast.length?cast.map(String):[String(id)])
       // A selected companion can share the first actor's bank. Never
       // send the first actor's later poses to a solo companion. Only
       // remap a base outfit if no displayed model appears in the cue.
       if(!group[first].chara.some(c=>actors.has(String(c?.id))))actors.add(String(speaker.id))
       if(!line(key)&&window.mgLines)void findText()
       async function findText(){
         for(const source of new Set([model,cue[1]+cue[2],cue[1]+'00'])){
           const alt=source===model?story:await script(source)
           if(!valid())return
           for(const rows of Object.values(alt)){
             if(!Array.isArray(rows))continue
             for(const row of rows){
               if(!Array.isArray(row?.chara))continue
               const match=row.chara.find(c=>c?.voice===key&&typeof c.textHome==='string'&&c.textHome.trim()&&!['未定','（空）'].includes(c.textHome.trim()))
               if(!match)continue
               window.mgLines[key]=[match.textHome,speaker.face||'',speaker.motion??null]
               if(sub)show(key,true)
               return
             }
           }
         }
       }
       let at=first,due=start
       function step(){
         if(!valid()||at>=group.length)return
         const row=group[at++]
         const matched=Array.isArray(row?.chara)?row.chara.filter(c=>actors.has(String(c?.id))):[]
         if(matched.some(c=>c.voice&&c.voice!==key))return
         for(const actor of matched)apply({...actor,playback7113:ticket})
         due+=Math.min(60,Math.max(0,Number(row?.autoTurnFirst)||0))*1000
         if(at<group.length)stepTimer=setTimeout(step,Math.max(0,due-performance.now()))
       }
       step();return
     }
   }
 }
 // The CN voice bridge doesn't expose PCM. Preserve the speaker's motion
 // curves and close only the listener's mouth while lipSynch is disabled.
 const cues7113=new WeakMap()
 function bindPose7113(m,read){
   const core=m?.coreModel
   if(!core?.getParameterIndex||!m.on)return
   // Cubism IDs are case-sensitive. Use names actually present in the
   // MOC, e.g. ParamSoulgem and PARAM_SOUL_GEM. Avoid phantom indices.
   const names=['ParamMouthOpenY','ParamEyeLOpen','ParamEyeROpen','ParamCheek','ParamTear','ParamSoulGem']
   const key=name=>name.replace(/_/g,'').toLowerCase()
   const ids=core.getModel?.()?.parameters?.ids
   const indices=names.map(name=>ids?
     (ids.includes(name)?ids.indexOf(name):ids.findIndex(id=>key(id)===key(name))):
     core.getParameterIndex(name))
   const put=(n,value)=>{
     const i=indices[n]
     if(i>=0&&i<core.getParameterCount())core.setParameterValueByIndex(i,value)
   }
   m.on('beforeModelUpdate',()=>{
     const cue=read()
     if(!cue)return
     if(cue.lipSynch===0)put(0,0)
     if(cue.eyeClose===1){put(1,0);put(2,0)}
     if(Number.isFinite(cue.cheek))put(3,cue.cheek>=100?cue.cheek/100:cue.cheek)
     if(cue.tear===0||cue.tear===1)put(4,cue.tear)
     if(cue.soulGem===0||cue.soulGem===1)put(5,cue.soulGem)
   })
 }
 function controls7113(actor,frame){
   const m=actor?.internalModel
   if(!m||frame.playback7113!==playback)return
   let cue=cues7113.get(m)
   if(!cue){
     cue={};cues7113.set(m,cue)
     bindPose7113(m,()=>cue.playback7113===playback?cue:null)
   }
   for(const key of ['lipSynch','eyeClose','cheek','tear','soulGem']){
     if(cue.playback7113!==playback||frame[key]!==undefined)cue[key]=frame[key]
   }
   cue.playback7113=playback
 }
 function homeMotion(key,main,id,sub,partner){
   const other=partner?.outfit&&String(partner.outfit)
   return animate(key,id,frame=>{
     const actor=other&&String(frame.id)===other?partner:main
     if(!actor||actor.destroyed||!actor.internalModel)return
     controls7113(actor,frame)
     const refs=actor.internalModel.settings.json.FileReferences
     const face=frame.face?.split('/').pop().replace(/^mtn_ex_([0-9]{1,3})[.]?exp3?[.]json$/,
       (_,n)=>'mtn_ex_'+n.padStart(3,'0')+'.exp3.json')
     const j=face?refs.Expressions?.findIndex(x=>x.File.split('/').pop()===face):-1
     if(j>=0)Promise.resolve(actor.expression(j)).catch(()=>{})
     if(Number.isInteger(frame.motion))for(const [group,items] of Object.entries(refs.Motions||{})){
       const i=items.findIndex(m=>m.File.endsWith('motion_'+String(frame.motion).padStart(3,'0')+'.motion3.json'))
       if(i>=0){Promise.resolve(actor.motion(group,i,3)).catch(()=>{});break}
     }
   },sub,other?[String(id),other]:[])
 }
 // CN92 has three home label slots. Keep the original path for ordinary
 // utterances. Extra segments and Web-only voices share one measured block.
 const family7113='"MagiReco CN Medium",koruri,sans-serif'
 let pen7113
 function caption7113(raw,width,height){
   if(!pen7113)pen7113=document.createElement('canvas').getContext?.('2d')
   const source=raw.replace(/\[text\w+:(.*?)\]/g,'$1').replace(/\r\n?/g,'\n').replace(/^[@＠\s]+|[@＠\s]+$/g,'')
   // Only game layout hints inside CJK words can flow. Preserve real LF.
   const rows=source.replace(/([\u3040-\u9fff])[@＠](?=[\u3040-\u9fff])/g,'$1').split(/[@＠\n]/)
   const close=/^[，。、？！；：…）】》」』”’.,?!:;)]/
   const open=/[（【《「『“‘(]$/
   let size=24, lines, nativeFits
   for(;size>=16;size--){
     if(pen7113)pen7113.font=size+'px '+family7113
     const measure=s=>pen7113?pen7113.measureText(s).width:Array.from(s).length*size
     if(size===24){
       const original=source.split(/[@＠\n]/)
       nativeFits=original.length<=3&&original.every(row=>measure(row)<=width)
     }
     lines=[]
     for(const row of rows){
       let rest=row
       while(measure(rest)>width){
         const chars=Array.from(rest)
         if(chars.length<2)break
         let lo=1,hi=chars.length
         while(hi-lo>1){
           const mid=(lo+hi)>>1
           if(measure(chars.slice(0,mid).join(''))<=width)lo=mid
           else hi=mid
         }
         // Avoid an orphan at the end and punctuation at the next line start.
         let split=lo
         if(chars.length-split<3&&split>4)split=chars.length-3
         while(split>1&&(close.test(chars[split])||open.test(chars[split-1])))split--
         lines.push(chars.slice(0,split).join(''))
         rest=chars.slice(split).join('')
       }
       lines.push(rest)
     }
     if(lines.length*size*1.4<=height||size===16)break
   }
   const capacity=Math.max(1,Math.floor(height/(size*1.4))),parts=[]
   while(lines.length)parts.push(lines.splice(0,capacity).join('\n'))
   return {parts,size,nativeFits}
 }
 function rich44(raw,parts){
   const palette={textBlack:'#211b23',textRed:'#bd2038',textBlue:'#215bab',textYellow:'#946300'}
   const colors=[]
   const add=(s,c)=>{for(const ch of s)if(!/[@＠\n]/.test(ch))colors.push(c)}
   raw=raw.replace(/\r\n?/g,'\n').replace(/^[@＠\s]+|[@＠\s]+$/g,'')
   let at=0
   for(const match of raw.matchAll(/\[(text\w+):(.*?)\]/g)){
     add(raw.slice(at,match.index),'')
     add(match[2],palette[match[1]]||'')
     at=match.index+match[0].length
   }
   add(raw.slice(at),'')
   let n=0
   return parts.map(page=>{
     const runs=[]
     for(const ch of page){
       const color=ch==='\n'?'':colors[n++]||''
       if(runs.length&&runs[runs.length-1].color===color)runs[runs.length-1].value+=ch
       else runs.push({color,value:ch})
     }
     return runs
   })
 }
 function show(key,all=false){
   stop()
   hydrate(key)
   const text=line(key),page=route()
   if(!text||!['MyPage','CharaCollection','CollectionTop','BackgroundSet'].includes(page)||!document.body)return false
   const full=document.getElementById('cardDetail')?.classList.contains('showLive2dFullscreen')
   const gallery=page==='CharaCollection'||page==='CollectionTop'
   const stage=document.documentElement.clientWidth||1024
   // Match cnPanelCaption159. Hidden costume panels have zero-sized DOM
   // rects. Voice-only commands can carry a tap coordinate instead of actor x.
   let width=Math.min(stage,full?840:gallery?420:550)
   let left=full?(stage-width)/2:gallery?16:Math.max(0,(stage-1024)/2)
   if(gallery&&!full){
     const selector=page==='CharaCollection'?'#cardDetail #charaVoice .commonFrame3':'#CollectionTop .collectionBtn'
     let edge=stage
     for(const panel of document.querySelectorAll?.(selector)||[]){
       const r=panel.getBoundingClientRect()
       if(r.width&&r.height&&r.left>=232)edge=Math.min(edge,r.left)
     }
     if(edge<stage){
       width=Math.min(560,Math.floor(edge)-32)
       left=Math.floor((edge-width)/2)
     }
   }
   const raw=window.mgLines[key][0]
   const {parts,size,nativeFits}=caption7113(raw,width-12,gallery&&!full?260:320)
   if(!all&&nativeFits&&!/\[text\w+:/.test(raw))return false
   const styled=rich44(raw,parts)
   const el=document.createElement('div'),ticket=serial
   current=key;node=el
   el.id='mgDialogue38'
   el.style.cssText='position:fixed;pointer-events:none;z-index:20002;white-space:pre;box-sizing:border-box;text-align:center;color:#562c49;text-shadow:0 0 3px white,1px 1px 2px white,-1px -1px 2px white;padding:0 6px;bottom:32px;left:'+left+'px;width:'+width+'px;font:'+size+'px/1.4 '+family7113
   document.body.append(el)
   const start=performance.now()
   let duration=Math.max(5000,parts.length*2350,text.length*155)
   function draw(){
     if(ticket!==serial)return
     if(!el.isConnected||route()!==page)return stop()
     const elapsed=performance.now()-start
     if(elapsed>=duration)return stop()
     const step=duration/parts.length,i=Math.floor(elapsed/step)
     if(el.dataset.page!==String(i)){
       el.dataset.page=String(i)
       el.replaceChildren()
       for(const run of styled[i]){
         const span=document.createElement('span')
         span.textContent=run.value
         if(run.color)span.style.color=run.color
         el.append(span)
       }
       if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
         el.animate?.([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:170,easing:'ease-out'})
     }
     clearTimeout(timer);timer=setTimeout(draw,Math.max(10,(i+1)*step-elapsed))
   }
   draw()
   Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage({op:'duration',key:'22',cue:key}))
    .then(ms=>{if(ticket===serial&&ms>0&&ms<=180000){duration=Math.max(2200,ms+450,parts.length*1150);draw()}}).catch(()=>{})
   return true
 }
 function native(c){
   let d
   try{d=JSON.parse(c.slice(9))}catch{return c}
   const key=d?.voice||d?.key
   if(!/^vo_char_\d+_\d+_\d+$/.test(key)){stop();return c}
   if(d.txtVisible===false||d.txtVisible==='false'){stop();return c}
   // The installed native scenario may predate JS102 even for a one-line caption.
   if(show(key,window.mgAdded42?.has(key)))return c.slice(0,9)+JSON.stringify({...d,txtVisible:'false'})
   return c
 }
 function hide(key){if(current&&current===key)stop()}
 window.addEventListener('hashchange',cancelMotion)
 window.addEventListener('pagehide',cancelMotion)
 window.addEventListener('hashchange',stop)
 window.addEventListener('pagehide',stop)
 return {hydrate,known,animate,homeMotion,bindPose7113,controls7113,cancelMotion,show,stop,line,caption7113,native,hide,command,resolve}
})()
window.mgPages38=mgCharacter38


// Some exported descriptors include trailing texture slots unused by the moc.
// Never substitute another costume or render with a missing referenced atlas.
async function mgLoad44(src,options){
 async function from(value){
   const {Live2DModel,Live2DFactory,Live2DLoader,Cubism4ModelSettings}=PIXI.live2d
   if(!Live2DFactory?.setupLive2DModel)return Live2DModel.from(value,options)
   // from() loses the instance on rejection. In SDK 0.4 modelLoaded starts
   // the shared ticker before the atlas promises have finished.
   const config={...options,autoUpdate:false},actor=new Live2DModel(config)
   const held=new Map(),{TextureCache,BaseTextureCache}=PIXI.utils
   let ready=false
   try{
     const settings=typeof value==='string'
       ?new Cubism4ModelSettings({...await Live2DLoader.load({url:value,type:'json',target:actor}),url:value})
       :value
     // params.json is a sibling of the model. It isn't a FileReference
     // and isn't in the legacy collection/ranges.json motion index.
     const framing=mgParams7113(settings.url)
     // The SDK attaches atlas error handlers only after loading the moc.
     // Settle the same cached textures first, even when a 404 beats the moc.
     const loads=await Promise.allSettled(settings.textures.map(async file=>{
       const url=settings.resolveURL(file),fresh=!TextureCache[url]&&!BaseTextureCache[url]
       const load=PIXI.Texture.fromURL(url,{resourceOptions:{crossorigin:config.crossOrigin}})
       const texture=TextureCache[url]
       if(fresh&&texture)mgPending521.set(texture,{users:0,used:false,url})
       const lease=mgPending521.get(texture)
       if(lease&&!held.has(texture)){lease.users++;held.set(texture,lease)}
       return load
     }))
     const failed=loads.find(item=>item.status==='rejected')
     if(failed)throw failed.reason
     await Live2DFactory.setupLive2DModel(actor,settings,config)
     actor.params7113=await framing
     actor.autoUpdate=options?.autoUpdate!==false
     ready=true
     return actor
   }finally{
     // destroy() requires an initialized internal model. Its destroy event
     // also releases the Cubism moc even if textureLoaded never fired.
     if(!ready&&actor.internalModel)actor.destroy()
     for(const [tex,lease] of held){
       if(ready)lease.used=true
       if(--lease.users)continue
       mgPending521.delete(tex)
       const base=tex.baseTexture,key=lease.url
       if(!lease.used&&base&&TextureCache[key]===tex&&BaseTextureCache[key]===base&&
          tex.textureCacheIds.length===1&&base.textureCacheIds.length===1)tex.destroy(true)
     }
   }
 }
 // 220100 has previously shipped with an unused second page. For this
 // descriptor inspect the installed moc before starting texture requests.
 // Only the moc can decide, including after the user updates a costume.
 if(typeof src!=='string'||!src.endsWith('/model.model3.json'))return from(src)
 const id=src.split('/').at(-2),preflight=id==='220100'
 let original
 if(!preflight){
   try{return await from(src)}catch(error){original=error}
 }
 async function inspect(){
   // The first home load can arrive before the Cubism runtime is ready.
   await PIXI.live2d.Live2DFactory?.runtimes?.[0]?.ready?.()
   const core=window.Live2DCubismCore
   if(!core)return
   const response=await fetch(src)
   if(!response.ok)return
   const json=await response.json(),refs=json.FileReferences
   if(!Array.isArray(refs?.Textures)||refs.Textures.length<2||refs.Moc!=='model.moc3')return
   const data=await fetch(new URL(refs.Moc,src))
   if(!data.ok)return
   const moc=core.Moc.fromArrayBuffer(await data.arrayBuffer())
   let model,count=0
   try{
     model=core.Model.fromMoc(moc)
     const indices=model.drawables.textureIndices
     if(!indices.length)return
     for(const i of indices){
       if(!Number.isInteger(i)||i<0||i>=refs.Textures.length)return
       count=Math.max(count,i+1)
     }
   }finally{model?.release();moc?._release()}
   if(!count||count>=refs.Textures.length)return
   const FileReferences={...refs,Textures:refs.Textures.slice(0,count)}
   return new PIXI.live2d.Cubism4ModelSettings({...json,FileReferences,url:src})
 }
 let retry=false
 let settings=await inspect().catch(()=>{retry=true;return null})
 // Reuse the standard loader for updated models and unsupported descriptors.
 // A referenced page that is genuinely missing must still fail the load.
 if(!settings&&original)throw original
 try{
   let actor
   try{actor=await from(settings||src)}catch(error){
     if(!preflight||!retry)throw error
     settings=await inspect().catch(()=>null)
     if(!settings)throw error
     actor=await from(settings)
   }
   if(settings||preflight)window.__mgStory18?.('loaded',id+'_atlas54',
     settings?.textures?.length??settings?.FileReferences?.Textures?.length??actor?.textures?.length??0)
   return actor
 }catch(error){
   window.__mgStory18?.('failed',id+'_atlas54',0)
   throw error
 }
}
const mgPending521=new WeakMap()
async function mgParams7113(url){
 const match=/\/(?:home|live2d_v4|live2d)\/(\d{6})\/model\.model3\.json$/.exec(url)
 if(!match||typeof advLoad!=='function')return
 for(const folder of ['live2d_v4','live2d']){
   try{
     const res=await advLoad('/magica/resource/image_native/'+folder+'/'+match[1]+'/params.json')
     if(!res.ok)continue
     const {height,modelScale}=await res.json()
     if(Number.isFinite(height)&&Math.abs(height)<=576)
       return {height,modelScale:Number.isFinite(modelScale)&&modelScale>=.2&&modelScale<=3?modelScale:1.3}
   }catch{}
 }
}

// Measure visible Cubism meshes once per actor. Reusing these bounds prevents
// camera movement on each blink, breath or expression change.
const mgBounds45=new WeakMap()
function mgMeasure45(actor){
 const m=actor.internalModel,core=m.coreModel
 if(mgBounds45.has(actor))return mgBounds45.get(actor)
 const fallback={left:-m.width/2,right:m.width/2,top:0,bottom:m.height}
 if(!core?.getDrawableCount||!m.getDrawableVertices||!m.localTransform)return fallback
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
 const matrix=m.localTransform
 for(let i=0;i<core.getDrawableCount();i++){
   if(core.getDrawableOpacity?.(i)<=0)continue
   const points=m.getDrawableVertices(i)
   for(let j=0;j<points.length;j+=2){
     const x=points[j]*matrix.a+matrix.tx-m.width/2,y=points[j+1]*matrix.d+matrix.ty
     left=Math.min(left,x);right=Math.max(right,x)
     top=Math.min(top,y);bottom=Math.max(bottom,y)
   }
 }
 if(!(right>left&&bottom>top))return fallback
 const bounds={left,right,top,bottom}
 mgBounds45.set(actor,bounds)
 return bounds
}
// CN92 StoryCharaLive2DSprite::setPosNum uses 216/512/808. General
// scripts put the first unit at pos 0 and the companion at pos 1, then
// apply subX/subY to the latter. A lone actor uses pos 1.
function mgPosition7113(info,pair,slot,defaultX,defaultY){
 const value=(n,fallback)=>Number.isFinite(n)?n:fallback
 const x=value(info?.x,defaultX),y=value(info?.y,defaultY)
 if(!pair)return [x,y]
 return slot===0?[x-296,y]:[x+value(info?.subX,-60),y+value(info?.subY,0)]
}
function mgPlace7113(actor,width,height,x,y,zoom=1){
 const m=actor.internalModel,b=mgMeasure45(actor)
 const frame=mgFrame7113(width,height,m.width,m.height,b,actor.params7113,
                         m.settings?.json?.HitAreas?.length,zoom)
 if(!frame)return
 actor.scale.set(frame.scale)
 actor.position.set(x,y+frame.top)
}
function mgLayout45(host,engine,actor,partner,info,pref={}){
 const w=host.clientWidth,h=host.clientHeight
 if(!w||!h)return
 const parent=host.offsetParent
 const left=Math.max(0,host.offsetLeft||0),top=Math.max(0,host.offsetTop||0)
 const width=Math.max(w+left,parent?.clientWidth||0),height=Math.max(h+top,parent?.clientHeight||0)
 const view=engine.view
 host.style.setProperty('overflow','visible','important')
 if(engine.screen?.width!==width||engine.screen?.height!==height)engine.renderer.resize(width,height)
 for(const [key,value] of Object.entries({width,height,left:-left,top:-top}))
   view.style.setProperty(key,value+'px','important')
 view.style.setProperty('max-width','none','important')
 view.style.setProperty('max-height','none','important')
 const zoom=(Number(pref.scale)||100)/100
 const shift=w*(Number(pref.shift)||0)/100
 const center=left+w*.5
 if(host.classList?.contains('live2dArea')){
   // Keep the original tap rectangle. An oversized canvas must paint
   // behind #favoriteChara and #etcMenu (lowest control z-index 10).
   host.style.setProperty('z-index','1','important')
 }
 for(const [i,model] of [actor,partner].entries()){
   if(!model)continue
   const [x,y]=mgPosition7113(info,!!partner,i,center+(partner?180:0),height/2)
   mgPlace7113(model,width,height,x+shift,y,zoom)
 }
}
