"""Import the GPL offline runtime from the pinned upstream source release only."""
import hashlib, os, subprocess, tempfile, zipfile
from pathlib import Path
from cn_web_v17 import once

URL='https://github.com/HiiragiNemu/ProgettoMagius-1/releases/download/v1.8.8/MAGIA-1.8.8-b1713001091-current-source-fbe7f0cc.zip'
SHA='45b83c3c9922ed5e0756f618c15d531af13364e1c4c8506af8b665644854e2da'
MODULES="""session battle settlement patrol shops shop-selector ordinary-gacha museum-missions
event-three-accomplish event-singleraid-known-points event-accomplish-selection sumo""".split()
STAMPS='offline/frontend-supplement/files/js/quest/puellaHistoria/lastBattle/'
TOOLS='part2-hard-encounters part2-hard-initial shop-gaps67 historical-five-shops historical-raids-catalog historical-event-login-catalog'.split()

def sync(base,js):
    with tempfile.TemporaryDirectory() as td:
        tmp=Path(td)
        src=Path(os.environ.get('MAGIA_188_SOURCE',Path.home()/'.cache/magia'/URL.split('/')[-1])).expanduser()
        if not src.exists() and 'MAGIA_188_SOURCE' not in os.environ:
            src.parent.mkdir(exist_ok=True,parents=True)
            subprocess.run(['curl','-fSL','--retry','2',URL,'-o',str(tmp/'download')],check=True)
            archive=tmp/'download'
        else:
            archive=src
        digest=hashlib.sha256()
        with archive.open('rb') as stream:
            for block in iter(lambda:stream.read(1048576),b''):
                digest.update(block)
        if digest.hexdigest()!=SHA:
            raise ValueError('Incorrect MAGIA v1.8.8 source archive')
        if archive!=src:
            import shutil
            shutil.copyfile(archive,src)
        with zipfile.ZipFile(archive) as z:
            gallery(base,z)
            def module(name):
                return z.read('offline/src/'+name+'.js').decode('utf-8-sig').replace('\r\n','\n').strip()
            for name in MODULES:
                marker='factories["./'+name+'"]=function(module,exports,require){\n'
                if js.count(marker)!=1: raise ValueError('Unexpected module '+name)
                start=js.index(marker)+len(marker)
                end=js.index('\n};\nfactories[',start)
                js=js[:start]+module(name)+'\n'+js[end:]
            marker='factories["./session"]'
            js=once(js,marker,'factories["./historical-raids"]=function(module,exports,require){\n'+module('historical-raids')+'\n};\n'+marker)
            for name in TOOLS:
                z.extract('offline/tools/'+name+'.js',tmp)
            for name in 'historical-event-login historical-five-offers part2-hard-initial part2-hard-encounters shop-gaps67'.split():
                z.extract('offline/data/'+name+'.json',tmp)
            z.extract('offline/src/content-clock.js',tmp)
            z.extract(STAMPS+'json/stamp/list.json',tmp)
            for name in ['json/stamp/list.json','json/stamp/commentList.json','parts/GroupRaid/MainBossPopup.js']:
                dst=base/'js/quest/puellaHistoria/lastBattle'/name
                dst.parent.mkdir(exist_ok=True,parents=True)
                dst.write_bytes(z.read(STAMPS+name))
            for name in ['LICENSE','LICENSE.additional-terms','offline/LICENSE.scope.md']:
                (base/('upstream-188-'+Path(name).name)).write_bytes(z.read(name))
        # Use the native catalog decoder on the build host. Only carry changed
        # branches into the package. The master and user profiles stay intact.
        decoder=js[js.index('const decode=function readCompactCatalog'):js.index('\nfunction require(key){',js.index('const decode=function readCompactCatalog'))]
        decoder=once(decoder,'return nodes[root];','return {nodes,root};')
        (tmp/'delta.cjs').write_text(decoder+"""
const fs=require('node:fs'), input=fs.readFileSync(process.argv[2])
const {nodes,root}=decode(input.buffer.slice(input.byteOffset,input.byteOffset+input.byteLength))
let copy={...nodes[root]}
delete copy.historicalEventLogin
for(const name of process.argv.slice(3))copy=require('./offline/tools/'+name+'.js').attach(copy)
for(const key of ['historicalEventLogin','historicalFiveShops','historicalRaids','part2HardRecovered','part2HardInitial','retainedShop67'])
 if(!copy[key])throw Error('v188 catalog mismatch '+key)
// Preserve the complete old node table and append only new references.
const ids=new Map()
nodes.forEach((value,i)=>ids.set(value,i))
const chunks=[]
let count=nodes.length
function encode(x){
 if(ids.has(x))return ids.get(x)
 let b
 if(x===null||typeof x==='boolean')b=Buffer.from([x===null?0:x?2:1])
 else if(typeof x==='number'&&Number.isFinite(x)){
   b=Buffer.alloc(9);b[0]=3;b.writeDoubleBE(x,1)
 }else if(typeof x==='string'){
   const bytes=Buffer.from(x);b=Buffer.alloc(5+bytes.length);b[0]=4;b.writeUInt32BE(bytes.length,1);bytes.copy(b,5)
 }else if(Array.isArray(x)){
   b=Buffer.alloc(5+x.length*4);b[0]=5;b.writeUInt32BE(x.length,1)
   for(let i=0;i<x.length;i++)b.writeUInt32BE(encode(x[i]),5+4*i)
 }else if(x&&typeof x==='object'){
   const keys=Object.keys(x),n=keys.length,kids=keys.map(encode)
   b=Buffer.alloc(5+n*(n>16?12:8));b[0]=6;b.writeUInt32BE(n,1)
   keys.forEach((key,i)=>{b.writeUInt32BE(kids[i],5+i*8);b.writeUInt32BE(encode(x[key]),9+i*8)})
   if(n>16)keys.map((_,i)=>i).sort((a,b)=>kids[a]-kids[b]).forEach((v,i)=>b.writeUInt32BE(v,5+n*8+i*4))
 }else throw Error('invalid v188 catalog node '+typeof x)
 chunks.push(b);ids.set(x,count);return count++
}
const top=encode(copy),result=Buffer.concat([input,...chunks])
result.writeUInt32BE(count,8);result.writeUInt32BE(top,12);result.writeUInt32BE(result.length-20,16)
const check=decode(result.buffer.slice(result.byteOffset,result.byteOffset+result.byteLength))
if(check.nodes[check.root].historicalRaids.policy!=='local-historical-raids-v1')throw Error('bad V21 catalog')
fs.writeFileSync('master.bin',result)
""",encoding='utf8')
        subprocess.run(['node','--max-old-space-size=4096','delta.cjs',str((base/'master.bin').resolve()),*TOOLS],cwd=tmp,check=True)
        import shutil
        shutil.copyfile(tmp/'master.bin',base/'master.bin')
        return js

