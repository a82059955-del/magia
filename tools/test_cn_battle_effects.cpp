#include "../original/cn-offline/MagiaBattleEffects.hpp"
#include <cassert>
using namespace magia_effects;
int main() {
    Barrier pool;
    pool.replace(10000);
    assert(pool.absorb(6000)==0 && pool.remaining==4000);
    assert(pool.absorb(4100)==100 && pool.remaining==0);
    assert(pool.absorb(100)==100);
    pool.replace(500);
    pool.replace(300);
    assert(pool.absorb(300)==0 && pool.remaining==0);
    assert(byBadType(40,0)==1.f && byBadType(40,3)==1.12f);
    assert(elementalWeakness(-80)==1.08f && elementalWeakness(0)==1.f);
    assert(elementalWeakness(-1200)==2.f && elementalWeakness(900)==.3f);
    assert(extraDamage(100.5f,3000)==3100.5f);
    assert(extraDamage(100.5f,600000)==500100.5f);
    auto rate=[](int a,int b,bool boosted){
        return a==1&&b==3?(boosted?3.f:1.5f):.5f;
    };
    assert(alignment(rate,1,2,true,true,false)==3.f);
    assert(alignment(rate,1,2,false,true,false)==1.5f);
    assert(alignment(rate,1,2,false,true,true)==.5f);
    assert(alignment(rate,1,2,false,false,false)==.5f);
    assert(allyDamage(1000,801)==801 && allyDamage(500,801)==401);
    assert(allyDamage(2,801)==1 && allyDamage(1,801)==0);
    assert(allyDamage(0,801)==0 && allyDamage(123,1000)==122);
    int added=0,calls=0;
    auto adjust=[](int value,int bonus){assert(bonus==2);return value+value/2;};
    auto add=[&](int value){added+=value;++calls;};
    assert(onDamagedMp(20,adjust,add)==30 && added==30);
    assert(onDamagedMp(0,adjust,add)==0 && calls==1);
    for(int i=0;i<22;++i){
        const int buff=(i==4||i==9||i==10||i==11||i==12);
        const int debuff=(i==5||i==13);
        assert(elapsedAfterExtension(0,i,false,Extend::AllyBuff,1)==-buff);
        assert(elapsedAfterExtension(1,i,false,Extend::EnemyDebuff,1)==1-debuff);
        assert(elapsedAfterExtension(1,i,true,Extend::AllyBuff,1)==1);
    }
    int charge=7;
    consumeCharge(true,[&]{charge=0;});
    assert(charge==7);
    consumeCharge(false,[&]{charge=0;});
    assert(!charge);

    int shield=1;
    assert(!blockAilment(2,1,shield) && shield==1);
    assert(blockAilment(1,1,shield) && shield==0);
    assert(!blockAilment(1,2,shield));
    int reflect=2;
    assert(routeDebuff(false,true,reflect)==Destination::Target && reflect==2);
    assert(routeDebuff(true,true,reflect)==Destination::Source && reflect==1);
    assert(routeDebuff(true,false,reflect)==Destination::Blocked && reflect==0);
    assert(routeDebuff(true,true,reflect)==Destination::Target);
}
