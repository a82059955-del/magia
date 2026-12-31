// Host-side CN92 serializer callbacks. The production pack/unpack, shield,
// and reflection decisions all run here, including a complete runtime reset.
#include <cassert>
#include <memory>
#include <cstring>
namespace mgactive {
using Obj=void*;
using Skill=std::shared_ptr<void>;
using Pack=void(*)(Obj,Skill,Obj,int&,Obj,Obj,int&,Obj,Obj,int&,unsigned char*,unsigned short&);
using Unpack=Skill(*)(Obj,Obj,int,Obj,Obj,Obj,Obj,unsigned char*);
using ArtGetter=Obj(*)(Obj);
using OwnerGetter=Skill(*)(Obj);
using Number=int(*)(Obj);
using Removed=bool(*)(Obj);
using Retire=void(*)(Obj);
using Scale=float(*)(Obj,float);
template<class F>static F entry(unsigned);
template<> Pack entry<Pack>(unsigned);
template<> Unpack entry<Unpack>(unsigned);
template<> ArtGetter entry<ArtGetter>(unsigned);
template<> OwnerGetter entry<OwnerGetter>(unsigned);
template<> Number entry<Number>(unsigned);
template<> Removed entry<Removed>(unsigned);
template<> Retire entry<Retire>(unsigned);
template<> Scale entry<Scale>(unsigned);
}
#include "../original/cn-offline/MagiaResume532.hpp"

