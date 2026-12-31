// Supply the output of cn_battle_v60.py on stdin. Exercise real bindings,
// event handling, persistence and comparison with host doubles for Qb calls.
#include <cassert>
#include <cstdio>
#include <cstdint>
#include <cstddef>
#define MAGIA_MIRROR_TEST60
static uintptr_t resolve60(size_t);
#include "../original/cn-offline/MagiaMirror60.hpp"
using namespace mgreplay60;

template<class T> static void set(Obj p,size_t k,T v){
    std::memcpy(static_cast<uint8_t*>(p)+k,&v,sizeof v);
}
struct Fixture {
    uint8_t scene[192]{},model[640]{},camp[2][224]{},nodes[3][24]{},unit[3][256]{},
            manager[64]{},ui[144]{},tickets[3][112]{},art[16]{};
    int key=0x5614,submits=0,anim=0,casts=0;
    void number(Obj p,size_t k,int n){
        set(p,k,n^key);set(p,k+8,&key);
    }
    explicit Fixture(bool play){
        set(scene,64,ui);set(scene,72,model);set(scene,96,manager);set(scene,104,ui);
        set(model,48,camp[0]);set(model,56,camp[1]);set(model,504,camp[0]);
        for(auto k:AutoScope::offsets)number(model,k,play?1:0);
        number(model,328,1);
        for(int i=0;i<3;++i){
            auto side=camp[i==2];
            if(i!=1)set(side,40,nodes[i]);
            set(nodes[i],8,i==0?nodes[1]:side+32);
            set(nodes[i],16,unit[i]);
            set(unit[i],20,100001+i);number(unit[i],152,700);number(unit[i],200,100);number(unit[i],232,1);
        }
        set(art,8,101);
    }
    Obj add(int kind,Obj actor,Obj target,Obj donor,int type,Obj owner,int index){
        auto n=field60<size_t>(manager,32);assert(n<3);
        auto t=tickets[n];std::memset(t,0,112);
        set(t,8,kind);set(t,24,actor);set(t,32,target);set(t,40,donor);
        set(t,72,type);set(t,80,owner);set(t,88,index);
        set(manager,32,n+1);return t;
    }
};
static Fixture *f;
static void lockOn(Obj c,Obj u){set(c,200,u);}
static void closeUI(Obj s,bool automatic){
    set(s,104,Obj{});set(f->manager,32,size_t(0));if(automatic)set(s,112,22);
}
static void entriesUI(Obj ui){assert(ui==f->ui&&field60<size_t>(f->manager,32)==3);}
static Obj queued(Obj,int n){return f->tickets[n];}
static Obj attack(Obj,Obj actor,Obj target,Obj donor,int type,Obj owner,int index){
    return f->add(1,actor,target,donor,type,owner,index);
}
static Art magia(Obj){return Art(Art{},f->art);}
static Obj special(Obj,Obj actor,Obj target,Art effect,int index,bool doppel){
    assert(effect.get()==f->art);
    return f->add(2,actor,target,nullptr,doppel?8:7,actor,index);
}
static Art memoria(Obj u,int id){return id==101?magia(u):Art{};}
static void cast(Obj s,Obj u,Obj target,Art effect){
    assert(effect.get()==f->art);
    ++f->casts;set(s,112,15);set(f->add(4,u,target,nullptr,0,nullptr,0),56,effect.get());
}
static bool run(Obj s){
    switch(val(s,112)){
        case 13: assert(!stat(f->model,520));set(s,112,14);set(f->ui,112,7);break;
        case 14:
            switch(val(f->ui,112)){
                case 7:set(f->ui,112,8);break;
                case 8:case 18:set(f->ui,112,11);break;
                case 14:set(s,104,Obj{});set(s,112,17);break;
                case 1:closeUI(s,true);break;
                default:assert(false);
            }
            break;
        case 15: set(f->manager,32,size_t(0));break;
        case 17: set(s,112,18);break;
        case 22: assert(stat(f->model,520)==1&&stat(f->model,536)==2);break;
        case 27:case 31: ++f->anim;break;
        case 30: ++f->submits;break;
    }
    return false;
}
static uintptr_t resolve60(size_t off){
    switch(off){
        case 0x189b4:return uintptr_t(lockOn);
        case 0x2827ec:return uintptr_t(closeUI);
        case 0x2b82cc:return uintptr_t(entriesUI);
        case 0x175814:return uintptr_t(queued);
        case 0x174bd0:return uintptr_t(attack);
        case 0x174c88:return uintptr_t(special);
        case 0x23bd60:case 0xbce10:return uintptr_t(magia);
        case 0x241a34:return uintptr_t(memoria);
        case 0x282868:return uintptr_t(cast);
        default: for(auto b:entries)if(b.offset==off)return uintptr_t(run);
    }
    assert(false);return 0;
}
static void frame(int n){
    auto fn=field60<Mirror::Sequence>(game.image,sequenceTable+16*n);
    assert(fn!=run);set(f->scene,112,n);fn(f->scene);
}
static void battle(bool win,bool mismatch){
    auto s=f->scene;
    auto u=f->unit;
    bool play=game.tape.play;
    frame(13);frame(14);frame(14);
    assert(val(f->ui,112)==11&&stat(f->model,520)==int(play));
    if(!play){
        lockOn(f->camp[0],u[2]);cast(s,u[0],nullptr,magia(u[0]));set(f->ui,112,18);
    }else frame(14);
    assert(val(s,112)==15&&f->casts==1);
    frame(15);
    assert(val(f->ui,112)==18);
    // A draw effect sends the hand through onOpenDiscWait again.
    if(!win)set(f->ui,112,8);
    frame(15);frame(14);
    assert(val(f->ui,112)==11);
    if(!play){
        attack(nullptr,u[0],u[2],u[1],1,u[1],0);
        special(nullptr,u[1],nullptr,magia(u[1]),1,false);
        special(nullptr,u[0],u[2],magia(u[0]),2,true);
        set(f->ui,112,14);
    }
    frame(14);
    assert(val(s,112)==17&&ptr(f->camp[0],200)==u[2]);
    assert(ptr(f->tickets[0],40)==u[1]&&val(f->tickets[2],72)==8);
    for(int i=0;i<3;i++){
        set(s,136,f->tickets[i]);
        f->number(u[2],152,600-i*100+(mismatch?1:0));
        frame(17);
        if(mismatch){assert(game.mode==Mode::Diverged);return;}
    }
    frame(20);
    set(f->model,504,f->camp[1]);frame(24);
    set(f->model,504,f->camp[0]);set(s,104,f->ui);set(f->manager,32,size_t(0));frame(13);frame(14);frame(14);
    if(!play){
        set(f->ui,112,1);f->number(f->model,520,1);f->number(f->model,536,2);
    }
    frame(14);assert(val(s,112)==22);frame(22);
    assert(stat(f->model,536)==(play?1:2));
    f->number(u[win?2:0],152,0);
    frame(win?27:31);
}
int main(){
    std::vector<uint8_t> image(0x11f8400);
    assert(std::fread(image.data(),1,image.size(),stdin)==image.size());
    const auto p=image.data();
    // The file continues with link data here. In memory this is zero-fill.
    std::memset(p+0x11f83a0,0,24);
    for(const auto& b:entries)
        assert(field60<uint64_t>(p,sequenceTable+16*b.n)==0x100000000ull+b.offset);
    auto begin=[p](Packet *packet){
        for(const auto& b:entries)set(p,sequenceTable+b.n*16,p+b.offset);
        assert(mgreplay60::bind(p,packet));
    };
    for(bool win:{false,true}){
        Fixture live(false);f=&live;begin(nullptr);
        battle(win,false);frame(30);
        assert(f->anim==1&&f->submits==1&&game.mode==Mode::Recorded);
        Packet saved{"frozen",game.tape.words,game.draws,game.win};
        const auto zipped=saved.pack();
        unbind();
        for(bool mismatch:{false,false,true}){
            Fixture viewer(true);f=&viewer;
            Packet decoded;assert(decoded.unpack(zipped.data(),zipped.size()));
            begin(&decoded);battle(win,mismatch);frame(30);frame(30);
            assert(game.mode==(mismatch?Mode::Diverged:Mode::Done));
            assert(f->anim==!mismatch&&f->submits==0);
            assert(stat(viewer.model,520)==1&&stat(viewer.model,536)==1);
            unbind();
            for(auto b:entries)assert(field60<Mirror::Sequence>(p,sequenceTable+b.n*16)==run);
        }
    }
    std::puts("V60 host sequence fixture passed: skill, Connect, Magia, Doppel, auto, WIN/LOSE, divergence, no replay submit");
}
