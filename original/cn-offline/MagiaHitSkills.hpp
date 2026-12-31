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
constexpr int keepIds[]={610220900,610320900,610420900,620220900,620320900,630220900,630320900,690220900};
constexpr int superiorIds[]={610220700,610320700,630220700};
constexpr int reflectIds[]={630222501,630222502,630322501};
constexpr int keepTrigger=0x4d03,superiorTrigger=0x4d04,reflectTrigger=0x4d05;
// Only arm the IDs confirmed in this battle's response. Other Blast bonuses
// must keep their engine trigger even when a superior art is also equipped.
static unsigned superiorMask53=0;
static unsigned rateSeen53=0;
static void reportSuperior36(int state);
static unsigned superiorBit53(int id){
    for(unsigned i=0;i<sizeof superiorIds/sizeof *superiorIds;++i)
        if(superiorIds[i]==id)return 1u<<i;
    return 0;
}
static int superiorTrigger53(int id,int trigger){
    return trigger==10&&(superiorMask53&superiorBit53(id))?superiorTrigger:trigger;
}
static bool haveModifiers=false,haveKeep=false,haveSuperior=false,haveReflect=false;
struct AttackContext {
    int element=0,charge=0,camp=0;
    bool superior=false;
};
static AttackContext attack;
struct ShieldState {
    std::weak_ptr<void> owner;
    magia_effects::Barrier pool;
};
static std::vector<ShieldState> shields;
static bool haveShield=false,haveMp=false;
static bool loggedShield=false,loggedMp=false;
static void reportHit(bool shield,int amount);
using Setter=void(*)(Obj,int);
static void setTrigger(Obj art,int value){
    if(value==10){
        int key=number(art,0x11dcb4);
        for(int k:shieldIds)if(key==k){value=shieldTrigger;haveShield=true;break;}
        for(int k:keepIds)if(key==k){value=keepTrigger;haveKeep=true;break;}
        value=superiorTrigger53(key,value);
        if(value==superiorTrigger&&!haveSuperior){
            haveSuperior=true;
            reportSuperior36(2);
        }
        for(int k:reflectIds)if(key==k){value=reflectTrigger;haveReflect=true;break;}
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
            if(trigger==keepTrigger)visit(pack,0);
            else{
                float amount=entry<float(*)(Obj,float)>(0x189758)(art,1000.f);
                if(amount>0&&amount<=1000000)visit(pack,int(std::lround(amount)));
            }
        }
        entry<void(*)(Obj)>(0x18d340)(pack);
        ::operator delete(pack);
    }
}

// The native ticket computes the Charge multiplier before clearing the camp.
// Restore the count once, just before the first target is evaluated.
__attribute__((noinline)) static int discType(Obj ticket){
    int type=number(ticket,0x23d84);
    if(__builtin_return_address(0)==image+0x2bd4dc){
        attack.charge=0;
        if(haveKeep&&type>=1&&type<=4){
            Obj unit=get(ticket,0x23d24),camp=get(unit,0xbceb8);
            int count=camp?number(camp,0x189d4):0;
            if(count>0){
                Obj scene=model();
                int side=camp==get(scene,0x1223ac)?0x1223ac:camp==get(scene,0x1223b4)?0x1223b4:0;
                if(side)triggered(unit,keepTrigger,[&](Obj,int){
                    attack.camp=side;attack.charge=count;
                });
            }
        }
    }
    return type;
}
__attribute__((noinline)) static Obj resultUnit(Obj result){
    if(attack.charge&&__builtin_return_address(0)==image+0x2bd5c8){
        Obj camp=get(model(),attack.camp);
        int saved=attack.charge;
        attack.charge=0;
        if(camp&&!number(camp,0x189d4))entry<Setter>(0x189dc)(camp,saved);
    }
    return get(result,0x1bbd8c);
}

