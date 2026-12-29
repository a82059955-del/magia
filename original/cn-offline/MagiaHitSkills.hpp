#pragma once
#include "MagiaActiveSkills.hpp"
#include <vector>

// CN 2.2.1 (92) uses QbArtBehaviorMpPlusBlast for generic applyArtAct,
// target checks and expiry. Give only the projected arts distinct triggers
// at construction, before Qb can include them in the normal Blast bonus.
namespace mgactive {
constexpr int shieldIds[]={8178,610222129,610422115,610422119,
    630222107,630222109,630222113,630222119,630222129,630322105,630322109,630322115,
    650222105,650222109,650222115,650222119,650222129,650222139,
    650322115,650322119,650322123,690222109};
constexpr int mpIds[]={610220502,610220503,610220505,610220507,610220508,
    610220510,610220513,610220515,610320510,610320515,
    690220504,690220505,690220506,690220507,690220508,690220510};
// Only used as equality keys by QbArtBase::isInvokeConditionByTrigger.
constexpr int shieldTrigger=0x4d01,mpTrigger=0x4d02;
struct ShieldState {
    std::weak_ptr<void> owner;
    magia_effects::Barrier pool;
};
static std::vector<ShieldState> shields;
static bool haveShield=false,haveMp=false;
static bool loggedShield=false,loggedMp=false;
static void reportHit(bool shield,int amount);
static void resetHits(){
    shields.clear();
    haveShield=haveMp=loggedShield=loggedMp=false;
}

using Setter=void(*)(Obj,int);
static void setTrigger(Obj art,int value){
    if(value==10){
        int key=number(art,0x11dcb4);
        for(int k:shieldIds)if(key==k){value=shieldTrigger;haveShield=true;break;}
        for(int k:mpIds)if(key==k){value=mpTrigger;haveMp=true;break;}
    }
    entry<Setter>(0x11ded0)(art,value);
}

// Same vector ownership as QbLogicAttack. Qb selects enabled passives,
// Connect and live QbArtAct entries and applies its own rate checks.
template<class Visit> static void triggered(Obj unit,int trigger,Visit visit){
    std::vector<Obj> packs;
    entry<bool(*)(Obj,std::vector<Obj>*,int,int)>(0x23e7ac)(unit,&packs,trigger,0);
    for(Obj pack:packs){
        if(!pack)continue;
        Obj art=get(pack,0x18d438);
        if(art&&number(art,0x11dec8)==trigger){
            float amount=entry<float(*)(Obj,float)>(0x189758)(art,1000.f);
            if(amount>0&&amount<=1000000)visit(pack,int(std::lround(amount)));
        }
        entry<void(*)(Obj)>(0x18d340)(pack);
        ::operator delete(pack);
    }
}

static int absorb(Obj unit,int damage){
    // Each target has its own QbArtUnit copy. Weak ownership also distinguishes
    // a fresh cast from a recycled address, without keeping the cast alive.
    shields.erase(std::remove_if(shields.begin(),shields.end(),
        [](const ShieldState& s){return s.owner.expired();}),shields.end());
    size_t selected=shields.size();
    bool found=false;
    triggered(unit,shieldTrigger,[&](Obj pack,int amount){
        Skill owner=entry<Skill(*)(Obj)>(0x18d410)(pack);
        if(!owner)return;
        size_t i=0;
        while(i<shields.size()&&shields[i].owner.lock()!=owner)++i;
        if(i==shields.size()){
            shields.emplace_back();
            shields[i].owner=owner;
            shields[i].pool.replace(amount);
        }
        // Qb enumerates the oldest status first. Never revive a replaced pool.
        if(found&&selected!=i)shields[selected].pool.replace(0);
        selected=i;
        found=true;
    });
    if(!found)return damage;
    int remaining=shields[selected].pool.absorb(damage);
    if(!loggedShield&&remaining<damage){
        loggedShield=true;
        reportHit(true,damage-remaining);
    }
    return remaining;
}
static int receivedMp(Obj result,Obj unit,int gauge){
    if(number(unit,0xbd214)<4)return gauge;
    int extra=0;
    triggered(unit,mpTrigger,[&](Obj,int effect){
        extra+=magia_effects::onDamagedMp(effect,[&](int value,int bonus){
            return entry<int(*)(Obj,int,int)>(0x23a18c)(unit,value,bonus);
        },[&](int value){gauge=entry<int(*)(Obj,int)>(0x23a0e8)(unit,value);});
    });
    if(extra){
        entry<Setter>(0x1bbdfc)(result,number(result,0x1bbdf4)+extra);
        if(!loggedMp){loggedMp=true;reportHit(false,extra);}
    }
    return gauge;
}

static Obj body(Obj result){return get(get(result,0x1bbd8c),0x23a0a0);}
// Restrict to final attack result writes. In particular, the native
// survival clamp, HP costs and later UI refreshes cannot consume a hit.
__attribute__((noinline)) static void setDamage(Obj result,int damage){
    auto caller=__builtin_return_address(0);
    if(haveShield&&damage>0&&(caller==image+0x2bd614||caller==image+0x2c1158)){
        if(Obj unit=body(result))damage=absorb(unit,damage);
    }
    entry<Setter>(0x1bbdcc)(result,damage);
}
__attribute__((noinline)) static void setGaugeMp(Obj result,int gauge){
    if(haveMp&&__builtin_return_address(0)==image+0x2bdd74){
        if(Obj unit=body(result))gauge=receivedMp(result,unit,gauge);
    }
    entry<Setter>(0x1bbdec)(result,gauge);
}
}
