#include "../original/cn-offline/MagiaVisibility.h"
#include <assert.h>
#include <stdio.h>
int main(void) {
    assert(magiaProbeAllowsReveal(6,true,true,false,true,0,0,false));
    assert(magiaProbeAllowsReveal(15,true,true,false,true,1,0,false));
    assert(!magiaProbeAllowsReveal(3,true,true,false,true,0,0,false));
    assert(!magiaProbeAllowsReveal(45,true,true,false,true,0,0,false));
    assert(!magiaProbeAllowsReveal(9,false,true,false,true,0,0,false));
    assert(!magiaProbeAllowsReveal(9,true,false,false,true,0,0,false));
    assert(!magiaProbeAllowsReveal(9,true,true,true,true,0,0,false));
    assert(!magiaProbeAllowsReveal(9,true,true,false,false,0,0,false));
    assert(!magiaProbeAllowsReveal(9,true,true,false,true,-1,1,false));
    assert(!magiaProbeAllowsReveal(9,true,true,false,true,1,1,false));
    assert(!magiaProbeAllowsReveal(9,true,true,false,true,0,0,true));
    puts("Home reveal guard passed");
}