// IMITATE_ATTRIBUTE only needs presence. CN92 sums enabled passive,
// Connect and active markers. No QbArtPack allocation or ownership transfer.
using EffectQuery36=int(*)(Obj,int,Obj&,unsigned);
static bool checked36=false,seen36=false;
static bool superior36(Obj unit,EffectQuery36 query){
    if(!checked36)reportSuperior36(-1);
    Obj borrowed=nullptr;
    const bool present=query(unit,superiorTrigger,borrowed,0)>0;
    if(!checked36||(present&&!seen36)){
        checked36=true;
        seen36|=present;
        reportSuperior36(present);
    }
    return present;
}
__attribute__((noinline)) static Obj ticketUnit(Obj ticket){
    Obj unit=get(ticket,0x23d24);
    if(__builtin_return_address(0)==image+0x2be454){
        attack.element=unit?number(unit,0xbc9c0):0;
        attack.superior=false;
        if(haveSuperior&&unit){
            Obj scene=model();
            if(scene&&!entry<bool(*)(Obj)>(0x12128c)(scene))
                attack.superior=superior36(unit,entry<EffectQuery36>(0x23e0a4));
        }
    }
    return unit;
}
// Only change arguments of the two alignment lookups in calcDamageByPower.
// Weakness, formation and skills still see the actor's original attribute.
// cn_battle_v53 consumes this private argument before the ordinary lookup.
constexpr int superiorTarget53=0x53000;
static int alignment53(int actual,uintptr_t caller,const AttackContext& context){
    if(!context.superior)return actual;
    if(caller==0x2beaec)return 1;
    if(caller==0x2beb00)return 3;
    if(caller==0x2be654)return superiorTarget53;
    return actual;
}
__attribute__((noinline)) static int combatAlignment(Obj unit){
    auto caller=reinterpret_cast<uintptr_t>(__builtin_return_address(0))-reinterpret_cast<uintptr_t>(image);
    int result=alignment53(number(unit,0xbc9c0),caller,attack);
    if(attack.superior){
        unsigned seen=caller==0x2be654?1u:caller==0x2beb00?2u:0u;
        if(seen&&!(rateSeen53&seen)){
            rateSeen53|=seen;
            reportSuperior36(seen==1?3:4);
        }
    }
    return result;
}

struct Modifier { int key,element,amount; const char *sub; };
// element 0 is flat damage, -1 is damage per distinct ailment.
// Only zero-growth records from the offline master are projected.
constexpr Modifier modifiers[]={
    {8038,1,30,"WEAK_FIRE"},
    {8039,1,50,"WEAK_FIRE"},
    {430022301,1,80,"WEAK_FIRE"},
    {430022302,1,130,"WEAK_FIRE"},
    {8161,4,30,"WEAK_LIGHT"},
    {430020601,4,80,"WEAK_LIGHT"},
    {430020602,4,130,"WEAK_LIGHT"},
    {430020603,4,180,"WEAK_LIGHT"},
    {430320601,4,50,"WEAK_LIGHT"},
    {8166,-1,40,"DAMAGE_UP_BAD_NUM"},
    {8167,-1,40,"DAMAGE_UP_BAD_NUM"},
    {9829,-1,30,"DAMAGE_UP_BAD_NUM"},
    {9928,-1,40,"DAMAGE_UP_BAD_NUM"},
    {9929,-1,40,"DAMAGE_UP_BAD_NUM"},
    {9930,-1,40,"DAMAGE_UP_BAD_NUM"},
    {8172,5,80,"WEAK_DARK"},
    {9867,5,40,"WEAK_DARK"},
    {9868,5,80,"WEAK_DARK"},
    {9943,5,30,"WEAK_DARK"},
    {410321001,5,50,"WEAK_DARK"},
    {430021003,5,180,"WEAK_DARK"},
    {430321001,5,50,"WEAK_DARK"},
    {450321003,5,100,"WEAK_DARK"},
    {9901,3,50,"WEAK_TIMBER"},
    {9902,3,100,"WEAK_TIMBER"},
    {430021703,3,180,"WEAK_TIMBER"},
    {450321703,3,100,"WEAK_TIMBER"},
    {430322805,0,3000,"ADD_DAMAGE"},
};
static const Modifier* modifier(int key){
    for(const auto& m:modifiers)if(m.key==key)return &m;
    return nullptr;
}
template<class Visit> static void eachAct(Obj unit,Visit visit){
    auto list=reinterpret_cast<ActiveList*>(static_cast<unsigned char*>(unit)+584);
    if(list->size>512)return;
    auto node=list->next;
    for(size_t i=0;i<list->size&&node&&static_cast<Obj>(node)!=list;i++,node=node->next){
        Obj act=node->act;
        if(!act||entry<bool(*)(Obj)>(0x145920)(act)||!entry<bool(*)(Obj)>(0x1458b0)(act))continue;
        if(Obj art=get(act,0x1460d8))visit(act,number(art,0x11dcb4));
    }
}
static int adjustedDamage(Obj unit,int damage){
    int weak=0,bad=0,flat=0;
    eachAct(unit,[&](Obj,int key){
        auto m=modifier(key);
        if(!m)return;
        if(m->element<0)bad=std::max(bad,m->amount);
        else if(!m->element)flat+=m->amount;
        else if(m->element==attack.element)weak+=m->amount;
    });
    if(!weak&&!bad&&!flat)return damage;
    // CN exposes the rounded result here. Keep its arena scaling and floor,
    // reapply its upper limit, then let the shield absorb the combined hit.
    float value=float(damage);
    if(bad)value*=magia_effects::byBadType(bad,number(unit,0x23a82c));
    value*=magia_effects::elementalWeakness(-weak);
    return int(std::lround(std::min(9999999.f,magia_effects::extraDamage(value,flat))));
}

