// Host test for the production Active::resolve path. Specialize entry()
// for this translation unit only. No engine objects are retained or loaded.
#include <cassert>
namespace mgactive {
using Obj=void*;
using Get=Obj(*)(Obj);
using Visit=Obj(*)(Obj,int,int);
using Query=int(*)(Obj);
using Check=bool(*)(Obj);
using Status=void(*)(Obj,Obj,Obj);
using Fraction=float(*)(Obj,int);
using Clear=void(*)(Obj);
using Damage=int(*)(Obj,int,int);
template<class F>static F entry(unsigned);
template<> Get entry<Get>(unsigned);
template<> Visit entry<Visit>(unsigned);
template<> Query entry<Query>(unsigned);
template<> Check entry<Check>(unsigned);
template<> Status entry<Status>(unsigned);
template<> Fraction entry<Fraction>(unsigned);
template<> Clear entry<Clear>(unsigned);
template<> Damage entry<Damage>(unsigned);
}
#include "../original/cn-offline/MagiaActiveSkills.hpp"

namespace mgactive {
struct Act {
    unsigned char padding[40]{};
    int age=0, code=4, key=0;
    bool infinite=false,enabled=true,removed=false;
};
struct Unit {
    unsigned char padding[584]{};
    ActiveList list{};
    Act act{};
    ActNode node{};
    int hp=500,init=0,damage=0,record=0;
    Obj camp=nullptr,target=nullptr,body=this;
    Unit(){
        list={&node,&node,1};
        auto end=reinterpret_cast<ActNode*>(&list);
        node={end,end,&act};
    }
};
struct Camp {
    Obj roster[4][4]{},lock=nullptr;
    void add(Unit& u,int x,int y,int code){
        roster[x][y]=&u;
        u.camp=this;
        u.act.code=code;
    }
};
struct Ticket{
    Unit *caster,*target;
};
static Camp allies,enemies;
static int art,reported,skillId;
// Only the director slot is touched in this zero-initialized image.
static unsigned char host[0x11f97d0+sizeof(Obj)];
template<> Get entry<Get>(unsigned address){
    switch(address){
    case 0x253b8c:case 0x6d850:case 0x1460d8: return [](Obj o)->Obj{return o;};
    case 0x1223ac:return [](Obj)->Obj{return &allies;};
    case 0x1223b4:return [](Obj)->Obj{return &enemies;};
    case 0x23d24:return [](Obj t)->Obj{return static_cast<Ticket*>(t)->caster;};
    case 0x23d2c:return [](Obj t)->Obj{return static_cast<Ticket*>(t)->target;};
    case 0x23a0a0:return [](Obj u){return static_cast<Unit*>(u)->body;};
    case 0xbceb8:return [](Obj u){return static_cast<Unit*>(u)->camp;};
    case 0xbcfb0:return [](Obj u){return static_cast<Unit*>(u)->target;};
    case 0x189ac:return [](Obj c){return static_cast<Camp*>(c)->lock;};
    }
    assert(false);return nullptr;
}
template<> Visit entry<Visit>(unsigned a){
    assert(a==0xa76b0);
    return [](Obj c,int x,int y){return static_cast<Camp*>(c)->roster[x][y];};
}
template<> Query entry<Query>(unsigned a){
    if(a==0x11dcb4)return [](Obj o){return static_cast<Act*>(o)->key;};
    if(a==0x1460e0)return [](Obj o){return static_cast<Act*>(o)->age;};
    assert(a==0x11dcbc);
    return [](Obj o){return static_cast<Act*>(o)->code;};
}
template<> Check entry<Check>(unsigned a){
    if(a==0x239e48)return [](Obj o){return static_cast<Unit*>(o)->hp<1;};
    if(a==0x1458b0)return [](Obj o){return static_cast<Act*>(o)->enabled;};
    if(a==0x145920)return [](Obj o){return static_cast<Act*>(o)->removed;};
    assert(a==0x145d30);
    return [](Obj o){return static_cast<Act*>(o)->infinite;};
}
template<> Status entry<Status>(unsigned a){
    assert(a==0x1c0a3c);
    return [](Obj,Obj o,Obj base){assert(base==&art);++static_cast<Unit*>(o)->record;};
}
template<> Fraction entry<Fraction>(unsigned a){
    assert(a==0x23a5c0);
    return [](Obj o,int scale){assert(scale==1000);return 1.f-static_cast<Unit*>(o)->hp/1000.f;};
}
template<> Clear entry<Clear>(unsigned a){
    assert(a==0x23b5ec);
    return [](Obj o){auto u=static_cast<Unit*>(o);++u->init;u->damage=0;};
}
template<> Damage entry<Damage>(unsigned a){
    assert(a==0x23b938);
    return [](Obj o,int n,int type){
        auto u=static_cast<Unit*>(o);
        assert(type==8 && n>0 && n<u->hp && !u->damage);
        u->damage=n;u->hp-=n;
        return n;
    };
}
void Active::report(int id,int n){skillId=id;reported=n;}
}
int main(){
    using namespace mgactive;
    image=host;
    Obj director=&art;
    std::memcpy(host+0x11f97d0,&director,sizeof director);
    Unit caster,ally,dead,removed,disabled,permanent,boss,part,another;
    allies.add(caster,1,1,4);allies.add(ally,2,2,11);
    allies.add(dead,3,2,9);dead.hp=0;
    allies.add(removed,3,3,12);removed.act.removed=true;
    allies.add(disabled,2,3,11);disabled.act.enabled=false;
    allies.add(permanent,3,1,4);permanent.act.infinite=true;permanent.act.age=-1;
    enemies.add(boss,3,1,5);enemies.add(part,3,2,5);part.body=&boss;part.hp=0;
    enemies.add(another,1,2,13);
    Ticket ticket{&caster,&part};
    Active all(&art,2203113,1000);
    Active one(&art,197700,1000);
    Active two(&art,197701,1000);
    // Unpatched builds must never turn a fresh buff into a permanent one.
    all.resolve(&ticket);
    assert(reported==0 && !caster.record);
    finiteExtension531=true;
    // A scan must not age an act, queue a status or consume the cast.
    assert(all.scanTarget(0,&caster)==0 && !caster.act.age && !caster.record);
    assert(all.scanAuto(&caster,&ticket)==1 && one.scanAuto(&caster,nullptr)==0);
    assert(!caster.act.age && !caster.record);
    caster.act.enabled=ally.act.enabled=false;
    assert(one.scanTarget(0,&caster)==0 && !boss.act.age);
    boss.act.enabled=another.act.enabled=false;
    assert(one.scanTarget(0,&caster)==10 && all.scanTarget(0,&caster)==10);
    assert(one.scanAuto(&caster,&ticket)==10 && all.scanAuto(&caster,&ticket)==10);
    boss.act.enabled=true;boss.act.key=9820;boss.act.code=6;
    assert(all.scanTarget(0,&caster)==10); // ailment, not extendable
    boss.act.key=9453;boss.act.code=5;
    assert(all.scanTarget(0,&caster)==0);
    boss.act.enabled=false;
    caster.act.enabled=ally.act.enabled=true;
    assert(one.scanTarget(0,&caster)==0);
    boss.act.enabled=another.act.enabled=true;
    all.resolve(&ticket);
    assert(reported==4 && caster.act.age==-1 && ally.act.age==-1);
    assert(boss.act.age==-1 && another.act.age==-1 && !part.act.age);
    assert(!dead.record && !removed.record && !disabled.record && permanent.act.age==-1);
    // A part and its body must account for only one extension.
    one.resolve(&ticket);
    assert(reported==3 && boss.act.age==-2 && another.act.age==-1);
    caster.target=&another;ticket.target=&caster;
    two.resolve(&ticket);
    assert(reported==3 && boss.act.age==-2 && another.act.age==-2);
    caster.target=nullptr;allies.lock=&boss;ticket.target=nullptr;
    two.resolve(&ticket);
    assert(reported==3 && boss.act.age==-3 && another.act.age==-2);
    assert(!dead.record && !removed.record && !disabled.record && permanent.act.age==-1);
    allies.lock=&ally;
    two.resolve(&ticket);
    assert(reported==2 && boss.act.age==-3 && another.act.age==-2);
    // A Mirror caster extends its own team's buffs and the other team's
    // debuffs. A bad condition on either side remains outside both masks.
    Ticket mirror{&boss,&caster};
    boss.act.code=4;caster.act.code=5;another.act.code=6;ally.act.code=4;
    const int ba=boss.act.age,ca=caster.act.age,sa=another.act.age,aa=ally.act.age;
    assert(all.scanTarget(0,&boss)==0);
    all.resolve(&mirror);
    assert(reported==2 && boss.act.age==ba-1 && caster.act.age==ca-1);
    assert(another.act.age==sa && ally.act.age==aa);
    // A zero-cost cast must still clear the old damage and publish status.
    for(int id:{201600,201601,1113113,3902113,1021113,1121113,1216113}){
        Active self(&art,id,1000);
        assert(self.scanAuto(&caster,&ticket)==0);
        caster.hp=500;caster.init=caster.record=0;
        self.resolve(&ticket);
        assert(skillId==id && reported==401 && caster.hp==99 && caster.init==1 && caster.record==1);
        caster.hp=1;
        assert(self.scanTarget(0,&caster)==0);
        self.resolve(&ticket);
        assert(!reported && caster.hp==1 && caster.init==2 && caster.record==2 && !caster.damage);
        caster.hp=0;
        self.resolve(&ticket);
        assert(!caster.hp && caster.init==2 && caster.record==2);
    }
}
