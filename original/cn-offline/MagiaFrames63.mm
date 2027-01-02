// SPDX-License-Identifier: GPL-3.0-only
#import <UIKit/UIKit.h>
#import <mach-o/dyld.h>
#include "MagiaFrames63.hpp"
#include "MagiaTiming65.hpp"
#include "MagiaStats66.hpp"
#include "MagiaDiagonal66.hpp"
#include "MagiaLines66.hpp"
#include "MagiaMotion67.hpp"
#include "MagiaIcons67.hpp"
#include "MagiaVisibility63.hpp"
#include "MagiaMovie63.hpp"

extern "C" void magiaStage(NSString *,NSString *,BOOL,NSString *);
extern "C" bool magiaBattlePath63(const char *,char *,size_t);

extern "C" uint64_t magiaElapsed64(void);
extern "C" void magiaAudioCast64(unsigned,const std::string *);
extern "C" void magiaChargeMotion(unsigned,void *);

namespace mg63::frames {
static Session state;
static Bindings binding;
static mg65::Heals heals;
static mg65::Camera camera,ordinary;
static unsigned battleNumber=0,castNumber=0;
struct Battle66 {
    unsigned filtered=0,diagonal=0,prepared=0,chosen=0,labels=0,missing=0;
    bool count(bool handled,unsigned& total){
        if(handled)++total;
        return handled;
    }
};
static Battle66 battle66;

static void reportCamera(mg65::Camera& trace,unsigned number) {
    if(trace.deferred||trace.samples){
        NSMutableString *detail=[NSMutableString stringWithFormat:
            @"battle=%u cast=%u deferred=%u samples=%u",battleNumber,number,trace.deferred,trace.samples];
        for(unsigned i=0;i<trace.samples;++i){
            const auto& p=trace.positions[i];
            [detail appendFormat:@" p%u=%.2f,%.2f",i+1,p.x,p.y];
        }
        magiaStage(@"battle",@"camera65",YES,detail);
    }
    trace={};
}

static void reportHeals() {
    const auto& p=heals.peak;
    magiaStage(@"audio",@"heal65",heals.groups<=heals.results,[NSString stringWithFormat:
        @"battle=%u hp=%u mp=%u results=%u upper=%u otherUpper=%u requested=%u emitted=%u merged=%u peakAt=%llu maxGroup=%u targets=%u paired=%u peakHp=%u peakMp=%u",
        battleNumber,heals.hp,heals.mp,heals.results,heals.upper,heals.otherUpper,heals.results+heals.upper,
        heals.groups,heals.results+heals.upper-heals.groups,(unsigned long long)p.at,
        p.results,p.targets,p.paired,p.hp,p.mp]);
    heals={};
}

struct Engine {
    Address base;
    bool hit(Obj frame,bool backslash)const { return mg63::attack(base,frame,backslash); }
    bool visible(Obj frame,bool show)const { return mg63::showPlayer(base,frame,show); }
    bool background(Obj frame)const { return mg63::changeBg(base,frame); }
    int mini(Obj unit,bool magia)const {
        auto getter=get<int(*)(Obj)>(get<Obj>(unit,0),magia?48:56);
        return getter(unit);
    }
    bool right(Obj unit)const {
        return get<bool(*)(Obj)>(get<Obj>(unit,0),288)(unit);
    }
    std::string resolve(const std::string& name)const {
        char path[1024];
        if(!magiaBattlePath63(name.c_str(),path,sizeof path))return {};
        return path;
    }
    bool play(Obj frame,const std::string& path,bool mirror)const {
        return mg63::movie::play(base,frame,path,mirror);
    }
    void clear()const { mg63::movie::clear(base); }
    void report(const Clip& clip,bool found,bool ok)const {
        magiaStage(@"battle",@"battle_movie63",ok,[NSString stringWithFormat:
            @"mini=%d form=%c side=%c part=%u found=%d mirror=%d started=%d",
            clip.id,clip.magia?'m':'d',clip.right?'r':'l',clip.part,found,clip.mirror,ok]);
    }
};

static bool dispatch(Obj object,unsigned point) {
    if(!binding.base)return false;
    if(point==92||point==93){
        const char *phase=point==92?"start":(object?"number_bone":"no_number_bone");
        magiaStage(@"battle",@"charge_combo",YES,[NSString stringWithFormat:
            @"battle=%u clip=sp_charge_combo phase=%s",battleNumber,phase]);
        return false;
    }
    if(point>=71&&point<=74)magiaChargeMotion(point,object);
    if(point>=71&&point<=76)
        return mg67::motion(binding.base,object,point,[](unsigned phase,int axis,const char *name,bool found){
            magiaStage(@"battle",@"motion67",found,[NSString stringWithFormat:
                @"battle=%u phase=%u axis=%d clip=%s attackS=%u attackB=%u failed=%u",
                battleNumber,phase,axis,name,state.seen[Slash],state.seen[Backslash],state.failed]);
        });
    if(point==mg66::DiscLabel||point==mg67::ChainLabel||point==mg67::StatusLabel){
        const auto result=mg67::icon(binding.base,object,point);
        if(result==mg66::LabelResult::Missing&&++battle66.missing==1)
            magiaStage(@"battle",@"icon67",NO,[NSString stringWithFormat:
                @"battle=%u point=%u",battleNumber,point]);
        return battle66.count(result==mg66::LabelResult::Replaced,battle66.labels);
    }
    if(point==mg66::Stats)return battle66.count(mg66::stats(binding.base,object),battle66.filtered);
    if(point==mg66::Diagonal){
        if(!object)return false;
        mg66::diagonal66::Frame frame;
        std::memcpy(&frame,object,sizeof frame);
        if(frame.caller!=binding.base+0x2bc71c)return false;
        const auto dir=mg67::inspectDirection(binding.base,frame.ticket);
        const bool handled=mg66::diagonal66::select(frame,mg66::diagonal66::Native{binding.base});
        if(dir.resolved()||mg67::diagonalCharacter(dir.owner))
            magiaStage(@"battle",@"direction67",handled==bool(dir.resolved()),[NSString stringWithFormat:
                @"battle=%u owner=%d receiver=%d axis=%d diagonal=%d selected=%d",
                battleNumber,dir.owner,dir.receiver,dir.axis,dir.resolved(),handled]);
        return battle66.count(handled,battle66.diagonal);
    }
    if(point==mg66::PrepareLines)return battle66.count(
        mg66::prepareLines(binding.base,object,mg66::diagonalOwner),battle66.prepared);
    if(point==mg66::PickLine)return battle66.count(mg66::pickLine(object,
        reinterpret_cast<void(*)(Obj,Obj)>(binding.base+0xf9580)),battle66.chosen);
    if(point==mg65::CameraQueue){
        // Ordinary attacks can move the same named bone on the zoom tick.
        if(!mg65::hasZoom(object))return false;
        ++(state.owner?camera:ordinary).deferred;
        return true;
    }
    if(point==mg65::Anchor){
        (state.owner?camera:ordinary).sample(object);
        return false;
    }
    if(point>=mg65::Upper&&point<=mg65::OtherUpper)
        return heals.observe(object,point,point==mg65::First?magiaElapsed64():0);
    Engine api{binding.base};
    bool end=point==3&&state.owner&&state.owner==reinterpret_cast<Address>(object);
    const bool handled=state.invoke(object,point,api);
    if(handled&&(point==1||point==2)){
        reportCamera(camera,castNumber);
        ++castNumber;
        const auto *file=reinterpret_cast<const std::string *>(state.frameId+24);
        magiaAudioCast64(state.magia?1:2,file);
    }else if(end){
        magiaAudioCast64(0,nullptr);
        reportCamera(camera,castNumber);
    }
    return handled;
}

static void unit(Obj frame) { mg63::playUnit(binding.base,frame); }
static void field(Obj frame) { mg63::playField(binding.base,frame); }

static void close() {
    if(!binding.base)return;
    Engine api{binding.base};
    binding.unbind(dispatch,unit,field);
    state.finish(api);
    reportHeals();
    magiaStage(@"battle",@"battle66",YES,[NSString stringWithFormat:
        @"battle=%u statChecks=%u diagonal=%u aiLines=%u aiChosen=%u labels=%u labelMissing=%u",
        battleNumber,battle66.filtered,battle66.diagonal,battle66.prepared,battle66.chosen,
        battle66.labels,battle66.missing]);
    battle66={};
    reportCamera(camera,castNumber);
    reportCamera(ordinary,0);
    castNumber=0;
    auto *seen=state.seen;
    auto& stats=movie::movies.stats;
    magiaStage(@"battle",@"frame_events63",!state.failed&&!stats.errors,[NSString stringWithFormat:
        @"attackS=%u attackB=%u playMovie=%u changeBg=%u hidePlayer=%u showPlayer=%u started=%u mirrored=%u failed=%u playing=%u ended=%u decoderErrors=%u interrupted=%u",
        seen[Slash],seen[Backslash],seen[PlayMovie],seen[ChangeBg],seen[Hide],seen[Show],
        state.started,state.mirrored,state.failed,stats.playing,stats.ended,stats.errors,stats.interrupted]);
    stats={};
    state={};
}

static void session(int phase) {
    // Gameplay and read-only replay use the same rendering path. Submission,
    // abandonment, navigation and replacement all release the current cast.
    if(phase!=2)close();
    if(phase==1)++battleNumber;
    if((phase==1||phase==2)&&!binding.base) {
        Address image=reinterpret_cast<Address>(_dyld_get_image_header(0));
        if(!binding.bind(image,dispatch,unit,field))
            magiaStage(@"battle",@"frame_bind63",NO,@"layout");
    }
}
}

extern "C" void magiaFrameSession63(int phase) { mg63::frames::session(phase); }
