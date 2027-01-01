# SPDX-License-Identifier: GPL-3.0-only
"""Test diagonal animation frames, optionally with CN92 and one or more Android APKs."""
from hashlib import sha256
import gzip
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from cn_attack63 import REGIONS
from test_cn_movie_data54 import frame_words

ANDROID = (
    (0xa6e178, 0xa6e6f0, 'a2ec09f923e6771440d8752cda4aa89e2c9f276623b4bc37b0025df26e13712d'),  # onAttackSlash / Backslash
    (0xa713b8, 0xa71704, '3c5e75307a3f6e9dc09140e9c48efaf4e3744b98f2eda6fedda92021e5ebff68'),  # onPlayUnitSlash / Backslash
    (0xa71f20, 0xa720e4, 'f34e4b27f5836cd91d186a51f5225dd9c5713754b4b2f04555b86d09056c7b68'),  # onPlayFieldSlash / Backslash
    (0xabc26c, 0xabc51c, 'e40fa43b88f2602c7bda7dcd63b60fd878ab75fd7be8665979e9d05551475879'),  # getAttackGrid / getUnitGrid
)


def check_ios(image):
    for start, stop, digest in REGIONS:
        assert sha256(image[start:stop]).hexdigest() == digest, hex(start)
    words = frame_words(image, 0x1164be0, 0x100000000, 35)
    for name, index, addr in [('attackF', 18, 0x10eba0), ('playUnit', 21, 0x10f034), ('playField', 22, 0x10f430)]:
        assert words[index] == name
        assert struct.unpack_from('<QQ', image, 0x1164d00 + index * 16) == (0x100000000 + addr, 0)
    assert image[0xcfc9b5:0xcfc9c7] == b'hvwrfnp\0hvwrfncpd\0'


def check_android(image):
    for start, stop, digest in ANDROID:
        assert sha256(image[start:stop]).hexdigest() == digest, hex(start)
    words = frame_words(image, 0x1cf6178, 0, 41)
    assert words[16:18] == ['attackS', 'attackB']
    assert image[0x16a7e00:0x16a7e16] == b'hvwrfnpsb\0hvwrfncpdsb\0'
    slots = {0x1c45340+336: 0xabdb28, 0x1c45340+352: 0xabdb38,
             0x1d063c8: 0xa6e178, 0x1d063d8: 0xa6e434, 0x1d065c8: 0xa713b8,
             0x1d065d8: 0xa71560, 0x1d06678: 0xa71f20, 0x1d06688: 0xa72004}
    for addr, info, addend in struct.iter_unpack('<QQq', image[0x528960:0x528960+0x28a9e8]):
        if addr in slots:
            assert info & 0xffffffff == 257 and addend == 0
            assert struct.unpack_from('<Q', image, 0x59e28 + (info >> 32)*24 + 8)[0] == slots.pop(addr)
    assert not slots


def rabi_events(folder):
    # Feed the observed command pairs to the host, preserving their order.
    files = sorted(folder.glob('mini_113300_r*.ExportJson.gz'))
    if not files:
        return []
    doc = json.loads(gzip.decompress(files[0].read_bytes()).rstrip(b'\0'))
    moves = {m['name']: m for a in doc['animation_data'] for m in a['mov_data']}
    assert not {'attackh_in', 'attackh_out', 'attackv_in', 'attackv_out'}.intersection(moves)
    commands = []
    for axis, length, hits in [('s', 86, [16, 22, 28]), ('b', 91, [29, 33, 37])]:
        enter, strike = [moves['attack' + axis + suffix] for suffix in ('_in', '_out')]
        assert not enter['lp'] and not strike['lp']
        assert (enter['dr'], strike['dr']) == (length, 71)
        frames = sorted((f['fi'], f['evt'].split(',')) for b in strike['mov_bone_data']
                        for f in b['frame_data'] if 'attack' + axis.upper() + '_' in f.get('evt', ''))
        assert [frame for frame, _ in frames] == hits
        for step, (_, pair) in enumerate(frames):
            assert pair[0].startswith(f'playUnit_arm1_{axis}{step}_') and pair[0].split('_')[3] in moves
            assert pair[1:] == [f'attack{axis.upper()}_{step}']
            commands.extend(pair)
    print('V67 113300: both entrance/strike pairs, six attack markers and paired effects verified')
    return commands


