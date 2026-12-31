#pragma once
#include "MagiaActiveSkills.hpp"
#include <vector>

// CN 2.2.1 (92) uses QbArtBehaviorMpPlusBlast for generic applyArtAct,
// target checks and expiry. Give only the projected arts distinct triggers
// at construction, before Qb can include them in the normal Blast bonus.
namespace mgactive {
constexpr int shieldIds[]={8074,8123,8178,9518,9808,610222129,610422115,610422119,
    630222107,630222109,630222113,630222119,630222129,630322103,630322105,630322109,630322115,
    650222105,650222109,650222115,650222119,650222129,650222139,
    650322109,650322115,650322119,650322123,690222109};
constexpr int mpIds[]={9758,1108052,610220502,610220503,610220505,610220507,610220508,
    610220510,610220513,610220515,610320510,610320515,
    690220504,690220505,690220506,690220507,690220508,690220510,690220515};
// Only used as equality keys by QbArtBase::isInvokeConditionByTrigger.
constexpr int shieldTrigger=0x4d01,mpTrigger=0x4d02;
constexpr int keepIds[]={610220900,610320900,610420900,620220900,620320900,630220900,630320900,690220900};
constexpr int superiorIds[]={610220700,610320700,630220700};
constexpr int reflectIds[]={630222501,630222502,630322501,9799};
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
    int element=0;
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
enum class HitNotice { Shield, Mp, ChargeMarker, Reflect };
static void reportHit(HitNotice event,int value);
static bool loggedKeep=false,loggedReflect=false;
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

static int hitAmount(Obj art,int shieldId=0){
    float amount=entry<float(*)(Obj,float)>(0x189758)(art,1000.f);
    // Two enemy skills have a 20M barrier. A per-hit cap is not a pool cap.
    if((shieldId==8074||shieldId==8123)&&amount==20000000.f)return 20000000;
    return amount>0&&amount<=1000000?int(std::lround(amount)):0;
}

// Same vector ownership as QbLogicAttack. Qb selects enabled passives,
// Connect and live QbArtAct entries and applies its own rate checks.
template<class Visit> static void eachDamagedMp(Obj unit,Visit visit){
    std::vector<Obj> packs;
    entry<bool(*)(Obj,std::vector<Obj>*,int,int)>(0x23e7ac)(unit,&packs,mpTrigger,0);
    for(Obj pack:packs){
        if(!pack)continue;
        Obj art=get(pack,0x18d438);
        if(art&&number(art,0x11dec8)==mpTrigger){
            int amount=hitAmount(art);
            if(amount>0)visit(amount);
        }
        entry<void(*)(Obj)>(0x18d3a8)(pack);
        ::operator delete(pack);
    }
}

// CN92 sums enabled passive, Connect and active markers. The engine
// owns the borrowed art returned by getEffectByTriggerAll.
using EffectQuery36=int(*)(Obj,int,Obj&,unsigned);
static int chargeDisc531(int type,Obj unit,EffectQuery36 query){
    if(!haveKeep||!unit||type<1||type>4)return type;
    Obj borrowed=nullptr;
    return query(unit,keepTrigger,borrowed,0)>0?(type|0x100):type;
}
// This caller alone consumes the extra bit, before publishing the disc.
// Keep the real counter throughout the attack, even with zero targets.
__attribute__((noinline)) static int discType(Obj ticket){
    const int type=number(ticket,0x23d84);
    if(__builtin_return_address(0)!=image+0x2bd4dc||!haveKeep||type<1||type>4)return type;
    Obj unit=get(ticket,0x23d24),camp=get(unit,0xbceb8);
    if(!camp||number(camp,0xa8924)<=0)return type;
    int disc=chargeDisc531(type,unit,entry<EffectQuery36>(0x23e0a4));
    if(disc!=type&&!loggedKeep){
        loggedKeep=true;
        reportHit(HitNotice::ChargeMarker,type);
    }
    return disc;
}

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
    // Android condition (16,1) contributes one bit to the bad-type
    // count, regardless of stacks. Its neutral CN debuff has no such bit.
    if(bad)value*=magia_effects::byBadType(bad,number(unit,0x23a82c)+1);
    value*=magia_effects::elementalWeakness(-weak);
    return int(std::lround(std::min(9999999.f,magia_effects::extraDamage(value,flat))));
}

