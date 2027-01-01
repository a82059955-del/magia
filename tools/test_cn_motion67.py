# SPDX-License-Identifier: GPL-3.0-only
"""python3 tools/test_cn_motion67.py [<CN build 92> <Android 1.8.5 APK>]"""
from hashlib import sha256
import os
from pathlib import Path
from struct import iter_unpack, unpack_from
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from cn_battle_v66 import stage
from cn_draws60 import _branch
import cn_motion67 as motion


def check_android(image):
    # Attack start and completion, commonAttack, melee and frame callbacks,
    # getAttackGrid/getUnitGrid, both positions and getAttackMoveTypeFromDisc.
    for start, stop, digest in (
        (0xa287c0, 0xa28a5c, '2dcbcd6caefdbc04711d82406f91eb085c441f8ea4f9535dbf74f2260fc99888'),
        (0xa28a5c, 0xa28b3c, 'df913888569d1df870772c63d87f4020f91d876a1d8a33562319ea0169659954'),
        (0xa28bfc, 0xa28d5c, 'fba489991cbbc23562ea85845eca1cf4c9abee80d3c9feeb45c25a1337e0c746'),
        (0xa28d5c, 0xa29020, 'fab8b4bccc15383861e7de15d3d762631a87fbbb2fb76ba0def9b01e23826624'),
        (0xabc26c, 0xabc7f4, 'a590f9431eb4bf13f01119b939335b71866a2715a9cc4c5cdc815988ca9ac067'),
        (0xa4e6fc, 0xa4e758, 'fa5374f716657a64b2ffad9f744941a9d4469ad6bfd97062238d027a00206466'),
    ):
        assert sha256(image[start:stop]).hexdigest() == digest, hex(start)

    def jumps(table):
        return [table+delta for delta in unpack_from('<4i', image, table)]
    assert jumps(0x16a3498) == [0xa4e71c, 0xa4e734, 0xa4e740, 0xa4e74c]
    assert jumps(0x16ab8a4) == [0xabc410, 0xabc4ec, 0xabc42c, 0xabc478]
    names = {}
    for slot, kind, addr in iter_unpack('<QQq', image[0x528960:0x528960+0x28a9e8]):
        if 0x1c39be0 <= slot < 0x1c39c20:
            assert kind == 0x403
            names[slot] = image[addr:addr+20].split(b'\0')[0].decode()
    assert [names[k] for k in range(0x1c39be0, 0x1c39c20, 8)] == [
        'attackh_in', 'attackv_in', 'attacks_in', 'attackb_in',
        'attackh_out', 'attackv_out', 'attacks_out', 'attackb_out']


