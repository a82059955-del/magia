// SPDX-License-Identifier: GPL-3.0-only
#include "../original/cn-offline/MagiaStats66.hpp"
#include <cassert>
#include <cmath>
#include <cstddef>

namespace {
struct Art { int code,slot,id,points; };
struct Unit {
    unsigned char prefix[732]{};
    int atk=0,def=0;
    int alignment=2,calls=0;
    bool dying=false;
};
static_assert(offsetof(Unit,atk)==732&&offsetof(Unit,def)==736);
struct Engine {
    int number(void *p,unsigned offset)const{
        if(offset==0xbc9c0)return static_cast<Unit*>(p)->alignment;
        auto& a=*static_cast<Art*>(p);
        if(offset==0x11dcbc)return a.code;
        if(offset==0x11dea8)return a.slot;
        assert(offset==0x11dcb4);
        return a.id;
    }
    bool dying(void *p)const{return static_cast<Unit*>(p)->dying;}
    void calc(void *p,void *q)const{
        auto& u=*static_cast<Unit*>(p);
        auto& a=*static_cast<Art*>(q);
        ++u.calls;
        (a.slot==1?u.atk:u.def)+=a.points;
    }
};
}
int main(){
    using namespace mg66;
    assert(!stats(0,nullptr));
    assert(!elementOf(-1)&&!elementOf(0)&&!elementOf(2147483647));
    int prior=0;
    for(const auto& a:elements){
        assert(a.id>prior&&a.alignment>=1&&a.alignment<=5&&elementOf(a.id)==a.alignment);
        prior=a.id;
        Unit u;
        Art art{4,1,a.id,1351};
        Accumulation acc{&u,&art,0,0};
        u.alignment=a.alignment%5+1;
        assert(collect(acc,Engine{})&&!u.calls&&!acc.attack);
        u.alignment=a.alignment;
        assert(collect(acc,Engine{})&&u.calls==1&&!u.atk&&acc.attack==1351);
    }
    for(int points:{100,250}){
        Unit u;
        u.atk=950;
        Art water{4,1,310221403,points};
        Accumulation acc{&u,&water,0,0};
        assert(collect(acc,Engine{})&&u.calls==1);
        assert(std::min(1000,u.atk)+int(acc.attack)==(points==250?1000:1050));
    }
    // Permute buff, debuff, element and both HP-dependent bonuses. The
    // order must not affect clamping or cause a second native application.
    Art arts[]={{4,1,1,1550},{5,1,2,-400},{4,1,elements[0].id,240},
                {9,1,3,500},{9,2,4,300},{5,2,5,-2000}};
    int order[]={0,1,2,3,4,5};
    do{
        for(bool low:{false,true}){
            Unit u;
            u.alignment=elements[0].alignment;
            u.dying=low;
            Accumulation acc{&u,nullptr,0,0};
            for(int i:order){
                acc.art=arts+i;
                if(!collect(acc,Engine{}))Engine{}.calc(&u,acc.art);
            }
            assert(u.atk==1150&&u.def==-2000&&u.calls==(low?6:4));
            int atk=std::clamp(u.atk,-950,1000)+int(acc.attack);
            int def=std::clamp(u.def,-950,1000)+int(acc.defense);
            assert(atk==(low?1740:1240)&&def==(low?-650:-950));
            assert(std::lround(1234*((1000+atk)/1000.f))==(low?3381:2764));
        }
    }while(std::next_permutation(std::begin(order),std::end(order)));
}
