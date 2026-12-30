#include "../original/cn-offline/MagiaProbe49.hpp"
#include <cassert>
#include <cstring>
int main(){
    mg49::Images table={};
    table.add(0x1000,0x200,"main");
    table.add(0x5000,0x100,"system");
    mg49::Site pc={},lr={},missing={};
    table.locate(0x50ff,pc);
    table.locate(0x1000,lr);
    table.locate(0x5100,missing);
    assert(!strcmp(pc.image,"system") && pc.offset==255);
    assert(!strcmp(lr.image,"main") && !lr.offset);
    assert(!missing.image[0] && !missing.offset);
    for(unsigned i=0;i<1800;i++)table.add(0x6000,0x100,"test");
    assert(table.count==1536);
    mg49::Pulse p={};
    assert(!p.tick(1) && p.due(1));
    p.sample(1,720);
    assert(!p.due(1000) && p.due(1001));
    assert(!p.tick(250) && p.tick(500));
    p.pause();
    assert(!p.tick(120000) && p.due(120000));
    p.sample(120000,600);
    assert(p.high==720 && p.gaps==1 && p.longest==250);
    for(int i=1;i<=4;++i)assert(p.tick(120000+i*400)==(i<4));
    assert(p.longest==400 && p.gaps==5);
    p={};
    assert(!p.high && !p.gaps && !p.last);
}
