#pragma once

// Included inside mgreplay60. Mirror Android 1.8.9 QbView::createQuestReplay
// with CN92's Cocos objects. The view owns both the armature and the
// scene-graph listener. Never dereference a scene retained by an old callback.
struct ReplayVec62 {
    float x,y;
    ReplayVec62(float a,float b):x(a),y(b){}
    // CN92 Vec2 and Size have nontrivial copy constructors (AAPCS64
    // indirect result for Director::getVisibleSize, indirect Vec2 argument).
    ReplayVec62(const ReplayVec62& v):x(v.x),y(v.y){}
};
using ReplayLongTap62=std::function<void(ReplayVec62)>;
using ReplayMove62=std::function<void(Obj,int,const std::string&)>;
using ReplayFrame62=std::function<void(Obj,const std::string&,int,int)>;
#if defined(__APPLE__)
static_assert(sizeof(ReplayLongTap62)==32 && sizeof(std::string)==24,
              "CN92 requires the original libc++ function and string ABI");
#endif

static bool replayScene62(uint64_t token,Obj scene){
    if(!token||game.windowToken62!=token||game.mode!=Mode::Playing)return false;
    auto director=game.fn<Obj(*)()>(0x252308)();
    return director&&ptr(director,8)==scene&&ptr(scene,40)&&ptr(scene,40)==ptr(director,32);
}
static void longTap62(uint64_t token,Obj scene){
    if(!replayScene62(token,scene)||game.dialogOpen62||field60<uint8_t>(scene,153))return;
    game.dialogOpen62=true;
    game.fn<void(*)(Obj)>(0x27ec2c)(scene); // QbScenePlayGame::pause
    auto finish=[token,scene](bool confirmed){
        if(!replayScene62(token,scene)||!game.dialogOpen62)return;
        game.dialogOpen62=false;
        if(confirmed){
            // CN92 closeGame would upload a real battle. Keep the sequence
            // paused and let the web bridge consume cancel and issue 272 once.
            mgdraws60::reset();
            game.mode=Mode::Cancelled;
            return;
        }
        game.fn<void(*)(Obj)>(0x27ec44)(scene); // resume restores MENU as well
        game.spectatorControls62(scene);
    };
    if(!showDialog62(ptr(scene,40),finish))finish(false);
}

#include "MagiaReplayLabel62.hpp"

static bool replayBanner62(Obj view){
    // Load in the same category as QbView::preload so CacheManager releases
    // these frames with the quest. Asset absence must not reach Armature::init.
    std::string path="package/quest/ui_replaybattle/ui_replaybattle.ExportJson";
    const std::string name="ui_replaybattle";
    game.fn<void(*)(Obj,int,std::string&)>(0x5fea0)(view,0,path);
    auto manager=game.fn<Obj(*)()>(0x943b1c)();
    if(!manager||!game.fn<Obj(*)(Obj,const std::string&)>(0x9443f8)(manager,name))return false;
    auto banner=game.fn<Obj(*)(const std::string&)>(0x94af08)(name);
    auto director=game.fn<Obj(*)()>(0x9513d4)();
    if(!banner||!director)return false;
    localizeReplay62(banner);
    auto size=game.fn<ReplayVec62(*)(Obj)>(0x9534a0)(director);
    // Android anchors to the middle of its 576-point battle area.
    game.fn<void(*)(Obj,float,float)>(0x9608dc)(banner,size.x*.5f,288.f);
    game.fn<void(*)(Obj,float)>(0x9607a4)(banner,game.fn<float(*)()>(0xc03f4)());
    game.fn<void(*)(Obj,bool)>(0x960a34)(banner,true);
    game.fn<void(*)(Obj,Obj,int)>(0x96195c)(view,banner,9000000);
    game.fn<void(*)(Obj,const char*,bool,ReplayMove62,ReplayFrame62)>(0xc132c)
        (banner,"action",false,{},{});
    return true;
}

static bool startReplayWindow62(Obj scene){
    auto view=ptr(scene,40);
    auto dispatcher=game.fn<Obj(*)(Obj)>(0x55c8)(view);
    if(!dispatcher||!replayBanner62(view))return false;
    auto gesture=game.fn<Obj(*)()>(0xe0684)(); // EventListenerGesture::create
    if(!gesture)return false;
    const auto seconds=field60<float>(game.image,0xcef4c8); // QbDef::LONG_TAP_TIME
    game.fn<void(*)(Obj,const float&)>(0xe0750)(gesture,seconds);
    static uint64_t serial=0;
    const uint64_t token=++serial;
    game.windowToken62=token;
    ReplayLongTap62 callback=[token,scene](ReplayVec62){longTap62(token,scene);};
    // The long tap channel is at +416 in CN92 (+576 on Android). Let the
    // game's libc++ swap handle inline versus heap-backed callables.
    game.fn<void(*)(ReplayLongTap62*,Obj)>(0x630f4)
        (&callback,static_cast<uint8_t*>(gesture)+416);
    game.fn<void(*)(Obj,Obj,Obj)>(0x9eae8c)(dispatcher,gesture,view);
    return true;
}
