// SPDX-License-Identifier: GPL-3.0-only
#include "../original/cn-offline/MagiaTiming65.hpp"
#include <array>
#include <cassert>
#include <cstddef>
#include <cstdint>
#include <string>

// Model the CN92 pointer layout independently of the host's std::deque ABI.
struct FrameEvent {
    void *bone = nullptr;
    std::string label;
};
struct Animation {
    unsigned char prefix[192]{};
    FrameEvent ***begin, ***end, ***capacity;
    std::size_t start, count;
};
static_assert(offsetof(Animation, begin)==192 && offsetof(Animation, end)==200);
static_assert(offsetof(Animation, start)==216 && offsetof(Animation, count)==224);

static void healGroups(){
    using namespace mg65;
    struct Result {
        std::uintptr_t vptr, unit;
        unsigned char fields[60];
        int sort;
    };
    static_assert(offsetof(Result,sort)==76);
    Heals h;
    Result r[5]{};
    unsigned played=0;
    for(unsigned i=0;i<5;++i){
        r[i].unit=200+i;
        r[i].sort=1;
        const auto before=r[i];
        played+=!h.observe(&r[i],Upper,60472);
        played+=!h.observe(&r[i],i?More:First,60472);
        assert(!std::memcmp(&before,&r[i],sizeof before));
    }
    assert(played==1 && h.results==5 && h.upper==5 && h.groups==1);
    assert(h.peak.paired==5 && h.peak.targets==5 && h.peak.at==60472);
    assert(h.peak.hp==5 && h.peak.mp==0 && h.hp==5 && h.mp==0);
    // One BGM plus seven still live buffs in the V64 sample.
    assert(8+h.results+h.upper==18 && 8+played==9);
    // A separate MP group still plays immediately, even at the same time.
    r[0].sort=2;
    assert(h.observe(r,Upper,60472));
    assert(!h.observe(r,First,60472));
    assert(h.observe(r,More,60472)); // no upper, same unit
    assert(h.batch.targets==1 && h.batch.paired==1 && h.batch.mp==2);
    assert(h.groups==2 && h.mp==2 && h.peak.targets==5);
    assert(!h.observe(r,OtherUpper,60473) && h.otherUpper==1);
    assert(!h.observe(r,First,60473) && h.groups==3 && !h.batch.paired);
    assert(!h.observe(nullptr,Upper,0) && !h.observe(r,0,0));
    h={};
    assert(!h.results && !h.upper && !h.groups && !h.peak.targets);
}

int main() {
    healGroups();
    using mg65::hasZoom;
    FrameEvent first, second;
    assert(reinterpret_cast<std::uintptr_t>(&first.label)-reinterpret_cast<std::uintptr_t>(&first)==8);
    std::array<FrameEvent *,512> left{}, right{};
    FrameEvent **map[]={left.data(),right.data()};
    Animation a{{},map,map+2,map+2,511,1};
    left[511]=&first;
    right[0]=&second;
    assert(!hasZoom(nullptr));
    for(const char *s:{"","zoomSelf","zoomSelf_","zoomSelfCancel_F3","vfx_zoomSelf_F15",
                       "attack,shake_F10_2,zoomSelfCancel","vfx_m13,voice_66"}) {
        first.label=s;
        assert(!hasZoom(&a));
    }
    // mini_150200_m_r / OUT01, including a long string and a short one.
    for(const char *s:{"zoomSelf_F1_90_point_eaOff,vfx_m13","zoomSelf_F30_100_point",
                       "zoomSelf_F15_80_point","attack,zoomSelf_F30_100_point,vfx_m13"}) {
        first.label=s;
        assert(hasZoom(&a));
        assert(first.label==s);
    }
    first.label="attack";
    second.label="zoomSelf_F30_100_point";
    assert(!hasZoom(&a)); // stale pointer beyond the logical end
    a.count=2;
    assert(hasZoom(&a) && hasZoom(&a));
    assert(a.start==511 && a.count==2 && a.begin==map && a.end==map+2);
    assert(left[511]==&first && right[0]==&second && second.label=="zoomSelf_F30_100_point");
    a.end=map+1;
    assert(!hasZoom(&a));
    a.end=map+2;
    a.start=512;
    a.count=0;
    assert(!hasZoom(&a));
    a.count=4097;
    assert(!hasZoom(&a));
    a.count=1;
    assert(hasZoom(&a));
    right[0]=nullptr;
    assert(!hasZoom(&a));
    map[1]=nullptr;
    assert(!hasZoom(&a));
    a.begin=a.end=nullptr;
    assert(!hasZoom(&a));
    mg65::Camera camera;
    float world[11]{};
    world[9]=1973.33f;world[10]=1130;
    camera.sample(world);
    world[9]=0;world[10]=150;
    camera.sample(world);
    assert(camera.positions[0].x==1973.33f && camera.positions[1].y==150);
    for(int i=0;i<30;++i)camera.sample(world);
    assert(camera.samples==camera.positions.size());
}