DRIVER = r"""
#include "MagiaAttack63.hpp"
#include "MagiaFrames63.hpp"
#include <sstream>
#include <cassert>
#include <climits>
#include <stdexcept>

struct Unit { int x, y; };
struct Node { void *prev, *next; Unit *unit; };
struct Ticket {
    unsigned char prefix[144]{};
    void *prev=this, *next=this;
    std::size_t size=0;
    Unit *target=nullptr, *provoke=nullptr, *protect=nullptr, *protectedUnit=nullptr;
    bool attack=false;
};
struct Frame {
    unsigned char prefix[72]{};
    mg63::Attack63::Words args;
    int step=0, aux=404;
    unsigned char gap[32]{};
    void *actor=nullptr;
    Ticket *ticket=nullptr;
    void *autoPlay=nullptr, *view=nullptr, *effects=nullptr, *field=nullptr;
};
static_assert(offsetof(Ticket, prev)==144 && offsetof(Frame, step)==96 &&
              offsetof(Frame, ticket)==144 && offsetof(Frame, field)==176);
static std::vector<int> hits;
static std::vector<std::string> plays;
static int param=0;
static bool throwing=false;
static mg63::Attack63 cn{
    [](void *p,const void*,const void*,std::ptrdiff_t)->void* {
        return static_cast<Ticket*>(p)->attack?p:nullptr;
    }, nullptr, nullptr,
    [](void *p)->void* { return static_cast<Ticket*>(p)->target; },
    [](void *p)->void* { return static_cast<Ticket*>(p)->protect; },
    [](void *p)->void* { return static_cast<Ticket*>(p)->protectedUnit; },
    [](void *p)->void* { return static_cast<Unit*>(p)->x<0 ? nullptr : p; },
    [](void *p)->void* { return static_cast<Frame*>(p)->ticket->target; },
    [](void *p){ return static_cast<Unit*>(p)->x; },
    [](void *p){ return static_cast<Unit*>(p)->y; },
    [](void *p){
        auto f=static_cast<Frame*>(p);
        assert((f->args.size()==2||f->args.at(2)=="efOnDaOff") && f->aux==404);
        hits.push_back(f->step);
        if(throwing) throw std::runtime_error("test");
    },
    [](void *p){
        const auto &a=static_cast<Frame*>(p)->args;
        if(a.size()==4)assert(a[1]=="arm1" && (a[3]=="hitv"||a[3]=="hith"));
        else assert(a[1]=="arm10" && a[3]=="OUT00" && a[4]=="F");
        plays.push_back("unit:"+a[2]);
        if(throwing) throw std::runtime_error("test");
    },
    [](void *p){plays.push_back("field:"+static_cast<Frame*>(p)->args[2]);},
    [](void*,int offset){assert(offset==2); ++param;}
};

int main(int argc,char **argv){
    auto native=mg63::Attack63::native(0x100000000);
    auto offset=[](auto f){return reinterpret_cast<std::uintptr_t>(f)-0x100000000;};
    assert(offset(native.cast)==0xce5228 && offset(native.ticketType)==0xf88dd8 &&
           offset(native.attackType)==0xf61ec0 && offset(native.target)==0x23d2c);
    assert(offset(native.protect)==0x71efc && offset(native.protectedUnit)==0x71f0c &&
           offset(native.resultUnit)==0x1bbd8c && offset(native.frameTarget)==0x11225c);
    assert(offset(native.gridX)==0xbcec0 && offset(native.gridY)==0xbcec8);
    assert(offset(native.fixed)==0x10eba0 && offset(native.setParam)==0x112f1c &&
           offset(native.unit)==0x10f034 && offset(native.field)==0x10f430);
    assert(!mg63::attack(0,nullptr,false));
    mg63::playUnit(0,nullptr);
    mg63::playField(0,nullptr);
    Unit center{1,1},ne{2,0},nw{0,0},sw{0,2},se{2,2},absent{-1,-1};
    Ticket ticket;
    auto head=&ticket.prev;
    ticket.prev=ticket.next=head;
    ticket.target=&center;
    Frame f;
    f.ticket=&ticket;
    f.actor=f.view=f.field=&center;
    if(argc>1){
        assert(argc==13);
        ticket.attack=true;
        for(int i=1;i<argc;i++){
            std::istringstream data(argv[i]);
            f.args.clear();
            for(std::string part;std::getline(data,part,'_');)f.args.push_back(part);
            auto args=f.args;
            if(i%2){
                assert(args[0]=="playUnit");
                cn.play(&f,cn.unit);
            }else{
                auto event=mg63::frames::token(args[0]);
                assert(event==mg63::frames::Slash||event==mg63::frames::Backslash);
                f.step=std::stoi(args[1]);
                assert(cn.hit(&f,event==mg63::frames::Backslash));
                assert(f.step==std::stoi(args[1]));
            }
            assert(f.args==args);
        }
        assert((hits==std::vector<int>{2,4,6,0,4,8}));
        assert(plays.size()==hits.size());
        for(size_t i=0;i<hits.size();++i)assert(plays[i]=="unit:f"+std::to_string(hits[i]));
        hits.clear();plays.clear();ticket.attack=false;
    }
    auto hit=[&](bool backslash,int step){
        f.args={backslash?"attackB":"attackS",std::to_string(step),"efOnDaOff"};
        f.step=step;
        assert(cn.hit(&f,backslash));
        assert(f.step==step && f.aux==404);
    };
    for(bool backslash:{false,true}) for(int step=0;step<3;step++) hit(backslash,step);
    assert((hits==std::vector<int>{2,4,6,0,4,8}));
    hit(false,INT_MIN);hit(true,INT_MAX);
    assert(hits.size()==6 && param==2);
    // Magia/Doppel: final nonempty unit wins, with no diagonal disc projection.
    Node a{head,nullptr,&ne}, b{&a,nullptr,&sw}, c{&b,head,&absent};
    a.next=&b;b.next=&c;ticket.prev=&c;ticket.next=&a;ticket.size=3;
    hit(false,1);assert(hits.back()==6);
    // Normal Slash/Backslash: project the line through the target to x=1.
    ticket.attack=true;
    hit(false,1);assert(hits.back()==4);
    b.unit=&se;hit(true,1);assert(hits.back()==4);
    ticket.provoke=&nw;
    hit(true,1);assert(hits.back()==4);
    ticket.provoke=&center;ticket.protect=&nw;ticket.protectedUnit=&ne;
    hit(false,1);assert(hits.back()==0);
    hit(true,1);assert(hits.back()==4);
    auto play=[&](bool unit,const std::string &which){
        f.args={unit?"playUnit":"playField","arm10",which,"OUT00","F"};
        auto saved=f.args;
        cn.play(&f,unit?cn.unit:cn.field);
        assert(f.args==saved);
    };
    play(true,"s0");play(false,"s2");play(true,"b1");
    play(false,"c0");play(true,"h1");play(true,"f5");
    assert((plays==std::vector<std::string>{"unit:f2","field:f6","unit:f2","field:c0","unit:h1","unit:f5"}));
    play(true,"s-999");play(false,"b999999999999999999999999");
    assert(plays.size()==6);
    // The native field grid only has nine positions. Never wrap off-board.
    ticket.attack=false; b.unit=&nw;
    play(true,"s0");play(false,"s2");
    assert(plays.size()==6);
    throwing=true;
    try{hit(false,1);assert(false);}catch(const std::runtime_error &){}
    assert(f.step==1);
    try{play(true,"s1");assert(false);}catch(const std::runtime_error &){}
    assert(f.args[2]=="s1");
    f.ticket=nullptr;
    assert(!cn.hit(&f,true));play(true,"s0");
    assert(plays.size()==7);
}
"""


if __name__ == '__main__':
    commands = []
    if len(sys.argv) >= 2:
        check_ios(Path(sys.argv[1]).read_bytes())
        for apk in sys.argv[2:]:
            if Path(apk).is_dir():
                commands = rabi_events(Path(apk)) or commands
                continue
            with ZipFile(apk) as z:
                check_android(z.read('lib/arm64-v8a/libmadomagi_native.so'))
    include = Path(__file__).resolve().parents[1] / 'original/cn-offline'
    with TemporaryDirectory() as tmp:
        output = Path(tmp)/'attack'
        subprocess.run([os.getenv('CXX', 'c++'), '-std=c++17', '-Wall', '-Wextra', '-Werror',
                        '-I', include, '-x', 'c++', '-', '-o', output], input=DRIVER, text=True, check=True)
        subprocess.run([output, *commands], check=True)
    print('V63 Slash, Backslash, ordered results, provoke, protect, fixed-cell playback and restoration passed')
