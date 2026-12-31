#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <limits>

// Event-level calculations for the Android 1.8.5 effects absent from CN 2.2.1.
// All inputs are post-activation: Qb owns casts, growth, targets, RNG and expiry.
// No Qb object offsets or retained pointers. Not a battle simulator.
namespace magia_effects {

// QbUnit::setBarrier replaces the previous pool. Apply on the body after
// final rounding, once per hit, even for a hit on a linked part.
struct Barrier {
    int remaining = 0;
    // QbArtBehaviorBarrier::canInvokeToTarget checks the residual pool.
    bool accepts(int strength) const { return strength>0 && strength>=remaining; }
    void replace(int strength) { remaining = std::max(0,strength); }
    int absorb(int damage) {
        const int used=std::min(remaining,std::max(0,damage));
        remaining-=used;
        return damage-used;
    }
};

struct Modifier { int key,element,amount; const char *sub; };
// element 0 is flat damage, -1 is damage per distinct ailment.
// Only zero-growth records from the offline master are projected.
constexpr Modifier modifiers[]={
    {920130546,4,100,"WEAK_LIGHT"},
    {9591,5,100,"WEAK_DARK"},
    {9915,4,100,"WEAK_LIGHT"},
    {9916,4,100,"WEAK_LIGHT"},
    {920090044,-1,50,"DAMAGE_UP_BAD_NUM"},
    {920090105,-1,100,"DAMAGE_UP_BAD_NUM"},
    {920090109,3,50,"WEAK_TIMBER"},
    {920090122,-1,150,"DAMAGE_UP_BAD_NUM"},
    {920090131,3,100,"WEAK_TIMBER"},
    {920090155,-1,150,"DAMAGE_UP_BAD_NUM"},
    {920110009,-1,100,"DAMAGE_UP_BAD_NUM"},
    {920110015,-1,100,"DAMAGE_UP_BAD_NUM"},
    {920110026,-1,150,"DAMAGE_UP_BAD_NUM"},
    {920110027,-1,150,"DAMAGE_UP_BAD_NUM"},
    {920110037,-1,250,"DAMAGE_UP_BAD_NUM"},
    {920110038,-1,250,"DAMAGE_UP_BAD_NUM"},
    {920160015,-1,150,"DAMAGE_UP_BAD_NUM"},
    {920160054,-1,150,"DAMAGE_UP_BAD_NUM"},
    {920160099,-1,150,"DAMAGE_UP_BAD_NUM"},
    {8038,1,30,"WEAK_FIRE"},
    {8039,1,50,"WEAK_FIRE"},
    {430022301,1,80,"WEAK_FIRE"},
    {430022302,1,130,"WEAK_FIRE"},
    {410020606,4,330,"WEAK_LIGHT"},
    {9453,4,150,"WEAK_LIGHT"},
    {8161,4,30,"WEAK_LIGHT"},
    {430020601,4,80,"WEAK_LIGHT"},
    {430020602,4,130,"WEAK_LIGHT"},
    {430020603,4,180,"WEAK_LIGHT"},
    {430320601,4,50,"WEAK_LIGHT"},
    {9820,-1,100,"DAMAGE_UP_BAD_NUM"},
    {9821,-1,150,"DAMAGE_UP_BAD_NUM"},
    {8108,-1,100,"DAMAGE_UP_BAD_NUM"},
    {9975,-1,10,"DAMAGE_UP_BAD_NUM"},
    {8166,-1,40,"DAMAGE_UP_BAD_NUM"},
    {8167,-1,40,"DAMAGE_UP_BAD_NUM"},
    {9829,-1,30,"DAMAGE_UP_BAD_NUM"},
    {9928,-1,40,"DAMAGE_UP_BAD_NUM"},
    {9929,-1,40,"DAMAGE_UP_BAD_NUM"},
    {9930,-1,40,"DAMAGE_UP_BAD_NUM"},
    {410321005,5,150,"WEAK_DARK"},
    {430321003,5,100,"WEAK_DARK"},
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
inline const Modifier* modifier(int key){
    for(const auto& m:modifiers)if(m.key==key)return &m;
    return nullptr;
}

// QbLogicAttack::calcDamageByPower. Call in order around the native
// weak-disc and final damage limits, not on an already rounded HP delta.
inline float byBadType(int bestPerThousand,int badTypeCount) {
    return (1000.f+float(bestPerThousand)*badTypeCount)/1000.f;
}
inline float elementalWeakness(int signedBuffValue) {
    return std::min(2000.f,std::max(300.f,1000.f-float(signedBuffValue)))/1000.f;
}
inline float extraDamage(float beforeLimits,int sum) {
    return beforeLimits+std::max(0,std::min(500000,sum));
}

// Use CN's actual advantage table (FIRE vs TIMBER) for FORCE_SUPERIOR
// on standard quests. Do not change the actor's element or master tables.
template<class GetRate>
inline float alignment(GetRate rate,int attacker,int defender,bool enhanced,
                       bool forceSuperior,bool usesMasterTable) {
    return forceSuperior&&!usesMasterTable ? rate(1,3,enhanced)
                                          : rate(attacker,defender,enhanced);
}

// QbArtBehaviorDamageAlly::invoke uses current HP and leaves at least 1 HP.
// Return the amount for native applyDamage, never write HP directly.
inline int allyDamage(int currentHp,int perThousand) {
    if(currentHp<=1||perThousand<=0)return 0;
    if(perThousand>=1000)return currentHp-1;
    const float damage=float(int64_t(currentHp)*perThousand)/1000.f;
    return int(std::min<int64_t>(currentHp-1,std::llround(damage)));
}

// DamageAlly always clears the previous damage and records the cast's
// status, including a living caster at 1 HP. Only applyDamage is optional.
template<class Init,class Apply,class Record>
inline int resolveAllyCost(float lost,int maxHp,int perThousand,Init init,Apply apply,Record record) {
    if(!(lost>=0.f&&lost<=1.f)||maxHp<1||maxHp>1000000||perThousand<1)return 0;
    const int hp=int(std::lround((1.0-lost)*maxHp));
    if(hp<1)return 0;
    const int cost=allyDamage(hp,perThousand);
    init();
    const int applied=cost>0?apply(cost,8):0;
    record();
    return applied;
}

// QbArtBehaviorMpPlusDamaged::applyResult uses bonus 2. Native adjustment
// already applies the received-hit and over-100 MP bonuses and rounds down.
template<class Adjust,class Add>
inline int onDamagedMp(int effect,Adjust adjust,Add add) {
    const int amount=adjust(effect,2);
    if(amount<=0)return 0;
    add(amount);
    return amount;
}

// QbArtAct::extendTurn subtracts from elapsed turns. The finite-buff
// mask in Android accepts code 4 or 9..12, debuffs accept 5 and 13.
enum class Extend { AllyBuff, EnemyDebuff };
inline int elapsedAfterExtension(int elapsed,int code,bool infinite,Extend kind,int turns,
                                 bool signedElapsed=true) {
    const bool eligible=kind==Extend::AllyBuff ? code==4||(code>=9&&code<=12)
                                               : code==5||code==13;
    if(infinite||!eligible||turns<=0)return elapsed;
    const int64_t next=int64_t(elapsed)-turns;
    // Older CN checkRemove interprets every negative age as permanent.
    if(next<0&&!signedElapsed)return elapsed;
    return int(std::max<int64_t>(std::numeric_limits<int>::min(),next));
}

// Ticket-local result of the native activation roll. A failed roll must
// leave the normal CN charge consumption path intact.
template<class Reset>
inline void consumeCharge(bool keepActivated,Reset nativeReset) {
    if(!keepActivated)nativeReset();
}

// Apply only after Qb's chance roll and specific immunity check. Counters
// belong to individual active effects and expire with their owner.
inline bool blockAilment(int incomingRank,int guardRank,int& charges) {
    if(charges<=0||guardRank<incomingRank)return false;
    --charges;
    return true;
}
enum class Destination { Target, Source, Blocked };
inline Destination routeDebuff(bool eligible,bool sourceAlive,int& charges) {
    if(!eligible||charges<=0)return Destination::Target;
    --charges;
    return sourceAlive?Destination::Source:Destination::Blocked;
}
}
