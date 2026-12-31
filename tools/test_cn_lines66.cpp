// SPDX-License-Identifier: GPL-3.0-only
#include "../original/cn-offline/MagiaLines66.hpp"
#include "../original/cn-offline/MagiaDiagonal66.hpp"
#include <algorithm>
#include <array>
#include <cassert>
#include <cstdio>

namespace {
constexpr std::uintptr_t base=0x100000000;
struct Unit { unsigned char padding[16]{}; int id=1033; };
struct Stack {
    mg66::LineBoard board{};
    unsigned char local[136]{};
    std::uintptr_t fp=0,lr=0;
    unsigned char caller[496]{};
    std::uintptr_t saved=0;
};
static_assert(offsetof(Stack,fp)==288 && offsetof(Stack,lr)==296 &&
              offsetof(Stack,saved)==800);

void run(unsigned mask,int disc,int slot,int mode) {
    Stack stack;
    Unit owner,actor,grid[9];
    actor.id=1002;
    owner.id=std::array<int,3>{1033,1042,1133}[slot];
    auto& b=stack.board;
    b.ai=&grid;
    b.disc=disc;
    stack.fp=reinterpret_cast<std::uintptr_t>(&stack.saved);
    stack.lr=base+0xf8440+slot*80;
    auto put=[&](int offset,void* unit){
        std::memcpy(stack.caller+sizeof(stack.caller)+offset,&unit,sizeof unit);
    };
    put(-216+slot*40,&actor);
    put(-192+slot*40,&actor);
    assert(!mg66::prepareLines(base,&stack,mg66::diagonalOwner));
    put(-192+slot*40,&owner);
    ++stack.lr;
    assert(!mg66::prepareLines(base,&stack,mg66::diagonalOwner));
    --stack.lr;
    stack.fp-=80;
    assert(!mg66::prepareLines(base,&stack,mg66::diagonalOwner));
    stack.fp+=80;
    std::fill_n(b.scores,5,-1);
    stack.local[0]=42;
    assert(b.disc==disc && mg66::prepareLines(base,&stack,mg66::diagonalOwner));
    assert(stack.local[0]==42 && b.disc==(disc|0x100));
    int value[9]={};
    for(int i=0;i<9;++i){
        if(!(mask&(1<<i))) continue;
        b.cells[i]=grid+i;
        value[i]=mode==0 ? 1 : mode==1 ? (i*7+slot)%13+1 : 0;
        int x=i%3,y=i/3;
        b.scores[disc==2 ? x+y : y+2-x]+=value[i];
    }
    // Enumerate Android's actual lines independently of the grouping.
    constexpr int lines[2][5][3]={
        {{0,-1,-1},{1,3,-1},{2,4,6},{5,7,-1},{8,-1,-1}},
        {{2,-1,-1},{1,5,-1},{0,4,8},{3,7,-1},{6,-1,-1}}};
    int best=0;
    std::vector<void*> expected,seen;
    for(const auto& row:lines[disc-2]){
        std::vector<void*> units;
        int sum=0;
        for(int i:row)if(i>=0 && b.cells[i]){
            sum+=value[i];
            units.push_back(grid+i);
        }
        if(sum>best){ best=sum; expected=units; }
    }
    const bool handled=mg66::pickLine(&stack,[&](void* ai,void* unit){
        assert(ai==&grid);
        seen.push_back(unit);
    });
    assert(handled==!expected.empty() && seen==expected);
    assert(b.ai==(handled ? expected.front() : static_cast<void*>(&grid)));
}
}
int main(){
    for(int slot=0;slot<3;++slot)for(int disc:{2,3})
        for(int mode=0;mode<3;++mode)for(int mask=0;mask<512;++mask)
            run(mask,disc,slot,mode);
    std::puts("V66 AUTO/Connect: 9216 diagonal target and native HP accounting cases passed");
}
