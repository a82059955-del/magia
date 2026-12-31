"""Usage: python3 tools/test_cn_v497.py <unmodified CN build 92>. Requires node."""
from pathlib import Path
import struct
import subprocess
import sys
from cn_battle_v497 import stage, previous, SITES, COUNTERS

src = Path(sys.argv[1]).read_bytes()
out = stage(src)
old = previous(src)
assert len(src) == len(out)
assert src[0x55fe0:0x56540] == out[0x55fe0:0x56540]
assert out[0x20e114:0x20e344] == old[0x20e114:0x20e344]
assert out[0x20d4cc:0x20d54c] == old[0x20d4cc:0x20d54c]
for pc in (0x109944, 0x20d63c, 0x20e378, 0x141ecc, 0xf728d0):
    bad = bytearray(src)
    bad[pc] ^= 1
    try:
        stage(bad)
    except ValueError:
        continue
    raise AssertionError(hex(pc))


def word(pc):
    return struct.unpack_from('<I', out, pc)[0]


def signed(x, bits):
    sign = 1 << (bits-1)
    return (x & (2*sign-1)) - ((x & sign) << 1)


def branch(pc):
    op = word(pc)
    assert op >> 26 in (5, 37)
    return pc + signed(op, 26)*4


def conditional(pc):
    return pc + signed(word(pc) >> 5, 19)*4


# Execute just the staged list edits with native calls modeled at their
# actual addresses. A released effect or freed list record cannot be read.
manager = 0x1000
pool = 0x3000
mem = {manager: manager, manager+8: manager, manager+16: 0, manager+32: 0,
       pool+1368: 0x7777}
counts = [0]*6
refs = {}
records = set()
allocations = 0
reenter = False


def run(pc, a, b, stop):
    global allocations, reenter
    r = [0]*32
    r[19], r[20] = a, b
    if pc == 0x20e344:
        r[21] = mem[b+16]
    sp = 0x8000
    eq = False
    for _ in range(5000):
        if pc == stop:
            assert sp == 0x8000
            return r
        if pc in (0xce515c, 0xce512c, 0x9fa1a8, 0x9fa1b8, 0x7777):
            obj = r[0]
            if pc == 0xce515c:
                assert obj == 24
                allocations += 1
                r[0] = 0x10000 + allocations*32
                records.add(r[0])
            elif pc == 0xce512c:
                records.remove(obj)
                for offset in (0,8,16):
                    del mem[obj+offset]
            elif pc == 0x9fa1a8:
                refs[obj] += 1
            elif pc == 0x9fa1b8:
                refs[obj] -= 1
                assert refs[obj] >= 0
                if not refs[obj]:
                    del mem[obj]
            else:
                assert refs[obj] > 0
                it = mem[manager+8]
                while it != manager:
                    assert mem[it+16] != obj
                    it = mem[it+8]
                if reenter:
                    reenter = False
                    run(0x20d464, manager, 0, 0x20d4cc)
            pc = r[30]
            continue
        op = word(pc)
        nxt = pc+4
        d, n, m = op & 31, (op>>5)&31, (op>>16)&31
        if op >> 26 in (5,37):
            if op >> 26 == 37:
                r[30] = nxt
            nxt = branch(pc)
        elif op == 0xd63f0100:
            r[30], nxt = nxt, r[8]
        elif op & 0xffe0ffff == 0xeb00029f:
            eq = r[20] == r[m]
        elif op >> 24 == 0x54:
            assert d in (0,1)
            if eq != bool(d):
                nxt = conditional(pc)
        elif op & 0xffe0ffe0 == 0xaa0003e0:
            r[d] = r[m]
        elif op == 0x52800300:
            r[0] = 24
        elif op & 0x9f000000 == 0x90000000:
            r[d] = (pc & ~4095) + ((((op>>5)&0x7ffff)*4 + ((op>>29)&3))<<12)
            assert r[d] == COUNTERS
        elif op >> 22 in (0xb9400000>>22, 0xb9000000>>22):
            assert r[n] == COUNTERS
            i = (op>>10)&4095
            if op & 0x400000:
                r[d] = counts[i]
            else:
                counts[i] = r[d]
        elif op >> 24 in (0x91,0xd1,0x11):
            r[d] = (sp if n == 31 else r[n]) + (-1 if op>>24 == 0xd1 else 1)*((op>>10)&4095)
        elif op >> 24 == 0xf9:
            p = r[n] + 8*((op>>10)&4095)
            if op & 0x400000:
                r[d] = mem[p]
            else:
                mem[p] = r[d]
        elif op >> 24 in (0xa9,0xa8):
            mode = (op>>23)&3
            delta = 8*signed(op>>15,7)
            p = (sp if n == 31 else r[n]) + (0 if mode==1 else delta)
            t = (op>>10)&31
            if op & 0x400000:
                r[d],r[t] = mem[p],mem[p+8]
            else:
                mem[p],mem[p+8] = r[d],r[t]
            if mode != 2:
                assert n == 31
                sp += delta
        else:
            raise AssertionError((hex(pc), hex(op)))
        pc = nxt
    raise AssertionError("loop")


