// SPDX-License-Identifier: GPL-3.0-only
// Test the real AUTO handlers with a borrowed target vector and ticket list.
#include "../original/cn-offline/MagiaHitSkills.hpp"
#include <cassert>

namespace mgactive {
static void reportSuperior36(int){assert(false);}
static void reportHit(HitNotice,int){assert(false);}
void Active::report(int,int){assert(false);}
struct Actor { int trigger; };
struct Behavior { Obj vtable; Actor *art; };
struct Ticket66 { Obj unit; int type,flags; };
struct Tickets66 { Obj reserved[2]; ActiveList list; };
struct Targets66 { unsigned char prefix[120]; Obj *begin,*end; };
static Targets66 targets;
static Actor owner{},receiver{},third{},art{};
static Behavior behavior{nullptr,&art};
static int targetResult,group,queries;
static Obj fakeModel(){return &owner;}
static Obj fakeGet(Obj object,unsigned addr){
    if(addr==0x122394){assert(object==&owner);return &targets;}
    assert(addr==0x23d24);
    return static_cast<Ticket66*>(object)->unit;
}
static int fakeNumber(Obj object,unsigned addr){
    if(addr==0x11dec8){assert(object==&art);return art.trigger;}
    assert(addr==0x23d0c);
    return static_cast<Ticket66*>(object)->type;
}
template<class F> static F fakeEntry(unsigned);
template<> bool (*fakeEntry<bool(*)(Obj,int)>(unsigned pc))(Obj,int){
    assert(pc==0x1c081c);
    return [](Obj obj,int flag)->bool{return static_cast<Ticket66*>(obj)->flags&(1<<flag);};
}
template<> int (*fakeEntry<int(*)(Obj,Obj)>(unsigned pc))(Obj,Obj){
    assert(pc==0xf125c);
    return [](Obj u,Obj a){assert(u==&owner&&a==&art);++queries;return targetResult;};
}
template<> int (*fakeEntry<int(*)(Obj,Obj,Obj)>(unsigned pc))(Obj,Obj,Obj){
    assert(pc==0x19606c);
    return [](Obj b,Obj u,Obj){assert(u==&owner&&b==&behavior);group=9;return 10;};
}
template<> int (*fakeEntry<int(*)(Obj,Obj,Obj,int)>(unsigned pc))(Obj,Obj,Obj,int){
    assert(pc==0xf1400);
    return [](Obj u,Obj a,Obj t,int g){assert(u==&owner&&a==&art&&t);group=g;return targetResult;};
}
}
#define entry fakeEntry
#define get fakeGet
#define number fakeNumber
#define model fakeModel
#include "../original/cn-offline/MagiaAuto66.hpp"
#undef model
#undef number
#undef get
#undef entry

int main(){
    using namespace mgactive;
    Obj units[]={&third,&receiver};
    targets.begin=units;targets.end=units+2;
    Tickets66 manager{};
    auto sentinel=reinterpret_cast<ActNode*>(&manager.list);
    Ticket66 one{&owner,1,2},two{&receiver,2,2};
    ActNode a{},b{};
    a={sentinel,&b,&one};b={&a,sentinel,&two};
    manager.list={&b,&a,2};
    auto critical=[&]{return scanCritical66(&behavior,&owner,&manager);};
    auto doppel=[&]{return scanDoppel66(&behavior,&owner,&manager);};
    assert(critical()==10&&doppel()==10); // owner excluded, Magia only
    two.flags|=32;
    assert(critical()==10&&doppel()==0);
    two.flags=32;
    assert(doppel()==10);
    two.type=1;two.flags=2;
    assert(critical()==0&&doppel()==10);
    one.unit=&third;
    targets.end=units+1;
    assert(critical()==0);
    manager.list.size=0;
    assert(critical()==10);
    targetResult=1;
    assert(critical()==1&&doppel()==1);
    targetResult=0;
    assert(scanDoppel66(&behavior,&owner,nullptr)==0);
    assert(queries==12);
    auto test=[&](int trigger){art.trigger=trigger;group=-1;return scanBlast66(&behavior,&owner,&manager);};
    assert(test(10)==0&&group==2);
    targetResult=10;
    assert(test(keepTrigger)==10&&group==3);
    assert(test(superiorTrigger)==10&&group==9);
    for(int id:{mpTrigger,shieldTrigger,reflectTrigger})assert(test(id)==0&&group==-1);
    assert(scans66.total()==18&&scans66.blast==1&&scans66.keep==1&&scans66.other==4);
}
