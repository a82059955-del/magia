#include "../original/cn-offline/MagiaHitSkills.hpp"
#include <cassert>

static int calls, logs, result;
static bool last;
void mgactive::reportSuperior36(int state) {
    if(state<0){assert(calls==0 && logs==0);return;}
    ++logs;
    last=state!=0;
}
void mgactive::reportHit(bool,int) { assert(false); }
void mgactive::Active::report(int,int) { assert(false); }
static int query(void *unit,int trigger,void *&borrowed,unsigned flags) {
    assert(unit==&calls && trigger==mgactive::superiorTrigger && !flags && !borrowed);
    borrowed=unit; // Engine-owned pointer must never escape or be deleted.
    ++calls;
    return result;
}
int main() {
    using namespace mgactive;
    for(int battle=0;battle<3;++battle){
        resetHits();
        calls=logs=result=0;
        assert(!superior36(&calls,query));
        assert(!last && logs==1);
        result=1;
        assert(superior36(&calls,query));
        assert(last && logs==2);
        result=2;
        for(int i=0;i<10000;i++)assert(superior36(&calls,query));
        result=0;
        assert(!superior36(&calls,query));
        assert(logs==2 && calls==10003);
    }
}
