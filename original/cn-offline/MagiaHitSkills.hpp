#pragma once
#include "MagiaActiveSkills.hpp"
#include <cstddef>
#include <vector>

// CN 2.2.1 (92) uses QbArtBehaviorMpPlusBlast for generic applyArtAct,
// target checks and expiry. Give only the projected arts distinct triggers
// at construction, before Qb can include them in the normal Blast bonus.
namespace mgactive {
constexpr int shieldIds[]={
    920130271,920130289,920130292,920130485,920130631,9898,920110016,
    920110029,920110040,920160087,920240099,8215,8190,8216,
    8188,8220,8223,
    8074,8123,8178,9518,9808,610222129,610422115,610422119,
    630222107,630222109,630222113,630222119,630222129,630322103,630322105,630322109,630322115,
    650222105,650222109,650222115,650222119,650222129,650222139,
    650322109,650322115,650322119,650322123,690222109};
constexpr int mpIds[]={
    920130291,920130600,920130608,
    9758,1108052,610220502,610220503,610220505,610220507,610220508,
    610220510,610220513,610220515,610320510,610320515,
    690220504,690220505,690220506,690220507,690220508,690220510,690220515};
// Only used as equality keys by QbArtBase::isInvokeConditionByTrigger.
constexpr int shieldTrigger=0x4d01,mpTrigger=0x4d02;
constexpr int keepIds[]={610220900,610320900,610420900,620220900,620320900,630220900,630320900,690220900};
constexpr int superiorIds[]={
    8227,
    610220700,610320700,630220700};
constexpr int reflectIds[]={
    920130630,920130634,
    630222501,630222502,630322501,9799};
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

// Zero-growth barriers in the 1.8.5 catalogue. Save 122 carries only the
// remaining balance, so validate it against the original skill, in integers.
static int shieldLimit66(int id){
    switch(id){
        case 8215:case 8216:case 8220:case 8223:return 1000;
        case 630322103:return 2000;
        case 630322105:case 650222105:case 920130271:return 3000;
        case 630222107:return 4000;
        case 630222109:case 630322109:case 650222109:case 650322109:case 690222109:return 5000;
        case 630222113:return 7000;
        case 610422115:case 630322115:case 650222115:case 650322115:return 8000;
        case 8178:case 610422119:case 630222119:case 650222119:case 650322119:return 10000;
        case 650322123:return 12000;
        case 610222129:case 630222129:case 650222129:return 15000;
        case 650222139:return 20000;
        case 920130292:return 30000;
        case 9518:case 920110016:case 920130289:return 50000;
        case 920110029:case 920240099:return 100000;
        case 920110040:case 920160087:return 200000;
        case 9808:return 500000;
        case 8190:case 9898:case 920130485:return 5000000;
        case 8188:case 920130631:return 10000000;
        case 8074:case 8123:return 20000000;
        default:return 0;
    }
}
static int hitAmount(Obj art,int shieldId=0){
    float amount=entry<float(*)(Obj,float)>(0x189758)(art,1000.f);
    const int limit=shieldId?shieldLimit66(shieldId):1000000;
    return amount>0&&amount<=float(limit)?int(std::lround(amount)):0;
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
// Space in the caller's stack frame, valid only at the one marked return
// address. The stock QbTicket::getUnit reads x0 and ignores x1. Other
// callers of that getter have no step and must never dereference x1.
struct DamageStep532 {
    Obj target,result;
    float power,elementRate,flat;
};
static_assert(offsetof(DamageStep532,power)==16&&offsetof(DamageStep532,elementRate)==20&&
              offsetof(DamageStep532,flat)==24&&sizeof(DamageStep532)==32);
static void prepareDamage532(DamageStep532& step,int alignment);
__attribute__((noinline)) static Obj ticketUnit(Obj ticket,DamageStep532 *step){
    Obj unit=get(ticket,0x23d24);
    const auto caller=__builtin_return_address(0);
    if(caller==image+0x2bf658){
        if(unit&&haveModifiers)prepareDamage532(*step,number(unit,0xbc9c0));
    }else if(caller==image+0x2be454){
        attack.element=unit?number(unit,0xbc9c0):0;
        attack.superior=false;
        if(haveSuperior&&unit){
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
static const char* weaknessCue532(int alignment){
    // Android's alignment table, using the equivalent CN quest aliases.
    // Water is still handled by the original getBuffValue(15) branch.
    switch(alignment){
        case 1:return "resource/image_native/effect/quest/ef_art1127.vfxb";
        case 3:return "resource/image_native/effect/quest/ef_art1124.vfxb";
        case 4:return "resource/image_native/effect/quest/ef_art1117.vfxb";
        case 5:return "resource/image_native/effect/quest/ef_art1118.vfxb";
        default:return nullptr;
    }
}
// CN DamageUpBad::getSparkGearFileNameUpper (build 92, 0x2b60e4).
// Keep the same layer as CN if the Android-only lower cue is unavailable.
constexpr const char *nativeBadCue532="resource/image_native/effect/quest/ef_art1324.vfxb";
static bool checkedBadCue532=false;
static const char* badCue532=nullptr;
static const char* badHitCue532(){
    if(!checkedBadCue532){
        const auto exists=entry<bool(*)(const char*)>(0xc4068);
        for(const char* path:{"resource/image_native/effect/quest/ef_art1343.vfxb",
                              "resource/image_native/effect/quest_v2/ef_art1343.vfxb"}){
            if(exists(path)){badCue532=path;break;}
        }
        checkedBadCue532=true;
    }
    return badCue532;
}
static void prepareDamage532(DamageStep532& step,int alignment){
    Obj unit=get(step.target,0x23a0a0);
    if(!unit)return;
    int weak=0,bad=0,flat=0;
    eachAct(unit,[&](Obj,int key){
        auto m=modifier(key);
        if(!m)return;
        if(m->element<0)bad=std::max(bad,m->amount);
        else if(!m->element)flat+=m->amount;
        else if(m->element==alignment)weak+=m->amount;
    });
    // The native condition mask already includes DAMAGE_UP_BAD_NUM. Use
    // its strongest live instance once, before either weakness multiplier.
    if(bad){
        int types=number(unit,0x23a82c);
        if(types>0){
            step.power*=magia_effects::byBadType(bad,types);
            const char* cue=step.result?badHitCue532():nullptr;
            if(step.result)entry<void(*)(Obj,const char*,const char*,int,int)>(0x1bbc64)(
                step.result,cue,cue?nullptr:nativeBadCue532,80,13);
        }
    }
    if(weak){
        step.elementRate=magia_effects::elementalWeakness(-weak);
        const char* cue=weaknessCue532(alignment);
        if(cue&&step.result)entry<void(*)(Obj,const char*,const char*,int,int)>(0x1bbc64)(
            step.result,nullptr,cue,80,0);
    }
    // calcDamageByPower applies this after arena scaling and before its
    // own cap, random floor and sole nearest-with-ties-away rounding.
    if(flat)step.flat=magia_effects::extraDamage(0.f,flat);
}

struct Reflection {
    std::weak_ptr<void> owner;
    int remaining;
};
static std::vector<Reflection> reflections;
// Android applyArtActOpposeDirect picks the first highest-param live
// REFLECT_DEBUFF after the target's resistance check. These casts are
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
            case 920130630:case 920130634:case 9799:priority=1;amount=3;break;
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
            Obj art=get(act,0x1460d8);
            if(art&&number(art,0x11dec8)==reflectTrigger){
                // The saved active copy can already have fewer charges
                // than the cast template. Never replenish it on a rescan.
                const int amount=hitAmount(art);
                if(amount>0){
                    best.consider(act,entry<Skill(*)(Obj)>(0x1460b0)(act),key);
                    if(best.act==act)best.charges=std::min(best.charges,amount);
                }
            }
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

// CN92 condition identity consists of two int32_t fields. Keep Android's
// actual (16,1) pair for resistance, exact immunity, expiry, dispel and
// QbSaveArtBase112. (14,1) is reserved by CN for IGNORE/DEBUFF.
struct Condition532 { int id,group; };
constexpr Condition532 byAilment532{16,1},countBit532{0,1};
static bool byAilmentId532(int id){
    const auto m=modifier(id);
    return m&&m->element<0;
}
static const Condition532* countCondition532(const Condition532* value){
    // CN's condition-bit index 16 already means DamageDown (2,2).
    // Bit 0 is enabled but never assigned to any native status. Only the
    // mask builder sees the zero; detachArtActConditionBad skips zero IDs.
    return value->id==byAilment532.id&&value->group==1?&countBit532:value;
}
__attribute__((noinline)) static const Condition532* getCondition532(Obj art){
    auto value=entry<const Condition532*(*)(Obj)>(0x11deb8)(art);
    return __builtin_return_address(0)==image+0x23af4c?countCondition532(value):value;
}

// This CN92 QbArtBehaviorBad subtype supplies the status icon and cue.
// QbArtBase owns its behavior. No status or per-target state lives here.
// The base and condition fields must stay at offsets 8 and 16 respectively.
struct BadNumber532 final {
    Obj base;
    Condition532 condition=byAilment532;
    explicit BadNumber532(Obj art):base(art){}
    virtual ~BadNumber532()=default;
    virtual void resolve(Obj ticket){entry<void(*)(Obj,Obj)>(0x2690a4)(this,ticket);}
    virtual bool invoke(Obj,Obj,Skill,int){return false;}
    // prepareDamage532 owns the hit cue once, even for overlapping casts.
    virtual void applyResult(Obj){}
    virtual int scanTarget(int type,Obj caster){
        return entry<int(*)(Obj,int,Obj)>(0x269188)(this,type,caster);
    }
    virtual int scanAuto(Obj,Obj){return 0;}
    virtual const char* gear(){
        auto exists=entry<bool(*)(const char*)>(0xc4068);
        for(auto path:{"resource/image_native/effect/quest/ef_art1344.vfxb",
                       "resource/image_native/effect/quest_v2/ef_art1344.vfxb"})
            if(exists(path))return path;
        return nullptr;
    }
    virtual const char* invoked(){return nullptr;}
    virtual const char* upper(){return gear()?nullptr:nativeBadCue532;}
    virtual int priority(){return 11;}
    virtual Obj autoplay(){return entry<Obj(*)(Obj)>(0x269194)(this);}
    // Even if Android's frame 89 is installed, CN's player/enemy detail
    // panels index StatusInfoNameTable[icon*2] without bounds checks.
    // Use the native DamageUpBad entry (47) within the 0..76 table.
    virtual int icon(){return 47;}
    virtual int seResolved(){return 80;}
    virtual int seInvoked(){return -1;}
    virtual bool immobile(){return false;}
    virtual bool lostHp(){return false;}
    virtual int recordStatus(){return 13;}
};
static_assert(sizeof(Condition532)==8&&sizeof(BadNumber532)==24,"CN92 condition layout");

static void setBehavior532(Obj art,Obj behavior){
    // QbArtBehaviorUtility::regist calls this same setter for fresh skills,
    // per-target QbArtAct copies and unpacked saves. The native code-6
    // factory has no class for condition 14 or 16 and supplies nullptr.
    const int code=number(art,0x11dcbc);
    if(code==6||code==16){
        const int key=number(art,0x11dcb4);
        auto field=entry<Condition532*(*)(Obj)>(0x11deb8)(art);
        if(field->group==1&&(field->id==14||field->id==byAilment532.id)){
            if(code==6&&!behavior&&byAilmentId532(key)){
                behavior=new(std::nothrow) BadNumber532(art);
                if(behavior){
                    std::memcpy(field,&byAilment532,sizeof byAilment532);
                    haveModifiers=true;
                }
            }else if(code==16&&behavior&&key>=1800000100&&key<=1800000110){
                // QbArtBehaviorIgnore stores a private copy in its constructor.
                // Update only the additional member of the blanket guard.
                Obj type,owner;
                std::memcpy(&type,behavior,sizeof type);
                std::memcpy(&owner,static_cast<unsigned char*>(behavior)+8,sizeof owner);
                if(type==image+0xf75188&&owner==art){
                    std::memcpy(field,&byAilment532,sizeof byAilment532);
                    std::memcpy(static_cast<unsigned char*>(behavior)+16,&byAilment532,sizeof byAilment532);
                }
            }
        }
    }
    entry<void(*)(Obj,Obj)>(0x11dee0)(art,behavior);
}

static void resolveDebuff(Obj behavior,Obj ticket){
    Obj art=nullptr;
    std::memcpy(&art,static_cast<unsigned char*>(behavior)+sizeof(Obj),sizeof art);
    int key=art?number(art,0x11dcb4):0;
    const auto m=modifier(key);
    if(m)haveModifiers=true;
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
    checkedBadCue532=false;
    badCue532=nullptr;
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
    if(haveShield&&damage>0&&(caller==image+0x2bd614||caller==image+0x2c1158)){
        if(Obj unit=body(result))damage=barrier(unit,damage,nullptr);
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
