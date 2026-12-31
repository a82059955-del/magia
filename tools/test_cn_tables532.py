"""python3 tools/test_cn_tables532.py <CN build 92> <Android 1.8.5 APK> <staged www/magica or --android185>

Check original and projected definitions against each client's SkillDataPackTable,
sub tables and target parser. This verifies table membership, not runtime effects.
"""
from collections import Counter
from pathlib import Path
import json
import re
import struct
import subprocess
import sys
from zipfile import ZipFile


def android_tables(image):
    assert image[:6] == b'\x7fELF\x02\x01' and struct.unpack_from('<H',image,18)[0] == 183
    # Use virtual addresses for RELA slots and resolve both table and
    # string addresses via file-backed PT_LOAD segments.
    segments = []
    ph, sh = struct.unpack_from('<QQ',image,32)
    phsize, phcount, shsize, shcount = struct.unpack_from('<4H',image,54)
    for i in range(ph,ph+phsize*phcount,phsize):
        kind, _, file, vm, _, length = struct.unpack_from('<II4Q',image,i)
        if kind == 1:
            segments.append((vm, vm+length, file-vm))

    def offset(address):
        for low, high, delta in segments:
            if low <= address < high:
                return address+delta
        raise ValueError(f'unmapped Android address {address:#x}')

    pointers = {}
    for i in range(sh,sh+shsize*shcount,shsize):
        if struct.unpack_from('<I',image,i+4)[0] != 4:  # SHT_RELA
            continue
        start, size = struct.unpack_from('<QQ',image,i+24)
        for p in range(start,start+size,24):
            slot, kind, value = struct.unpack_from('<QQq',image,p)
            if kind == 1027 and (0x1c3fef0 <= slot < 0x1c40148 or 0x1d05258 <= slot < 0x1d056c0):
                pointers[slot] = offset(value)

    # getArtSub returns word +8 of each 24-byte code record. Both
    # setTargetTimes implementations remove a last digit '1' through '9'.
    assert struct.unpack_from('<I',image,0xa14c34)[0] == 0xb9400900
    assert struct.unpack_from('<3I',image,0xa10a04) == (0x5100c509,0x7100253f,0x54000382)
    return read_tables(image,offset,pointers.__getitem__,0x1c3fef0,25,[
        0x1d05258,0x1d052a8,0x1d052d0,0x1d05300,0x1d053e0,0x1d05588,
        0x1d055c0,0x1d055e0,0x1d055f8,0x1d05620,0x1d056c0])


def cn_tables(image):
    assert struct.unpack_from('<II',image) == (0xfeedfacf,0x100000c)
    assert struct.unpack_from('<I',image,0x2dc324)[0] == 0xb9400900
    assert struct.unpack_from('<3I',image,0x189828) == (0x5100c6a8,0x7100251f,0x54000442)

    def pointer(slot):
        return struct.unpack_from('<Q',image,slot)[0]-0x100000000

    return read_tables(image,lambda a:a,pointer,0xf89830,22,[
        0x1165fb8,0x1166008,0x1166030,0x1166060,0x11660e8,0x1166258,
        0x1166290,0x11662b0,0x1166350])


def read_tables(image,offset,pointer,base,count,bounds):
    def name(slot):
        start = pointer(slot)
        assert 0 < start < len(image), hex(slot)
        text = image[start:image.index(b'\0',start,start+64)].decode('ascii')
        assert re.fullmatch('[A-Z0-9_]+',text), (hex(slot),text)
        return text

    arrays = []
    for index,(start,end) in enumerate(zip(bounds,bounds[1:])):
        # The condition table directly abuts DRAW. All others have a
        # trailing null slot, including the zero-terminated target table.
        stop = end if index == 4 else end-8
        arrays.append({name(slot) for slot in range(start,stop,8)})
    targets = arrays.pop()
    attack,heal,revoke,stats,*rest = arrays
    # getArtSub assigns distinct indices to buffs and debuffs, but they
    # share one native stat vocabulary. Group 0 has no subtype lookup.
    subs = [None,attack,heal,revoke,stats,stats,*rest]
    codes = {}
    for slot in range(base,base+count*24,24):
        group = struct.unpack_from('<I',image,offset(slot)+8)[0]
        codes[name(slot)] = subs[group]
    assert len(codes) == count
    return codes,targets


def issue(row,tables):
    codes, targets = tables
    code,sub,target = row['code'],row.get('sub'),row.get('target')
    if code not in codes:
        return 'code'
    # OTHER has no Qb subtype table. Its metadata (quest bonuses, rewards
    # and formation) cannot be certified as combat effects by this audit.
    if codes[code] is not None:
        if sub is None and code == 'ATTACK':
            sub = 'NONE'
        if sub not in codes[code]:
            return 'sub'
    elif code != 'OTHER' and sub is not None:
        return 'sub'
    if target is None and code == 'OTHER':
        return None
    if not target or re.sub(r'[1-9]$','',target) not in targets:
        return 'target'


def validate(rows,tables,label):
    failures = [(row['artId'],field,row.get(field),row['code'])
                for row in rows if (field := issue(row,tables))]
    assert not failures, (label,len(failures),failures[:20])
    print(label,len(rows),'definitions,',sum(row['code']=='OTHER' for row in rows),
          'OTHER without a combat subtype table, no unknown code/sub/target')


def check(original,projected,android,cn):
    assert original and projected
    validate(original,android,'Android')
    validate(projected,cn,'CN92')
    diff = Counter((row['code'],row.get('sub')) for row in original if issue(row,cn))
    print('Definitions requiring adaptation',sum(diff.values()),
          json.dumps({f'{c}/{s}':n for (c,s),n in sorted(diff.items())}))
    # Compare full definitions as multisets. Event variants can reuse
    # an art ID with different values. A map keyed by ID loses those rows.
    def key(row):
        return json.dumps(row,sort_keys=True)
    for code in ('DEBUFF','CONDITION_BAD'):
        expected = Counter()
        native = 0
        changed = Counter()
        for row in original:
            if row['code'] != code:
                continue
            if issue(row,cn):
                changed[row['sub']] += 1
                if code == 'DEBUFF':
                    row = dict(row,sub='WEAK_WATER',effect=0)
                else:
                    assert row['sub'] == 'DAMAGE_UP_BAD_NUM'
                    row = dict(row,sub='DEBUFF')
            else:
                native += 1
            expected[key(row)] += 1
        actual = Counter(key(row) for row in projected if row['code'] == code)
        assert actual == expected,(code,(expected-actual).most_common(3),(actual-expected).most_common(3))
        print(code,sum(actual.values()),'native unchanged',native,'adapted',dict(changed))


if __name__ == '__main__':
    cn = cn_tables(Path(sys.argv[1]).read_bytes())
    with ZipFile(sys.argv[2]) as apk:
        android = android_tables(apk.read('lib/arm64-v8a/libmadomagi_native.so'))
        compact = apk.read('assets/magia/offline/catalog.json') if sys.argv[3]=='--android185' else None
    script = Path(__file__).with_name('audit_cn_effects53.cjs')
    data = json.loads(subprocess.check_output(['node',script,sys.argv[3],'--engine'],input=compact))
    if compact:
        subprocess.run(['node',script,sys.argv[3]],input=compact,check=True)
    check(data['original'],data['projected'],android,cn)
