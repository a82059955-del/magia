# SPDX-License-Identifier: GPL-3.0-only
"""Audit a staged www/magica by full recording ID.

Use --gaps /path/to/gaps.tsv or set MG_VOICE_GAPS_TSV="$PWD/gaps.tsv"
before invoking build_cn_offline.sh. Reports stay outside the package.
Use --gallery full or --gallery progress with Playwright and Chromium to
restrict the audit to the corresponding factory preset's enabled buttons.
This tests JS commands, not actual playback or changes in a player's save.
"""
from argparse import ArgumentParser
from collections import Counter
from csv import writer
from hashlib import md5
from pathlib import Path
from zipfile import ZipFile
import json
import os

from cn_caption_data7114 import (EXTRA, NATIVE, ROOT, identical_recordings, native_groups, recorded,
                                 usable, verified, verify_recordings)
from parse_master_bin import parse


def check_voice_files(read):
    """Check the full offline pack against its distribution catalog, only on request."""
    records = json.loads((ROOT / 'docs/resource-catalog/asset_voice.json').read_bytes())
    files = {Path(row['path']).name.removesuffix('_hca.hca'): row for row in records
             if Path(row['path']).name.startswith('vo_char_') and row['path'].endswith('_hca.hca')}
    if recorded() != files.keys():
        raise ValueError('Voice inventory and distribution catalog differ')
    for cue, row in files.items():
        body = read(cue)
        if len(body) != row['file_list'][0]['size'] or md5(body).hexdigest() != row['md5']:
            raise ValueError('Voice file differs from catalog: ' + cue)
    same, alternate = verify_recordings(read)
    print('Verified against voice catalog:', len(files), 'files')
    print('Byte-identical pairs:', sum(1 for _ in identical_recordings()) + same,
          'reviewed alternate encodings:', alternate)


def table(source, tag):
    if source.count(tag) != 1:
        raise ValueError('Missing or repeated dialogue index ' + tag)
    return json.JSONDecoder().raw_decode(source.split(tag, 1)[1])[0]


def master_messages(characters, roster):
    # Reflect the one-row, 00-only lookup in mgMessage485. This measures
    # original text availability, not the language after display translation.
    messages = {}
    for owner, character in characters.items():
        for item in character.get('charaMessageList', ()):
            number = item.get('messageId')
            if item.get('charaNo') != int(owner) or not isinstance(number, (int, float)):
                continue
            if int(number) != number:
                continue
            cue = f'vo_char_{owner}_00_{int(number):02}'
            if cue in roster:
                messages[cue] = item.get('message') if cue not in messages else None
    return {k for k, v in messages.items() if usable(v)}


def export_path(web, path):
    target = path.expanduser().resolve()
    web = web.resolve()
    protected = web.parents[1] if web.parent.name == 'www' else web
    protected = next((p for p in web.parents if p.name == 'Payload'), protected)
    if (target.suffix.lower() != '.tsv' or protected in target.parents
            or any(p.name in ('Payload', 'offline-web') for p in target.parents)):
        raise ValueError('Choose a .tsv path outside the package and web input: ' + str(target))
    return target


def gallery_models(catalog, preset):
    """Project only the preset fields read by CardUtil and the voice tab."""
    state = catalog[{'full': 'fullUnlockAccount', 'progress': 'progressAccount'}[preset]]['state']
    tables = catalog['tables']
    cards = {row['id']: row for row in state['userCardList']}
    roster = {int(row['charaId']): row for row in catalog['collectionGalleries']['charaList']}
    outfits = {str(int(row['charaId'])) + ':' + row['live2dId'] for row in state['userLive2dList']}
    if preset == 'full':
        for model, bank in catalog['verifiedCostumeBanks'].items():
            if tables['live2d'][model]['voicePrefixNo'] == bank:
                outfits.add(model)
    for character in state['userCharaList']:
        owner = int(character['charaId'])
        entry = roster[owner]
        if entry['chara'].get('enemyFlg'):
            continue
        current = cards[character['userCardId']]
        if not any(row['cardId'] == current['cardId'] for row in entry['cardList']):
            raise ValueError('Invalid gallery card for ' + str(owner))
        prefix = str(owner) + ':'
        models = {key for key in outfits if key.startswith(prefix)} | {prefix + '00'}
        live = [tables['live2d'][key] for key in sorted(models)]
        rank = tables['card'][str(int(current['cardId']))]['rank']
        episode = sum(character['bondsTotalPt'] >= n for n in (0, 1000, 4000, 14000, 64000))
        yield dict(charaId=owner, chara=dict(doubleUnitFlg=entry['chara'].get('doubleUnitFlg', False)),
                   currentCard=dict(charaId=owner, live2dList=live, episodeLevel=episode, card=dict(rank=rank),
                                    magiaLevel=current['magiaLevel'], revision=current['revision']))


