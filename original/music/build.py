"""Prepare only the two Vorbis originals already shipped with the supplied client."""
import json,subprocess,zipfile,wave
from pathlib import Path
def install(dest,apk):
    out=dest/'music'
    out.mkdir(exist_ok=True)
    sources=json.loads(apk.read('assets/magia/bgm.json'))['tracks']
    tracks={}
    for t,title in zip(sources,['かかわり','うつろい'],strict=True):
        name=t['source'].removesuffix('_hca.hca')
        assert name=='bgm00_system0'+str(t['id']) and t['loop_start']==0
        rate=t['sample_rate'];channels=t['channels'];frames=t['loop_end']
        assert rate==44100 and channels==2 and 0<frames<=t['total']
        raw=subprocess.run(['ffmpeg','-v','error','-i','pipe:0','-f','s16le','pipe:1'],
            input=apk.read('assets/'+t['file']),stdout=subprocess.PIPE,check=True).stdout
        assert len(raw)>=frames*channels*2,(name,len(raw))
        with wave.open(str(out/(name+'.wav')),'wb') as w:
            w.setparams((channels,2,rate,0,'NONE','NONE'))
            w.writeframes(raw[:frames*channels*2])
        tracks[name]=dict(title=title,frames=frames,rate=rate)
    js=Path(__file__).with_name('player.js').read_text()
    (out/'player.js').write_text(js.replace('/*TRACKS*/{}',json.dumps(tracks,ensure_ascii=False)))
    for page in ['index.html','collection.html']:
        p=dest/page;s=p.read_text()
        if 'music/player.js' not in s:p.write_text(s.replace('<script src=', '<script src="music/player.js"></script><script src=',1))
    print(tracks)
if __name__=='__main__':
    with zipfile.ZipFile(next(Path('upload').glob('*.apk'))) as apk:
        install(Path(__file__).resolve().parents[1]/'ios/build/Payload/Magia.app/www/magica',apk)
