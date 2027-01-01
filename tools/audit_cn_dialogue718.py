# SPDX-License-Identifier: GPL-3.0-only
"""Read the 43 Daily Tower editions missing captions in the Android 1.8.9 release."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from zipfile import BadZipFile, ZipFile

from parse_master_bin import parse


EVENTS = {
    1140, 1141, 1142, 1144, 1147, 1150, 1153, 1154, 1157, 1159, 1160,
    1161, 1164, 1165, 1166, 1167, 1171, 1172, 1173, 1176, 1178, 1179,
    1180, 1181, 1182, 1184, 1185, 1188, 1189, 1193, 1195, 1199, 1200,
    1201, 1203, 1204, 1205, 1206, 1208, 1209, 1211, 1212, 1215,
}
SHOT = 'madomagi/resource/scenario/json/oneShot/'
MODES = {'CHALLENGE': (90, 30), 'EXCHALLENGE': (95, 40), 'ENDLESSCHALLENGE': (98, 50)}


def check(ok, reason):
    if not ok:
        raise SystemExit('REVIEW required: ' + reason)


def in_scope(key):
    return int(key) // 100 - 4000 in EVENTS


def sections(master):
    return {int(k): v for k, v in master['tables']['section'].items()
            if v.get('questType') == 'DAILYTOWER' and v.get('eventId') in EVENTS}


def display_keys(js, master, rows):
    # Pin only the selector that this static mapping mirrors. Do not execute input JS.
    selector = js[js.find('function actorKey717('):js.find('function showDialogue717(')]
    check(sha256(selector.encode()).hexdigest() ==
          'e4d08f273b613b6cb7a491080703b2220cad3a06e3bb28c52d1b2c78a2eaf9a6'
          and 'a.key=cnAtom?cnAtom.native.key:actorKey717(d,z);' in js, 'iOS display selector changed')
    keys = set()
    for sid, row in rows.items():
        eid = int(row['eventId'])
        event = master['dailyTowerEvents'][str(eid)]['event']
        check(event['eventType'] == 'DAILYTOWER' and event['eventId'] == eid and
              sid // 100 == eid + 4000 and row['sectionId'] == sid, f'section {sid}')
        mode = row['parameter'].split('=')[-1]
        key = sid
        if mode != 'NORMAL':
            old, new = MODES[mode]
            check(sid % 100 == old and event['parameterMap'][mode + 'SECTIONID'] == str(sid)
                  and not (old == 98 and eid in (1165, 1179)), f'display key {sid}')
            key = sid - old + new
        keys.add(key)
    check(len(keys) == len(rows), 'duplicate display key')
    return keys


def ios_inputs(web, tmp):
    script = 'js/event/dailytower/EventDailyTowerTop.js'
    if web.is_dir():
        return parse(web / 'master.bin'), (web / script).read_text('utf8')
    # Read only these two members without unpacking any archive-provided paths.
    with ZipFile(web) as ipa:
        names = ipa.namelist()
        hits = [n for n in names if re.fullmatch(r'Payload/[^/]+[.]app/offline-web/www/magica/master[.]bin', n)]
        check(len(hits) == 1, 'expected one iOS master')
        js = hits[0].removesuffix('master.bin') + script
        check(names.count(js) == 1, 'expected one iOS Daily Tower script')
        catalog = Path(tmp) / 'master.bin'
        catalog.write_bytes(ipa.read(hits[0]))
        return parse(catalog), ipa.read(js).decode('utf8')


def audit(args):
    with ZipFile(args.apk) as apk, TemporaryDirectory() as tmp:
        catalog = Path(tmp) / 'catalog.bin'
        catalog.write_bytes(apk.read('assets/magia/offline/catalog.json'))
        rows = sections(parse(catalog))
        master, js = ios_inputs(args.web, tmp)
    counts = Counter(int(r['eventId']) for r in rows.values())
    normal = sum(r['parameter'] == 'DAILYTOWERTYPE=NORMAL' for r in rows.values())
    check(counts.keys() == EVENTS and len(rows) == 225 and normal == 98, 'event or section coverage')
    for sid, row in rows.items():
        check(not row.get('message') and not row.get('cnSelectionAtoms'), f'caption candidate {sid}')
    check(rows == sections(master), 'Android and iOS sections differ')
    keys = display_keys(js, master, rows)
    print(f'{len(counts)} events, {len(rows)} matching sections ({normal} normal, {len(rows)-normal} challenge), 0 captions')

    with ZipFile(args.source) as source:
        def table(name):
            return json.loads(source.read('offline/data/' + name + '.json'))['rows']
        for name, expected in [('event-selection-atoms', 279), ('daily-selection-original-history', 68),
                               ('daily-selection-early-save-masters', 27), ('daily-selection-early-tail-masters', 23)]:
            records = table(name)
            for item in records:
                row = item.get('section', item)
                check(row['eventId'] not in EVENTS, f'{name} candidate for {row["eventId"]}')
            check(len(records) == expected, f'{name} changed')
        speakers = [r for r in table('activity-selection-speakers') if r['eventId'] in EVENTS]
        check(len(speakers) == 96, 'speaker table changed')
    overlay = json.loads(args.totentanz.read_text('utf-8-sig'))
    for row in overlay:
        check(not in_scope(row['sectionId']), f'Totentanz candidate {row["sectionId"]}')
    check(len(overlay) == 1580, 'Totentanz sectionList changed')
    print('No matching Android selection atoms or historical rows. No matching Totentanz section IDs.')

    shots = {}
    with ZipFile(args.scenario) as archive:
        for entry in archive.infolist():
            match = re.search(r'/oneShot/(\d{6})(?!\d)', entry.filename)
            if not match or not in_scope(match[1]):
                continue
            key = int(match[1])
            check(entry.filename == SHOT + f'{key}.json', f'new oneShot variant {entry.filename}')
            check(key not in shots, f'duplicate oneShot {key}')
            raw = archive.read(entry)
            obj = json.loads(raw)
            # Reject added content at any level, including text/voice in a second cue.
            pose = obj['story']['group_1'][0]['chara'][0]
            numeric = ('cheek', 'eyeClose', 'id', 'motion', 'pos', 'posY', 'soulGem', 'tear')
            check(obj == {'story': {'group_1': [{'chara': [pose]}]}, 'version': 2}
                  and set(pose) == {*numeric, 'face'} and all(type(pose[k]) is int for k in numeric)
                  and re.fullmatch(r'mtn_ex_\d+\.exp\.json', pose['face']), f'text, voice or new cue in {key}')
            shots[key] = (pose['id'], sha256(raw).hexdigest())
    check(keys <= shots.keys() and shots.keys() - keys == {519951}
          and shots[519951][0] == 100703, 'oneShot coverage or unbound 519951 changed')
    for row in speakers:
        key = row['sectionId']
        check(set(row['after']) == {'charaId', 'charaName', 'defaultCardId'} and
              shots[key] == (row['source']['modelId'], row['source']['oneShotSha256']), f'speaker {key}')
    print(f'{len(speakers)} speaker-only bindings, {len(keys)} display keys, {len(shots)} poses, '
          '0 text or voice cues. Unbound 519951 uses model 100703.')
    if args.by_event:
        print('event  sections  oneShots')
        per_event = Counter(k // 100 - 4000 for k in shots)
        for eid in sorted(EVENTS):
            print(f'{eid}   {counts[eid]:8}  {per_event[eid]:8}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg, label in [('apk', 'Android 1.8.9 APK'), ('source', '1.8.9 current-source ZIP'),
                       ('scenario', 'cn_scenario_update.zip'), ('totentanz', 'en-data sectionList.json'),
                       ('web', 'built IPA or staged www/magica')]:
        parser.add_argument(arg, type=Path, help=label)
    parser.add_argument('--by-event', action='store_true')
    try:
        audit(parser.parse_args())
    except (BadZipFile, OSError, KeyError, TypeError, IndexError, ValueError, AssertionError) as exc:
        raise SystemExit(f'REVIEW required: unexpected input ({exc})') from exc
