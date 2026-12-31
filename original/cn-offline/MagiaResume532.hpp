#pragma once
#include "MagiaHitSkills.hpp"

// CN92 QbSave122 owns separate copies for cast definitions and every
// recipient's active QbArtAct. Only the latter carries the live balance.
// The private Blast behaviors have no other use for that copy's effect.
// Keep every native record size, skill template, rank, turn and key intact.
namespace mgactive {
void didSave532();

// The same deleting destructor also runs on load. Only encodeModel's
// completion site passes encode success minus the forced-write flag in
// w1. Preserve native destruction for loads, temporary and failed writes.
static void finishSave532(Obj serializer,const void *caller,int success){
    const bool saved=caller==image+0x1416ec&&success==1;
    entry<void(*)(Obj)>(0x185598)(serializer);
    if(saved)didSave532();
}
__attribute__((noinline)) static void afterSave532(Obj serializer,int success){
    finishSave532(serializer,__builtin_return_address(0),success);
}

using PackAct532=void(*)(Obj,Skill,Obj,int&,Obj,Obj,int&,Obj,Obj,int&,unsigned char*,unsigned short&);
using UnpackAct532=Skill(*)(Obj,Obj,int,Obj,Obj,Obj,Obj,unsigned char*);

static bool saveLayout532(Obj units,Obj bases){
    if(!image||!units||!bases)return false;
    const unsigned char *u=nullptr,*b=nullptr;
    std::memcpy(&u,units,sizeof u);
    std::memcpy(&b,bases,sizeof b);
    return u==image+0xf72eb0&&b==image+0xf74fb0; // ArtUnit115, ArtBase112
}
static int balanceTrigger532(Obj art,int key){
    const int trigger=number(art,0x11dec8);
    if(trigger==shieldTrigger)for(int k:shieldIds)if(k==key)return trigger;
    if(trigger==reflectTrigger)for(int k:reflectIds)if(k==key)return trigger;
    return 0;
}
static int balance532(Obj act,int trigger){
    if(entry<bool(*)(Obj)>(0x145920)(act))return 0;
    const Skill owner=entry<Skill(*)(Obj)>(0x1460b0)(act);
    if(!owner)return -1;
    if(trigger==shieldTrigger){
        for(const auto& s:shields)if(s.owner.lock()==owner)return s.pool.remaining;
    }else if(trigger==reflectTrigger){
        for(const auto& r:reflections)if(r.owner.lock()==owner)return r.remaining;
    }
    return -1; // Never spent. CN already serialized the correct initial amount.
}

static void packAct532(Obj serializer,Skill act,Obj rows,int& index,
                       Obj units,Obj unitRows,int& unitIndex,Obj bases,Obj baseRows,
                       int& baseIndex,unsigned char *strings,unsigned short& cursor){
    const int start=baseIndex;
    entry<PackAct532>(0x187fd8)(serializer,act,rows,index,units,unitRows,unitIndex,
                                bases,baseRows,baseIndex,strings,cursor);
    if(!act||!baseRows||start<0||start>32767||baseIndex!=start+1||!saveLayout532(units,bases))return;
    Obj art=get(act.get(),0x1460d8);
    if(!art)return;
    const int key=number(art,0x11dcb4), trigger=balanceTrigger532(art,key);
    if(!trigger)return;
    auto row=static_cast<unsigned char*>(baseRows)+28*start;
    int writtenKey=0;
    std::memcpy(&writtenKey,row+24,4);
    if(writtenKey!=key)return;
    int remaining=balance532(act.get(),trigger);
    if(remaining>=0)std::memcpy(row+16,&remaining,4);
}

// Read the same signed ArtBase index used by unpackArtAct, only after the
// native reader has reconstructed the recipient's owner and registered its
// behavior. Reading the integer matters above 2^24 (e.g. a 19,999,999 shield).
static Skill unpackAct532(Obj serializer,Obj rows,int index,Obj units,Obj unitRows,
                          Obj bases,Obj baseRows,unsigned char *strings){
    Skill act=entry<UnpackAct532>(0x1881a0)(serializer,rows,index,units,unitRows,bases,baseRows,strings);
    if(!act||!rows||!baseRows||index<0||index>32767||!saveLayout532(units,bases))return act;
    Obj art=get(act.get(),0x1460d8);
    if(!art)return act;
    const int key=number(art,0x11dcb4), trigger=balanceTrigger532(art,key);
    if(!trigger)return act;
    int16_t baseIndex=-1;
    std::memcpy(&baseIndex,static_cast<unsigned char*>(rows)+12*index+4,2);
    if(baseIndex<0)return act;
    const auto row=static_cast<const unsigned char*>(baseRows)+28*baseIndex;
    int writtenKey=0,remaining=0;
    std::memcpy(&writtenKey,row+24,4);
    if(writtenKey!=key)return act;
    std::memcpy(&remaining,row+16,4);
    const Skill owner=entry<Skill(*)(Obj)>(0x1460b0)(act.get());
    if(!owner||entry<bool(*)(Obj)>(0x145920)(act.get()))return act;
    if(trigger==shieldTrigger){
        if(remaining>0&&remaining<=shieldLimit66(key)){
            haveShield=true;
            shields.push_back({owner,{remaining}});
            return act;
        }
    }else{
        ReflectChoice531 choice;
        choice.consider(act.get(),owner,key);
        if(remaining>0&&remaining<=choice.charges){
            haveReflect=true;
            reflections.push_back({owner,remaining});
            return act;
        }
    }
    // A depleted act may still have been waiting for the native sweep
    // when the snapshot was taken. It must never grant a new full charge.
    entry<void(*)(Obj)>(0x145914)(act.get());
    return act;
}
}