def gallery(base,z):
    """Only the v1.8.8 list supplement. Leave fullscreen motions alone."""
    import json,re
    java=z.read('patch/src/main/java/io/kamihama/magianative/CNOfflineActivitySimulationTemplates.java').decode()
    segment=java.split('String EXTRA_BATTLE_CAPTIONS =',1)[1].split('private static final Rule',1)[0]
    raw=''.join(json.loads(part) for part in re.findall(r'"(?:[^"\\]|\\.)*"',segment))
    rows=json.loads('{'+raw.lstrip(',')+'}')
    if sum(map(len,rows.values()))!=58 or any(not re.fullmatch('vo_char_'+owner+'_00_[0-9]+',cue)
        for owner,cues in rows.items() for cue in cues):
        raise ValueError('bad gallery caption data')
    file=base/'js/view/collection/CollectionDetailView.js'
    s=file.read_text(encoding='utf8')
    code="""var captions21="""+json.dumps(rows,ensure_ascii=False)+""";
function addGallery21(view,id){
 var captions=captions21[id],voice=view.el.querySelector('#charaVoice');
 if(!captions||!voice)return;
 var group=voice.querySelector('.commonFrame3.quest');
 if(!group)return;
 var other=0;
 Object.keys(captions).forEach(function(cue){
   var pair=captions[cue],slot=cue.split('_').pop();
   var button=voice.querySelector('[data-archive-voice="'+cue+'"],[data-voice="'+slot+'"]');
   if(!button){
     button=a.doc.createElement('div');button.className='commonFrame4 voiceBtn';
     button.dataset.voice=slot;button.dataset.added21=cue;
     button.textContent=pair[0].indexOf('卡片 ')===0?'战斗语音 '+(++other):pair[0];
     group.appendChild(button)
   }
   var p=a.doc.createElement('p');p.dataset.added21=cue;p.textContent=pair[1];
   p.style.cssText='margin:0 26px 8px;text-align:left;white-space:pre-line;line-height:1.5';
   button.after(p)
 })
}
"""
    s=once(s,'function cnRarityRefresh(view){',code+'''function cnRarityRefresh(view){
 view.el.querySelectorAll('[data-added21]').forEach(function(el){el.style.display=cnRarityDefault(view)?'':'none'});''')
    s=once(s,'cnArchiveAppend(this,model.charaId);','cnArchiveAppend(this,model.charaId);addGallery21(this,model.charaId);')
    file.write_text(s,encoding='utf8')
