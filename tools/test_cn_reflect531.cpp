#include "../original/cn-offline/MagiaHitSkills.hpp"
#include <cassert>

void mgactive::reportSuperior36(int) { assert(false); }
void mgactive::reportHit(HitNotice,int) { assert(false); }
void mgactive::Active::report(int,int) { assert(false); }

int main(){
    using namespace mgactive;
    using magia_effects::Destination;
    resetHits();
    int first,second;
    Obj spent=&first;
    Skill a=std::make_shared<int>(1),b=std::make_shared<int>(2);
    {
        ReflectChoice531 choice;
        choice.consider(&first,a,630220700); // unrelated Blast projection
        choice.consider(&second,Skill{},9799);
        assert(choice.consume(true,spent)==Destination::Target&&!spent);
        assert(reflections.empty());
    }
    {
        ReflectChoice531 choice;
        choice.consider(&first,a,630222502);
        choice.consider(&second,b,630322501);
        assert(choice.consume(true,spent)==Destination::Source&&!spent);
        assert(choice.consume(true,spent)==Destination::Target&&!spent);
        assert(reflections.size()==1&&reflections[0].remaining==1);
    }
    // Android's higher-param enemy magia wins over a lower-param status.
    // A dead attacker still consumes a charge but receives no debuff.
    for(int i=0;i<3;++i){
        ReflectChoice531 choice;
        choice.consider(&first,a,630222502);
        choice.consider(&second,b,9799);
        choice.consider(&first,a,630222502);
        assert(choice.consume(i!=1,spent)==(i==1?Destination::Blocked:Destination::Source));
        assert(spent==(i==2?&second:nullptr));
        assert(reflections[0].remaining==1);
    }
    {
        ReflectChoice531 choice;
        choice.consider(&first,a,630222502);
        assert(choice.consume(true,spent)==Destination::Source&&spent==&first);
    }
    a.reset(); b.reset();
    assert(reflections.size()==2&&reflections[0].owner.expired()&&reflections[1].owner.expired());
    resetHits();
    assert(reflections.empty());
    for(int id:{630222501,630322501}){
        for(Obj instance:{&first,&second}){
            Skill recipient=std::make_shared<int>(3);
            ReflectChoice531 choice;
            choice.consider(instance,recipient,id);
            assert(choice.consume(true,spent)==Destination::Source&&spent==instance);
        }
    }
    resetHits();
}