struct Reflection {
    std::weak_ptr<void> owner;
    int remaining;
};
static std::vector<Reflection> reflections;
// Android applyArtActOpposeDirect picks the first highest-param live
// REFLECT_DEBUFF after the target's resistance check. These four casts are
// all active statuses. Do not re-roll them via the passive trigger list.
struct ReflectChoice531 {
    Obj act=nullptr;
    Skill owner;
    int rank=-1,charges=0;
    void consider(Obj candidate,const Skill& unit,int key){
        int priority=0,amount=1;
        switch(key){
            case 630222501:case 630322501:break;
            case 630222502:amount=2;break;
            case 9799:priority=1;amount=3;break;
            default:return;
        }
        if(!candidate||!unit||priority<=rank)return;
        act=candidate;
        owner=unit;
        rank=priority;
        charges=amount;
    }
    magia_effects::Destination consume(bool alive,Obj& spent){
        spent=nullptr;
        if(!act)return magia_effects::Destination::Target;
        // CN copies QbArtUnit for every recipient of a cast. A weak key
        // keeps counters independent without retaining dispelled statuses.
        auto it=std::find_if(reflections.begin(),reflections.end(),
            [&](const Reflection& r){return r.owner.lock()==owner;});
        if(it==reflections.end()){
            reflections.push_back({owner,charges});
            it=reflections.end()-1;
        }
        auto dest=magia_effects::routeDebuff(true,alive,it->remaining);
        if(it->remaining==0)spent=act;
        act=nullptr;
        return dest;
    }
};
static magia_effects::Destination reflect(Obj target,bool alive){
    reflections.erase(std::remove_if(reflections.begin(),reflections.end(),
        [](const Reflection& r){return r.owner.expired();}),reflections.end());
    ReflectChoice531 best;
    eachAct(target,[&](Obj act,int key){
        for(int k:reflectIds)if(k==key){
            if(number(get(act,0x1460d8),0x11dec8)==reflectTrigger)
                best.consider(act,entry<Skill(*)(Obj)>(0x1460b0)(act),key);
            break;
        }
    });
    Obj spent;
    auto dest=best.consume(alive,spent);
    if(dest!=magia_effects::Destination::Target&&!loggedReflect){
        loggedReflect=true;
        reportHit(HitNotice::Reflect,alive?1:0);
    }
    // Mark only after traversal. The caller sweeps both this exhausted
    // reflection and the incoming debuff in one native status update.
    if(spent)entry<void(*)(Obj)>(0x145914)(spent);
    return dest;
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
    if(!source||!key||!entry<bool(*)(Obj)>(0x189b90)(art)){native(behavior,ticket);return;}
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
    },true);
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
        if(!applied)return;
        const auto dest=reflect(target,alive);
        if(dest==magia_effects::Destination::Target)return;
        entry<void(*)(Obj)>(0x145914)(applied);
        entry<void(*)(Obj)>(0x23ce6c)(target);
        entry<void(*)(Obj,bool)>(0x23a8ac)(target,false);
        // QbTicket::applyStatusInfo filters by the incoming art. Append the
        // corrected target snapshot to that same batch, including on block.
        status(ticket,target,art);
        if(dest==magia_effects::Destination::Source){
            // Attach directly, without starting a second reflection chain.
            if(entry<bool(*)(Obj,Skill,Obj,Obj)>(0x23ca10)(source,skill,art,nullptr))
                status(ticket,source,art);
        }
    },true);
}

static void resetHits(){
    shields.clear();
    reflections.clear();
    attack={};
    superiorMask53=rateSeen53=0;
    checked36=seen36=false;
    haveModifiers=haveKeep=haveSuperior=haveReflect=false;
    haveShield=haveMp=loggedShield=loggedMp=loggedKeep=loggedReflect=false;
}

// QbArtAct makes a separate QbArtUnit copy per recipient, including STARTUP.
// The act pointers are borrowed only for this scan. An expired weak owner
// cannot be confused with a new cast at the same address.
struct ShieldScan {
    size_t selected=0;
    Obj current=nullptr;
    ShieldScan(){
        shields.erase(std::remove_if(shields.begin(),shields.end(),
            [](const ShieldState& s){return s.owner.expired();}),shields.end());
    }
    // Oldest first. Return the act to retire, if any. A weaker re-cast
    // must neither refresh the existing duration nor wait behind it.
    Obj offer(Obj act,const Skill& owner,int amount){
        if(!owner||!act||amount<=0)return nullptr;
        size_t i=0;
        while(i<shields.size()&&shields[i].owner.lock()!=owner)++i;
        if(i==shields.size()){
            shields.emplace_back();
            shields[i].owner=owner;
            shields[i].pool.replace(amount);
        }
        if(!shields[i].pool.remaining)return act;
        if(current){
            if(selected==i)return nullptr;
            if(!shields[selected].pool.accepts(shields[i].pool.remaining)){
                shields[i].pool.replace(0);
                return act;
            }
            shields[selected].pool.replace(0);
        }
        Obj prior=current;
        current=act;
        selected=i;
        return prior;
    }
    int absorb(int damage){
        return current?shields[selected].pool.absorb(damage):damage;
    }
    bool depleted() const {return current&&!shields[selected].pool.remaining;}
};