def check_cn(original, android):
    cn = stage(original)
    baseline = bytes(cn)
    for at in [motion.CODE]+[start for start, _, _ in motion.REGIONS]:
        cn[at] ^= 1
        try:
            motion.apply(cn)
        except ValueError:
            pass
        else:
            raise AssertionError(f'accepted changed adapter input at {at:#x}')
        cn[at] ^= 1
        assert cn == baseline
    motion.apply(cn)

    def word(pc):
        return unpack_from('<I', cn, pc)[0]

    # Verify exact arm64 register/stack contracts and both null-listener
    # continuations. The native completion gate accepts COMPLETE and LOOP_COMPLETE.
    assert cn[0xdf7473:0xdf748d] == android[0x16a351a:0x16a3534] == b'attackh_type\0attackv_type\0'
    assert cn[0xe030db:0xe0311e].split(b'\0') == [
        b'attack_in', b'attackh_in', b'attackv_in', b'attack_out', b'attackh_out', b'attackv_out', b'']
    assert cn[0x1b56f0:0x1b56fc] == android[0xa28ef4:0xa28f00]
    assert unpack_from('<II', cn, 0x1b4bdc) == (0x39416008, 0x340000a8)
    for site, dest in ((0x1b5048, 0x66ff8), (0x1b50fc, 0x9a8398), (0x1b5488, 0x1b5544),
                       (0x1b5648, 0x1123b4), (0x1b5730, 0x1c0d04), (0x1b57b8, 0x10c5e4),
                       (0x1c11c0, 0x15d0b4), (0x1c1370, 0x15d0b4)):
        assert word(site) == _branch(site, dest, True)

    listener = (0xb0009010, 0xf9402a10)
    for site, pc, pushed, phase, loaded, old in (
            (0x1b503c, 0x2600, 0xa9bf53f3, 71, 0xf94007f4, 0xf9405e60),
            (0x1b5484, 0x2640, 0xa9bf07f3, 72, 0xf94007e1, 0xaa1303e0)):
        assert word(site) == _branch(site, pc)
        assert unpack_from('<11I', cn, pc) == (
            *listener, 0xb40000f0, pushed, 0x910003e0, 0x52800001 | phase << 5, 0xd63f0200,
            loaded, 0x910043ff, old, _branch(pc+40, site+4))
    assert word(0x1b4be4) == _branch(0x1b4be4, 0x2680)
    assert unpack_from('<9I', cn, 0x2680) == (
        0x3901601f, *listener, 0xb40000b0, 0xa9bf7be0, 0x52800921, 0xd63f0200,
        0xa8c17be0, _branch(0x26a0, 0x1b4be8))
    assert word(0x1b578c) == _branch(0x1b578c, 0x26c0)
    assert unpack_from('<8I', cn, 0x26c0) == (
        0x39016268, *listener, 0xb4000090, 0xaa1303e0, 0x52800941, 0xd63f0200,
        _branch(0x26dc, 0x1b5790))
    for site, pc, phase, grid in ((0x1c1138, 0x2700, 75, 0x1c11a4),
                                  (0x1c12e8, 0x2740, 76, 0x1c1354)):
        assert word(site) == _branch(site, pc)
        assert unpack_from('<14I', cn, pc) == (
            *listener, 0xb4000150, 0xa9bf7ff5, 0x910003e0, 0x52800001 | phase << 5, 0xd63f0200,
            0x36000080, 0x294103f6, 0x910043ff, _branch(pc+40, grid), 0x910043ff,
            0xf94052a8, _branch(pc+52, site+4))
    for at in motion.SITES:
        cn[at:at+4] = baseline[at:at+4]
    cn[0x2600:0x2780] = baseline[0x2600:0x2780]
    assert cn == baseline


