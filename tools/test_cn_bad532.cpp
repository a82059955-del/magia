// c++ -std=c++17 -O2 tools/test_cn_bad532.cpp -o /tmp/cn-bad && /tmp/cn-bad
// Exercise the CN behavior hand-off, including a fresh base, an act copy
// and an independent QbSaveArtBase112 reconstruction. Addresses and native
// decisions are checked in test_cn_condition532.py against both clients.
#include "../original/cn-offline/MagiaActiveSkills.hpp"
#include <cassert>
#include <type_traits>

namespace mgactive {
template<class F> static F stub(unsigned);
static int readInt(Obj,unsigned);
}
#define entry stub
#define number readInt
#include "../original/cn-offline/MagiaHitSkills.hpp"
#undef number
#undef entry

namespace mgactive {
static void reportSuperior36(int){assert(false);}
static void reportHit(HitNotice,int){assert(false);}
void Active::report(int,int){assert(false);}

struct Art532 {
    int key,code;
    Condition532 cond;
    Obj behavior=nullptr;
};
struct Ignore532 {
    const unsigned char* table;
    Obj owner;
    Condition532 cond;
};
static int registered,opposed,resources;
static unsigned char game[0xf75190];
static int readInt(Obj obj,unsigned offset){
    assert(offset==0x11dcb4||offset==0x11dcbc);
    auto art=static_cast<Art532*>(obj);
    return offset==0x11dcb4?art->key:art->code;
}
template<class F,class G> static F checked532(G f){
    if constexpr(std::is_same<F,G>::value)return f;
    else {assert(false);return nullptr;}
}
template<class F> static F stub(unsigned offset){
    switch(offset){
        case 0x11deb8:
            if constexpr(std::is_same<F,const Condition532*(*)(Obj)>::value)
                return +[](Obj o)->const Condition532*{return &static_cast<Art532*>(o)->cond;};
            return checked532<F>(+[](Obj o){return &static_cast<Art532*>(o)->cond;});
        case 0x11dee0:return checked532<F>(+[](Obj o,Obj behavior){
            ++registered;
            auto art=static_cast<Art532*>(o);
            assert(!art->behavior);
            art->behavior=behavior;
        });
        case 0x2690a4:return checked532<F>(+[](Obj o,Obj ticket){
            auto bad=static_cast<BadNumber532*>(o);
            assert(bad->base==ticket&&bad->condition.id==16&&bad->condition.group==1);
            ++opposed;
        });
        case 0x269188:return checked532<F>(+[](Obj o,int type,Obj unit){
            assert(unit==static_cast<BadNumber532*>(o)->base);
            return type+1;
        });
        case 0x269194:return checked532<F>(+[](Obj o){return static_cast<BadNumber532*>(o)->base;});
        case 0xc4068:return checked532<F>(+[](const char* name)->bool{
            assert(std::strstr(name,"ef_art1344.vfxb"));
            return resources&(std::strstr(name,"quest_v2")?2:1);
        });
        default:assert(false);return nullptr;
    }
}
static void checkBad(Art532& art){
    haveReflect=true;
    haveModifiers=false;
    auto initial=registered;
    setBehavior532(&art,nullptr);
    auto bad=static_cast<BadNumber532*>(art.behavior);
    assert(registered==initial+1&&haveModifiers&&bad&&bad->base==&art);
    auto cond=getCondition532(&art);
    assert(cond==&art.cond&&cond->id==16&&cond->group==1);
    assert(countCondition532(cond)==&countBit532&&countBit532.id==0);
    assert(!bad->immobile()&&!bad->lostHp()&&bad->recordStatus()==13&&!bad->invoke(nullptr,nullptr,{},0));
    assert(bad->scanTarget(4,&art)==5&&bad->autoplay()==&art);
    assert(bad->icon()==47);
    for(resources=0;resources<4;resources++){
        const auto gear=bad->gear();
        assert((gear!=nullptr)==(resources!=0));
        assert(gear?!bad->upper():std::strstr(bad->upper(),"ef_art1324.vfxb")!=nullptr);
        if(gear)assert(bool(std::strstr(gear,"quest_v2"))==(resources==2));
    }
    // A native bad cast never routes through resolveDebuff or reflection.
    auto before=opposed;
    bad->resolve(&art);
    assert(opposed==before+1);
}
static void checkIgnore(int key,int id,bool own){
    Art532 art{key,16,{id,1}};
    Ignore532 ignore{game+0xf75188,own?&art:nullptr,art.cond};
    auto initial=registered;
    setBehavior532(&art,&ignore);
    assert(registered==initial+1&&art.behavior==&ignore);
    int expected=own&&key>=1800000100&&key<=1800000110&&(id==14||id==16)?16:id;
    assert(art.cond.id==expected&&ignore.cond.id==expected);
    assert(art.cond.group==1&&ignore.cond.group==1);
}
}
int main(){
    using namespace mgactive;
    image=game;
    for(auto m:modifiers){
        Art532 base{m.key,6,{14,1}};
        if(m.element>=0){
            setBehavior532(&base,nullptr);
            assert(!base.behavior&&base.cond.id==14);
            continue;
        }
        checkBad(base);
        Art532 copy{base.key,base.code,base.cond};
        checkBad(copy);
        assert(copy.behavior!=base.behavior);
        unsigned char save[28]={};
        save[0]=copy.code;
        save[7]=copy.cond.id;
        save[8]=copy.cond.group;
        std::memcpy(save+24,&copy.key,4);
        delete static_cast<BadNumber532*>(copy.behavior);
        delete static_cast<BadNumber532*>(base.behavior);
        Art532 loaded{0,save[0],{save[7],save[8]}};
        std::memcpy(&loaded.key,save+24,4);
        checkBad(loaded);
        delete static_cast<BadNumber532*>(loaded.behavior);
    }
    assert(opposed>0);
    for(int key=1800000099;key<=1800000111;key++){
        checkIgnore(key,14,true);
        checkIgnore(key,16,true);
        checkIgnore(key,14,false);
        for(int id=1;id<=13;id++)checkIgnore(key,id,true);
    }
    checkIgnore(9820,14,true);
    for(auto data:{Art532{9820,5,{14,1}},Art532{9820,6,{16,2}},Art532{9820,6,{2,2}},
                   Art532{9820,6,{1,1}},Art532{0,6,{14,1}}}){
        auto before=data.cond;
        setBehavior532(&data,nullptr);
        assert(!data.behavior&&data.cond.id==before.id&&data.cond.group==before.group);
        assert(countCondition532(&data.cond)==&data.cond);
    }
}
