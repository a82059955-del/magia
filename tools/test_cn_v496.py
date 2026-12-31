"""Run with the original CN build 92 executable. Requires Node.js."""
from pathlib import Path
import struct
import subprocess
import sys

from cn_battle_v496 import stage, stage495

src = Path(sys.argv[1]).read_bytes()
out = stage(src)
prior = stage495(src)
assert out[0x55fe0:0x56540] == src[0x55fe0:0x56540]
assert prior[0x55fe0:0x56540] != out[0x55fe0:0x56540]
prior[0x55fe0:0x56540] = src[0x55fe0:0x56540]
for pc in (0x1ec184, 0x1ec198, 0x1ec1a4):
    prior[pc:pc+4] = out[pc:pc+4]
assert prior == out

# Follow the actual factory branches, mocking only init and load outcomes.
def factory(init, load):
    pc = 0x1ec184
    calls = []
    node = True
    for _ in range(16):
        op = struct.unpack_from('<I', out, pc)[0]
        if pc == 0x1ec184:
            assert op & 0xff00001f == 0x34000000
            pc += 4 if init else 4 * ((op >> 5) & 0x7ffff)
        elif pc == 0x1ec190:
            assert op == 0x94000031
            calls.append('load')
            pc += 4
        elif pc == 0x1ec194:
            assert op & 0xfff8001f == 0x37000000
            pc += 4 * ((op >> 5) & 0x3fff) if load else 4
        elif op >> 26 == 5:
            pc += 4 * (op & 0x3ffffff)
        elif pc == 0x1ec1a4:
            assert op >> 26 == 37 and pc + 4 * (op & 0x3ffffff) == 0x1ec43c
            calls.append('delete')
            pc += 4
        elif pc == 0x1ec1a8:
            assert op == 0xd2800013
            node = False
            pc += 4
        elif pc == 0x1ec1ac:
            return node, calls
        else:
            assert pc in (0x1ec188, 0x1ec18c, 0x1ec1a0)
            pc += 4
    raise AssertionError('unexpected loop')


assert factory(False, False) == (False, ['delete'])
assert factory(True, False) == (False, ['load'])
assert factory(True, True) == (True, ['load'])
for pc in (0x1ec198, 0xf8fd18, 0xf8f828, 0x560f0):
    bad = bytearray(src)
    bad[pc] ^= 1
    try:
        stage(bad)
    except ValueError:
        continue
    raise AssertionError(hex(pc))

boot = (Path(__file__).resolve().parents[1] / 'original/cn-offline/MagiaWebBoot.js').read_text()
code = boot[boot.index('const suspect32='):boot.index('async function prepareBattle32')]
subprocess.run(['node'], input=code + """
const assert=require('node:assert/strict'), log=[];
const window={__mgStory18:(phase,tag,n)=>log.push([tag,n])};
const data={
  artList:[{artId:1,code:'BUFF',sub:'ATTACK',effect:99}],
  memoriaList:[1,2,3,4,5].map(id=>({memoriaId:id,type:id===4?'ABILITY':'SKILL',artList:id===5?[]:[1]})),
  playerList:[[5,1,'1',4,'2',3,4],[3,2,1],[1],[4],[]].map(memoriaList=>({memoriaList})),
  waveList:[{enemyList:[{memoriaList:[3,2,1]}]}]
};
const original=JSON.stringify(data);
for(const active of [false,true]){
  const result=questEffects32(data,1011011,active);
  assert.deepEqual(result.playerList.map(p=>p.memoriaList),[[1,4,'2',4],[3,2],[1],[4],[]]);
  assert.deepEqual(result.waveList,data.waveList);
  assert.deepEqual(result.memoriaList,data.memoriaList);
  assert.deepEqual(result.artList,data.artList);
  assert.equal(JSON.stringify(data),original);
}
assert.deepEqual(log.filter(([k])=>k==='271_overflow496').map(x=>x[1]),[3,1,3,1]);
""", text=True, check=True)
print('CN layout, factory paths, input rejection and active skill ownership passed')
