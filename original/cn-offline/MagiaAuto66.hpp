// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include "MagiaHitSkills.hpp"

// QbCamp owns the two passes. The per-art AUTO queries only inspect the
// native selection for this turn. Do not advance an action or sample RNG.
namespace mgactive {
struct Scans66 {
    unsigned blast=0,keep=0,critical=0,doppel=0,other=0,rejected=0;
    int result(unsigned& counter,int code){
        ++counter;
        if(code)++rejected;
        return code;
    }
    unsigned total()const{return blast+keep+critical+doppel+other;}
};
static Scans66 scans66;

static Obj autoArt66(Obj self){
    Obj art=nullptr;
    if(self)std::memcpy(&art,static_cast<unsigned char*>(self)+8,sizeof art);
    return art;
}
static int scanBlast66(Obj self,Obj owner,Obj tickets){
    auto& s=scans66;
    const auto art=autoArt66(self);
    if(!art||!owner)return 10;
    const int trigger=number(art,0x11dec8);
    // Barrier, MP on damage and reflect don't require their recipients to
    // attack. The regular scanTarget has already accepted the cast.
    if(trigger==shieldTrigger||trigger==mpTrigger||trigger==reflectTrigger)
        return s.result(s.other,0);
    if(trigger==10||trigger==keepTrigger){
        // Charge accounts for the existing stack and earlier tickets in
        // this chain, including the case of a spender with no Charge disc.
        bool keep=trigger==keepTrigger;
        return s.result(keep?s.keep:s.blast,
            entry<int(*)(Obj,Obj,Obj,int)>(0xf1400)(owner,art,tickets,keep?3:2));
    }
    // ForceSuperior still accepts any scheduled action of the recipient.
    return s.result(s.other,entry<int(*)(Obj,Obj,Obj)>(0x19606c)(self,owner,tickets));
}

// CN92 checkTargetInDisc checks either any disc or both Magia and Doppel.
// Android existsInAction also distinguishes attack-only and Doppel-only.
// Use the same target vector and scheduled flag as the CN92 routine.
static int action66(Obj self,Obj owner,Obj tickets,bool doppel){
    const auto art=autoArt66(self);
    if(!art||!owner)return 10;
    int result=entry<int(*)(Obj,Obj)>(0xf125c)(owner,art);
    if(result||!tickets)return result;
    auto logic=static_cast<unsigned char*>(get(model(),0x122394));
    if(!logic)return 10;
    std::uintptr_t range[2];
    std::memcpy(range,logic+120,sizeof range);
    if(!range[0]||range[1]<=range[0]||range[1]-range[0]>32*sizeof(Obj)||
       (range[1]-range[0])%sizeof(Obj))return 10;
    auto head=static_cast<unsigned char*>(tickets)+16;
    ActiveList list;
    std::memcpy(&list,head,sizeof list);
    auto node=list.next;
    for(size_t n=0;n<list.size&&node&&static_cast<void*>(node)!=head;++n){
        ActNode item;
        std::memcpy(&item,node,sizeof item);
        node=item.next;
        Obj t=item.act;
        if(!t||!entry<bool(*)(Obj,int)>(0x1c081c)(t,1))continue;
        if(number(t,0x23d0c)!=(doppel?2:1))continue;
        if(doppel&&!entry<bool(*)(Obj,int)>(0x1c081c)(t,5))continue;
        Obj unit=get(t,0x23d24);
        if(!unit)continue;
        for(auto p=range[0];p<range[1];p+=sizeof(Obj)){
            Obj recipient;
            std::memcpy(&recipient,reinterpret_cast<const void*>(p),sizeof recipient);
            if(unit==recipient)return 0;
        }
    }
    return 10;
}
static int scanCritical66(Obj self,Obj owner,Obj tickets){
    return scans66.result(scans66.critical,action66(self,owner,tickets,false));
}
static int scanDoppel66(Obj self,Obj owner,Obj tickets){
    return scans66.result(scans66.doppel,action66(self,owner,tickets,true));
}
}
