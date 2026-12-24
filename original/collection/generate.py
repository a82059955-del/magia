from pathlib import Path
import csv,json,struct,zipfile,shutil,subprocess,collections
here=Path(__file__).resolve().parent
def compact(o):return json.dumps(o,ensure_ascii=False,separators=(',',':'))
def install(dest,pack,cards,reader):
    data=json.loads(subprocess.check_output(['node','-e',"""let t=require(process.argv[1])(process.argv[2]).tables;console.log(JSON.stringify({chara:t.chara,live2d:t.live2d}))""",Path(reader).resolve(),dest/'master.bin']))
    chars=data['chara']
    home=dest/'home'
    known=json.loads((home/'roster.js').read_text().split('window.roster=')[1].split(';window.homeLines')[0])
    bundled=set(json.loads((home/'models.js').read_text().split('=',1)[1].rstrip(';')))
    aliases=dict(zip('2001 2002 2003 2004 2005 2006 2007 2009'.split(),'鹿目圆 晓美焰 晓美焰 美树沙耶香 巴麻美 佐仓杏子 百江渚 爱生眩'.split()))
    names={c['name']:known.get(k,{}).get('name',aliases.get(k,'')) for k,c in chars.items() if k in known or k in aliases}
    groups=collections.defaultdict(list)
    index={};bad=[];rows=[];missing=[];optional=[]
    out=dest/'collection';out.mkdir(exist_ok=True)
    with zipfile.ZipFile(pack) as z,open(pack,'rb') as f,zipfile.ZipFile(cards) as art:
        for k in sorted(z.namelist()):
            if not k.endswith('/model.model3.json'):continue
            folder,i,_=k.rsplit('/',2)
            assert i.isdigit() and len(i)==6,i
            group=i[:4];prefix=folder+'/'+i+'/'
            cfg=json.loads(z.read(k));r=cfg['FileReferences']
            def ok(file):return prefix+file in z.NameToInfo and z.getinfo(prefix+file).file_size>0
            files=[r['Moc'],*r['Textures']]
            if not r['Textures'] or not all(map(ok,files)):
                bad.append(i);continue
            r.pop('DisplayInfo',None)
            for key in ('Physics','Pose'):
                if key in r:
                    if ok(r[key]):files.append(r[key])
                    else:optional.append(i);del r[key]
            moves=[m for g in r.get('Motions',{}).values() for m in g]
            expr=r.get('Expressions',[])
            optional.extend(i for m in moves+expr if not ok(m['File']))
            moves=[m for m in moves if ok(m['File'])]
            r['Expressions']=[m for m in expr if ok(m['File'])]
            r['Motions']={'Idle':moves[:1],'Tap':moves[1:]}
            files.extend(m['File'] for m in moves+r['Expressions'])
            if group in chars and not groups[group] and i not in bundled:
                bundled.add(i)
                base=home/i;base.mkdir(exist_ok=True)
                (base/'model.model3.json').write_text(compact(cfg))
                for file in set(files):
                    p=base/file;assert base.resolve() in p.resolve().parents
                    p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(z.read(prefix+file))
            if i not in bundled:
                ranges={}
                for file in sorted(set(files)):
                    info=z.getinfo(prefix+file);assert info.compress_type in (0,8)
                    f.seek(info.header_offset+26)
                    offset=info.header_offset+30+sum(struct.unpack('<HH',f.read(4)))
                    ranges[file]=[offset,info.compress_size,info.file_size,info.compress_type]
                index[i]=[cfg,ranges]
            label=known.get(group,{}).get('labels',{}).get(i) or data['live2d'].get(group+':'+i[4:],{}).get('description','')
            groups[group].append([i,label,i in bundled])
        for k in sorted(set(chars)|set(groups)):
            c=chars.get(k,{});name=c.get('name','');title=c.get('title','')
            image=''
            if c:
                for size in ('f','m','l'):
                    file=f"madomagi/resource/image_native/card/image/card_{c['defaultCardId']}_{size}.png"
                    if file in art.NameToInfo:
                        image='collection/'+k+'.png';(dest/image).write_bytes(art.read(file));break
                if not image:missing.append(k)
            rows.append(dict(id=k,name=name,cn=names.get(name,''),title=title,image=image,models=groups[k]))
    assert all(groups[k] for k in chars)
    (out/'list.json').write_text(compact(rows))
    (out/'ranges.json').write_text(compact(index))
    for file in ('collection.js','collection.html','collection.css'):
        if (here/file).exists():shutil.copy(here/file,dest/file)
    with (here/'characters.csv').open('w',encoding='utf-8-sig') as f:
        w=csv.writer(f);w.writerow(['组号','原名','中文检索名','版本','内置数','模型数','可用模型编号'])
        for a in rows:w.writerow([a['id'],a['name'],a['cn'],a['title'],sum(x[2] for x in a['models']),len(a['models']),' '.join(x[0] for x in a['models'])])
    summary=f"""# Magia 0.7.0 资源盘点

1.8.5 角色表 {len(chars)} 项，按原名去重 {len(set(c['name'] for c in chars.values()))} 种，其中 {sum(bool(c.get('title')) for c in chars.values())} 项带版本标题。原名相同的不同版本保留各自编号。
角色表关联 {sum(len(groups[k]) for k in chars)} 个可用模型，另有 {len(groups)-len(chars)} 组未关联模型，不能直接计为 NPC。
共检查 {len(bundled)+len(index)+len(bad)} 份配置，内置 {len(bundled)} 个，扩展包另提供 {len(index)} 个。按必需文件存在且非空统计，未逐个实机渲染。
缺失核心文件或纹理的模型已排除（{len(bad)} 个） {', '.join(bad) or '无'}。
忽略缺失的选配引用 {len(optional)} 条。无头像的角色条目 {', '.join(missing) or '无'}。
"""
    (here/'INVENTORY.md').write_text(summary);print(summary)
