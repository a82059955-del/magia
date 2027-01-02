// SPDX-License-Identifier: GPL-3.0-only
#include "../original/cn-offline/MagiaAudio64.hpp"
#include <cassert>
#include <string>
#include <thread>
#include <vector>
using namespace mg64::audio;
static std::vector<std::string> lines;
static void logLine(const char *event,bool ok,const char *text){
    lines.emplace_back(std::string(event)+(ok?" ok ":" fail ")+text);
}
static void expect(std::initializer_list<std::string_view> fields,unsigned expected=1){
    unsigned n=0;
    for(const auto& line:lines)
        n+=std::all_of(fields.begin(),fields.end(),[&](auto field){return line.find(field)!=line.npos;});
    if(n!=expected){for(auto& line:lines)std::puts(line.c_str());}
    assert(n==expected);
}
static Event make(unsigned kind,uint64_t ms,unsigned id=0,const char *file="",int used=16,
                  uintptr_t player=10,uintptr_t thread=20){
    Event e;
    e.kind=kind;e.ms=ms;e.id=id;e.label(file);e.player=player;e.thread=thread;
    e.counts={used,16,16-used};
    return e;
}
static void pressure(){
    Tracker a(logLine);
    a.accept(make(Music,1,0,"/private/path/bgm_01",0));
    a.accept(make(Returned,2,0));
    a.accept(make(Phase,4,1));
    a.accept(make(Phase,5,2));
    a.accept(make(Voice,6,0,"voice"));
    a.accept(make(Returned,7,100));
    a.accept(make(StopId,8,100));
    a.accept(make(Phase,9,3));
    a.accept(make(Phase,10,0));
    a.accept(make(Phase,1000,1));
    a.accept(make(Phase,1050,2));
    auto tick=make(Frame,1060);
    tick.scene={2,3,1,9};
    a.accept(tick);
    a.accept(make(Cast,1061,2,"mini_123_d_r"));
    for(unsigned i=0;i<14;i++){
        a.accept(make(Effect,1062+i,0,"blast"));
        a.accept(make(Returned,1062+i,i+1));
    }
    for(unsigned t:{1080,1090}){
        a.accept(make(Effect,t,0,"blast"));
        a.accept(make(Check,t,0));a.accept(make(Refresh,t+1,0));
        a.accept(make(Denied,t+2));a.accept(make(Returned,t+3,InvalidId));
    }
    a.accept(make(EndCast,1100));
    a.accept(make(Recycle,1120,100));
    a.accept(make(StopPlayer,1200));
    a.accept(make(Phase,1201,3));
    for(unsigned i=0;i<15;i++)a.accept(make(Recycle,1250,i));
    a.accept(make(Phase,1300,0));
    a.accept(make(FollowUp,6300,5));
    expect({"audio_pressure64 fail","at=1082 battle=2","point=denied","wave=2 turn=3 rapid=1 step=9",
            "action=mini_123_d_r","cue=blast","before=0 after=0 requests=15 sameCueLive=14",
            "live50ms=14 tracked=16 carry=2 stopping=1 samePlayer=16 gaps=0"});
    expect({"audio_pressure64 fail","at=1092","requests=16"});
    expect({"point=live "},16);
    expect({"point=live id=0 type=bgm cue=bgm_01","origin=0"});
    expect({"point=free id=100","origin=1","stopMs=1112"});
    expect({"audio_start64 fail","denied=1"},2);
    expect({"audio64 fail","battle=2 point=leave","maxRequests=16 starts=16 played=14 failed=2 refresh=2 denied=2",
            "tracked=15 carry=1 stopping=15"});
    expect({"audio64 fail","point=close5","recycled=16 unmatched=0 tracked=0"});
    expect({"private"},0);
    lines.clear();
}
static void interleave(){
    Tracker a(logLine,true);
    a.accept(make(Phase,1,1));
    a.accept(make(Cue,2,0,"cue bad=\n"));
    a.accept(make(CueNumber,3,42));
    a.accept(make(Cue,4,0,"other",16,10,21));
    a.accept(make(Check,5,0));
    a.accept(make(Refresh,6,1,"",15));
    a.accept(make(Returned,7,10));
    a.accept(make(Recycle,8,12));
    a.accept(make(Returned,9,12));
    a.accept(make(Returned,10,11,"",16,10,21));
    a.accept(make(StopId,11,11));
    a.accept(make(Phase,12,3));
    expect({"audio_pressure64 ok","point=refresh","type=cueId","number=42","before=0 after=1"});
    expect({"audio_start64 ok","cue=cue_bad__","id=12"});
    expect({"point=leave id=12"},0);
    expect({"point=leave id=11 type=cue cue=other","stopMs=1"});
    expect({"point=leave id=10 type=cueId","number=42","stopMs=-1"});
    expect({"audio64 ok","played=3 failed=0 refresh=1 denied=0","tracked=2 carry=0 stopping=1 pending=0"});
    Queue<2> q;
    assert(q.send(make(Cue,13))&&q.send(make(Returned,14,13)));
    assert(!q.send(make(Recycle,15,13)));
    q.drain(a);
    a.accept(make(Phase,16,0));
    expect({"audio_loss64 fail","lost=1"});
    expect({"audio64 fail","point=close","tracked=0 carry=0 stopping=0 pending=0 gaps=1"});
}
static void concurrent(){
    Queue<64> q;
    constexpr unsigned N=10000,K=4;
    std::atomic<unsigned> done{0};
    std::thread threads[K];
    for(unsigned k=0;k<K;++k)threads[k]=std::thread([&q,&done,k]{
        for(unsigned i=0;i<N;++i)q.send(make(Cue,i,k,"test",0,k,i));
        ++done;
    });
    unsigned n=0,last[K]={};
    Event e;
    auto consume=[&](){
        if(!q.next(e))return false;
        assert(e.id<K&&e.player==e.id&&e.ms==e.thread&&e.ms>=last[e.id]&&!std::strcmp(e.name,"test"));
        last[e.id]=unsigned(e.ms)+1;++n;
        return true;
    };
    while(done!=K)consume();
    for(auto& t:threads)t.join();
    while(consume()){}
    assert(n&&n+q.dropped==N*K);
}
template<typename T> static void put(unsigned char *p,size_t offset,T value){
    std::memcpy(p+offset,&value,sizeof value);
}
static void scene(){
    unsigned char scene[120]={},director[32]={},model[616]={};
    int key=727;
    put(scene,112,7);put(scene,32,director+0);put(director,24,model+0);
    assert(context(scene).rapid==-1&&context(nullptr).state==-1);
    put(scene,72,model+0);
    for(int off:{312,328,600})put(model,off+8,&key);
    put(model,312,2^key);put(model,328,3^key);put(model,600,1^key);
    auto s=context(scene);
    assert(s.state==7&&s.wave==2&&s.turn==3&&s.rapid==1);
}
static void orders7118(){
    unsigned char scene[160]={},model[616]={},ui[120]={},camp[240]={},tm[40]={};
    unsigned char donor[24]={},actor[24]={},n1[24]={},n2[24]={},n3[24]={},ticket[96]={};
    put(scene,104,ui+0);put(scene,72,model+0);put(scene,96,tm+0);
    put(model,48,camp+0);put(model,504,camp+0);put(camp,236,2);
    put(camp,40,n1+0);put(n1,16,donor+0);put(n1,8,n2+0);put(n2,16,actor+0);put(n2,8,camp+32);
    put(donor,16,1010);put(actor,16,1001);
    put(tm,32,size_t(1));put(tm,24,n3+0);put(n3,16,ticket+0);put(n3,8,tm+16);
    put(ticket,8,1);put(ticket,72,5);put(ticket,24,actor+0);put(ticket,40,donor+0);
    auto e=make(Frame,10);e.scene={0,2,2,14};
    assert(!captureOrders7118(e,scene));
    put(ui,112,14);
    scene[153]=1;assert(!captureOrders7118(e,scene));
    scene[153]=0;assert(captureOrders7118(e,scene));
    put(ticket,40,actor+0);put(ticket,24,donor+0);put(ticket,72,1);
    Tracker log{logLine,false};log.accept(e);
    assert(captureOrders7118(e,scene));log.accept(e);
    expect({"disc7118 ok","chargeStart=2","type=5 actor=1001 donor=1010"});
    expect({"disc7118 ok","type=1 actor=1010 donor=1001"});
    put(ticket,40,n1+0);
    assert(!captureOrders7118(e,scene));
}
static void tripleCharge(){
    lines.clear();
    unsigned char action[80]={},ticket[96]={},selection[16]={};
    put(selection,0,action+0);put(action,72,ticket+0);
    put(ticket,8,1);put(ticket,72,5);
    Tracker log{logLine,false};
    log.accept(make(Phase,1,1));
    log.accept(make(Phase,2,2));
    auto frame=make(Frame,10);
    frame.scene={2,4,2,14};
    Orders7118 o={3,0,{{5,1010,0,3},{5,1010,0,0},{4,1010,0,4}}};
    std::memcpy(frame.name,&o,sizeof o);
    log.accept(frame);
    log.accept(make(ChargeMotion,11,71));
    expect({"charge_motion"},0);
    o.disc[2].type=5;
    std::memcpy(frame.name,&o,sizeof o);
    log.accept(frame);
    frame.name[0]=0;frame.scene.state=15;
    log.accept(frame);log.accept(frame);
    for(unsigned slot=0;slot<3;++slot){
        put(ticket,88,o.disc[slot].discId);
        for(unsigned point:{71,73,72,74}){
            auto motion=make(ChargeMotion,14,point);
            assert(chargeDisc(point<=72?selection:action,point,motion.discId));
            assert(motion.discId==o.disc[slot].discId);
            log.accept(motion);
        }
    }
    int id;put(ticket,88,-1);assert(chargeDisc(action,74,id)&&id==-1);
    put(ticket,88,0);put(ticket,72,3);assert(!chargeDisc(selection,71,id));
    assert(!chargeDisc(nullptr,71,id)&&!chargeDisc(action,75,id));
    for(unsigned i=0;i<34;i++){
        log.accept(make(Effect,15+i,0,"se_6100"));
        log.accept(make(Returned,15+i,60+i));
        log.accept(make(Recycle,15+i,60+i));
    }
    frame.scene.turn=5;
    log.accept(frame);
    log.accept(make(ChargeMotion,55,74));
    log.accept(make(Voice,56,0,"later"));log.accept(make(Returned,57,200));
    expect({"disc7118","order=3 type=5 actor=1010 donor=0 discId=4"});
    expect({"charge_step","turn=4 step=15"});
    expect({"charge_motion"},12);
    expect({"charge_motion","turn=4 step=15 discId=4 point=done"});
    expect({"audio_start64","se_6100"},32);
    expect({"audio_start64","later"},0);
    lines.clear();
}
int main(){
    orders7118();tripleCharge();
    scene();pressure();interleave();concurrent();
    std::puts("V64 audio: pressure, carry, release, frames, interleaving, queue gaps and concurrency passed");
}
