"""Compare the reviewed v1.8.5 APK with the private CN ARM64 symbol index."""
import csv
import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile
from zipfile import ZipFile

APK = '923c36b41c545b218a06a33918f4c7c47e231488460a550969d1aab0c4179e44'
LIBS = {
    'arm64-v8a': '7dcd162c2c106aba88e62e4af3e52d2c512efb0fc31229cb39fca60f8ed742d7',
    'armeabi-v7a': 'f2b89226d8ad2c5190692567755f0cb948ac4b9c90fdb716fd87b95037ac4898',
}


def symbols(path):
    text = subprocess.check_output(['readelf','--dyn-syms','--wide',path], text=True)
    names = sorted({a[7] for line in text.splitlines() if len(a := line.split()) >= 8
                    and a[4] in ('GLOBAL','WEAK') and a[6] != 'UND'})
    pretty = subprocess.check_output(['c++filt'], input='\n'.join(names)+'\n', text=True)
    return {n:s.replace('std::__ndk1::','std::__1::')
            for n,s in zip(names, pretty.splitlines(), strict=True) if s.startswith('Qb')}


def run(apk, index):
    with open(apk,'rb') as stream:
        if hashlib.file_digest(stream,'sha256').hexdigest() != APK:
            raise ValueError('APK digest mismatch')
    with open(index,encoding='utf-8-sig',newline='') as stream:
        rows = list(csv.reader(stream))[1:]
    if len(rows) != 4248 or len({r[8] for r in rows}) != 4248:
        raise ValueError('unexpected CN index')
    with tempfile.TemporaryDirectory() as temp, ZipFile(apk) as z:
        for abi,digest in LIBS.items():
            data = z.read('lib/'+abi+'/libmadomagi_native.so')
            if hashlib.sha256(data).hexdigest() != digest:
                raise ValueError(abi+' digest mismatch')
            path = Path(temp)/abi
            path.write_bytes(data)
            names = symbols(path)
            print(abi, len(data), 'bytes, Qb:',len(names))
            if abi == 'arm64-v8a':
                android = names
    a = set(android.values())
    b = {r[7] for r in rows}
    print('Exact ABI names:',sum(r[8].removeprefix('_') in android for r in rows))
    print('CN rows with matching signature:',sum(r[7] in a for r in rows))
    print('Unique Android / CN / common:',len(a),len(b),len(a & b))
    print('| 国服分组 | 国服条目 | 安卓有对应签名 |')
    print('| --- | ---: | ---: |')
    for group in dict.fromkeys(r[1] for r in rows):
        subset = [r for r in rows if r[1] == group]
        print(f'| {group} | {len(subset)} | {sum(r[7] in a for r in subset)} |')


if __name__ == '__main__':
    run(*sys.argv[1:])
