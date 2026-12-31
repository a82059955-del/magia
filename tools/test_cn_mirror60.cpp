// Supply the output of cn_battle_v62.py on stdin. Exercise real bindings,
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
    uint8_t scene[192]{},model[640]{},camp[2][256]{},nodes[3][24]{},unit[3][256]{},
            manager[64]{},ui[144]{},tickets[3][112]{},art[16]{};
    uint8_t director[128]{},view[1040]{},cocos[352]{},gesture[552]{},banner[16]{};
    bool open=false,loaded=false,playing=false;
    uint8_t pool[80]{},discs[5][32]{};
    Obj hand[5]{},targets[2]{};
    uint8_t caption[2]{},layers[2]{},bone{};
    int texts=0,parents=0,slots=0;
    bool missingFont=false;
    ReplayLongTap62 hold;
    std::function<void(Obj)> ok,cancel;
    int key=0x5614,submits=0,anim=0,casts=0,inputBlocked=0,dialogs=0,fieldBlocked=0;
    void number(Obj p,size_t k,int n){
        set(p,k,n^key);set(p,k+8,&key);
    }
    explicit Fixture(bool play){
        set(scene,32,director);set(scene,40,view);set(director,8,scene);set(director,32,view);
        set(cocos,344,view);
        view[1028]=view[1029]=1;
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
        set(camp[0],208,pool);pool[16]=1;set(pool,24,hand);set(pool,32,hand+5);
        for(int i=0;i<5;++i){
            hand[i]=discs[i];set(discs[i],8,i+1);set(discs[i],16,unit[1-i%2]);
        }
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
static void disableField(Obj view,bool enabled){
    assert(view==f->view&&!enabled);
    f->view[1029]=0;
    ++f->fieldBlocked;
}
static void disableControls(Obj view,bool menu,bool autoSpeed){
    assert(view==f->view&&!menu&&!autoSpeed);
    f->view[1028]=0;++f->inputBlocked;
}
static void showDialog(const char* title,const char* body,const char* yes,
                       const std::function<void(Obj)>& ok,const char* no,
                       const std::function<void(Obj)>& cancel,bool flag){
    assert(!flag&&!f->open&&f->scene[153]);
    assert(std::string(title)=="结束回放"&&std::string(body)=="确定要结束本次回放吗？");
    assert(std::string(yes)=="确定"&&std::string(no)=="取消");
    ++f->dialogs;f->open=true;f->ok=ok;f->cancel=cancel;
}
static void answer(bool yes){
    assert(f->open);f->open=false;
    auto cb=yes?f->ok:f->cancel;
    cb(nullptr);
}
static void hold(){
    assert(f->hold);f->hold({432,123});
}
static void cancelAndResume(){
    auto pos=game.tape.cursor;
    auto dialogs=f->dialogs;
    hold();hold();
    assert(f->dialogs==dialogs+1&&f->open&&game.dialogOpen62&&f->scene[153]);
    auto duplicate=f->ok;
    answer(false);
    duplicate(nullptr);
    assert(!game.dialogOpen62&&!f->scene[153]&&!f->view[1028]&&!f->view[1029]);
    assert(game.mode==Mode::Playing&&game.tape.cursor==pos&&mgdraws60::valid());
}
static void lockOn(Obj c,Obj u){set(c,200,u);}
static void applyLock(Obj c,Obj u){
    assert(ptr(c,200)==u);
    for(auto &target:f->targets)target=u;
}
static void clearLock(Obj c){lockOn(c,nullptr);applyLock(c,nullptr);}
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
        case 9: f->view[1028]=1;set(s,112,11);break;
        case 13: assert(!stat(f->model,520));set(s,112,14);set(f->ui,112,7);break;
        case 14:
            switch(val(f->ui,112)){
                case 7:set(f->ui,112,8);break;
                case 8:f->view[1029]=1;set(f->ui,112,11);break;
                case 18:set(f->ui,112,11);break;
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
        case 0x5f78c:return uintptr_t(disableField);
        case 0x61ba8:return uintptr_t(disableControls);
        case 0x252308:return uintptr_t(+[]()->Obj{return f->director;});
        case 0x27ec2c:return uintptr_t(+[](Obj scene){assert(scene==f->scene);f->scene[153]=1;});
        case 0x27ec44:return uintptr_t(+[](Obj scene){
            assert(scene==f->scene&&f->scene[153]);f->scene[153]=0;f->view[1028]=1;
        });
        case 0x9513d4:return uintptr_t(+[]()->Obj{return f->cocos;});
        case 0x16fec8:return uintptr_t(+[](){return f->open;});
        case 0x170154:return uintptr_t(showDialog);
        case 0x55c8:return uintptr_t(+[](Obj view)->Obj{assert(view==f->view);return f->cocos;});
        case 0x5fea0:return uintptr_t(+[](Obj view,int cat,std::string& path){
            assert(view==f->view&&cat==0&&path=="package/quest/ui_replaybattle/ui_replaybattle.ExportJson");
            f->loaded=true;
        });
        case 0x943b1c:return uintptr_t(+[]()->Obj{return f->cocos;});
        case 0x9443f8:return uintptr_t(+[](Obj m,const std::string& name)->Obj{
            assert(m==f->cocos&&name=="ui_replaybattle"&&f->loaded);return f->banner;
        });
        case 0x94af08:return uintptr_t(+[](const std::string& name)->Obj{
            assert(name=="ui_replaybattle");return f->banner;
        });
        case 0x94bf10:return uintptr_t(+[](Obj b,const std::string& key)->Obj{
            assert(b==f->banner&&key=="replaytxt");return &f->bone;
        });
        case 0x986de8:return uintptr_t(+[](const std::string& title,const std::string& font,float pt,
                                            const ReplayVec62& size,int h,int v)->Obj{
            assert(font=="fonts/TTZhiHeiGB3-W4.ttf"&&title=="回放中　长按结束");
            assert(pt==24&&size.x==300&&size.y==42&&h==1&&v==1&&f->texts<2);
            if(f->missingFont&&f->texts==1)return nullptr;
            return &f->caption[f->texts++];
        });
        case 0x95fdf4:return uintptr_t(+[]()->Obj{
            assert(f->parents<2);return &f->layers[f->parents++];
        });
        case 0x960a6c:return uintptr_t(+[](Obj label,const ReplayVec62& anchor){
            assert(label==&f->caption[f->texts-1]&&anchor.x==.5f&&anchor.y==.5f);
        });
        case 0x9632f0:return uintptr_t(+[](Obj parent,bool enabled){
            assert(enabled&&parent==&f->layers[f->parents-1]);
        });
        case 0x96196c:return uintptr_t(+[](Obj parent,Obj child){
            assert(parent==&f->layers[f->parents-1]&&child==&f->caption[f->parents-1]);
        });
        case 0x9ac4b8:return uintptr_t(+[](Obj bone,Obj parent,int slot){
            assert(f->parents==2&&slot==f->slots&&parent==&f->layers[slot]&&bone==&f->bone);
            ++f->slots;
        });
        case 0x9534a0:return uintptr_t(+[](Obj d)->ReplayVec62{assert(d==f->cocos);return {1024,576};});
        case 0x9608dc:return uintptr_t(+[](Obj b,float x,float y){assert(b==f->banner&&x==512&&y==288);});
        case 0xc03f4:return uintptr_t(+[](){return 0.8f;});
        case 0x9607a4:return uintptr_t(+[](Obj b,float scale){assert(b==f->banner&&scale==0.8f);});
        case 0x960a34:return uintptr_t(+[](Obj b,bool visible){assert(b==f->banner&&visible);});
        case 0x96195c:return uintptr_t(+[](Obj v,Obj b,int z){assert(v==f->view&&b==f->banner&&z==9000000);});
        case 0xc132c:return uintptr_t(+[](Obj b,const char* a,bool loop,ReplayMove62 m,ReplayFrame62 t){
            assert(b==f->banner&&std::string(a)=="action"&&!loop&&!m&&!t);
            f->playing=true;
        });
        case 0xe0684:return uintptr_t(+[]()->Obj{return f->gesture;});
        case 0xe0750:return uintptr_t(+[](Obj g,const float& seconds){
            assert(g==f->gesture&&seconds==0.25f);
        });
        case 0x630f4:return uintptr_t(+[](ReplayLongTap62* callback,Obj channel){
            assert(channel==f->gesture+416);f->hold.swap(*callback);
        });
        case 0x9eae8c:return uintptr_t(+[](Obj d,Obj g,Obj view){
            assert(d==f->cocos&&g==f->gesture&&view==f->view&&f->hold&&f->playing);
        });
        case 0x189b4:return uintptr_t(lockOn);
        case 0xa9b70:return uintptr_t(applyLock);
        case 0xa9b18:return uintptr_t(clearLock);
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
    // Draw from the same native decision site in both directions. A
    // delayed decision must fail at Prep, not just at the final result.
    if(play)assert(mgdraws60::take(0,3)==2);
    else assert(mgdraws60::append(0,3,2));
    assert(mgdraws60::consumed()==1);
    frame(13);frame(14);frame(14);
    assert(f->view[1028]==!play&&f->view[1029]==!play&&f->fieldBlocked==(play?2:0));
    assert(val(f->ui,112)==11&&stat(f->model,520)==int(play));
    if(play)cancelAndResume();
    if(!play){
        lockOn(f->camp[0],u[2]);applyLock(f->camp[0],u[2]);cast(s,u[0],nullptr,magia(u[0]));set(f->ui,112,18);
    }else frame(14);
    assert(val(s,112)==15&&f->casts==1);
    assert(f->targets[0]==u[2]&&f->targets[1]==u[2]);
    frame(15);
    assert(val(f->ui,112)==18);
    // A draw effect sends the hand through onOpenDiscWait again.
    if(!win)set(f->ui,112,8);
    frame(15);frame(14);
    assert(f->view[1028]==!play&&f->view[1029]==!play);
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
    if(win&&game.tape.detailed)clearLock(f->camp[0]);
    if(!play){
        if(game.tape.detailed){
            if(win){lockOn(f->camp[0],u[2]);applyLock(f->camp[0],u[2]);}
            else clearLock(f->camp[0]);
        }
        set(f->ui,112,1);f->number(f->model,520,1);f->number(f->model,536,2);
    }
    frame(14);assert(val(s,112)==22);
    if(game.tape.detailed){
        auto expected=win?u[2]:nullptr;
        assert(ptr(f->camp[0],200)==expected&&f->targets[0]==expected&&f->targets[1]==expected);
    }
    frame(22);
    assert(stat(f->model,536)==(play?1:2));
    f->number(u[win?2:0],152,0);
    frame(win?27:31);
}
int main(){
    std::vector<uint8_t> image(0x11f8400);
    assert(std::fread(image.data(),1,image.size(),stdin)==image.size());
    const auto p=image.data();
    // The file continues with link data here. In memory this is zero-fill.
    std::memset(p+0x11f83a0,0,32);
    for(const auto& b:entries)
        assert(field60<uint64_t>(p,sequenceTable+16*b.n)==0x100000000ull+b.offset);
    auto begin=[p](Packet *packet){
        assert(!ptr(p,promptSlot62));
        for(const auto& b:entries)set(p,sequenceTable+b.n*16,p+b.offset);
        assert(mgreplay60::bind(p,packet));
        assert(field60<const char*>(p,promptSlot62)==(packet?nullptr:livePrompt62));
        frame(6);frame(9);
        assert(f->slots==(packet&&!f->missingFont?2:0));
        assert(f->inputBlocked==(packet?2:0)&&bool(f->hold)==!!packet&&f->playing==!!packet);
        assert(f->view[1028]==!packet&&f->view[1029]==!packet);
    };
    for(bool detailed:{false,true})for(bool win:{false,true}){
        Fixture live(false);f=&live;begin(nullptr);
        assert(game.tape.detailed);
        game.tape.detailed=detailed; // exercise v1 compatibility
        battle(win,false);frame(30);
        assert(f->anim==1&&f->submits==1&&game.mode==Mode::Recorded);
        Packet saved{"frozen",game.tape.words,game.draws,game.win,game.tape.detailed};
        const auto zipped=saved.pack();
        unbind();
        if(detailed)for(int field=0;field<5;++field){
            Fixture bad(true);f=&bad;
            Packet decoded;assert(decoded.unpack(zipped.data(),zipped.size())&&decoded.detailed);
            begin(&decoded);
            if(field==0)set(f->discs[4],8,1); // unplayed disc
            if(field==1)set(f->discs[4],16,f->unit[0]);
            if(field==2||field==3)set(f->camp[field-2],236,2);
            if(field!=4)assert(mgdraws60::take(0,3)==2);
            frame(13);frame(30);
            assert(game.mode==Mode::Diverged&&!f->submits&&!mgdraws60::valid());
            unbind();
        }
        ReplayLongTap62 prior;
        std::function<void(Obj)> late;
        for(bool replay:{false,true}){
            Fixture aborting(replay);f=&aborting;
            Packet decoded;assert(decoded.unpack(zipped.data(),zipped.size()));
            begin(replay?&decoded:nullptr);
            if(replay)assert(mgdraws60::take(0,3)==2);
            frame(13);
            assert(game.mode==(replay?Mode::Playing:Mode::Recording));
            if(replay){
                // A different owner already has a modal. Leave it in place.
                f->open=true;hold();assert(f->open&&!f->dialogs&&!f->scene[153]);f->open=false;
                cancelAndResume();
                prior=f->hold;hold();answer(true);hold();
                assert(f->scene[153]&&game.mode==Mode::Cancelled&&!mgdraws60::valid());
                assert(!f->open&&!f->director[45]&&!f->submits);
                frame(30);assert(!f->submits);
                unbind();
                continue;
            }
            // QbWindowRetire::onAbort makes a new scene with the same
            // director. It arrives in onClose with no command controller.
            uint8_t exitScene[192]{};
            set(exitScene,32,f->director);set(exitScene,112,30);
            set(f->director,45,uint8_t(1));
            auto close=field60<Mirror::Sequence>(p,sequenceTable+16*30);
            close(exitScene);
            assert(game.mode==Mode::Unavailable);
            assert(f->submits==1&&!mgdraws60::valid());
            unbind();
        }
        {
            Fixture interrupted(true);f=&interrupted;f->missingFont=true;
            Packet decoded;assert(decoded.unpack(zipped.data(),zipped.size()));
            begin(&decoded);hold();late=f->ok;unbind();
        }
        for(bool mismatch:{false,false,true}){
            Fixture viewer(true);f=&viewer;
            Packet decoded;assert(decoded.unpack(zipped.data(),zipped.size()));
            begin(&decoded);prior({0,0});assert(!f->open);
            hold();late(nullptr);assert(game.mode==Mode::Playing&&f->open);
            answer(false);battle(win,mismatch);frame(30);frame(30);hold();
            assert(!f->open);
            assert(game.mode==(mismatch?Mode::Diverged:Mode::Done));
            assert(f->anim==!mismatch&&f->submits==0);
            assert(stat(viewer.model,520)==1&&stat(viewer.model,536)==1);
            unbind();
            for(auto b:entries)assert(field60<Mirror::Sequence>(p,sequenceTable+b.n*16)==run);
        }
    }
    assert(!ptr(p,promptSlot62));
    std::puts("V66 Mirrors passed: V1/V2, lock propagation, disc/charge/draw drift, native menu, retirement, replay cancellation, skill, Connect, Magia, Doppel, auto, WIN/LOSE, divergence, no replay submit");
}
