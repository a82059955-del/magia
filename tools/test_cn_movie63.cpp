// SPDX-License-Identifier: GPL-3.0-only
// Test the production playback path using CN92 layout fixtures. No renderer,
// CRI binary, game data or platform headers required.
#include "../original/cn-offline/MagiaMovie63.hpp"
#include <cassert>
#include <cstdio>
#include <cstdlib>

namespace {
using namespace mg63::movie;
struct alignas(16) Memory {
    uint8_t bytes[1104]{};
    template<class T>void set(size_t offset,T value){
        assert(offset+sizeof(value)<=sizeof(bytes));
        std::memcpy(bytes+offset,&value,sizeof(value));
    }
};
struct Layer {
    Memory node,entry,player,handle,sprite,prompt;
    int retains=0,stopped=0,nativeStops=0,playCount=0,phase=1;
    bool mirror=false,manual=false,listener=true,paused=false,skip=true;
    int rate=0,ticks=0,loops=0;
    End done;
    Tick tick;
    std::string path;
};
struct Cocos {
    Memory director,scene,view,frame,menu,scheduler,dispatcher,playType;
    Layer layers[16];
    int next=0;
    bool enabled=true,missing=false,broken=false,live=true;
    Cocos(){
        director.set(8,&scene);
        director.set(32,&view);
        scene.set(0,&playType);
        scene.set(40,&view);
        frame.set(160,&view);
        view.set(984,&menu);
    }
} h;
Layer &clip(Obj node){
    for(auto &l:h.layers)
        if(node==&l.node||node==&l.player||node==&l.handle)return l;
    std::abort();
}
Obj create(){
    assert(h.next<16);
    auto &l=h.layers[h.next++];
    l.node.set(480,&h.scheduler);
    l.node.set(496,&h.dispatcher);
    l.node.set(816,&l.prompt);
    l.node.set(868,h.next==2?288.f:720.f);
    return &l.node;
}
void addFile(Obj node,const std::string &path){
    auto &c=clip(node);
    c.path=path;
    if(!h.missing)c.node.set(752,uint64_t{1});
}
void skip(Obj node,bool flag){clip(node).skip=flag;}
void position(Obj node,float x,float y){assert(node&&x==0&&y==0);}
void scale(Obj node,float x,float y){
    assert(y==(h.next==2?.5f:1.f)&&(x==y||x==-y));
    clip(node).mirror=x<0;
}
void setup(Obj node){
    auto &l=clip(node);
    assert(!l.skip&&!l.path.empty());
    l.node.set(752,uint64_t{0});
    l.node.set(840,&l.entry);
    l.node.set(848,uint64_t{1});
    l.entry.set(16,&l.player);
    l.player.set(0,&l.handle);
    if(!h.broken)l.node.set(824,&l.sprite);
}
void removeListener(Obj dispatcher,Obj node,bool recursive){
    assert(dispatcher==&h.dispatcher&&!recursive);
    clip(node).listener=false;
}
void mode(Obj handle,int type){
    auto &l=clip(handle);
    assert(handle==&l.handle&&type==4);
    l.manual=true;
}
void rate(Obj handle,uint64_t n,uint64_t d){
    auto &l=clip(handle);
    assert(handle==&l.handle&&n==1&&d==30&&l.manual);
    l.rate=static_cast<int>(d);
}
void setCallback(Obj node,const End &fn){clip(node).done=fn;}
void retain(Obj node){++clip(node).retains;}
Obj release(Obj node){
    auto &l=clip(node);
    assert(!ptr(node,400)&&l.retains==1);
    --l.retains;
    return node;
}
void attach(Obj owner,Obj node,int z){
    assert(owner==&h.view&&z==200);
    clip(node).node.set(400,owner);
}
bool menuEnabled(Obj menu){assert(menu==&h.menu);return h.enabled;}
void enable(Obj menu,bool flag){assert(menu==&h.menu);h.enabled=flag;}
void schedule(Obj scheduler,const Tick &tick,Obj node,float interval,bool paused,const std::string &name){
    assert(scheduler==&h.scheduler&&interval==0&&!paused&&name=="mg63.movie");
    clip(node).tick=tick;
}
void play(Obj node){
    auto &l=clip(node);
    assert(!l.listener&&l.manual&&l.rate==30&&l.tick&&l.done&&!h.enabled);
    assert(ptr(node,400)==&h.view&&l.retains==1);
    ++l.playCount;
    l.node.set(728,1);
}
void pause(Obj player,bool flag){clip(player).paused=flag;}
int getStatus(Obj player){return clip(player).phase;}
bool isLoopPoint(Obj layer){return field<uint8_t>(&clip(layer).prompt,505)!=0;}
void loop(Obj player,bool flag){assert(!flag);++clip(player).loops;}
void hide(Obj layer){clip(layer).prompt.set(505,uint8_t{0});}
void advance(Obj handle){
    auto &l=clip(handle);
    assert(handle==&l.handle&&l.phase==5&&!l.paused);
    ++l.ticks;
}
void stop(Obj player){++clip(player).stopped;}
void nativeStop(Obj node){
    auto &l=clip(node);
    assert(l.stopped==1&&field<uint64_t>(node,848)==1);
    ++l.nativeStops;
    l.node.set(848,uint64_t{0});
}
void detach(Obj node){clip(node).node.set(400,Obj{});}
struct Engine {
    Obj director()const{return h.live?&h.director:nullptr;}
    Obj playSceneType()const{return &h.playType;}
    template<class F>F fn(unsigned offset)const {
#define CALL(address,func) case address: return reinterpret_cast<F>(reinterpret_cast<uintptr_t>(&func))
        switch(offset){
            CALL(0x8f494,create);CALL(0x8ffcc,addFile);
            CALL(0x901b4,skip);CALL(0x9608dc,position);CALL(0x9607f0,scale);
            CALL(0x8fc7c,setup);CALL(0x9e9f68,removeListener);CALL(0x3ac4ec,mode);
            CALL(0x3ac5f8,rate);CALL(0x900a0,setCallback);CALL(0x9fa1a8,retain);
            CALL(0x96195c,attach);CALL(0x9a1758,menuEnabled);CALL(0x9a1760,enable);
            CALL(0x93f59c,schedule);CALL(0x8fae4,play);CALL(0x269e78,pause);
            CALL(0x269b8c,getStatus);CALL(0x8f8a4,isLoopPoint);
            CALL(0x269e94,loop);CALL(0x901c8,hide);
            CALL(0x3ac620,advance);CALL(0x269b34,stop);CALL(0x8f9ec,nativeStop);
            CALL(0x9619b4,detach);CALL(0x9fa234,release);
        }
#undef CALL
        std::abort();
    }
};
void ready(Layer &l){l.node.set(728,2);l.phase=5;}
void completed(Layer &l){
    // The native callback runs only after the CRI list entry is gone.
    l.node.set(848,uint64_t{0});
    l.node.set(840,reinterpret_cast<Obj>(uintptr_t{1}));
    l.node.set(728,0);
    l.done();
}
}

