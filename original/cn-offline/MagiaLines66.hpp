// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <cstddef>
#include <cstdint>
#include <cstring>

// CN92 QbAiPvP::getTarget serves AUTO and Mirrors. The engine still
// estimates damage, stores sort values and deducts expected HP. Only
// the grouping of the nine cells changes for a diagonal Blast.
namespace mg66 {
constexpr unsigned PrepareLines=68, PickLine=69;

struct LineBoard {
    int unused,disc;
    void* ai;
    unsigned char temporary[32];
    void* cells[9];
    unsigned char padding[8];
    int scores[5];
};
static_assert(sizeof(LineBoard)==152&&offsetof(LineBoard,ai)==8&&
              offsetof(LineBoard,cells)==48&&offsetof(LineBoard,scores)==128);

template<class Owner>
inline bool prepareLines(std::uintptr_t base,void* frame,Owner diagonal){
    if(!frame)return false;
    auto p=static_cast<unsigned char*>(frame);
    int disc;
    std::memcpy(&disc,p+4,4);
    if(disc!=2&&disc!=3)return false;
    // Caller setOrder builds three orders at fp-216, -176, -136.
    // Its fp is sp+304+416+80 here. Use the same disc owner passed to
    // entryTicketByAttack as x5, even after a Connect swaps actors.
    std::uintptr_t fp,lr;
    std::memcpy(&fp,p+288,8);
    std::memcpy(&lr,p+296,8);
    constexpr unsigned callerFrame=304+416+80;
    if(fp!=reinterpret_cast<std::uintptr_t>(p)+callerFrame)return false;
    const auto site=lr-base;
    const int slot=site==0xf8440?0:site==0xf8490?1:site==0xf84e0?2:-1;
    if(slot<0)return false;
    void* owner;
    std::memcpy(&owner,p+callerFrame-192+slot*40,8);
    if(!owner||!diagonal(base,owner))return false;
    // Mark only the frame-local copy. Five sums fit in the space
    // originally reserved for the two independent sets of three.
    disc|=0x100;
    std::memcpy(p+4,&disc,4);
    std::memset(p+128,0,5*sizeof(int));
    return true;
}

template<class Lose>
inline bool pickLine(void* frame,Lose lostHp){
    if(!frame)return false;
    auto p=static_cast<unsigned char*>(frame);
    LineBoard b;
    std::memcpy(&b,p,sizeof b);
    if(!b.ai||(b.disc!=0x102&&b.disc!=0x103))return false;
    int winner=-1,score=0;
    for(int i=0;i<5;++i){
        if(b.scores[i]>score){
            score=b.scores[i];
            winner=i;
        }
    }
    if(winner<0)return false;
    // Android 1.8.5 uses the first strictly largest sum. Process cells
    // in its order, skipping holes and charging each victim only once.
    constexpr int starts[2][5]={{0,1,2,5,8},{2,1,0,3,6}};
    constexpr int size[5]={1,2,3,2,1};
    const bool back=b.disc==0x103;
    int cell=starts[back][winner];
    void* first=nullptr;
    for(int i=0;i<size[winner];++i,cell+=back?4:2){
        auto victim=b.cells[cell];
        if(!victim)continue;
        if(!first)first=victim;
        lostHp(b.ai,victim);
    }
    if(!first)return false;
    // The native epilogue only needs the chosen unit and the saved canary.
    std::memcpy(p+8,&first,sizeof first);
    return true;
}
}