for cycle in range(20):
    for i, site in enumerate(SITES):
        effect = 0x4000 + 32*i
        mem[effect] = pool
        refs[effect] = 2  # tree and pending autorelease
        args = (manager,effect) if i < 2 else (effect,manager)
        regs = run(site, *args, site+40)
        assert tuple(regs[19:21]) == args and refs[effect] == 3
        refs[effect] -= 2  # drop tree and drain pool before manager
    assert mem[manager+16] == 6
    reenter = bool(cycle%2)
    middle = mem[mem[manager+8]+8]
    after = mem[middle+8]
    regs = run(0x20e344,manager,middle,0x20e418 if reenter else 0x20e384)
    if not cycle%2:
        assert regs[20] == after and mem[manager+16] == 5
    run(0x20d464,manager,0,0x20d4cc)
    assert not records and not any(refs.values())
    assert mem[manager] == mem[manager+8] == manager and mem[manager+16] == 0
    assert counts[3] == counts[4] == 6*(cycle+1)

assert conditional(0x1098b0) == 0x109954  # unpooled init failure
assert conditional(0x109900) == 0x109944
failure = branch(0x109944)
assert word(failure+16) == 0xd2800013 and branch(failure+20) == 0x1099dc
assert out[0x1099dc:0x1099f0] == src[0x1099dc:0x1099f0]
assert branch(branch(0x1098a8)+20) == 0x1098ac
assert branch(branch(0x109aa4)+16) == 0x1ec3a4
assert word(0x141ecc) == 0xf901727f
for pc, target in ((0x418e8,0x41920),(0x41ae4,0x41b1c),(0x42010,0x42048)):
    assert word(pc)>>24 == 0x35 and conditional(pc)==target
for pc in (0x41904,0x41af8,0x4202c):
    assert branch(branch(pc)+16) == 0x938c30 and branch(pc+4) == 0x932b28

boot = (Path(__file__).resolve().parents[1]/'original/cn-offline/MagiaWebBoot.js').read_text()
code = boot[boot.index('const suspect32='):boot.index('async function prepareBattle32')]
subprocess.run(['node'],input=code+"""
const assert=require('node:assert/strict'), window={};
for(const active of [false,true]){
  const data={artList:[{artId:1,code:'BUFF',sub:'ATTACK',effect:99}],
    memoriaList:[1,2,3,4].map(id=>({memoriaId:id,type:id===4?'ABILITY':'SKILL',
      displayType:id===3?'EMOTION':'NORMAL',artList:[1]})),
    playerList:[[3,1,4,2],[1,3,4],[3,4],[1,2,3]].map(memoriaList=>({memoriaList})),
    waveList:[{enemyList:[{memoriaList:[3,1,2]}]}]};
  const copy=JSON.stringify(data), result=questEffects32(data,1011011,active);
  assert.deepEqual(result.playerList.map(x=>x.memoriaList),[[1,4,2],[1,3,4],[3,4],[1,2]]);
  assert.deepEqual(result.waveList,data.waveList);
  assert.deepEqual(result.memoriaList,data.memoriaList);
  assert.equal(JSON.stringify(data),copy);
}
""",text=True,check=True)
print('V49.7: 120 manager records balanced, nested clear, factory, UI and skill checks passed')
