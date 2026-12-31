#include "../original/cn-offline/MagiaHitSkills.hpp"
#include <cassert>

static int calls, logs, result;
static bool last;
void mgactive::reportSuperior36(int state) {
    if(state<0){assert(calls==0 && logs==0);return;}
    ++logs;
    last=state!=0;
}
void mgactive::reportHit(HitNotice,int) { assert(false); }
void mgactive::Active::report(int,int) { assert(false); }
static int query(void *unit,int trigger,void *&borrowed,unsigned flags) {
    assert(unit==&calls && trigger==mgactive::superiorTrigger && !flags && !borrowed);
    borrowed=unit; // Engine-owned pointer must never escape or be deleted.
    ++calls;
    return result;
}
static int keepQuery(void *unit,int trigger,void *&borrowed,unsigned flags){
    assert(unit==&calls && trigger==mgactive::keepTrigger && !flags && !borrowed);
    ++calls;
    borrowed=unit;
    return result;
}
int main() {
    using namespace mgactive;
    for(unsigned battle=0;battle<sizeof superiorIds/sizeof *superiorIds;++battle){
        resetHits();
        assert(!superiorMask53 && !attack.superior && !haveSuperior);
        assert(!haveKeep);
        calls=0;
        assert(chargeDisc531(1,&calls,keepQuery)==1 && !calls);
        haveKeep=true;
        assert(chargeDisc531(2,nullptr,keepQuery)==2 && !calls);
        for(int disc=0;disc<=9;++disc)for(result=0;result<=2;++result){
            const bool ordinary=disc>=1&&disc<=4;
            const int expected=ordinary&&result?(disc|0x100):disc;
            assert(chargeDisc531(disc,&calls,keepQuery)==expected);
        }
        assert(calls==12);
        for(int key:superiorIds)assert(superiorTrigger53(key,10)==10);
        superiorMask53=superiorBit53(superiorIds[battle]);
        assert(superiorMask53==(1u<<battle));
        for(int key:superiorIds){
            assert(superiorTrigger53(key,10)==(key==superiorIds[battle]?superiorTrigger:10));
            assert(superiorTrigger53(key,11)==11);
        }
        assert(superiorTrigger53(123,10)==10);
        assert(superiorTrigger53(mpIds[0],10)==10);
        calls=logs=result=0;
        assert(!superior36(&calls,query));
        assert(!last && logs==1);
        result=1;
        assert(superior36(&calls,query));
        assert(last && logs==2);
        // The normal lookup accepts the private argument for any element.
        // The enhanced lookup receives both operands independently.
        for(int element=0;element<=6;++element)for(int target=0;target<=6;++target){
            attack.element=element;
            attack.superior=true;
            assert(alignment53(target,0x2be654,attack)==0x53000);
            assert(alignment53(element,0x2beaec,attack)==1);
            assert(alignment53(target,0x2beb00,attack)==3);
            assert(alignment53(target,0x2beac4,attack)==target);
            attack.superior=false;
            assert(alignment53(target,0x2be654,attack)==target);
            assert(alignment53(element,0x2beaec,attack)==element);
            assert(alignment53(target,0x2beb00,attack)==target);
        }
        result=2;
        for(int i=0;i<10000;i++)assert(superior36(&calls,query));
        result=0;
        assert(!superior36(&calls,query));
        assert(logs==2 && calls==10003);
        attack.superior=haveSuperior=true; // stale context must not survive reset
    }
}