// Every mapped barrier is applied as a status (including Connect and
// permanent opening skills). Re-rolling trigger packs per hit would consume
// CN RNG even at rate 1000. Let CN expire, dispel and unlink the actual acts.
static int barrier(Obj unit,int damage,Obj ticket){
    ShieldScan scan;
    bool changed=false;
    auto retire=[&](Obj act){
        entry<void(*)(Obj)>(0x145914)(act);
        changed=true;
    };
    eachAct(unit,[&](Obj act,int key){
        Obj art=get(act,0x1460d8);
        if(!art||number(art,0x11dec8)!=shieldTrigger)return;
        int amount=hitAmount(art,key);
        if(Obj old=scan.offer(act,entry<Skill(*)(Obj)>(0x1460b0)(act),amount))retire(old);
    });
    int remaining=scan.absorb(damage);
    if(scan.depleted())retire(scan.current);
    if(changed){
        entry<void(*)(Obj)>(0x23ce6c)(unit);
        if(ticket)status(ticket,unit);
    }
    if(!loggedShield&&remaining<damage){
        loggedShield=true;
        reportHit(HitNotice::Shield,damage-remaining);
    }
    return remaining;
}
static void resolveBlast(Obj behavior,Obj ticket){
    Obj art=nullptr;
    std::memcpy(&art,static_cast<unsigned char*>(behavior)+sizeof(Obj),sizeof art);
    const bool shield=haveShield&&art&&number(art,0x11dec8)==shieldTrigger;
    entry<void(*)(Obj,Obj)>(0x196050)(behavior,ticket);
    if(!shield)return;
    // Resolve replacements now, even when one shield expires before the
    // next hit. Only units with a live CN status can receive a new pool.
    Obj scene=model();
    auto apply=[&](Obj unit){barrier(unit,0,ticket);};
    members(get(scene,0x1223ac),apply,true);
    members(get(scene,0x1223b4),apply,true);
}

// Only these CN setters receive a delta immediately after addMp. The weak
// bonus can precede the ordinary gain in the same result. All absolute
// writes (including our own final total below) must remain replacements.
static int mpDisplay531(Obj result,int value,uintptr_t site){
    if(haveMp&&(site==0x2aef24||site==0x2bdd60))
        return number(result,0x1bbdf4)+value;
    return value;
}
__attribute__((noinline)) static void setEffectValueMp(Obj result,int value){
    auto site=reinterpret_cast<uintptr_t>(__builtin_return_address(0))-reinterpret_cast<uintptr_t>(image);
    entry<Setter>(0x1bbdfc)(result,mpDisplay531(result,value,site));
}

// Android applyArtDamaged looks up the body's enabled arts. The MP bonus
// itself goes through QbResult::getUnit(), which can be a linked part.
static int receivedMp(Obj result,Obj source,Obj recipient,int gauge){
    if(number(source,0xbd214)<4)return gauge;
    int extra=0;
    eachDamagedMp(source,[&](int effect){
        extra+=magia_effects::onDamagedMp(effect,[&](int value,int bonus){
            return entry<int(*)(Obj,int,int)>(0x23a18c)(recipient,value,bonus);
        },[&](int value){
            gauge=entry<int(*)(Obj,int)>(0x23a0e8)(recipient,value);
            // Same upper-layer cue, sound and priority as CN MpPlusWeaked.
            // Its applyResult would overwrite the attack's existing MP delta.
            entry<void(*)(Obj,const char*,const char*,int,int)>(0x1bbc64)(
                result,nullptr,"resource/image_native/effect/quest/ef_art1108.vfxb",91,9);
        });
    });
    if(extra){
        entry<Setter>(0x1bbdfc)(result,number(result,0x1bbdf4)+extra);
        if(!loggedMp){loggedMp=true;reportHit(HitNotice::Mp,extra);}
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
            if(haveShield)damage=barrier(unit,damage,nullptr);
        }
    }
    entry<Setter>(0x1bbdcc)(result,damage);
}
__attribute__((noinline)) static void setGaugeMp(Obj result,int gauge){
    if(haveMp&&__builtin_return_address(0)==image+0x2bdd74){
        Obj recipient=get(result,0x1bbd8c);
        if(Obj source=get(recipient,0x23a0a0))gauge=receivedMp(result,source,recipient,gauge);
    }
    entry<Setter>(0x1bbdec)(result,gauge);
}
}