int main(){
    Engine game;
    Movies<Engine> pool;
    auto start=[&](const char *name,bool mirror=false){return pool.play(game,&h.frame,name,mirror);};
    assert(!start("")&&!pool.active()&&!h.next);
    assert(start("movie_130300_m_r.usm"));
    auto &a=h.layers[0];
    assert(!h.enabled&&!a.mirror&&a.path=="movie_130300_m_r.usm");
    a.tick(.5f);assert(!a.ticks); // no catch-up for decoder preparation
    ready(a);
    a.prompt.set(505,uint8_t{1});
    a.tick(1.f/60);a.tick(1.f/60);
    assert(a.loops==1&&a.ticks==1&&!field<uint8_t>(&a.prompt,505));
    h.scene.set(153,uint8_t{1});a.tick(.1f);assert(a.paused&&a.ticks==1);
    h.scene.set(153,uint8_t{0});a.tick(2.f/30);assert(!a.paused&&a.ticks==3);
    a.tick(3.f/30);a.tick(50);a.tick(-1);assert(a.ticks==6);
    assert(start("movie_130300_m_r_1.usm",true));
    auto &b=h.layers[1];
    assert(!start("unexpected")&&b.mirror&&b.path=="movie_130300_m_r_1.usm");
    completed(a);
    assert(!a.retains&&!a.nativeStops&&!h.enabled&&pool.active());
    ready(b);b.tick(1.f/30);assert(b.ticks==1);
    pool.clear(game);pool.clear(game);
    assert(!b.retains&&b.nativeStops==1&&h.enabled&&!pool.active());
    h.enabled=false; // already disabled in playback
    assert(start("movie_130200_d_r.usm"));
    auto &c=h.layers[2];
    a.tick(1);a.done();b.done();assert(pool.active()&&!h.enabled);
    ready(c);c.tick(1.f/30);completed(c);assert(!h.enabled&&!pool.active());
    assert(pool.stats.playing==3&&pool.stats.ended==2&&pool.stats.interrupted==1&&!pool.stats.errors);
    h.enabled=true;h.missing=true;
    assert(!start("missing")&&h.enabled&&!pool.active());
    h.missing=false;h.broken=true;
    assert(!start("broken")&&h.enabled&&!pool.active());
    h.broken=false;
    assert(start("bad-stream"));
    auto &bad=h.layers[h.next-1];bad.phase=7;bad.tick(1.f/30);
    assert(bad.nativeStops==1&&h.enabled&&!pool.active());
    assert(pool.stats.errors==1);
    assert(start("end-with-cue"));
    auto &cue=h.layers[h.next-1];
    ready(cue);cue.prompt.set(505,uint8_t{1});cue.tick(1.f/30);
    cue.phase=6;cue.node.set(728,0);cue.tick(1.f/30);cue.done();
    assert(!pool.active()&&h.enabled&&cue.nativeStops==1&&pool.stats.ended==3&&pool.stats.errors==1);
    assert(start("old-scene"));
    auto &old=h.layers[h.next-1];
    h.director.set(32,Obj{});
    old.tick(.1f);
    assert(!pool.active()&&!h.enabled&&old.nativeStops==1&&!old.retains);
    assert(!start("stale"));
    h.director.set(32,&h.view);
    h.enabled=true;
    assert(start("old-battle"));
    auto &other=h.layers[h.next-1];
    // nextScene keeps the view. Reading +40 on a base scene would overrun it.
    Obj nextScene[4]{&h.menu};
    h.director.set(8,nextScene);
    other.tick(.1f);
    assert(!pool.active()&&!h.enabled&&other.nativeStops==1&&!other.retains);
    assert(!start("not-a-battle"));
    h.director.set(8,&h.scene);
    h.enabled=true;
    assert(start("retiring"));
    h.live=false;
    pool.clear(game);
    assert(!pool.active()&&!h.enabled&&!start("no-director"));
    assert(pool.stats.interrupted==4&&pool.stats.playing==4&&pool.stats.ended==3&&pool.stats.errors==1);
    std::puts("V63 CN battle movies: native queue, scale, clock, pause, cue, overlap, replay, failures and cleanup passed");
}
