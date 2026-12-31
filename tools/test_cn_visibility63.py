# SPDX-License-Identifier: GPL-3.0-only
"""Exercise the CN92 field adapter. Optional inputs: game Android.apk [staged www/magica]."""
from hashlib import sha256
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from cn_visibility63 import REGIONS
from test_cn_movie_data54 import exported_events, native

# Android QbFrameEvent::onChangeBg / onHidePlayer / onShowPlayer,
# QbFieldManager::getBgId, viewMagicSquare, showPlayerSide and viewAvatar.
ANDROID = (
    (0xa706cc, 0xa70714, '3e6baf825c2561860d684855df796c95908b285d06df877997c4870723402a4c'),
    (0xa58440, 0xa58470, 'e4fc44f510924980ac54f02b0859de0ac7a23abb78b265f2c13ad08899a20041'),
    (0xa56b70, 0xa56b9c, '20722ccac8f47d7a45db7361d7cd7536e245b4121c9bc2ae673f1270d07e2f80'),
    (0xa58f64, 0xa59064, '9a5345c5dfd23bbddde1f1d098cca5ab506054bbdfc27e84681469c66f6cabb8'),
    (0xa59064, 0xa59150, '8d222a2d73cddef88cc0527190efff6ea32051fc6ae880863e64635949128297'),
)

DRIVER = r"""
#include "MagiaVisibility63.hpp"
#include <cassert>
#include <cstddef>
#include <vector>

struct Frame {
    char split[96]{};
    int first=1, second=2;
    char rest[56]{};
    void *view, *effects, *field;
};
static_assert(offsetof(Frame, first)==96 && offsetof(Frame, view)==160 && offsetof(Frame, field)==176);
static int director, field, view, model, player, other;
static bool hasPlayer=true, hasModel=true;
static std::vector<int> calls;
static mg63::Visibility63 adapter{
    &director,
    [](void *d)->void* { assert(d==&director); return &view; },
    [](void *v)->void* { assert(v==&view); return &field; },
    [](void *d)->void* { assert(d==&director); return hasModel ? &model : nullptr; },
    [](void *m)->void* { assert(m==&model); return hasPlayer ? &player : nullptr; },
    [](void *f, int index) {
        assert(f==&field);
        const int wave[]={46207,46208,46209};
        return wave[static_cast<unsigned>(index)<3 ? index : 0];
    },
    [](void *f, int id) { assert(f==&field); calls.push_back(id); },
    [](void *f, bool playerSide, bool show) { assert(f==&field && playerSide); calls.push_back(show?1:-1); },
    [](void *f, void *camp, bool show, bool reset) {
        assert(f==&field && camp==&player && !reset);
        calls.push_back(show?2:-2);
    }
};
int main() {
    // Verify the production address bindings independently of the mock engine.
    std::vector<unsigned char> image(0x11f97d0+sizeof(void*));
    void *active=&director;
    std::memcpy(image.data()+0x11f97d0,&active,sizeof active);
    auto base=reinterpret_cast<std::uintptr_t>(image.data());
    const auto api=mg63::Visibility63::native(base);
    assert(api.director==active);
    const auto offset=[&](auto f){return reinterpret_cast<std::uintptr_t>(f)-base;};
    assert(offset(api.getView)==0x253b94 && offset(api.getField)==0x62ff0);
    assert(offset(api.getModel)==0x253b8c && offset(api.getCampPlayer)==0x1223ac);
    assert(offset(api.getBgId)==0x22c558 && offset(api.setActiveBg)==0x22c7bc);
    assert(offset(api.viewMagicSquare)==0x22ad78 && offset(api.viewAvatar)==0x22d8d4);
    Frame event{};
    event.view=&view; event.field=&field; event.effects=&other;
    const auto bg=[&](int index){ event.first=index; assert(adapter.background(&event)); };
    // 620800's app, action_in, action_out. Includes per-frame ordering.
    bg(1); bg(0);
    bg(1); assert(adapter.player(&event,false));
    bg(2); assert(adapter.player(&event,true)); bg(0);
    assert((calls==std::vector<int>{46208,46207,46208,-1,-2,46209,1,2,46207}));
    calls.clear();
    bg(-1); bg(99);
    assert((calls==std::vector<int>{46207,46207}));
    calls.clear();
    // Teardown and a stale frame may never affect the next battle.
    hasPlayer=false; assert(!adapter.player(&event,true));
    hasModel=false; assert(!adapter.player(&event,false));
    hasPlayer=hasModel=true;
    event.field=&other; assert(!adapter.player(&event,true) && !adapter.background(&event));
    event.field=&field; event.view=&other;
    assert(!adapter.player(&event,false) && !adapter.background(&event));
    event.view=&view;
    adapter.director=nullptr;
    assert(!adapter.player(&event,false) && !adapter.background(&event));
    assert(!mg63::changeBg(0,&event) && !mg63::showPlayer(0,&event,false));
    assert(!mg63::changeBg(1,nullptr) && !mg63::showPlayer(1,nullptr,true));
    assert(calls.empty());
}
"""

CATALOG = r"""
const fs=require('node:fs'), assert=require('node:assert/strict')
const root=process.argv[1], src=fs.readFileSync(root+'/engine.js','utf8')
const start=src.indexOf('const decode=function readCompactCatalog'),end=src.indexOf('function require(key)',start)
const decode=Function(src.slice(start,end)+';return decode')()
const b=fs.readFileSync(root+'/master.bin')
const {battle}=decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
for(const id of [1041021,5198104]){
  const wave=battle.quests[id].native.waveList.find(w=>w.enemyList.some(e=>e.charId===6208))
  assert.equal(wave.field,46207)
  assert.deepEqual(wave.fieldList,[46207,46208,46209])
}
"""


def check(path, apk):
    game = Path(path).read_bytes()
    with ZipFile(apk) as z:
        engine = z.read('lib/arm64-v8a/libmadomagi_native.so')
        for image, regions in ((game, REGIONS), (engine, ANDROID)):
            for start, end, digest in regions:
                assert sha256(image[start:end]).hexdigest() == digest, hex(start)
        exported_events(z, native(game, engine))


if __name__ == '__main__':
    if len(sys.argv) in (3, 4):
        check(*sys.argv[1:3])
        if len(sys.argv) == 4:
            subprocess.run(['node', '-e', CATALOG, sys.argv[3]], check=True)
    elif len(sys.argv) != 1:
        raise SystemExit(__doc__)
    include = Path(__file__).resolve().parents[1] / 'original/cn-offline'
    with TemporaryDirectory() as tmp:
        exe = Path(tmp) / 'visibility63'
        subprocess.run([os.getenv('CXX', 'c++'), '-std=c++17', '-Wall', '-Wextra', '-Werror',
                        '-I', str(include), '-x', 'c++', '-', '-o', str(exe)],
                       input=DRIVER, text=True, check=True)
        subprocess.run([str(exe)], check=True)
    print('V63 field events: appearance, Magia, player filter, motion preservation and stale frames passed')
