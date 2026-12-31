// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include "MagiaFrames63.hpp"
#include <array>

namespace mg65 {
using mg63::frames::get;
using Address=std::uintptr_t;

// CN92 ArmatureAnimation owns a deque of FrameEvent pointers. Inspect only
// the live range, without popping, splitting in place or retaining any event.
inline bool hasZoom(const void *animation) noexcept {
    if(!animation)return false;
    const auto count=get<Address>(animation,224);
    const auto start=get<Address>(animation,216);
    const auto begin=get<Address>(animation,192);
    const auto end=get<Address>(animation,200);
    if(!count||count>4096||!begin||end<=begin||(end-begin)%8||
       start>UINTPTR_MAX-count||(start+count-1)/512>=(end-begin)/8)return false;
    constexpr std::string_view prefix="zoomSelf_";
    for(Address i=start;i<start+count;++i){
        auto block=get<const void*>(reinterpret_cast<const void*>(begin),8*(i/512));
        if(!block)return false;
        auto event=get<const unsigned char*>(block,8*(i%512));
        if(!event)return false;
        const auto& text=*reinterpret_cast<const std::string*>(event+8);
        std::string_view rest(text);
        while(!rest.empty()){
            auto comma=rest.find(',');
            auto token=rest.substr(0,comma);
            if(token.size()>prefix.size()&&token.substr(0,prefix.size())==prefix)return true;
            if(comma==rest.npos)break;
            rest.remove_prefix(comma+1);
        }
    }
    return false;
}

enum Point : unsigned { CameraQueue=4, Upper=5, First=6, More=7, OtherUpper=8, Anchor=9 };

struct Batch {
    unsigned results=0, paired=0, hp=0, mp=0, targets=0;
    uint64_t at=0;
};

// Game thread before the SoundManager queue. Only a true return consumes
// playSe(77). The group boundary comes from TurnEndHeal, independent of
// wall time, playback speed and the thread processing audio commands.
struct Heals {
    unsigned upper=0, otherUpper=0, results=0, groups=0, hp=0, mp=0;
    Batch batch{}, peak{};
    Address pending=0;
    std::array<Address,16> units{}; // identities only, never dereferenced

    bool observe(const void *result,unsigned point,uint64_t ms) noexcept {
        if(!result)return false;
        if(point==OtherUpper){++otherUpper;return false;}
        if(point==Upper){
            ++upper;
            pending=reinterpret_cast<Address>(result);
            return true;
        }
        if(point!=First&&point!=More)return false;
        if(point==First){
            ++groups;
            batch={};
            batch.at=ms;
        }
        ++results;
        ++batch.results;
        if(pending==reinterpret_cast<Address>(result))++batch.paired;
        pending=0;
        auto unit=get<Address>(result,8);
        if(unit&&batch.targets<units.size()){
            unsigned i=0;
            while(i<batch.targets&&units[i]!=unit)++i;
            if(i==batch.targets)units[batch.targets++]=unit;
        }
        switch(get<int>(result,76)){
            case 1: ++hp; ++batch.hp; break;
            case 2: ++mp; ++batch.mp; break;
        }
        if(batch.results>peak.results)peak=batch;
        return point==More;
    }
};

struct Camera {
    unsigned deferred=0, samples=0;
    struct Position { float x,y; };
    std::array<Position,12> positions{};
    void sample(const void *world) noexcept {
        if(world&&samples<positions.size())
            positions[samples++]={get<float>(world,36),get<float>(world,40)};
    }
};
}
