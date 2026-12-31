# SPDX-License-Identifier: GPL-3.0-only
"""Apply the reviewed v1.8.9 business logic before CN-specific transport edits.

Both supported source layouts have identical service modules but different
host wrappers. Keep the wrappers, storage codec and CN battle bridge local.
This runs only in the copied IPA staging tree, never on installed saves.
"""
from base64 import b64decode
import gzip
from hashlib import sha256
import json
from pathlib import Path

PAYLOAD = Path(__file__).resolve().parents[1]/'original/cn-offline/Offline50.json.gz'
DIGEST = 'a7648c2f7d13a7b545feb768bde54b928eb2801e4eb11709843b273f25572d80'
MASTER = 'ca5e20bf1e3560d13d89bedfb99b04e656913ab560cc910ba5545609611fd148'
MARKER = '/* MG50 offline 1.8.9 a90ec975 */'


def digest(data):
    return sha256(data).hexdigest()


def payload():
    data = gzip.decompress(PAYLOAD.read_bytes())
    if digest(data) != DIGEST:
        raise ValueError('Offline50 release payload mismatch')
    return json.loads(data)


def adapt_services(engine, modules):
    # Parse only at the factory boundaries, never at a nested JS closing brace.
    edits = []
    for name, rule in modules.items():
        prefix = 'factories["./'+name+'"]=function(module,exports,require){\n'
        if name == 'historical-raids':
            if prefix in engine:
                raise ValueError('Prepatched historical raids module')
            source = ''
            start = end = engine.index('factories["./session"]')
        else:
            if engine.count(prefix) != 1:
                raise ValueError('Missing or repeated offline module '+name)
            start = engine.index(prefix) + len(prefix)
            limit = engine.index('\nfactories["./', start)
            end = engine.rindex('\n};', start, limit)
            source = engine[start:end].strip()
        if digest(source.encode()) != rule['before']:
            raise ValueError('Unexpected offline module '+name+' (requires original Web46/48)')
        lines = source.splitlines(True)
        for i, j, replacement in reversed(rule['edits']):
            lines[i:j] = [replacement]
        target = ''.join(lines)
        if digest(target.encode()) != rule['after']:
            raise ValueError('Failed to reproduce '+name)
        if name == 'historical-raids':
            target = MARKER+'\n'+prefix+target+'\n};\n'
        edits.append((start,end,target))
    for start,end,target in sorted(edits, reverse=True):
        engine = engine[:start]+target+engine[end:]
    return engine


def upgrade_catalog(source, rule):
    if digest(source) != rule['before']:
        raise ValueError('Unexpected master.bin, refusing to mix resource versions')
    data = bytearray.fromhex(rule['header'])
    cursor = 20
    view = memoryview(source)
    for start, end, count in rule['omit']:
        if not cursor <= start < end <= len(source) or not 0 < count <= end-start:
            raise ValueError('Invalid offline master range')
        data.extend(view[cursor:start])
        data.extend(bytes(count))
        cursor = end
    data.extend(view[cursor:])
    data.extend(b64decode(rule['tail'], validate=True))
    if digest(data) != MASTER or rule['after'] != MASTER:
        raise ValueError('V50 master data verification failed')
    return data


def stage_offline50(root):
    root = Path(root)
    web = root/'www/magica'
    rules = payload()
    source = web/'engine.js'
    catalog = web/'master.bin'
    engine = adapt_services(normalize_web(web,source.read_text(encoding='utf8')), rules['modules'])
    data = upgrade_catalog(catalog.read_bytes(), rules['catalog'])
    source.write_text(engine, encoding='utf8')
    catalog.write_bytes(data)
    # The fallback now reads this same pair. Old builds copied it twice.
    for name in ('master.bin', 'engine.js'):
        (root/name).unlink(missing_ok=True)
    print('V50 offline modules',len(rules['modules']),'master',len(data),MASTER)


