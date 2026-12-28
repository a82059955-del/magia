"""Collect literal references from the final iOS web root, not a list of installed files."""
import json
from pathlib import Path
import re
from struct import unpack_from

def catalog_strings(data,mini):
    if data[:8]!=b'MCATBIN1' or len(data)!=20+unpack_from('>I',data,16)[0]:
        raise ValueError('Invalid master.bin')
    pos=20
    offsets=[];miniKey=None
    for index in range(unpack_from('>I',data,8)[0]):
        offsets.append(pos)
        tag=data[pos];pos+=1
        if tag==3:pos+=8
        elif tag>=4:
            count=unpack_from('>I',data,pos)[0];pos+=4
            if tag==4:
                if data[pos:pos+count]==b'miniCharaNo':miniKey=index
                yield data[pos:pos+count]
                pos+=count
            elif tag==5:pos+=4*count
            elif tag==6:
                if miniKey is not None:
                    for at in range(pos,pos+count*8,8):
                        if unpack_from('>I',data,at)[0]!=miniKey:continue
                        off=offsets[unpack_from('>I',data,at+4)[0]]
                        if data[off]==3:mini.add(str(int(unpack_from('>d',data,off+1)[0])))
                        if data[off]==4:mini.add(data[off+5:off+5+unpack_from('>I',data,off+1)[0]].decode())
                pos+=(12 if count>16 else 8)*count
            else:raise ValueError('Unknown master node')
    if pos!=len(data):raise ValueError('Invalid master offset')

def build(root):
    root=Path(root)
    base=root/'www/magica'
    refs=set()
    path=re.compile(rb'resource/(?:[A-Za-z0-9_.-]+/)+[A-Za-z0-9_-]+\.(?:png|jpe?g|ExportJson|plist|vfx[bj]|moc3?|json|usm|hca|acb|awb|mp4|atlas|webp)(?:\.gz)?(?![\w.])')
    bg=re.compile(rb'(?<![\w/])((?:web_|bg_map_|bg_adv_)[\w-]+\.(?:ExportJson|jpg|png))')
    def add(source,name):
        if len(name)<441 and '..' not in name:refs.add((source,name))
    def scan(source,b):
        for m in path.finditer(b):add(source,m[0].decode())
        for m in bg.finditer(b):
            name=m[1].decode()
            group='quest_top' if name.startswith('bg_map_') else 'story' if name.startswith('bg_adv_') else 'web'
            add(source,'resource/image_native/bg/'+group+'/'+name)
    mini=set()
    for b in catalog_strings((base/'master.bin').read_bytes(),mini):
        if b'.' in b:scan('catalog',b)
    for ident in mini:
        if re.fullmatch(r'[0-9]{6}',ident):
            for suffix in ('.ExportJson','0.plist','0.png'):
                add('mini','resource/image_native/mini/anime/mini_'+ident+'_r'+suffix)
    for suffix in ('model.json','model.moc'):
        add('shop','resource/image_native/live2d/101799/'+suffix)
    for p in base.rglob('*'):
        if p.suffix in ('.css','.js','.html','.json') and p.is_file():
            b=p.read_bytes()
            scan('web',b)
            if p.parent==base/'adv' and p.stem.isdigit():
                for row in json.loads(b).values():
                    if not isinstance(row,dict):continue
                    for group in row.values():
                        if not isinstance(group,list):continue
                        for line in group:
                            if not isinstance(line,list) or len(line)<6:continue
                            for cue in line[5] if isinstance(line[5],list) else [line[5]]:
                                if isinstance(cue,str) and re.fullmatch(r'(?:fullvoice/section_(?:event_)?\d+/)?vo_[\w-]+',cue):
                                    add('scenario','resource/sound_native/'+('' if '/' in cue else 'voice/')+cue+'_hca.hca')
                            if len(line)>6 and isinstance(line[6],list) and line[6]:
                                for actor in line[6][0] or []:
                                    if isinstance(actor,list) and len(actor)>1 and re.fullmatch('[0-9]{6}',str(actor[1])):
                                        add('model','resource/image_native/live2d/'+str(actor[1])+'/model.moc')
    with (root/'required24.tsv').open('w',encoding='utf8') as f:
        for source,name in sorted(refs):f.write(source+'\t'+name+'\n')
    print('V24 audit references',len(refs))
