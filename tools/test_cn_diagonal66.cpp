// SPDX-License-Identifier: GPL-3.0-only
// c++ -std=c++17 tools/test_cn_diagonal66.cpp -o test-diagonal
#include "../original/cn-offline/MagiaDiagonal66.hpp"
#include <cassert>
#include <cstdio>

namespace {
struct Unit {
    unsigned char pad[16]{};
    int id=0,x=0,y=0;
    bool alive=true;
    Unit *body=nullptr;
};
struct Ticket {
    unsigned char pad[8]{};
    int kind=1,flags=0;
    void *camp=nullptr;
    Unit *actor=nullptr,*target=nullptr,*donor=nullptr,*connected=nullptr;
    unsigned char gap[16]{};
    int type=2;
    Unit *owner=nullptr;
    int index=-1;
};
struct Node { Node *prev,*next; Unit *unit; };
struct Logic {
    unsigned char pad[24]{};
    Node *prev,*next;
    std::size_t size=9;
    Unit *grid[9]{};
    std::vector<void*> result;
};
static_assert(offsetof(Unit,id)==16&&offsetof(Ticket,type)==72&&offsetof(Ticket,owner)==80);
static_assert(offsetof(Logic,prev)==24&&offsetof(Logic,result)==120);
struct API {
    std::uintptr_t base=0x100000000;
    bool eligible(void *p)const{
        auto u=static_cast<Unit*>(p);
        return u->alive||(u->body&&u->body->alive);
    }
    int x(void *p)const{return static_cast<Unit*>(p)->x;}
    int y(void *p)const{return static_cast<Unit*>(p)->y;}
};
// Edges, centre, both diagonals. The reference is independent of the
// coordinate formula and indexes the actual 3x3 native formation.
constexpr unsigned lines[2][9]={
    {1,10,84,10,84,160,84,160,256},    // / : 0, 1+3, 2+4+6, 5+7, 8
    {273,34,4,136,273,34,64,136,273},  // backslash : 0+4+8, 1+5, 2, 3+7, 6
};
}
int main(){
    API api;
    Unit owner,actor,team[9];
    Node nodes[9]{};
    Logic logic{};
    Ticket t;
    t.owner=&owner;t.actor=&actor;
    for(unsigned type:{2,3}){
        const std::string stock=type==2?"ui_command_tx_01.png":"ui_command_tx_02.png";
        const std::string expected=type==2?"ui_command_tx_08.png":"ui_command_tx_07.png";
        std::string name=stock;
        mg66::LabelFrame f{type,&owner,&name};
        auto found=[&](const std::string& key){assert(key==expected);return true;};
        owner.id=1001;
        assert(mg66::label(api.base,f,found)==mg66::LabelResult::Native);
        owner.id=1042;
        assert(mg66::label(api.base,f,[](const auto&){return false;})==mg66::LabelResult::Missing);
        assert(name==stock&&mg66::label(api.base,f,found)==mg66::LabelResult::Replaced);
        assert(name==expected&&mg66::label(api.base,f,found)==mg66::LabelResult::Native);
    }
    auto end=reinterpret_cast<Node*>(&logic.prev);
    logic.next=nodes;logic.prev=nodes+8;
    constexpr int order[]={8,7,1,4,0,3,5,6,2};
    for(int i=0;i<9;++i){
        team[i].x=i%3;team[i].y=i/3;
        nodes[i]={i?nodes+i-1:end,i<8?nodes+i+1:end,team+order[i]};
    }
    mg66::diagonal66::Frame frame{&logic,nullptr,&t,api.base+0x2bc71c};
    unsigned cases=0;
    for(int id:{1033,1042,1133}){
        owner.id=id;
        for(int direction=0;direction<2;++direction){
            t.type=direction+2;
            for(int target=0;target<9;++target){
                frame.primary=team+target;
                // A provoker has replaced the requested primary. No second
                // lock or body resolution should take place in the adapter.
                t.target=team+(target+1)%9;
                for(unsigned mask=0;mask<512;++mask){
                    if(!(mask&(1u<<target)))continue;
                    for(int i=0;i<9;++i)team[i].alive=mask&(1u<<i);
                    t.index=mask&1?3:-1; // manual and automatic tickets
                    logic.result.clear();
                    assert(mg66::diagonal66::select(frame,api));
                    std::vector<void*> expected{team+target};
                    for(int i:order)
                        if(i!=target&&(mask&lines[direction][target]&(1u<<i)))expected.push_back(team+i);
                    assert(logic.result==expected);
                    assert(t.target==team+(target+1)%9&&t.actor==&actor&&t.owner==&owner);
                    ++cases;
                }
            }
        }
    }
    // A hittable boss part remains a distinct cell even when its own HP
    // is zero. Leave protection and shared HP to the original hit loop.
    frame.primary=team+4;t.type=2;
    team[2].alive=false;team[2].body=team+6;
    logic.result.clear();
    assert(mg66::diagonal66::select(frame,api));
    assert((logic.result==std::vector<void*>{team+4,team+6,team+2}));
    assert(!mg66::diagonal66::select(frame,api)); // no append onto an unrelated list
    logic.result.clear();
    for(int disc:{0,1,4,5,7,8}){
        t.type=disc;
        assert(!mg66::diagonal66::select(frame,api));
    }
    // Compare both directions of Connect to the Android conversion table.
    for(int src:{1001,1033,1042,1133})for(int dst:{1001,1033,1042,1133})
        for(int axis:{2,3}){
            owner.id=src;actor.id=dst;t.type=axis;t.donor=&owner;t.connected=&actor;
            logic.result.clear();
            assert(mg67::direction(api.base,&t)==(dst==1001?0:axis));
            assert(mg66::diagonal66::select(frame,api)==(dst!=1001));
            if(dst!=1001)assert(logic.result==(axis==2?
                std::vector<void*>{team+4,team+6,team+2}:std::vector<void*>{team+4,team+8,team}));
            else assert(logic.result.empty());
            assert(t.type==axis&&t.owner==&owner&&t.actor==&actor);
            t.donor=t.connected=nullptr;
            assert(mg67::direction(api.base,&t)==(src==1001?0:axis));
        }
    logic.result.clear();
    t.kind=2;
    assert(!mg66::diagonal66::select(frame,api));
    t.kind=1;t.owner=nullptr;
    assert(mg67::direction(api.base,&t)==3); // missing owner uses acting unit
    t.actor=nullptr;
    assert(!mg66::diagonal66::select(frame,api));
    t.owner=&actor;
    logic.size=8;
    assert(!mg66::diagonal66::select(frame,api)&&logic.result.empty());
    logic.size=9;
    ++frame.caller;frame.ticket=nullptr;
    assert(!mg66::diagonal66::select(frame,api)&&logic.result.empty());
    assert(cases==13824);
    std::printf("V66 diagonal targets: %u formations, Connect, retarget, parts and native fallback passed\n",cases);
}