struct Reflection {
    std::weak_ptr<void> owner;
    int remaining;
};
static std::vector<Reflection> reflections;
static bool reflect(Obj target,bool alive){
    reflections.erase(std::remove_if(reflections.begin(),reflections.end(),
        [](const Reflection& r){return r.owner.expired();}),reflections.end());
    bool used=false;
    triggered(target,reflectTrigger,[&](Obj pack,int amount){
        if(used||amount<1)return;
        Skill owner=entry<Skill(*)(Obj)>(0x18d410)(pack);
        if(!owner)return;
        auto it=std::find_if(reflections.begin(),reflections.end(),
            [&](const Reflection& r){return r.owner.lock()==owner;});
        if(it==reflections.end()){
            reflections.push_back({owner,amount});
            it=reflections.end()-1;
        }
        used=magia_effects::routeDebuff(true,alive,it->remaining)!=magia_effects::Destination::Target;
    });
    return used;
}

static void resolveDebuff(Obj behavior,Obj ticket){
    Obj art=nullptr;
    std::memcpy(&art,static_cast<unsigned char*>(behavior)+sizeof(Obj),sizeof art);
    int key=art?number(art,0x11dcb4):0;
    const auto m=modifier(key);
    if(m)haveModifiers=true;
    if(m&&m->element<0){
        // Ask Qb to roll the bad-condition rate (including resistance).
        entry<void(*)(Obj,Obj,bool)>(0xf1b6c)(ticket,art,true);
        return;
    }
    auto native=entry<void(*)(Obj,Obj)>(0x2b634c);
    Obj source=haveReflect?get(ticket,0x23d24):nullptr;
    if(!source||!key){native(behavior,ticket);return;}
    Obj scene=model(),camp=get(source,0xbceb8);
    Obj player=get(scene,0x1223ac),enemy=get(scene,0x1223b4);
    Obj opposite=camp==player?enemy:camp==enemy?player:nullptr;
    if(!opposite){native(behavior,ticket);return;}
    // Snapshot only this cast. Native immunity or a failed roll creates no
    // new act and therefore never spends a reflection.
    std::vector<Skill> prior;
    members(opposite,[&](Obj target){
        eachAct(target,[&](Obj act,int k){
            if(k==key)prior.push_back(entry<Skill(*)(Obj)>(0x1460b0)(act));
        });
    });
    native(behavior,ticket);
    Skill skill=entry<Skill(*)(Obj)>(0x23d5c)(ticket);
    if(!skill)return;
    bool alive=!entry<bool(*)(Obj)>(0x239e48)(source);
    members(opposite,[&](Obj target){
        Obj applied=nullptr;
        eachAct(target,[&](Obj act,int k){
            if(k!=key)return;
            Skill owner=entry<Skill(*)(Obj)>(0x1460b0)(act);
            if(owner&&std::find(prior.begin(),prior.end(),owner)==prior.end())applied=act;
        });
        if(!applied||!reflect(target,alive))return;
        entry<void(*)(Obj)>(0x145914)(applied);
        entry<void(*)(Obj)>(0x23ce6c)(target);
        entry<void(*)(Obj,bool)>(0x23a8ac)(target,false);
        status(ticket,target);
        if(alive){
            // Attach directly, without starting a second reflection chain.
            entry<void(*)(Obj,Skill,Obj,Obj)>(0x23ca10)(source,skill,art,nullptr);
            status(ticket,source);
        }
    });
}

static void resetHits(){
    shields.clear();
    reflections.clear();
    attack={};
    superiorMask53=rateSeen53=0;
    checked36=seen36=false;
    haveModifiers=haveKeep=haveSuperior=haveReflect=false;
    haveShield=haveMp=loggedShield=loggedMp=false;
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
    if((haveModifiers||haveShield)&&damage>0&&(caller==image+0x2bd614||caller==image+0x2c1158)){
        if(Obj unit=body(result)){
            if(haveModifiers)damage=adjustedDamage(unit,damage);
            if(haveShield)damage=absorb(unit,damage);
        }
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
