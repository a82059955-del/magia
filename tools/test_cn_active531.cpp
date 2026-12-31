#include "../original/cn-offline/MagiaBattleEffects.hpp"
#include <cassert>

using namespace magia_effects;

static int checkCost(float lost,int limit,int expected) {
    int stage=0;
    const int actual=resolveAllyCost(lost,limit,801,
        [&]{assert(stage==0);stage=1;},
        [&](int cost,int type){
            assert(stage==1 && cost==expected && type==8);
            stage=2;
            return cost;
        },
        [&]{assert(stage==(expected>0?2:1));stage=3;});
    // Negative test expectation denotes invalid input or a dead unit.
    assert(stage==(expected<0?0:3));
    assert(actual==std::max(0,expected));
    return actual;
}

int main() {
    checkCost(0.f,1000,801);
    checkCost(.5f,1000,401);
    checkCost(0.f,1,0);
    checkCost(.999f,1000,0);
    checkCost(.998f,1000,1);
    checkCost(1.f,1000,-1);
    checkCost(-.1f,1000,-1);
    checkCost(std::numeric_limits<float>::quiet_NaN(),1000,-1);
    checkCost(0.f,0,-1);
    checkCost(0.f,1000001,-1);
    // Reconstruct CN getDependHpRate(1000) over the accepted HP range.
    // Include values where Android converts the product to float before rounding.
    for(int limit:{23,50369,1000000})for(int hp=1;hp<=limit;++hp){
        const float lost=(1.f-float(hp)/limit)*1000.f/1000.f;
        const int cost=std::min(hp-1,int(std::round(float(801*hp)/1000.f)));
        assert(checkCost(lost,limit,cost)<hp);
    }

    for(int code=0;code<=21;++code)for(auto kind:{Extend::AllyBuff,Extend::EnemyDebuff}){
        const bool accept=kind==Extend::AllyBuff ? code==4||(code>=9&&code<=12)
                                                 : code==5||code==13;
        for(int age:{-1,0,1,2}){
            assert(elapsedAfterExtension(age,code,true,kind,1,true)==age);
            assert(elapsedAfterExtension(age,code,false,kind,1,true)==age-int(accept));
            assert(elapsedAfterExtension(age,code,false,kind,1,false)==age-int(accept&&age>0));
        }
        if(!accept)continue;
        int age=0;
        for(int i=0;i<2;++i)age=elapsedAfterExtension(age,code,false,kind,1,true);
        assert(age==-2);
        // Two extensions on a fresh 1T effect must still expire after 3 ticks.
        for(int tick=1;tick<=3;++tick){
            ++age;
            assert((age>=1)==(tick==3));
        }
    }
}
