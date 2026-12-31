// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <cstdint>
#include <cstring>

// CN92 battle audio diagnostics only. Entry must have process lifetime, be
// non-blocking, and never throw. Stop/Free and internal starts may arrive
// on CRI threads. Never keep a native label or dereference a saved player.
namespace mg64::audio {
using Address=std::uintptr_t;
using Entry=void (*)(unsigned,void*,const void*,std::uint32_t);
// 1 BGM, 4 SE file, 5 voice: label is const std::string* for this callback.
// 2 SE cue: const char*. 3 SE by number: id is the cue number.
// 6 result: id is the playback ID (or UINT32_MAX); object is the player.
// 7/8: id is freeInfos on checking availability/after CRI's own refresh.
// 9: stop player. 10: stop playback (null object, id is the playback ID).
// 11: retired ID just before FreeInfo changes generation, object may be null.
// 12: AllocateInfo returned null in Start. 7/8/12 also cover internal starts.
// 13: current battle scene on the game thread immediately after setTouchEvent.

struct Bindings {
    static constexpr Address slot=0x1203058;
    Address base=0;

    static Entry* target(Address image) noexcept {
        return reinterpret_cast<Entry*>(image+slot);
    }
    static bool compatible(Address image) noexcept {
        constexpr unsigned char uuid[]={0x57,0xbf,0x2f,0x10,0x9d,0x72,0x3b,0xf1,
                                        0x84,0xc0,0xff,0x87,0x75,0xdf,0x45,0x1d};
        if(!image||(image&7)||std::memcmp(reinterpret_cast<const void*>(image+0xc50),uuid,sizeof uuid))return false;
        constexpr std::uint32_t sites[]={0x271214,0x271394,0x2713e0,0x271c68,0x273664,0x31aa6c,0x31aa78,
                                         0x282d10,0x31b6c8,0x31b7a0,0x31c2fc,0x31c384,0x3175bc,0x31aadc};
        for(unsigned i=0;i<sizeof sites/sizeof *sites;++i){
            std::uint32_t word;
            std::memcpy(&word,reinterpret_cast<const void*>(image+sites[i]),sizeof word);
            const auto displacement=(0x3a00u+0x60u*i-sites[i])>>2;
            if(word!=((i<8?0x94000000u:0x14000000u)|(displacement&0x03ffffffu)))return false;
        }
        return !__atomic_load_n(target(image),__ATOMIC_ACQUIRE);
    }
    // Bind/unbind belong to the game thread. LDAR on every callback site
    // pairs with publication. Do not clear a replacement observer's slot.
    bool bind(Address image,Entry dispatch) noexcept {
        if(!dispatch||base||!compatible(image))return false;
        Entry expected=nullptr;
        base=image;
        if(__atomic_compare_exchange_n(target(image),&expected,dispatch,false,__ATOMIC_RELEASE,__ATOMIC_RELAXED))
            return true;
        base=0;
        return false;
    }
    void unbind(Entry dispatch) noexcept {
        if(!base)return;
        Entry empty=nullptr;
        __atomic_compare_exchange_n(target(base),&dispatch,empty,false,__ATOMIC_RELEASE,__ATOMIC_RELAXED);
        base=0;
    }
};

// These CN92 queries read aligned counters only. They never call ExecuteMain,
// take the sound lock, traverse a player or touch an audio resource. Samples
// on the game thread are snapshots, not a synchronized peak measurement.
inline bool sample(Address image,int& used,int& limit,int& freeInfos) noexcept {
    used=limit=freeInfos=0;
    if(!image||!reinterpret_cast<int(*)()>(image+0x315de8)())return false;
    reinterpret_cast<void(*)(int*,int*)>(image+0x316330)(&used,&limit);
    freeInfos=reinterpret_cast<int(*)()>(image+0x317164)();
    return limit>0&&used>=0&&used<=limit&&freeInfos>=0&&freeInfos<=limit;
}
}
