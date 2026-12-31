// Exercise the actual status walk and MP pack ownership with CN calls stubbed.
#include "../original/cn-offline/MagiaActiveSkills.hpp"
#include <cassert>
#include <vector>
#include <type_traits>

namespace mgactive {
template<class F> static F stub(unsigned);
static int readInt(Obj,unsigned);
static Obj readObj(Obj,unsigned);
}
#define entry stub
#define number readInt
#define get readObj
#include "../original/cn-offline/MagiaHitSkills.hpp"
#undef get
#undef number
#undef entry

namespace mgactive {
static void reportSuperior36(int){assert(false);}
static void reportHit(HitNotice,int amount){assert(amount>0);}
void Active::report(int,int){assert(false);}
struct Art {
    int key,trigger;
    float amount;
    Skill owner=std::make_shared<int>(0);
    bool removed=false,enabled=true;
};
struct Unit {
    unsigned char prefix[584]{};
    ActiveList list{};
    int mode=4,mp=0,badTypes=0;
    std::vector<Art*> effects;
};
static Unit bodyUnit,part;
static int displayed=7,freed,cues,rolls,cleaned;
static int readInt(Obj o,unsigned offset){
    switch(offset){
        case 0x11dcb4:return static_cast<Art*>(o)->key;
        case 0x11dec8:return static_cast<Art*>(o)->trigger;
        case 0x23a82c:return static_cast<Unit*>(o)->badTypes;
        case 0xbd214:assert(o==&bodyUnit);return bodyUnit.mode;
        case 0x1bbdf4:assert(o==&displayed);return displayed;
        default:assert(false);return 0;
    }
}
static Obj readObj(Obj o,unsigned offset){
    if(offset==0x18d438)return *static_cast<Art**>(o);
    assert(offset==0x1460d8);
    return o;
}
template<class F,class G> static F verified(G f){
    if constexpr(std::is_same<F,G>::value)return f;
    else {assert(false);return nullptr;}
}
template<class F> static F stub(unsigned offset){
    switch(offset){
        case 0x11ded0:return verified<F>(+[](Obj o,int value){static_cast<Art*>(o)->trigger=value;});
        case 0x145920:return verified<F>(+[](Obj o){return static_cast<Art*>(o)->removed;});
        case 0x1458b0:return verified<F>(+[](Obj o){return static_cast<Art*>(o)->enabled;});
        case 0x145914:return verified<F>(+[](Obj o){static_cast<Art*>(o)->removed=true;});
        case 0x23ce6c:return verified<F>(+[](Obj){++cleaned;});
        case 0x1460b0:return verified<F>(+[](Obj o){return static_cast<Art*>(o)->owner;});
        case 0x189758:return verified<F>(+[](Obj o,float base){
            assert(base==1000.f);return static_cast<Art*>(o)->amount*base/1000.f;
        });
        case 0x23e7ac:return verified<F>(+[](Obj o,std::vector<Obj>* packs,int type,int flags){
            assert(o==&bodyUnit&&type==mpTrigger&&!flags);
            ++rolls;
            for(auto art:bodyUnit.effects)packs->push_back(new Art*(art));
            return !packs->empty();
        });
        case 0x18d3a8:return verified<F>(+[](Obj){++freed;});
        case 0x23a18c:return verified<F>(+[](Obj o,int effect,int bonus){
            assert(o==&part&&bonus==2);
            return part.mp>=1000?effect/2:effect;
        });
        case 0x23a0e8:return verified<F>(+[](Obj o,int amount){
            assert(o==&part);return part.mp=std::min(1500,part.mp+amount);
        });
        case 0x1bbdfc:return verified<F>(+[](Obj o,int total){assert(o==&displayed);displayed=total;});
        case 0x1bbc64:return verified<F>(+[](Obj o,const char* lower,const char* upper,int se,int priority){
            assert(o==&displayed&&!lower&&std::strstr(upper,"ef_art1108.vfxb")&&se==91&&priority==9);
            ++cues;
        });
        default:assert(false);return nullptr;
    }
}
}

