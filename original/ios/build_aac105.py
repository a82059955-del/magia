"""Repackage verified 42 with the separate Apple SDK AAC host and resource UI."""
from pathlib import Path
import sys, hashlib, zipfile, tempfile, plistlib, subprocess, shutil
from build_reading import once
from cross.check_layout import check
root='Payload/Magia.app/'
web=root+'www/magica/'
def collection(s):
 s=once(s,'async function refresh(){',Path(__file__).with_name('aac105.js').read_text()+'\nasync function refresh(){')
 s=once(s,"  if(s.ready)action('重新校验'", "  renderAAC(key,s)\n  if(s.ready)action('重新校验'")
 s=once(s,'if(!busy&&downloading)refresh()', "if(!busy&&(downloading||(watchingAAC&&$('panel').open)))refresh()")
 return once(s,'再次点移除将清除此包和断点，保留存档与其他资源。','再次点移除将清除此包、断点及对应缓存，保留存档与其他资源。')
def patch(z):
 def read(n): return z.read(web+n).decode()
 voice=once(read('talk/voice.js'),"unsupported:'未识别的音频'", "unsupported:'非明文或暂不支持的格式',space:'转换空间不足'")
 voice=once(voice,'播放器已输出采样','AAC 播放结束')
 return {'collection.js':collection(read('collection.js')),
 'collection.html':once(read('collection.html'),'当前版本还不能播放 HCA 原声，可等支持播放后再下载。','前台自动转换可解码语音，原包保留。受保护、损坏或不支持的条目会跳过，缓存另占空间。'),
 'talk/voice.js':voice,
 'launcher.html':once(read('launcher.html'),'0.9.14 · 42 Lite','0.9.15 · 43 Lite')}
def build(base,host,out):
 if out in (base,host) or out.exists():raise ValueError('choose a new output')
 with base.open('rb') as f:
  if hashlib.file_digest(f,'sha256').hexdigest()!='4d79ca8f7f7818de56285a0883be50a53ca6f031d35ef4ee779f3a6a3531e80e':raise ValueError('expected build 42')
 binary=host.read_bytes()
 check(binary)
 for marker in (b'magiaVoice',b'magiaSaves',b'magiaPacks',b'magia.aac',b'aacPause',b'AVAudioPlayer'):
  if marker not in binary:raise ValueError(marker)
 with zipfile.ZipFile(base) as z,tempfile.TemporaryDirectory(dir=out.parent) as folder:
  stage=Path(folder)
  data={web+n:s.encode() for n,s in patch(z).items()}
  meta=plistlib.loads(z.read(root+'Info.plist'))
  meta.update(CFBundleVersion='43',CFBundleShortVersionString='0.9.15')
  data[root+'Info.plist']=plistlib.dumps(meta)
  data[root+'Magia']=binary
  note='\n\n## iOS AAC host\nFFmpeg n7.1.3 libavcodec and libavutil (LGPL 2.1 or later). Source https://github.com/FFmpeg/FFmpeg/tree/f46e514491172d15bd74b4abb1814cd2f05a763e . Rebuild and relink using original/audio/build_player.sh in https://github.com/a82059955-del/magia/tree/ios-0.9.1-resources .\n\n'
  notice=root+'THIRD-PARTY-NOTICES.md'
  data[notice]=z.read(notice)+note.encode()+Path(__file__).with_name('LGPL-2.1.txt').read_bytes()
  for n,b in data.items():
   if n.endswith('.js'):subprocess.run(['node','--check'],input=b,check=True)
   path=stage/n;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(b)
  (stage/root/'Magia').chmod(0o755)
  tmp=stage/'new.ipa'
  shutil.copyfile(base,tmp)
  subprocess.run(['zip','-q',str(tmp),'-@'],cwd=stage,input=('\n'.join(data)+'\n').encode(),check=True)
  with zipfile.ZipFile(tmp) as a:
   assert a.testzip() is None and len(z.namelist())==len(a.namelist())
   assert all(a.read(n)==b for n,b in data.items())
   assert all(a.getinfo(n).CRC==z.getinfo(n).CRC for n in z.namelist() if n not in data)
   assert a.getinfo(root+'Magia').external_attr>>16&0o111
  tmp.rename(out)
if __name__=='__main__':build(*(Path(x).resolve() for x in sys.argv[1:]))
