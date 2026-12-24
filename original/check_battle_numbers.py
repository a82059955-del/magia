"""Read-only checks on the reviewed Android archive and local CN export index."""
import argparse
import csv
import hashlib
import subprocess
from zipfile import ZipFile

SOURCE = '0b13d42a154d5de15748c03167aaaada8da6fac8ade64f5007af92a34c129dc0'


def check(source, index, exports):
    with open(source, 'rb') as stream:
        if hashlib.file_digest(stream, 'sha256').hexdigest() != SOURCE:
            raise ValueError("unexpected Android source")
    with ZipFile(source) as z:
        js = z.read('offline/src/battle.js').decode()
        if any(n.endswith(('.so', '.apk')) for n in z.namelist()):
            raise ValueError('unexpected binary in source')
    # Run only the panel helpers of the digest-pinned input, with no app state.
    helpers = js[js.index('  function integer('):js.index('  function one(')]
    subprocess.run(['node', '-'], input=helpers + """
const assert = require('node:assert/strict');
let n=0;
for(const v of [0,999,1000,1001,12345678,2147483647000])
  for(const q of [-1000,-50,0,150])
    for(const f of [-1000,-200,0,100,400]) {
      const b=BigInt(v)*BigInt(1000+q)*BigInt(1000+f)/1000000000n;
      assert.equal(finalPanel(v,q,f),Math.min(Number(b),2147483647));
      n++;
    }
console.log('Android finalPanel cases:', n);
""", text=True, check=True)
    with open(index, encoding='utf-8-sig', newline='') as stream:
        rows = list(csv.reader(stream))[1:]
    with open(exports, encoding='utf-8') as stream:
        names = set(stream.read().splitlines())
    if len(rows) != 4248 or len({r[8] for r in rows}) != 4248:
        raise ValueError('unexpected Qb index')
    for row in rows:
        if row[8] not in names and row[8].removeprefix('_') not in names:
            raise ValueError('missing export ' + row[0])
    for i in ('Q0885','Q0884','Q0650','Q0620','Q0619'):
        print(i, next(row[7] for row in rows if row[0] == i))
    print('CN matched exports:', len(rows))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('source_zip', 'symbols_csv', 'arm64_exports_txt'):
        parser.add_argument(arg)
    args = parser.parse_args()
    check(args.source_zip, args.symbols_csv, args.arm64_exports_txt)
