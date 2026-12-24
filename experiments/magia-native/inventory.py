"""Read-only inventory of the supplied CN iOS archive and Build 47 preview."""
import json
import plistlib
import re
import sys
from zipfile import ZipFile

def app(archive):
    info, = [p for p in archive.namelist() if p.count('/') == 2 and p.endswith('.app/Info.plist')]
    return info[:-10], plistlib.loads(archive.read(info))

def constants(text):
    return {key:int(value) for key,value in re.findall(r'\b([A-Z][A-Z0-9_]+)["\x27]?\s*:\s*(\d+)\b', text)}

def inspect(cn, preview):
    root, info = app(cn)
    web, current = app(preview)
    page = root + 'resource/standalone_collection/'
    scripts = {p[len(page):]:cn.read(p).decode('utf-8') for p in cn.namelist()
               if p.startswith(page) and p.endswith(('.js','.html'))}
    key = 'magica/js/sa/command.js'
    js = scripts[key]
    api = constants(js)
    other = constants(preview.read(web+'www/magica/js/_common/nativeCommand.js').decode())
    shared = sorted(api.keys() & other.keys())
    calls = {}
    for name, code in scripts.items():
        if name==key or '/libs/' in name:
            continue
        methods = sorted(set(re.findall(r'\bcmd\.(\w+)\s*\(',code)))
        if methods:
            calls[name] = methods
    methods = re.findall(r'\bc\.(\w+)\s*=\s*function',js)
    battle = sorted(m for m in methods if re.search('Quest|Arena|Prologue',m))
    mentions = {m:[n for n,t in scripts.items() if n!=key and re.search(r'\b'+m+r'\b',t)] for m in battle}
    binary = cn.read(root+info['CFBundleExecutable'])
    engine = preview.read(web+'www/magica/engine.js')
    routes = sorted(set(re.findall(rb'quest/native/[a-zA-Z/]+',binary)))
    return dict(source=[info['CFBundleIdentifier'],info['CFBundleVersion']],
                preview=[current['CFBundleIdentifier'],current['CFBundleVersion']],
                pageFiles=len(scripts),directCmdCalls=calls,
                battleWrapperMentionsOutsideDefinitionFile=mentions,
                sharedNames=len(shared),numberDifferences=[k for k in shared if api[k]!=other[k]],
                nativeRouteStringsAlsoInEngine={k.decode():k in engine for k in routes},
                documentTypesDeclared=bool(info.get('CFBundleDocumentTypes')),
                frameworks=[k[len(root):] for k in cn.namelist() if k.startswith(root+'Frameworks/')])
if __name__=='__main__':
    with ZipFile(sys.argv[1]) as cn, ZipFile(sys.argv[2]) as preview:
        print(json.dumps(inspect(cn,preview), indent=2,ensure_ascii=False))