int main(){
    using namespace mgactive;
    resetHits();
    Art opening{8074,10,20000000},fresh{8123,10,20000000},weak{9518,10,50000};
    for(auto a:{&opening,&fresh,&weak}){setTrigger(a,10);assert(a->trigger==shieldTrigger);}
    ActNode older{nullptr,nullptr,&opening},newer{&older,nullptr,&weak};
    bodyUnit.list={&older,&older,1};
    assert(barrier(&bodyUnit,9999999,nullptr)==0&&opening.owner.use_count()==1);
    older.next=&newer;
    bodyUnit.list={&newer,&older,2};
    assert(barrier(&bodyUnit,0,nullptr)==0&&weak.removed&&!opening.removed);
    assert(barrier(&bodyUnit,9999999,nullptr)==0);
    // The remaining two points can be replaced by a fresh, initially weaker shield.
    Art small{630322103,shieldTrigger,2000},equal{630322103,shieldTrigger,2000};
    newer.act=&small;
    assert(barrier(&bodyUnit,0,nullptr)==0&&opening.removed&&!small.removed);
    older.act=&small;newer.act=&equal;
    assert(barrier(&bodyUnit,0,nullptr)==0&&small.removed&&!equal.removed);
    assert(barrier(&bodyUnit,2001,nullptr)==1&&equal.removed&&cleaned==4);
    assert(barrier(&bodyUnit,17,nullptr)==17&&rolls==0);
    // A dispel before the next hit cannot restore an older shield.
    older.act=&fresh;bodyUnit.list.size=1;
    assert(barrier(&bodyUnit,500,nullptr)==0);
    fresh.enabled=false;
    assert(barrier(&bodyUnit,4,nullptr)==4);
    assert(fresh.owner.use_count()==1);
    fresh.owner.reset();
    auto n=shields.size();
    assert(barrier(&bodyUnit,5,nullptr)==5&&shields.size()==n-1);
    // The same ALL skill creates a separate QbArtUnit on each recipient.
    Art a{650322109,shieldTrigger,5000},b{650322109,shieldTrigger,5000};
    ActNode other{nullptr,nullptr,&b};part.list={&other,&other,1};older.act=&a;
    assert(barrier(&bodyUnit,4900,nullptr)==0);
    assert(barrier(&part,4999,nullptr)==0&&!b.removed);
    assert(barrier(&bodyUnit,110,nullptr)==10&&a.removed&&!b.removed);
    assert(barrier(&part,1,nullptr)==0&&b.removed);
    Art bad{9820,0,0},strong{9821,0,0},dark{410321005,0,0};
    older.act=&bad;newer.act=&strong;bodyUnit.list.size=2;
    assert(adjustedDamage(&bodyUnit,1000)==1150); // best, one distinct type
    bodyUnit.badTypes=2;
    assert(adjustedDamage(&bodyUnit,1000)==1450);
    older.act=&dark;strong.enabled=false;
    attack.element=4;
    assert(adjustedDamage(&bodyUnit,1000)==1000);
    attack.element=5;
    assert(adjustedDamage(&bodyUnit,1000)==1150);
    Art passive{690220515,10,150},enemy{1108052,10,330},invalid{9758,10,0};
    assert(mpDisplay531(&displayed,3,0x2aef24)==3); // Disabled
    for(auto row:{&passive,&enemy,&invalid}){setTrigger(row,10);assert(row->trigger==mpTrigger);}
    displayed=0;
    displayed=mpDisplay531(&displayed,3,0x2aef24);
    displayed=mpDisplay531(&displayed,4,0x2bdd60);
    assert(displayed==7&&mpDisplay531(&displayed,7,0x2bdd74)==7);
    bodyUnit.effects={&passive,&enemy,&invalid,&opening};
    bodyUnit.mode=3;part.mp=900;
    auto receive=[](){return receivedMp(&displayed,&bodyUnit,&part,44);};
    assert(receive()==44&&!rolls&&!cues&&displayed==7);
    // Adjustments observe each preceding award. A fully absorbed hit still grants MP.
    bodyUnit.mode=4;
    assert(receive()==1215&&displayed==322&&cues==2&&freed==4);
    part.mp=1499;
    assert(receive()==1500&&displayed==562&&cues==4&&freed==8&&bodyUnit.mp==0);
    resetHits();
    assert(shields.empty()&&!haveMp&&!haveShield);
}