def gallery_buttons(web, catalog, preset):
    from playwright.sync_api import sync_playwright
    models = list(gallery_models(catalog, preset))
    template = (web / 'template/collection/CharaCollectionDetail.html').read_text('utf8')
    voice = template[template.index('<div id="charaVoice">'):template.index('<div id="charaIllust">')]
    script = (web / 'js/collection/CharaCollection.js').read_text('utf8')
    gates = script[script.index('),w=function(b){') + 4:script.index(';return{needModelIdObj')]
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
        page = browser.new_page()
        # No native layout or audio. The template's off/hide classes and the
        # detail view's inline display switches control button admission.
        page.set_content('<style>body {display:none}</style>')
        page.add_script_tag(path=web / 'js/libs/underscore-min.js')
        page.evaluate("""template => {
          const a=window.common={doc:document,location:'CharaCollection',isScrolled:()=>false,
            addClass:(el,c)=>el?.classList.add(c),removeClass:(el,c)=>el?.classList.remove(c),
            storage:{userSectionList:{toJSON:()=>[]}}};
          const cmd={stopVoice(){},endL2d(){},startVoice:k=>window.cue=k,
            startL2d:b=>window.cue=b.key,storyMotionL2dVoice:b=>window.cue=b.voice};
          const mvc={View:{extend:x=>x},Model:{extend:x=>x}};
          window.define=(lib,fn)=>window.Detail=fn(_,mvc,a,{},cmd,template);
        }""", voice)
        page.add_script_tag(path=web / 'js/view/collection/CollectionDetailView.js')
        page.add_script_tag(content='const g=_,a=common,unlock=' + gates + ';')
        buttons = page.evaluate("""models => {
          const keys={};
          for (const model of models) {
            document.body.innerHTML='<div id="cardDetail"><div id="cardDetailWrap" class="voice">'+
              '<div class="live2dBtns"><div class="current"></div></div><div id="panel"></div></div></div>';
            const view=Object.create(Detail);
            view.model={toJSON:()=>model};
            view.el=document.getElementById('cardDetail');
            view.$el={html:t=>document.getElementById('panel').innerHTML=t};
            view.initialize();view.render();unlock(model);view.cnGateObs?.disconnect();
            for (const outfit of model.currentCard.live2dList) {
              const button=document.createElement('div');
              button.dataset.live2did=outfit.live2dId;
              document.querySelector('.live2dBtns').appendChild(button);
              view.live2dChange({currentTarget:button,preventDefault(){}});
              for (const item of view.el.querySelectorAll('.voiceBtn')) {
                if(item.closest('.off,.hide,[style*="display: none"]'))continue;
                window.cue=null;
                view.voiceStart({currentTarget:item,preventDefault(){}});
                if(!cue?.startsWith('vo_char_'+model.charaId+'_'))throw Error(item.outerHTML);
                keys[cue]=item.textContent.trim();
              }
            }
          }
          return keys;
        }""", models)
        browser.close()
    if not buttons:
        raise ValueError('No gallery buttons found')
    print('Gallery preset', preset, 'characters', len(models), 'unique buttons', len(buttons))
    return buttons


