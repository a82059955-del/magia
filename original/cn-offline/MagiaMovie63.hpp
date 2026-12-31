// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <cstdint>
#include <cstring>
#include <functional>
#include <string>

// Battle-local movie events, CN iOS build 92. The game thread owns this
// state. Use the game's CRI layer and its native player, callback and sprite.
// Each event supplies exactly one validated file, including continuation
// segments. No movie scene transition, independent wall clock or battle wait.
namespace mg63::movie {
using Obj = void*;
using End = std::function<void()>;
using Tick = std::function<void(float)>;
#ifdef __APPLE__
static_assert(sizeof(End)==32 && sizeof(Tick)==32 && sizeof(std::string)==24,
              "CN92 requires the original libc++ function and string ABI");
#endif

template<class T> inline T field(Obj obj,unsigned offset){
    T value{};
    if(obj)std::memcpy(&value,static_cast<const uint8_t*>(obj)+offset,sizeof(value));
    return value;
}
inline Obj ptr(Obj obj,unsigned offset){return field<Obj>(obj,offset);}

struct Native {
    uintptr_t base;
    template<class F> F fn(unsigned offset)const{return reinterpret_cast<F>(base+offset);}
    // Never recreate QbDirector from a late callback during teardown.
    Obj director()const{return ptr(reinterpret_cast<Obj>(base+0x11f97d0),0);}
    Obj playSceneType()const{return reinterpret_cast<Obj>(base+0xfa3e00);}
};

template<class Engine> struct Movies {
    // Android QbFieldManager provides two overlapping slots. In CN, allocate
    // just the layers requested by a cast. Never reuse a stopped CRI queue.
    struct Clip {
        Obj layer=nullptr;
        uint64_t token=0;
        double fraction=0;
        bool paused=false,started=false;
    };
    Clip slots[2]{};
    Obj view=nullptr,rapid=nullptr;
    uint64_t serial=0;
    // A queued file is not evidence that the asynchronous decoder started.
    // Reset these counters per battle, but never recycle a callback token.
    struct Stats { unsigned playing=0,ended=0,errors=0,interrupted=0; } stats;
    enum class EndReason { Interrupted, Ended, Error };

    static Obj scene(Engine game,Obj owner){
        auto director=game.director();
        if(!owner||ptr(director,32)!=owner)return nullptr;
        auto s=ptr(director,8);
        // nextScene can reuse the view for a shorter QbScene. Check the
        // QbScenePlayGame vptr before reading either +40 or its pause flag.
        return ptr(s,0)==game.playSceneType()&&ptr(s,40)==owner?s:nullptr;
    }
    static Obj player(Obj layer){
        // CN stop() pops and deletes the front entry. Its old current pointer
        // at +856 may still be non-null afterwards. Only trust the live list.
        if(field<uint64_t>(layer,848)!=1)return nullptr;
        return ptr(ptr(layer,840),16);
    }
    Clip* find(uint64_t token){
        for(auto &clip:slots)if(clip.layer&&clip.token==token)return &clip;
        return nullptr;
    }
    bool active()const{return slots[0].layer||slots[1].layer;}
    void finish(Engine game,uint64_t token,EndReason reason=EndReason::Interrupted){
        auto clip=find(token);
        if(!clip)return;
        if(reason==EndReason::Ended)++stats.ended;
        else if(reason==EndReason::Error)++stats.errors;
        else ++stats.interrupted;
        auto layer=clip->layer;
        *clip={}; // ignore reentrant and late callbacks, including a reused address
        if(!active()){
            // Never re-enable spectator controls or touch a retired view.
            if(rapid&&scene(game,view)&&ptr(layer,400)==view&&ptr(view,984)==rapid)
                game.template fn<void(*)(Obj,bool)>(0x9a1760)(rapid,true);
            rapid=view=nullptr;
        }
        if(auto p=player(layer)){
            // Forced scene teardown, decode failure or movement cancellation.
            // A natural completion has already popped the player in update().
            game.template fn<void(*)(Obj)>(0x269b34)(p);
            game.template fn<void(*)(Obj)>(0x8f9ec)(layer);
        }
        game.template fn<void(*)(Obj)>(0x9619b4)(layer); // cleanup also cancels the clock
        // Balance our retain after all callbacks on this stack have returned.
        game.template fn<Obj(*)(Obj)>(0x9fa234)(layer);
    }
    void clear(Engine game){
        for(auto &clip:slots)if(clip.layer)finish(game,clip.token);
    }
    void tick(Engine game,uint64_t token,float delta){
        auto clip=find(token);
        if(!clip)return;
        auto layer=clip->layer;
        auto s=scene(game,view);
        auto p=player(layer);
        if(!s||ptr(layer,400)!=view)return finish(game,token);
        if(!p||!ptr(p,0))return finish(game,token,EndReason::Error);
        const bool pause=field<uint8_t>(s,153)!=0; // QbScenePlayGame::pause/resume
        if(pause!=clip->paused){
            game.template fn<void(*)(Obj,bool)>(0x269e78)(p,pause);
            clip->paused=pause;
        }
        if(pause)return;
        const int status=game.template fn<int(*)(Obj)>(0x269b8c)(p);
        const int state=field<int>(layer,728);
        // A story clip containing a touch cue can end without invoking the
        // native callback. Its CRI status is already PLAYEND at that point.
        if(state==0&&status==6&&clip->started)return finish(game,token,EndReason::Ended);
        if(status>=7||state==0||(status==6&&state==1))return finish(game,token,EndReason::Error);
        if(status!=5||state!=2)return;
        if(!clip->started){
            // Story movies can loop at a touch cue. Battle cues must neither
            // wait for taps nor cover the HUD with the story touch prompt.
            if(game.template fn<bool(*)(Obj)>(0x8f8a4)(layer)){ // isLoopPoint
                game.template fn<void(*)(Obj,bool)>(0x269e94)(p,false);
                game.template fn<void(*)(Obj)>(0x901c8)(layer);
            }
            clip->started=true;
            ++stats.playing;
        }
        // CN's Cocos scheduler already multiplies delta by the actual battle
        // speed. Accumulate 30 Hz CRI ticks on both 30 and 60 Hz devices.
        // Ignore invalid deltas and suspension gaps instead of seeking ahead.
        if(!(delta>0&&delta<=1))return;
        clip->fraction+=static_cast<double>(delta)*30;
        const unsigned steps=static_cast<unsigned>(clip->fraction);
        clip->fraction-=steps;
        for(unsigned i=0;i<steps;i++)
            game.template fn<void(*)(Obj)>(0x3ac620)(ptr(p,0));
    }
    bool play(Engine game,Obj frame,const std::string& path,bool mirror){
        Obj owner=ptr(frame,160);
        if(!owner||path.empty()||!scene(game,owner))return false;
        if(view&&owner!=view)clear(game);
        auto &slot=slots[slots[0].layer?1:0];
        if(slot.layer)return false;
        auto layer=game.template fn<Obj(*)()>(0x8f494)(); // CriMovieLayer::create
        if(!layer)return false;
        auto scheduler=ptr(layer,480),dispatcher=ptr(layer,496);
        if(!scheduler||!dispatcher)return false;
        game.template fn<void(*)(Obj,const std::string&)>(0x8ffcc)(layer,path);
        if(field<uint64_t>(layer,752)!=1)return false; // native addFilePath rejected it
        game.template fn<void(*)(Obj,bool)>(0x901b4)(layer,false);
        // Android uses the Y component of RelativeUIUtility::getScreenRatio,
        // with one sign change for the left-side fallback to a right movie.
        float ratio=field<float>(layer,868)/576.f;
        if(!(ratio>0))return false;
        if(ratio>1)ratio=1;
        game.template fn<void(*)(Obj,float,float)>(0x9608dc)(layer,0,0);
        game.template fn<void(*)(Obj,float,float)>(0x9607f0)(layer,mirror?-ratio:ratio,ratio);
        // Split CN start() into its own setup()/play() so the player can
        // select manual time before the first call to criManaPlayer_Prepare.
        game.template fn<void(*)(Obj)>(0x8fc7c)(layer);
        game.template fn<void(*)(Obj,Obj,bool)>(0x9e9f68)(dispatcher,layer,false);
        auto handle=ptr(player(layer),0);
        if(!ptr(layer,824)||!handle)return false;
        game.template fn<void(*)(Obj,int)>(0x3ac4ec)(handle,4);
        game.template fn<void(*)(Obj,uint64_t,uint64_t)>(0x3ac5f8)(handle,1,30);
        uint64_t token=++serial;
        End done=[this,game,token]{finish(game,token,EndReason::Ended);};
        Tick update=[this,game,token](float dt){tick(game,token,dt);};
        game.template fn<void(*)(Obj,const End&)>(0x900a0)(layer,done);
        game.template fn<void(*)(Obj)>(0x9fa1a8)(layer); // keep valid across an external detach
        game.template fn<void(*)(Obj,Obj,int)>(0x96195c)(owner,layer,200);
        if(!active()){
            view=owner;
            auto menu=ptr(view,984);
            if(menu&&game.template fn<bool(*)(Obj)>(0x9a1758)(menu)){
                rapid=menu;
                game.template fn<void(*)(Obj,bool)>(0x9a1760)(menu,false);
            }
        }
        slot={layer,token};
        game.template fn<void(*)(Obj,const Tick&,Obj,float,bool,const std::string&)>(0x93f59c)
            (scheduler,update,layer,0.f,false,"mg63.movie");
        game.template fn<void(*)(Obj)>(0x8fae4)(layer);
        return true;
    }
};

inline Movies<Native> movies;
inline bool play(uintptr_t base,Obj frame,const std::string& path,bool mirror){
    return base&&movies.play({base},frame,path,mirror);
}
inline void clear(uintptr_t base){if(base)movies.clear({base});}
} // namespace mg63::movie
