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
    void replace(int strength) { remaining = std::max(0,strength); }
    int absorb(int damage) {
        const int used=std::min(remaining,std::max(0,damage));
        remaining-=used;
        return damage-used;
    }
};

// QbLogicAttack::calcDamageByPower. Call in order around the native
// weak-disc and final damage limits, not on an already rounded HP delta.
inline float byBadType(int bestPerThousand,int nativeBadTypeCount) {
    return (1000.f+float(bestPerThousand)*nativeBadTypeCount)/1000.f;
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
inline int elapsedAfterExtension(int elapsed,int code,bool infinite,Extend kind,int turns) {
    const bool eligible=kind==Extend::AllyBuff ? code==4||(code>=9&&code<=12)
                                               : code==5||code==13;
    if(infinite||!eligible||turns<=0)return elapsed;
    return int(std::max<int64_t>(std::numeric_limits<int>::min(),int64_t(elapsed)-turns));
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