def audit(web, gaps=None, *, all_voices=False, gallery=None):
    if gaps:
        gaps = export_path(web, gaps)
    talk = web / 'talk'
    source = (talk / 'lines.js').read_text('utf8')
    index = table(source, 'window.mgLines=')
    extras = table(source, EXTRA)
    modes = table(source, NATIVE)
    if modes != native_groups(talk, source):
        raise ValueError('Native caption map does not match the staged general scripts')
    roster, physical = verified(), recorded()
    if not roster <= physical or not extras.keys() <= physical or extras.keys() & index.keys():
        raise ValueError('Unexpected overlap or unknown recording')
    for original, copy in identical_recordings():
        if not usable(index[copy][0]) or not usable(index[original][0]):
            raise ValueError('Missing equivalent caption ' + copy)
    base = {k for k, line in index.items() if line and usable(line[0])} & physical
    pure = {k for k, text in extras.items() if usable(text)}
    catalog = parse(web / 'master.bin')
    master = catalog['tables']
    fallback = master_messages(master['chara'], roster) - base - pure
    available = base | pure | fallback
    costume = {k for k in roster if k[13:15] != '00'}
    print('Effective general scripts', len(modes), 'native modes',
          dict(Counter(mode for by_model in modes.values() for mode in by_model.values())))
    print('Physical cues with text', len(base), 'caption-only', len(pure),
          'additional master messages', len(fallback))
    for label, scope in [('General roster', roster), ('Default bank', roster - costume),
                         ('Other banks', costume), ('All physical cues', physical)]:
        print(f'{label}: {len(scope & available)}/{len(scope)}; missing {len(scope - available)}')
    missing = (physical if all_voices else roster) - available
    if gallery:
        buttons = gallery_buttons(web, catalog, gallery)
        playable = buttons.keys() & physical
        missing = playable - available
        print('Gallery recordings with text', len(playable & available), '/', len(playable),
              'missing', len(missing), 'owners', len({k[8:12] for k in missing}))
        print('Button requests outside recording inventory', sorted(buttons.keys() - physical))
    if gaps:
        names = {str(r['id']): r.get('name', '') for r in
                 json.loads((web / 'js/libs/charaList.json').read_bytes())}
        outfits = {str(r['charaId']) + ':' + r['live2dId']: r.get('description', '') for r in
                   json.loads((web / 'js/libs/live2dList.json').read_bytes())}
        gaps.parent.mkdir(parents=True, exist_ok=True)
        with gaps.open('w', encoding='utf-8-sig', newline='') as out:
            tsv = writer(out, delimiter='\t')
            tsv.writerow(['角色', '角色ID', '语音库', '对应装束', '槽号', '完整录音ID', '含此录音的动作组文件数']
                         + (['按钮文字'] if gallery else []))
            for key in sorted(missing):
                owner, bank = key[8:12], key[13:15]
                model = owner + ':' + bank
                tsv.writerow([names.get(owner, ''), owner, bank,
                              outfits.get(model) or master['live2d'].get(model, {}).get('description', ''),
                              key[16:], key, sum(key in row for row in modes.values())]
                             + ([buttons[key]] if gallery else []))
        print(len(missing), 'missing captions exported to', gaps)
    return missing


if __name__ == '__main__':
    p = ArgumentParser(description=__doc__)
    p.add_argument('web', type=Path)
    p.add_argument('--gaps', type=Path, help='export uncovered cues (TSV, defaults to the general roster)')
    scope = p.add_mutually_exclusive_group()
    scope.add_argument('--all-voices', action='store_true', help='include all physical cues in --gaps')
    scope.add_argument('--gallery', choices=('full', 'progress'),
                       help='gallery JS button audit for a built-in preset (requires Playwright)')
    p.add_argument('--voices', type=Path, help='cn_voice_01.zip or extracted sound_native/voice')
    args = p.parse_args()
    if args.voices:
        if args.voices.is_dir():
            check_voice_files(lambda cue: (args.voices / (cue + '_hca.hca')).read_bytes())
        else:
            with ZipFile(args.voices) as z:
                check_voice_files(lambda cue: z.read('madomagi/resource/sound_native/voice/' + cue + '_hca.hca'))
    audit(args.web, args.gaps, all_voices=args.all_voices, gallery=args.gallery)
