// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <algorithm>
#include <cstdint>
#include <cstring>
#include <iterator>

namespace mg66 {
constexpr unsigned Stats=66;

// Only Android 1.8.5 elemental ATTACK definitions projected as CN BUFF.
// Distinct IDs retain native growth, dispel, turn and recipient ownership.
struct ElementArt { int id,alignment; };
constexpr ElementArt elements[]={
    {8001,4},{8003,4},{8005,4},{8052,3},{8063,3},{8064,3},
    {8065,3},{8077,1},{8144,4},{8145,4},{8146,4},{8152,4},
    {8154,4},{8162,4},{8173,5},{8174,5},{9828,5},{9857,2},
    {9858,1},{9869,5},{9873,5},{9885,2},{9887,1},{9903,3},
    {9913,4},{310221105,1},{310221110,1},{310221111,1},{310221115,1},{310221205,5},
    {310221207,5},{310221210,5},{310221211,5},{310221310,4},{310221311,4},{310221403,2},
    {310221410,2},{310221411,2},{310221810,3},{310221811,3},{310321103,1},{310321104,1},
    {310321105,1},{310321107,1},{310321203,5},{310321303,4},{310421101,1},{310421103,1},
    {310421107,1},{310421108,1},{310421109,1},{310421110,1},{310421201,5},{310421203,5},
    {310421207,5},{310421208,5},{310421209,5},{310421210,5},{310421218,5},{310421220,5},
    {310421306,4},{310421307,4},{310421308,4},{310421309,4},{310421310,4},{310421401,2},
    {310421403,2},{310421407,2},{310421408,2},{310421409,2},{310421410,2},{310421805,3},
    {310421807,3},{310421809,3},{330221101,1},{330221102,1},{330221103,1},{330221104,1},
    {330221105,1},{330221106,1},{330221107,1},{330221109,1},{330221111,1},{330221201,5},
    {330221203,5},{330221205,5},{330221209,5},{330221211,5},{330221303,4},{330221305,4},
    {330221309,4},{330221311,4},{330221401,2},{330221403,2},{330221405,2},{330221406,2},
    {330221407,2},{330221409,2},{330221805,3},{330221806,3},{330221807,3},{330321101,1},
    {330321102,1},{330321103,1},{330321104,1},{330321105,1},{330321106,1},{330321107,1},
    {330321203,5},{330321205,5},{330321207,5},{330321209,5},{330321211,5},{330321305,4},
    {330321307,4},{330321309,4},{330321310,4},{330321311,4},{330321401,2},{330321403,2},
    {330321405,2},{330321407,2},{330321411,2},{330321805,3},{330321807,3},{350221103,1},
    {350221105,1},{350221107,1},{350221109,1},{350221113,1},{350221205,5},{350221207,5},
    {350221213,5},{350221215,5},{350221303,4},{350221305,4},{350221307,4},{350221315,4},
    {350221407,2},{350221409,2},{350221411,2},{350221807,3},{350221809,3},{350321105,1},
    {350321107,1},{350321109,1},{350321205,5},{350321209,5},{350321211,5},{350321213,5},
    {350321305,4},{350321309,4},{350321311,4},{350321313,4},{350321405,2},{350321409,2},
    {350321411,2},{350321803,3},{350321805,3},{350321809,3},{390221101,1},{390221102,1},
    {390221103,1},{390221104,1},{390221105,1},{390221107,1},{390221108,1},{390221202,5},
    {390221205,5},{390221206,5},{390221207,5},{390221208,5},{390221301,4},{390221302,4},
    {390221303,4},{390221307,4},{390221308,4},{390221311,4},{390221402,2},{390221403,2},
    {390221404,2},{390221405,2},{390221411,2},{390221802,3},{390221803,3},{390221805,3},
    {390221807,3},{390221808,3},{920130116,1},
};
inline int elementOf(int id){
    const auto it=std::lower_bound(std::begin(elements),std::end(elements),id,
        [](const ElementArt& a,int key){return a.id<key;});
    return it!=std::end(elements)&&it->id==id?it->alignment:0;
}

// Only the original x0/x1 and x28 slots, never the caller's link register.
struct Accumulation {
    void *unit,*art;
    std::uint32_t attack,defense;
};
static_assert(sizeof(Accumulation)==24);
struct NativeStats {
    std::uintptr_t base;
    int number(void *object,unsigned offset)const{
        return reinterpret_cast<int(*)(void*)>(base+offset)(object);
    }
    bool dying(void *unit)const{
        return reinterpret_cast<bool(*)(void*)>(base+0x239e70)(unit);
    }
    void calc(void *unit,void *art)const{
        reinterpret_cast<void(*)(void*,void*)>(base+0x23ad80)(unit,art);
    }
};

// Android resetParameter first caps ordinary attack/defense (-950..1000).
// The matching alignment (slots 21..25) and dying bonuses (+568/+572)
// are added afterwards. CN92 has only the ordinary slots. Let CN evaluate
// each selected art once, then move just its actual delta out of the slot.
// No second activation, RNG roll, growth formula or HP rounding.
template<class API> inline bool collect(Accumulation& a,const API& api){
    if(!a.unit||!a.art)return false;
    const int code=api.number(a.art,0x11dcbc);
    if(code!=4&&code!=9)return false;
    const int slot=api.number(a.art,0x11dea8);
    int key=0;
    if(code==4){
        if(slot!=1)return false;
        key=api.number(a.art,0x11dcb4);
        const int element=elementOf(key);
        if(!element)return false;
        if(api.number(a.unit,0xbc9c0)!=element)return true;
    }else{
        if(slot!=1&&slot!=2)return false;
        // CN tests passive/formation HP, but not active QbArtAct entries.
        if(!api.dying(a.unit))return true;
    }
    auto field=static_cast<unsigned char*>(a.unit)+728+slot*4;
    std::uint32_t before,after;
    std::memcpy(&before,field,4);
    api.calc(a.unit,a.art);
    std::memcpy(&after,field,4);
    // V65 can persist 1502113 as one ordinary +250 entry with the
    // water ID. That skill alone uses this ID (+100 at level zero).
    // Keep the legacy total in the capped slot for the rest of that cast.
    if(key==310221403&&after-before==250u)return true;
    std::memcpy(field,&before,4);
    (slot==1?a.attack:a.defense)+=after-before;
    return true;
}
inline bool stats(std::uintptr_t base,void *frame){
    if(!base||!frame)return false;
    Accumulation a;
    std::memcpy(&a,frame,sizeof a);
    if(!collect(a,NativeStats{base}))return false;
    std::memcpy(static_cast<unsigned char*>(frame)+16,&a.attack,4);
    std::memcpy(static_cast<unsigned char*>(frame)+20,&a.defense,4);
    return true;
}
}