namespace mgactive {
void Active::report(int,int){assert(false);}
static void reportSuperior36(int){assert(false);}
static void reportHit(HitNotice,int){assert(false);}
static int destroyed=0,notifications=0;
void didSave532(){
    assert(destroyed==4);
    ++notifications;
}

struct Act {
    int key,trigger,strength;
    Skill owner=std::make_shared<int>(1);
    bool removed=false;
    Act(int key,int trigger,int strength):key(key),trigger(trigger),strength(strength){}
};
struct Snapshot {
    unsigned char acts[12*20]{},bases[28*24]{},unitRows[28*22]{},strings[200]{};
    const unsigned char *units=image+0xf72eb0,*codec=image+0xf74fb0;
    int index=1,unitIndex=2,baseIndex=4;
    unsigned short cursor=5;
    int save(const Skill& a){
        int old=index;
        packAct532(this,a,acts,index,&units,unitRows,unitIndex,&codec,bases,baseIndex,strings,cursor);
        assert(index==old+1);
        return old;
    }
    unsigned char* row(int slot){
        int16_t i;
        std::memcpy(&i,acts+slot*12+4,2);
        return bases+28*i;
    }
    int strength(int slot){
        int s;
        std::memcpy(&s,row(slot)+16,4);
        return s;
    }
    std::shared_ptr<Act> resume(int slot){
        auto a=unpackAct532(this,acts,slot,&units,unitRows,&codec,bases,strings);
        return std::static_pointer_cast<Act>(a);
    }
};
template<> Pack entry<Pack>(unsigned address){
    assert(address==0x187fd8);
    return [](Obj p,Skill a,Obj dst,int& i,Obj u,Obj ud,int& j,Obj b,Obj bd,int& k,
              unsigned char *s,unsigned short& cursor){
        auto t=static_cast<Snapshot*>(p);
        assert(dst==t->acts&&u==&t->units&&ud==t->unitRows&&b==&t->codec&&bd==t->bases&&s==t->strings);
        Act& act=*static_cast<Act*>(a.get());
        auto row=t->acts+12*i;
        row[0]=0xfe;row[1]=1;
        std::memcpy(row+2,&j,2);std::memcpy(row+4,&k,2);
        std::memcpy(row+8,&act.trigger,4);
        auto base=t->bases+28*k;
        std::memset(base,0x5a,28);
        std::memcpy(base+16,&act.strength,4);
        std::memcpy(base+24,&act.key,4);
        ++i;++j;++k;++cursor;
    };
}
template<> Unpack entry<Unpack>(unsigned address){
    assert(address==0x1881a0);
    return [](Obj p,Obj rows,int i,Obj u,Obj ud,Obj b,Obj bd,unsigned char *s)->Skill{
        auto t=static_cast<Snapshot*>(p);
        assert(rows==t->acts&&u==&t->units&&ud==t->unitRows&&b==&t->codec&&bd==t->bases&&s==t->strings);
        int key,trigger;
        std::memcpy(&key,t->row(i)+24,4);
        std::memcpy(&trigger,t->acts+12*i+8,4);
        return std::make_shared<Act>(key,trigger,t->strength(i));
    };
}
template<> ArtGetter entry<ArtGetter>(unsigned a){
    assert(a==0x1460d8);return [](Obj p){return p;};
}
template<> OwnerGetter entry<OwnerGetter>(unsigned a){
    assert(a==0x1460b0);return [](Obj p){return static_cast<Act*>(p)->owner;};
}
template<> Number entry<Number>(unsigned a){
    if(a==0x11dcb4)return [](Obj p){return static_cast<Act*>(p)->key;};
    assert(a==0x11dec8);return [](Obj p){return static_cast<Act*>(p)->trigger;};
}
template<> Removed entry<Removed>(unsigned a){
    assert(a==0x145920);return [](Obj p){return static_cast<Act*>(p)->removed;};
}
template<> Retire entry<Retire>(unsigned a){
    if(a==0x185598)return [](Obj obj){
        assert(obj==&destroyed);
        ++destroyed;
    };
    assert(a==0x145914);return [](Obj p){static_cast<Act*>(p)->removed=true;};
}
template<> Scale entry<Scale>(unsigned a){
    assert(a==0x189758);return [](Obj p,float base){return float(static_cast<Act*>(p)->strength)*base/1000.f;};
}
static int hit(Act& a,int dmg){
    ShieldScan scan;
    assert(!scan.offer(&a,a.owner,hitAmount(&a,a.key)));
    return scan.absorb(dmg);
}
static bool consume(Act& a){
    ReflectChoice531 c;
    c.consider(&a,a.owner,a.key);
    Obj spent=nullptr;
    assert(c.consume(true,spent)==magia_effects::Destination::Source);
    return spent==&a;
}
}
int main(){
    using namespace mgactive;
    static unsigned char host[0xf75000]{};
    image=host;
    afterSave532(&destroyed,1); // A different destructor call site.
    finishSave532(&destroyed,image+0x1416ec,0);  // Failed or forced.
    finishSave532(&destroyed,image+0x1416ec,-1); // Failed forced write.
    assert(destroyed==3&&!notifications);
    finishSave532(&destroyed,image+0x1416ec,1);
    finishSave532(&destroyed,image+0x1416ec,0);
    assert(destroyed==5&&notifications==1);
    resetHits();
    Snapshot slot;
    auto a=std::make_shared<Act>(8074,shieldTrigger,20000000);
    auto b=std::make_shared<Act>(8074,shieldTrigger,20000000);
    auto c=std::make_shared<Act>(9799,reflectTrigger,3);
    auto d=std::make_shared<Act>(9799,reflectTrigger,3);
    auto ordinary=std::make_shared<Act>(8074,10,150);
    assert(!hit(*a,1)&&!hit(*b,19998000));
    assert(!consume(*c)&&!consume(*c)&&!consume(*d));
    int x=slot.save(a),y=slot.save(b),z=slot.save(c),w=slot.save(d);
    assert(slot.strength(x)==19999999&&slot.strength(y)==2000);
    assert(slot.strength(z)==1&&slot.strength(w)==2);
    assert(slot.acts[12*x]==0xfe&&slot.acts[12*x+1]==1&&slot.cursor==9);
    for(int k=0;k<24;++k)if(k<16||k>=20)assert(slot.row(x)[k]==0x5a);
    assert(a->strength==20000000&&c->strength==3&&c->owner.use_count()==1);
    // An ordinary Blast, an unsupported older layout and a fresh recast.
    int other=slot.save(ordinary);
    Snapshot legacy;
    legacy.codec=host;
    assert(legacy.strength(legacy.save(a))==20000000);
    auto fresh=std::make_shared<Act>(9799,reflectTrigger,3);
    int freshIndex=slot.save(fresh);
    assert(slot.strength(other)==150&&slot.strength(freshIndex)==3);
    // Counters may change after a save, but the saved values must not.
    assert(consume(*c)&&!hit(*b,2000));
    int depleted=slot.save(c),broken=slot.save(b);
    assert(slot.strength(depleted)==0&&slot.strength(broken)==0);
    std::weak_ptr<void> previous=a->owner;
    a.reset();b.reset();c.reset();d.reset();fresh.reset();
    resetHits();
    assert(previous.expired()&&reflections.empty()&&shields.empty());
    assert(slot.resume(depleted)->removed&&slot.resume(broken)->removed);
    assert(!slot.resume(other)->removed&&reflections.empty()&&shields.empty());
    // Different order and new allocations, no matching by unit position or ID.
    d=slot.resume(w);a=slot.resume(x);c=slot.resume(z);b=slot.resume(y);
    assert(consume(*c)&&!consume(*d));
    assert(!hit(*a,19000000)&&hit(*b,2007)==7);
    Snapshot repeat;
    int shield=repeat.save(a),reflect=repeat.save(d);
    assert(repeat.strength(shield)==999999&&repeat.strength(reflect)==1);
    resetHits();
    assert(hit(*repeat.resume(shield),1000000)==1&&consume(*repeat.resume(reflect)));
    assert(slot.strength(x)==19999999&&slot.strength(w)==2);
    resetHits();

    // Include the event variants in the same runtime tables used for
    // construction and restoration. No key-specific save format.
    for(int key:shieldIds){
        Snapshot saved;
        auto shield=std::make_shared<Act>(key,shieldTrigger,1000);
        assert(hit(*shield,790)==0);
        int i=saved.save(shield);
        assert(saved.strength(i)==210);
        resetHits();
        auto loaded=saved.resume(i);
        assert(haveShield&&!loaded->removed&&hit(*loaded,211)==1);
        resetHits();
        const int limit=shieldLimit66(key);
        assert(limit>=1000);
        int invalid=limit+1; // Also 20,000,001, which rounds down as float.
        std::memcpy(saved.row(i)+16,&invalid,4);
        assert(saved.resume(i)->removed&&!haveShield&&shields.empty());
        resetHits();
    }
    for(int key:reflectIds){
        Snapshot saved;
        int max=(key==9799||key==920130630||key==920130634)?3:(key==630222502?2:1);
        auto reflect=std::make_shared<Act>(key,reflectTrigger,max);
        for(int k=0;k<max-1;++k)assert(!consume(*reflect));
        int i=saved.save(reflect);
        assert(saved.strength(i)==1);
        resetHits();
        auto loaded=saved.resume(i);
        assert(haveReflect&&!loaded->removed&&consume(*loaded));
        resetHits();
        int invalid=max+1;
        std::memcpy(saved.row(i)+16,&invalid,4);
        assert(saved.resume(i)->removed&&!haveReflect&&reflections.empty());
        // A dispelled state pending native cleanup must not become active.
        reflect->removed=true;
        int retired=saved.save(reflect);
        assert(saved.strength(retired)==0&&saved.resume(retired)->removed);
        resetHits();
    }
}
