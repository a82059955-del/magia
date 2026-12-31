#pragma once
#include "MagiaReplayTape60.hpp"
#include "MagiaDraws60.hpp"
#include <functional>
#include <memory>
#include <string>

// The sequence table contains ordinary, non-virtual member functions with
// this-adjustment zero. CN92 only. Both recording and playback run inside
// the same QbScenePlayGame update; no unit or ticket survives the frame.
namespace mgreplay60 {
using Obj=void*;
using Art=std::shared_ptr<void>;
template<class T> static T field60(const void *p,size_t k){
    T v;std::memcpy(&v,static_cast<const uint8_t*>(p)+k,sizeof v);return v;
}
static Obj ptr(Obj p,size_t k){return field60<Obj>(p,k);}
static int val(Obj p,size_t k){return field60<int>(p,k);}
static int stat(Obj p,size_t k){
    const auto other=ptr(p,k+8);
    return other?(val(p,k)^val(other,0)):0; // CN92 integer value as used by QbUnit::isDead
}
// CN92 reads Auto while preparing a command and after a skill. The player's
// PvP AI also consults three menu choices synchronously in onAiStart. Their
// normal setters persist to the device, so scope the recorded values to this
// one call. Leave speed, animation options and all owned pointers alone.
struct AutoScope {
    static constexpr size_t offsets[4]={520,536,568,584};
    uint8_t *restore=nullptr;
    int original[4]={};
    AutoScope()=default;
    AutoScope(const AutoScope&)=delete;
    AutoScope& operator=(const AutoScope&)=delete;
    bool prepare(Obj model,int n,Tape& tape){
        Words settings={n};
        for(auto k:offsets){
            if(!ptr(model,k+8))return false;
            settings.push_back(stat(model,k));
        }
        if(!validAutoSettings(settings.data()))return false;
        if(!tape.play)return tape.put(AutoSettings,settings);
        const auto a=tape.inspect(AutoSettings,5);
        if(!a||a[0]!=n||!validAutoSettings(a)||!tape.put(AutoSettings,Words(a,a+5)))return false;
        if(std::equal(settings.begin(),settings.end(),a))return true;
        restore=static_cast<uint8_t*>(model);
        for(size_t i=0;i<4;i++){
            original[i]=val(model,offsets[i]);
            const int adjusted=original[i]^settings[i+1]^a[i+1];
            std::memcpy(restore+offsets[i],&adjusted,sizeof adjusted);
        }
        return true;
    }
    ~AutoScope(){
        if(restore)for(size_t i=0;i<4;i++)
            std::memcpy(restore+offsets[i],original+i,sizeof original[i]);
    }
};
struct Roster {
    Obj camp[2]={},units[2*MaxUnits+1]={};
    bool ready=false;
    explicit Roster(Obj scene){
        auto model=ptr(scene,72);
        if(!model)return;
        for(int side=0;side<2;++side){
            auto c=camp[side]=ptr(model,48+8*side);
            if(!c)return;
            // QbCamp::getUnitById traverses this list including dead members.
            auto end=static_cast<uint8_t*>(c)+32;
            Obj n=ptr(c,40);
            for(int j=1;n!=end;++j){
                if(!n||j>MaxUnits)return;
                auto u=ptr(n,16);
                if(!u)return;
                units[j+side*MaxUnits]=u;
                n=ptr(n,8);
            }
            if(!units[1+side*MaxUnits])return;
        }
        ready=true;
    }
    int id(Obj unit)const{
        if(!unit)return 0;
        for(int i=1;i<=2*MaxUnits;++i)if(unit==units[i])return i;
        return -1;
    }
    Obj find(int k)const{return k>0&&k<=2*MaxUnits?units[k]:nullptr;}
    bool known(int k)const{return !k||find(k);}
    // QbDiscPool::updateStartDisc copies the sorted pool before apply()
    // consumes it, including redraws. Compare its prefix without touching
    // either vector or retaining a pointer across frames.
    bool hand(Obj c,Words& dst)const{
        Obj pool=ptr(c,208),first=nullptr;
        size_t count=0;
        if(pool&&field60<uint8_t>(pool,16)){
            first=ptr(pool,24);
            auto begin=reinterpret_cast<uintptr_t>(first),end=field60<uintptr_t>(pool,32);
            if(end<begin||(!begin&&end)||(end-begin)%sizeof(Obj))return false;
            count=(end-begin)/sizeof(Obj);
        }
        for(size_t i=0;i<HandSize;++i){
            if(i>=count){dst.insert(dst.end(),{0,0});continue;}
            auto disc=ptr(first,i*sizeof(Obj));
            if(!disc)return false;
            const auto owner=id(ptr(disc,16));
            if(owner<=0)return false;
            dst.insert(dst.end(),{val(disc,8),owner});
        }
        return true;
    }
    bool checkpoint(Obj scene,Words& dst,Step step,bool detailed)const{
        auto m=ptr(scene,72);
        dst.push_back(stat(m,328));
        const int side=ptr(m,504)==camp[0]?0:1;
        dst.push_back(side+1);
        if(detailed){
            dst.insert(dst.end(),{val(camp[0],236),val(camp[1],236),mgdraws60::consumed()});
            if(handStep(step)&&!hand(camp[side],dst))return false;
        }
        for(int i=1;i<=2*MaxUnits;++i)if(auto u=units[i]){
            dst.insert(dst.end(),{i,val(u,20),stat(u,152),stat(u,200),stat(u,232)});
        }
        return true;
    }
};
enum class Mode { Idle, Recording, Recorded, Playing, Ending, Done, Cancelled, Diverged, Unavailable };
// cn_battle_v62.py reads this slot on the main thread in the four native
// menu guards. Its strings have static lifetime, even during scene teardown.
static constexpr size_t promptSlot62=0x11f83b8;
static constexpr const char *livePrompt62="确定要放弃本次镜界战斗吗？";
static bool startReplayWindow62(Obj scene);
static void setPrompt62(const uint8_t *image,const char *text){
    std::memcpy(const_cast<uint8_t*>(image)+promptSlot62,&text,sizeof text);
}
struct Mirror {
    const uint8_t *image=nullptr;
    Mode mode=Mode::Idle;
    Tape tape;
    Bytes draws;
    bool win=false;
    unsigned frames=0,uiWait=0;
    uint64_t windowToken62=0;
    bool dialogOpen62=false;
    bool replay()const{return tape.play;}
    template<class F> F fn(size_t address)const{
#if defined(MAGIA_MIRROR_TEST60) && !defined(__APPLE__)
        return reinterpret_cast<F>(resolve60(address));
#else
        return reinterpret_cast<F>(reinterpret_cast<uintptr_t>(image+address));
#endif
    }
    void fail(){
        mode=replay()?Mode::Diverged:Mode::Unavailable;
        mgdraws60::reset();
    }
    static void describe(Words& fields,const Roster& r,Obj t){
        fields.insert(fields.end(),{val(t,8),r.id(ptr(t,24)),r.id(ptr(t,32)),r.id(ptr(t,40)),
                                    val(t,72),r.id(ptr(t,80)),val(t,88)});
    }
    int lock(const Roster& r)const{return r.id(ptr(r.camp[0],200));}
    bool setLock(const Roster& r,int key)const{
        if(key&&(!enemy(key)||!r.find(key)))return false;
        // Match QbUiControl::playLockOn. Skills can use the actor's
        // target before consulting the camp. Do not clear implicit targets
        // on frames where there was never a manual lock.
        if(key){
            fn<void(*)(Obj,Obj)>(0x189b4)(r.camp[0],r.find(key));
            fn<void(*)(Obj,Obj)>(0xa9b70)(r.camp[0],r.find(key));
        }else if(ptr(r.camp[0],200)){
            fn<void(*)(Obj)>(0xa9b18)(r.camp[0]);
        }
        return true;
    }
    Obj queued(Obj tm,int i)const{return fn<Obj(*)(Obj,int)>(0x175814)(tm,i);}
    bool recordOrders(Obj scene,const Roster& r){
        auto tm=ptr(scene,96);
        auto count=field60<size_t>(tm,32);
        if(count<1||count>3)return false;
        Words orders={int(count),lock(r)};
        for(int i=0;i<int(count);++i){
            Obj t=queued(tm,i);if(!t)return false;
            describe(orders,r,t);
            if(!validOrder(orders.data()+orders.size()-Fields))return false;
        }
        return tape.put(Orders,orders);
    }
    bool skill(Obj scene,const Roster& r,Obj ticket){
        // The queue carries the actual confirmed art, including when two
        // characters own the same memoria. Auto skills are checked, not cast twice.
        auto art=ptr(ticket,56);
        if(!art||val(ticket,8)!=4)return false;
        const bool manual=ptr(scene,104)!=nullptr;
        Words w={manual,r.id(ptr(ticket,24)),r.id(ptr(ticket,32)),val(art,8),lock(r)};
        if(manual&&(!player(w[1])||w[2]!=0||w[3]<=0))return false;
        return tape.put(SkillAction,w);
    }
    static void uiSequence(Obj ui,int state){
        std::memcpy(static_cast<uint8_t*>(ui)+112,&state,sizeof state);
    }
    bool playCommand(Obj s,const Roster& r){
        auto ui=ptr(s,104),manager=ptr(s,64);
        if(!ui||!manager||val(ui,112)!=11||val(ui,64)||ptr(ptr(s,72),504)!=r.camp[0])return false;
        if(tape.peek()==SwitchAuto){
            if(tape.detailed){
                auto a=tape.inspect(SwitchAuto,2);
                if(!a||!setLock(r,a[1])||!tape.put(SwitchAuto,{1,a[1]}))return false;
            }else if(!tape.put(SwitchAuto,{1}))return false;
            static_cast<uint8_t*>(s)[155]=1;
            fn<void(*)(Obj,bool)>(0x2827ec)(s,true);
            return !ptr(s,104)&&val(s,112)==22;
        }
        if(auto k=tape.inspect(SkillAction,5)){
            auto unit=r.find(k[1]);
            if(k[0]!=1||!player(k[1])||!unit||k[2]||k[3]<=0||!setLock(r,k[4]))return false;
            auto art=fn<Art(*)(Obj,int)>(0x241a34)(unit,k[3]);
            if(!art||val(art.get(),8)!=k[3])return false;
            // playSkillAction pushes the attack queue, runs the entire skill
            // scene, then restores that queue. Step 15 checks the actual skill.
            fn<void(*)(Obj,Obj,Obj,Art)>(0x282868)(s,unit,nullptr,art);
            if(val(s,112)!=15||ptr(s,104)!=ui)return false;
            // As in entryArtUnit. Draw effects can replace this with state
            // 8 when they reopen the hand during the skill animation.
            uiSequence(ui,18);
            return true;
        }
        const int32_t *a=nullptr;
        for(int n=1;n<=3;++n)if((a=tape.inspect(Orders,2+n*Fields)))break;
        if(!a||a[0]<1||a[0]>3||!tape.inspect(Orders,2+a[0]*Fields)||!setLock(r,a[1]))return false;
        auto tm=ptr(s,96);
        if(field60<size_t>(tm,32))return false;
        for(int i=0;i<a[0];++i){
            auto k=a+2+i*Fields;
            if(!validOrder(k)||!r.known(k[1])||!r.known(k[2])||!r.known(k[3])||!r.known(k[5]))return false;
            Obj actor=r.find(k[1]),target=r.find(k[2]),ticket=nullptr;
            if(k[0]==1){
                ticket=fn<Obj(*)(Obj,Obj,Obj,Obj,int,Obj,int)>(0x174bd0)(
                    tm,actor,target,r.find(k[3]),k[4],r.find(k[5]),k[6]);
            }else{
                const bool doppel=k[4]==8;
                auto art=fn<Art(*)(Obj)>(doppel?0x23bd60:0xbce10)(actor);
                if(!art)return false;
                ticket=fn<Obj(*)(Obj,Obj,Obj,Art,int,bool)>(0x174c88)(tm,actor,target,art,k[6],doppel);
            }
            if(!ticket)return false;
        }
        if(!recordOrders(s,r))return false;
        // Rebuild the visible attack queue. The next onCommand invocation
        // closes the hand, restores formation and starts manual resolution.
        fn<void(*)(Obj)>(0x2b82cc)(manager);
        uiSequence(ui,14);
        return true;
    }
    bool check(Obj s,const Roster& r,Step step,Obj ticket=nullptr){
        Words state;
        if(ticket)describe(state,r,ticket);
        if(!r.checkpoint(s,state,step,tape.detailed))return false;
        if(step==Prep)state.push_back(val(s,112));
        return tape.put(step,state);
    }
    bool before(Obj s,int n,const Roster& r){
        if(!r.ready||!mgdraws60::valid()||!ptr(s,96))return false;
        switch(n){
            case 14:{
                if(tape.play)return playCommand(s,r);
                auto ui=ptr(s,104);
                // Only onCloseDisc commits the final order. Hovering and
                // undoing a selection never writes an attack into the tape.
                return ui&&(val(ui,112)!=14||recordOrders(s,r));
            }
            case 15:{
                auto tm=ptr(s,96);
                if(!field60<size_t>(tm,32))return check(s,r,AfterSkill);
                auto t=queued(tm,0);return t&&skill(s,r,t);
            }
            case 20:return check(s,r,TurnEnd);
            case 24:return check(s,r,AI);
            case 27:case 31:{
                const bool victory=n==27;
                if(!check(s,r,victory?Victory:Defeat)||!tape.complete(victory))return false;
                if(tape.play){
                    if(victory!=win||!mgdraws60::finishPlay())return false;
                    mode=Mode::Ending;
                }else{
                    win=victory;draws=mgdraws60::finishRecord();
                    mode=draws.empty()?Mode::Unavailable:Mode::Recorded;
                }
                return true;
            }
            default:return true;
        }
    }
    using Sequence=bool(*)(Obj);
    void blockField62(Obj scene){
        // QbView owns the field listener at +824. Cocos menus register
        // their own listeners and remain operable while the field is idle.
        auto view=ptr(scene,40);
        if(view&&field60<uint8_t>(view,1029))
            fn<void(*)(Obj,bool)>(0x5f78c)(view,false);
    }
    void spectatorControls62(Obj scene){
        // Android's createQuestReplay keeps player controls inactive.
        // setEnabledButtons also resets CN92's extra MENU state at +1028.
        blockField62(scene);
        fn<void(*)(Obj,bool,bool)>(0x61ba8)(ptr(scene,40),false,false);
    }
    bool tick(Obj s,int n,Sequence run){
        ++frames;
        if(mode==Mode::Done||mode==Mode::Cancelled||mode==Mode::Diverged||dialogOpen62)return true;
        if(n==6||n==9){
            const bool ret=run(s);
            if(mode==Mode::Playing){
                // onBoot creates the controls. onStoryWait may enable them
                // again when handing control back to the battle.
                if(!ptr(s,40)||(n==6&&!windowToken62&&!startReplayWindow62(s))){
                    fail();return true;
                }
                if(n==6||val(s,112)!=9)spectatorControls62(s);
            }
            return ret;
        }
        // The live retirement window calls playGiveUp(), which constructs a
        // fresh scene and fades it (3 -> 30). Use the director's native flag,
        // never an incomplete tape or a pause, to identify a confirmed exit.
        if(n==30&&ptr(s,32)&&field60<uint8_t>(ptr(s,32),45)){
            mgdraws60::reset();
            mode=replay()?Mode::Cancelled:Mode::Unavailable;
            if(replay())return true; // Web bridge owns the single 272
            return run(s);           // normal CN retirement and settlement
        }
        // Let the stock victory/defeat animations finish. Never call
        // QbDirector::closeGame (which would submit a result) for a replay.
        if(n==30&&replay()){
            mode=mode==Mode::Ending?Mode::Done:Mode::Diverged;
            return true;
        }
        if(mode!=Mode::Recording&&mode!=Mode::Playing)return run(s);
        if(n==14){
            auto ui=ptr(s,104);
            if(tape.play){
                // Let CN92 initialize its own disc and face managers. A draw
                // skill later calls reOpen(), which requires setup(camp).
                // 3-6 play the skill preview, 7-8 deal, 2 waits, 18 returns
                // from a skill. Never dispatch the interactive onPlay loop.
                const int state=ui?val(ui,112):0;
                if((state>=2&&state<=8)||state==18){
                    if(++uiWait>1800||!mgdraws60::valid()){
                        fail();return true;
                    }
                    const bool ret=run(s);
                    if(val(s,112)!=14||ptr(s,104)!=ui||!mgdraws60::valid()){
                        fail();return true;
                    }
                    // onOpenDiscWait re-enables touch, including redeals.
                    // Restore spectator input before the next event dispatch.
                    blockField62(s);
                    return ret;
                }
                uiWait=0;
            }else if(ui&&val(ui,112)!=14){
                // Ordinary UI frames are not part of the record.
                const bool ret=run(s);
                if(val(s,112)==22){
                    const Roster current(s);
                    if(!current.ready||!tape.put(SwitchAuto,tape.detailed?Words{1,lock(current)}:Words{1}))fail();
                }
                return ret;
            }
        }
        const Roster r(s);
        if(!before(s,n,r)){
            fail();return tape.play?true:run(s);
        }
        if(tape.play&&n==14){
            if(val(s,112)!=14)return false; // skill or switch to Auto
            const bool ret=run(s); // onCloseDisc -> commonPlayStart(true)
            if(val(s,112)==14||ptr(s,104)){fail();return true;}
            return ret;
        }
        AutoScope settings;
        if(n==13||n==22||(n==15&&!field60<size_t>(ptr(s,96),32))){
            auto model=ptr(s,72);
            if(ptr(model,504)==r.camp[0]&&!settings.prepare(model,n,tape)){
                fail();return tape.play?true:run(s);
            }
        }
        const bool ret=run(s);
        if(n==13&&!check(s,r,Prep))fail();
        if(n==17&&val(s,112)==18&&ptr(s,136)&&!check(s,r,Action,ptr(s,136)))fail();
        return ret;
    }
};
static Mirror game;
#include "MagiaReplayDialog62.hpp"
#include "MagiaReplayWindow62.hpp"
struct Binding {unsigned n,offset;Mirror::Sequence run;};
template<unsigned N,unsigned Original> static bool step(Obj s){
    return game.tick(s,N,game.fn<Mirror::Sequence>(Original));
}
static constexpr Binding entries[]={
    {6,0x27ee6c,step<6,0x27ee6c>}, {9,0x27f340,step<9,0x27f340>},
    {13,0x2800b4,step<13,0x2800b4>}, {14,0x2801e4,step<14,0x2801e4>},
    {15,0x2802bc,step<15,0x2802bc>}, {17,0x2804e4,step<17,0x2804e4>},
    {20,0x280864,step<20,0x280864>}, {22,0x280be0,step<22,0x280be0>},
    {24,0x281070,step<24,0x281070>},
    {27,0x2812cc,step<27,0x2812cc>}, {30,0x2820d0,step<30,0x2820d0>},
    {31,0x2820ec,step<31,0x2820ec>}
};
static constexpr size_t sequenceTable=0x1166de8;
static void unbind(){
    if(game.image)setPrompt62(game.image,nullptr);
    if(game.image)for(const auto& b:entries){
        auto p=const_cast<uint8_t*>(game.image)+sequenceTable+16*b.n;
        if(field60<Mirror::Sequence>(p,0)==b.run){
            const auto original=game.fn<Mirror::Sequence>(b.offset);
            std::memcpy(p,&original,sizeof original);
        }
    }
    mgdraws60::reset();
    game=Mirror{};
}
static bool bind(const uint8_t* image,Packet *replay){
    unbind();
    if(!image||!mgdraws60::install(image))return false;
    // Refuse a mixed V60/V61 executable before touching the extra data slot.
    if(field60<uint32_t>(image,0x4060)!=0x90008fb0||
       field60<uint32_t>(image,0x4064)!=0xf941de10||
       field60<uintptr_t>(image,promptSlot62)!=0)return false;
    for(const auto& b:entries){
        auto p=image+sequenceTable+16*b.n;
        if(field60<const uint8_t*>(p,0)!=image+b.offset||field60<uintptr_t>(p,8)!=0)return false;
    }
    if(replay){
        if(!mgdraws60::beginPlay(replay->draws))return false;
        game.tape.words=std::move(replay->words);
        game.tape.play=true;game.tape.detailed=replay->detailed;game.win=replay->won;
        game.mode=Mode::Playing;
    }else{
        if(!mgdraws60::beginRecord())return false;
        game.tape.detailed=true;game.mode=Mode::Recording;
    }
    game.image=image;
    if(!replay)setPrompt62(image,livePrompt62);
    for(const auto& b:entries){
        auto p=const_cast<uint8_t*>(image)+sequenceTable+16*b.n;
        std::memcpy(p,&b.run,sizeof b.run);
    }
    return true;
}
}