DRIVER = r"""
#include "MagiaMotion67.hpp"
#include <cassert>
using namespace mg67::movement;
using Cell = mg63::Attack63::Cell;
struct Action {
    unsigned char pad[72]{};
    void *ticket;
    unsigned char pad2[8]{};
    unsigned char done;
    unsigned char pad3[95]{};
    void *avatar;
};
static_assert(offsetof(Action, done)==88 && offsetof(Action, avatar)==184);

struct Engine {
    int dir=0;
    bool present=true;
    Cell unit{1,1};
    mutable int lookups=0;
    int axis(void *p) const {assert(p==this); return dir;}
    bool contains(void *avatar, const char *name) const {
        assert(avatar==&unit && name[6]==(dir==2?'s':'b'));
        ++lookups;
        return present;
    }
    Cell origin(void *ticket, bool backslash) const {
        assert(ticket==this && backslash==(dir==3));
        mg63::Attack63 cn{};
        cn.gridX=[](void *p){return static_cast<Cell *>(p)->x;};
        cn.gridY=[](void *p){return static_cast<Cell *>(p)->y;};
        Cell target=unit;
        return cn.grid(&target,true,backslash);
    }
};
struct Unit { unsigned char pad[16]{}; int id; };
struct Ticket {
    unsigned char pad[8]{};
    int kind=1;
    unsigned char pad2[12]{};
    Unit *actor;
    unsigned char pad3[16]{};
    Unit *connected;
    unsigned char pad4[16]{};
    int disc;
    Unit *owner;
};
static_assert(offsetof(Ticket,actor)==24 && offsetof(Ticket,connected)==48 &&
              offsetof(Ticket,disc)==72 && offsetof(Ticket,owner)==80);
struct Connect {
    int axis(void *t) const { return Native{1}.axis(t); }
    bool contains(void *,const char *) const { return true; }
    Cell origin(void *,bool) const { assert(false); return {}; }
};
void testConnect(){
    Unit owner{}, actor{};
    Ticket ticket{};
    ticket.actor=&actor;
    ticket.owner=&owner;
    Action a{};
    a.ticket=&ticket;
    a.avatar=&actor;
    for(int id : {1033,1042,1133}) for(int disc : {2,3})
    for(bool giving : {false,true}) for(bool connected : {false,true}) {
        owner.id=giving?id:1001;
        actor.id=connected?(giving?1001:id):owner.id;
        ticket.connected=connected?&owner:nullptr;
        ticket.disc=disc;
        bool expected=giving!=connected;
        for(unsigned phase : {71u,72u}){
            const char *cn=disc==2?(phase==71?"attackh_in":"attackh_out")
                                  :(phase==71?"attackv_in":"attackv_out");
            Selection selected{&a,cn};
            unsigned reports=0;
            auto report=[&](unsigned p,int axis,const char *name,bool found){
                assert(p==phase && axis==disc && found);
                assert(selected.name==name);
                ++reports;
            };
            assert(dispatch(Connect{},&selected,phase,report)==expected);
            assert(reports==unsigned(expected));
            if(expected){
                assert(std::string(selected.name)==std::string(disc==2?"attacks":"attackb")+
                       (phase==71?"_in":"_out"));
            }else assert(selected.name==cn);
        }
    }
}
int main() {
    testConnect();
    Engine e;
    Action a{};
    a.ticket=&e;
    a.avatar=&e.unit;
    int seen=0;
    auto report=[&](unsigned phase,int axis,const char *name,bool found){
        ++seen;
        assert(axis==e.dir);
        const std::string expected=std::string(axis==2?"attacks_":"attackb_")+(phase%2?"in":"out");
        assert(expected==name && found==e.present);
    };
    for(int dir : {0,1,2,3,4,5}){
        e.dir=dir;
        bool diag=dir==2 || dir==3;
        for(unsigned phase : {71,73,72,74}){
            const char* old=phase==71?"attackv_in":"attackv_out";
            Selection s{&a,old};
            auto raw=phase<=72?static_cast<void*>(&s):static_cast<void*>(&a);
            a.done=phase==74;
            Action saved=a;
            int before=seen;
            assert(dispatch(e,raw,phase,report)==diag);
            assert(seen-before==int(diag) && !std::memcmp(&saved,&a,sizeof a));
            if(diag && phase<=72){
                assert(std::string(s.name)==std::string(dir==2?"attacks_":"attackb_")+
                       (phase==71?"in":"out"));
                s.name=old;
                e.present=false;
                assert(!dispatch(e,raw,phase,report) && s.name==old && seen==before+2);
                e.present=true;
            }else assert(s.name==old);
        }
        for(int x=0;x<3;++x) for(int y=0;y<3;++y) for(unsigned phase : {75u,76u}){
            Position p{&e,{-1,-1}};
            e.unit={x,y};
            assert(dispatch(e,&p,phase,report)==diag);
            if(diag){
                int row=dir==2?x+y-1:y-x+1;
                bool centre=row>=0 && row<=2;
                assert(p.cell.x==(centre?1:x) && p.cell.y==(centre?row:y));
            }else assert(p.cell.x==-1 && p.cell.y==-1);
        }
    }
    assert(seen==12 && e.lookups==8);
    e.dir=2;
    e.unit={9,1};
    Position pos{&e,{7,8}};
    assert(!dispatch(e,&pos,75,report) && pos.cell.x==7 && pos.cell.y==8);
    a.ticket=nullptr;
    assert(!dispatch(e,&a,73,report));
    assert(!dispatch(e,nullptr,71,report));
    assert(!mg67::motion(0,&a,74,report));
}
"""


if __name__ == '__main__':
    if len(sys.argv) > 1:
        with ZipFile(sys.argv[2]) as apk:
            android = apk.read('lib/arm64-v8a/libmadomagi_native.so')
        check_android(android)
        check_cn(Path(sys.argv[1]).read_bytes(), android)
    include = Path(__file__).resolve().parents[1] / 'original/cn-offline'
    with TemporaryDirectory() as tmp:
        output = Path(tmp)/'motion'
        subprocess.run([os.getenv('CXX', 'c++'), '-std=c++17', '-Wall', '-Wextra', '-Werror',
                        '-I', include, '-x', 'c++', '-', '-o', output], input=DRIVER, text=True, check=True)
        subprocess.run([output], check=True)
    print('V67 diagonal Blast movement names, native completion gates and positions passed')