def verify50(ipa, prefix):
    root = prefix.split('www/magica/')[0]
    if any(root+name in ipa.NameToInfo for name in ('engine.js','master.bin')):
        raise ValueError('Stale fallback bundle')
    h = sha256()
    with ipa.open(prefix+'master.bin') as f:
        for block in iter(lambda:f.read(1024*1024), b''):
            h.update(block)
    if h.hexdigest() != MASTER:
        raise ValueError('Packaged V50 catalog mismatch')
    engine = ipa.read(prefix+'engine.js').decode('utf8')
    for token in (MARKER,'function offerTripleSpeed(', 'function missingHomeVariants(',
                  'factories["./historical-raids"]', 'function undoRumorPreparation('):
        if engine.count(token) != 1:
            raise ValueError('Invalid V50 service: '+token)
    if b'var mgGallery50=' not in ipa.read(prefix+'js/view/collection/CollectionDetailView.js'):
        raise ValueError('V50 gallery missing')
    from cn_frontend50 import CAROUSEL, MARKER as ui_marker, changes
    for view in changes():
        if not ipa.read(prefix+'js/'+view+'.js').startswith(ui_marker.encode()):
            raise ValueError('Missing V50 event view '+view)
    for name,expected in CAROUSEL.items():
        if digest(ipa.read(prefix+name)) != expected:
            raise ValueError('Invalid carousel backup '+name)
    group = 'js/quest/puellaHistoria/lastBattle/'
    if prefix+group+'parts/GroupRaid/NativeMain.js' in ipa.NameToInfo:
        for path in (group+'parts/GroupRaid/MainBossPopup.js',group+'json/stamp/list.json',
                     group+'json/stamp/commentList.json','template/quest/puellaHistoria/lastBattle/SubBossPopup.html'):
            if not ipa.getinfo(prefix+path).file_size:
                raise ValueError('Empty group raid dependency '+path)
    print('Verified V50 gameplay, event views, gallery and carousel')


def normalize_web(web, engine):
    """The two published Web archives predate the QA transport/home fixes.
    Reuse only the known QA fragments. Preserve the original host and game shell.
    """
    qa = Path(__file__).resolve().parents[1]/'qa/Payload/Magia.app/www/magica'
    entry = web/'entry.js'
    if digest(entry.read_bytes()) in {
        '17e0d7b5ccee15c3be5055382afecba5f47ca67ab97de1e9139b85400b4d3d31',
        'ce9bbab456f42e4f3861b78286b2f807d2687190204d9f6047159dfe01d3a2cf'}:
        s = entry.read_text(encoding='utf8')
        base = (qa/'entry.js').read_text(encoding='utf8')
        if digest(base.encode()) != '5c95afe050433845303cb906d8558d64f960e97dc2dcfe8a74a2bf637c229101':
            raise ValueError('Unexpected QA home wrapper')
        left, right = ' const first=cid=>{const list=data.get(cid)', 'window.mgBackground98={change,load}'
        s = s[:s.index(left)]+base[base.index(left):base.index(right)]+s[s.index(right):]
        entry.write_text(s, encoding='utf8')
    if digest((web/'engine.js').read_bytes()) in {
        '20751ff6434c5ba7f5824fefd988189424ca8a43f7544370b46e0b9ccc3f7fa9',
        'cba9cc6092fc861a29fd1de4f9c2fdfb01fc8612e43e79a58059a6645abee756'}:
        # The raw transport lacks page callbacks. The V17 guard excludes
        # MyPage from this branch, retaining its dedicated reward callback.
        anchor = "patrolGeneration=reply.body.offlinePatrolGeneration;"
        callback = r"""
          if(reply.status===200&&/^\/magica\/api\/page\//.test(info.path)&&typeof root.nativeCallback==='function')setTimeout(function(){try{root.nativeCallback({});}catch(e){}},0);"""
        if engine.count(anchor)!=1:
            raise ValueError('Unexpected web transport')
        engine = engine.replace(anchor,anchor+callback)
    return engine
