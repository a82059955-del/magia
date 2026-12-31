#pragma once
#include <cstdint>
#include <cstddef>
#include <cstring>

// CN 2.2.1 (92) only. The Battle Clear entrance waits in onSleep, then
// the game's own completion callback starts a skippable three-second hold.
// Use the same tap as onWait. Never call closeGame or deliver a result here.
namespace mgwin61 {
using Obj=void*;
using Step=bool(*)(Obj);
using Image=const uint8_t*;
template<class T> static T field(const void* o,size_t offset){
    T value;std::memcpy(&value,static_cast<Image>(o)+offset,sizeof value);return value;
}
static Obj ptr(Obj o,size_t offset){return field<Obj>(o,offset);}
struct Native {
    Image image;
    bool tap(Obj s)const{
        auto director=ptr(s,32);
        return director&&field<uint8_t>(director,88); // QbDirector::getIsTap
    }
    template<class F> F fn(size_t offset)const{
        return reinterpret_cast<F>(reinterpret_cast<uintptr_t>(image)+offset);
    }
    void enableTouch(Obj view)const{
        // Auto battles may not have visited the manual input panel.
        if(ptr(view,824)&&!field<uint8_t>(view,1029))
            fn<void(*)(Obj,bool)>(0x5f78c)(view,true);
    }
    void cancelVoice(Obj view)const{
        // Unschedule only this QbView's onPlayWinVoice(float) selector.
        // CN92 represents a non-virtual member selector with two words.
        if(auto scheduler=ptr(view,480))
            fn<void(*)(Obj,Image,uintptr_t,Obj)>(0x93eb88)(scheduler,image+0x62f94,0,view);
        fn<void(*)()>(0x15d028)();
    }
    void finishEntrance(Obj anim,Obj armature)const{
        // Enqueue MovementEventType::COMPLETE as updateHandler does. This
        // leaves the transition to stay, detachment and fade with the game.
        fn<void(*)(Obj,Obj,int,const void*)>(0x9a82d4)(
            anim,armature,1,static_cast<Image>(anim)+120);
    }
};
struct Win {
    bool active=false,requested=false;
    template<class API> bool entrance(Obj s,Step original,API& api){
        const bool ret=original(s);
        auto view=ptr(s,40);
        active=view&&field<int>(s,112)==1;
        requested=false;
        if(active)api.enableTouch(view);
        return ret;
    }
    template<class API> void request(Obj s,API& api){
        // Look up the live armature only on the first tap. Do not retain
        // scene, node or callback pointers beyond this invocation.
        requested=true;
        auto view=ptr(s,40);
        auto layer=view?ptr(view,776):nullptr; // getLayerUiHigh()
        if(!layer)return;
        const auto first=field<uintptr_t>(layer,376),last=field<uintptr_t>(layer,384);
        if(!first||last<first||last-first>1024*sizeof(Obj)||(last-first)%sizeof(Obj))return;
        for(auto address=first;address<last;address+=sizeof(Obj)){
            Obj arm=ptr(reinterpret_cast<Obj>(address),0);
            if(!arm||ptr(arm,0)!=api.image+0xfc81e8)continue;
            auto anim=ptr(arm,816);
            if(!anim||ptr(anim,0)!=api.image+0xfd5140||ptr(anim,112)!=arm)continue;
            auto callback=ptr(anim,400);
            if(!callback||ptr(callback,0)!=api.image+0xfa3e70||
               ptr(callback,8)!=s||ptr(callback,16)!=anim)continue;
            api.finishEntrance(anim,arm);
            return;
        }
        // Unknown animation: keep the tap for the natural end of the cut-in.
    }
    template<class API> bool sleep(Obj s,Step original,API& api){
        if(active&&!requested&&api.tap(s))request(s,api);
        return original(s);
    }
    template<class API> bool wait(Obj s,Step original,API& api){
        if(!active)return original(s);
        if(field<int>(s,116)!=29){*this={};return original(s);}
        if(requested||api.tap(s)){
            if(auto view=ptr(s,40))api.cancelVoice(view);
            // Only expire the post-win timer. onWait still advances to
            // onWinWaitStay, including its prologue-specific fade.
            const float expired=0;
            std::memcpy(static_cast<uint8_t*>(s)+128,&expired,sizeof expired);
            *this={};
        }
        const bool ret=original(s);
        if(field<int>(s,112)!=2)*this={};
        return ret;
    }
};
static Win win;
static Native engine{};
static bool enter(Obj s){return win.entrance(s,engine.fn<Step>(0x28132c),engine);}
static bool sleeping(Obj s){return win.sleep(s,engine.fn<Step>(0x27ec58),engine);}
static bool waiting(Obj s){return win.wait(s,engine.fn<Step>(0x27ec60),engine);}
struct Binding {size_t index,offset;Step handler;};
static constexpr Binding bindings[]={{1,0x27ec58,sleeping},{2,0x27ec60,waiting},{28,0x28132c,enter}};
static uint8_t* slot(Image image,size_t index){
    return const_cast<uint8_t*>(image)+0x1166de8+16*index;
}
static bool configure(Image image){
    if(engine.image){
        for(auto& b:bindings){
            auto p=slot(engine.image,b.index);
            if(field<Step>(p,0)!=b.handler)continue;
            auto original=engine.fn<Step>(b.offset);
            std::memcpy(p,&original,sizeof original);
        }
    }
    win={};engine={};
    if(!image)return true;
    static constexpr uint8_t uuid[]={0x57,0xbf,0x2f,0x10,0x9d,0x72,0x3b,0xf1,
        0x84,0xc0,0xff,0x87,0x75,0xdf,0x45,0x1d};
    if(std::memcmp(image+0xc50,uuid,sizeof uuid))return false;
    for(auto& b:bindings){
        auto p=slot(image,b.index);
        if(field<Image>(p,0)!=image+b.offset||field<uintptr_t>(p,8)!=0)return false;
    }
    engine.image=image;
    for(auto& b:bindings)std::memcpy(slot(image,b.index),&b.handler,sizeof b.handler);
    return true;
}
} // namespace mgwin61
