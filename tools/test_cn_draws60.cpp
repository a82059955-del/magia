// Host checks. test_cn_draws60.py supplies the staged CN92 prefix on stdin.
#include "../original/cn-offline/MagiaDraws60.hpp"
#include <cassert>
#include <cstdio>
#include <thread>

using namespace mgdraws60;
static int calls=0;
static int gameInt(int n){++calls;return n>1?(calls%n):0;}
static float gameFloat(float f){++calls;return f*0.375f;}
static uintptr_t after(unsigned pc){return reinterpret_cast<uintptr_t>(base)+pc+4;}
static void off(){
    assert(!valid());
    for(unsigned i=0;i<3;++i)assert(*slot(base,i)==0);
}

int main(){
    std::vector<unsigned char> image(0x11f8400,0);
    assert(std::fread(image.data(),1,0x300000,stdin)==0x300000);
    assert(!install(nullptr)&&!beginRecord()&&finishRecord().empty());
    auto p=image.data();
    for(auto k:{0xc50,0x4010,0xc00b8,0xd374c,0x2beb30,0x189724,0x11f83a0}){
        image[k]^=1;assert(!install(p));image[k]^=1;
    }
    assert(install(p));
    originalInt=gameInt;originalFloat=gameFloat;
    off();
    assert(beginRecord());
    const auto empty=finishRecord();
    assert(empty.size()==8&&beginPlay(empty)&&valid()&&finishPlay());off();
    assert(beginRecord()&&install(p));
    for(unsigned i=0;i<3;i++)assert(*slot(base,i)==handler(i));
    int values[count]={};
    for(unsigned i=0;i<floatStart;i++)values[i]=integer(8192,after(sites[i]));
    const auto a=scalar(0.1f,after(sites[floatStart]));
    const auto b=scalar(0.125f,after(sites[floatStart+1]));
    for(unsigned i=contextStart;i<count;i++){
        values[i]=contextual(7,after(sites[i]),after(i==count-1?0x1de2fc:0xf8230));
    }
    const int item=integer(100,after(sites[0]));
    const int connect=contextual(5,after(sites[contextStart]),after(0x23c564));
    const int once=calls;
    // Shared helper called by a voice / a serializer and a worker thread.
    contextual(3,after(0xa9d70),after(0xaa068));
    contextual(7,after(0x189724),after(0x11c994));
    std::thread([](){
        assert(!valid()&&!beginRecord());
        reset();integer(4,after(sites[1]));scalar(0.3f,after(0x2beb30));
    }).join();
    assert(calls==once+4&&valid());
    auto data=finishRecord();off();
    assert(data.size()==8+(count+2)*9);
    for(int attempt=0;attempt<5;attempt++){
        assert(beginPlay(data)&&valid());
        const int before=calls;
        // Independent sites can interleave differently. Their own FIFO
        // sequence, parameter and return value must remain identical.
        assert(scalar(0.125f,after(sites[floatStart+1]))==b);
        for(unsigned i=floatStart;i>0;i--)assert(integer(8192,after(sites[i-1]))==values[i-1]);
        for(unsigned i=contextStart;i<count;i++)
            assert(contextual(7,after(sites[i]),after(i==count-1?0x1de2fc:0xf8230))==values[i]);
        assert(contextual(5,after(sites[contextStart]),after(0x23c564))==connect);
        assert(integer(100,after(sites[0]))==item);
        assert(scalar(0.1f,after(sites[floatStart]))==a);
        assert(calls==before&&valid()&&finishPlay());off();
    }
    assert(beginPlay(data)&&!finishPlay()); // unconsumed
    assert(beginPlay(data));integer(8191,after(sites[0]));assert(!valid()&&!finishPlay());
    assert(beginPlay(data));scalar(0.1001f,after(0x2beb30));assert(!valid()&&!finishPlay());
    assert(beginPlay(empty));integer(8192,after(sites[1]));assert(!valid()&&!finishPlay());
    assert(beginPlay(data));integer(8192,after(0x15cfe8));assert(!valid()&&!finishPlay());
    for(size_t i=0;i<data.size();i++)assert(!beginPlay({data.begin(),data.begin()+i}));
    auto bad=data;bad[8]=255;assert(!beginPlay(bad));
    bad=data;std::memcpy(bad.data()+13,bad.data()+9,4);assert(!beginPlay(bad)); // result == integer bound
    bad=data;std::memset(bad.data()+13+floatStart*9,255,4);assert(!beginPlay(bad)); // nonfinite
    bad=data;bad.push_back(0);assert(!beginPlay(bad));
    assert(beginRecord());
    for(unsigned i=0;i<=capacity;i++)integer(1,after(sites[0]));
    assert(!valid()&&finishRecord().empty());off();
    assert(beginPlay(data));reset();off();
    std::puts("V60 draw recording, repeated playback, fallback and mismatches passed");
}
