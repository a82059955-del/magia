// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include "MagiaDirection67.hpp"
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

namespace mg66 {
constexpr unsigned Diagonal=67, DiscLabel=70;

// CN has already generated an ordinary disc name. Only use an S/B
// label when the quest atlas loaded by the client actually contains it.
struct LabelFrame {
    std::uintptr_t disc;
    void *owner;
    std::string *name;
};
static_assert(sizeof(LabelFrame)==24);
enum class LabelResult { Native, Missing, Replaced };
template<class Available>
inline LabelResult label(std::uintptr_t base,const LabelFrame& f,Available available){
    if((f.disc!=2&&f.disc!=3)||!f.name||!diagonalOwner(base,f.owner))return LabelResult::Native;
    if(*f.name!=(f.disc==2?"ui_command_tx_01.png":"ui_command_tx_02.png"))return LabelResult::Native;
    const std::string name=f.disc==2?"ui_command_tx_08.png":"ui_command_tx_07.png";
    if(!available(name))return LabelResult::Missing;
    *f.name=name;
    return LabelResult::Replaced;
}
namespace diagonal66 {
struct Frame {
    void *logic,*primary,*ticket;
    std::uintptr_t caller;
};
static_assert(sizeof(Frame)==32&&sizeof(std::vector<void*>)==24);
template<class T> inline T field(const void *object,unsigned offset){
    T value;
    std::memcpy(&value,static_cast<const unsigned char*>(object)+offset,sizeof value);
    return value;
}

struct Native {
    std::uintptr_t base;
    bool eligible(void *unit)const{
        // CN includes a part whose own HP is zero while its body lives.
        return reinterpret_cast<bool(*)(void*)>(base+0x239f44)(unit);
    }
    int x(void *unit)const{return reinterpret_cast<int(*)(void*)>(base+0xbcec0)(unit);}
    int y(void *unit)const{return reinterpret_cast<int(*)(void*)>(base+0xbcec8)(unit);}
};

template<class API> inline bool select(const Frame& frame,const API& api){
    if(frame.caller!=api.base+0x2bc71c||!frame.logic||!frame.primary||!frame.ticket)return false;
    const int disc=mg67::direction(api.base,frame.ticket);
    if(!disc)return false;
    // CN has already validated/reselected the target, applied provoke,
    // cleared the output vector and called setCamp on the opposing side.
    // Keep Android's primary-first order, then the actual camp list order.
    auto logic=static_cast<unsigned char*>(frame.logic);
    auto end=logic+24;
    auto node=field<void*>(logic,32);
    auto count=field<std::size_t>(logic,40);
    if(!count||count>9)return false;
    const int x=api.x(frame.primary),y=api.y(frame.primary);
    if(unsigned(x)>=3||unsigned(y)>=3)return false;
    void *hits[10]={frame.primary};
    unsigned n=1;
    for(std::size_t i=0;i<count;++i){
        if(!node||node==end)return false;
        auto unit=field<void*>(node,16);
        node=field<void*>(node,8);
        if(!unit||unit==frame.primary||!api.eligible(unit))continue;
        const int u=api.x(unit),v=api.y(unit);
        if(unsigned(u)>=3||unsigned(v)>=3)continue;
        // RANGE_S projects to CN H (2), RANGE_B to CN V (3).
        if(disc==2 ? u+v==x+y : u-v==x-y)hits[n++]=unit;
    }
    if(node!=end)return false;
    // This is the same libc++ pointer vector populated by getTargetWidth/
    // getTargetHeight. Return to CN's size calculation, body/guard handling,
    // damage, MP and result creation without rerolling or synthesizing hits.
    auto& result=*reinterpret_cast<std::vector<void*>*>(logic+120);
    if(!result.empty())return false;
    result.assign(hits,hits+n);
    return true;
}
}
}
