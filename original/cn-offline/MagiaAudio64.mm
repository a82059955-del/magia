// SPDX-License-Identifier: GPL-3.0-only
#import <UIKit/UIKit.h>
#import <mach-o/dyld.h>
#import <dispatch/dispatch.h>
#include <pthread.h>
#include <string>
#include "MagiaDiagnostics56.h"
#include "MagiaAudioBinding64.hpp"
#include "MagiaAudio64.hpp"

extern "C" void magiaStage(NSString *,NSString *,BOOL,NSString *);
extern "C" uint64_t magiaElapsed64(void);

namespace mg64::audio {
static void writeLine(const char *event,bool ok,const char *line){
    magiaStage(@"audio",[NSString stringWithUTF8String:event],ok,[NSString stringWithUTF8String:line]);
}

// The queue and the reader are alive before publishing the observer, even
// if the host begins playing music while loading the first WebView.
struct Recorder {
    Bindings binding;
    Queue<2048> queue;
    Tracker tracker{writeLine,MG_DIAGNOSTICS56!=0};
    dispatch_source_t reader;
    Address image;
    unsigned frames=0; // Only updated by the native scene thread.
    void drain(){
        @autoreleasepool {
            queue.drain(tracker);
        }
    }
};
static Recorder *recorder;

static void capture(unsigned kind,void *object,const void *label,uint32_t id) noexcept {
    Recorder *r=recorder;
    if(!r)return;
    Event e;
    e.ms=magiaElapsed64();
    e.kind=kind;e.id=id;
    if(kind==Frame){
        e.scene=context(object);
        captureOrders7118(e,object);
    }else{
        e.player=reinterpret_cast<uintptr_t>(object);
        e.thread=reinterpret_cast<uintptr_t>(pthread_self());
    }
    if(label){
        if(kind==Cue){
            const char *key=static_cast<const char *>(label);
            e.label({key,strnlen(key,128)});
        }else{
            const auto& file=*static_cast<const std::string *>(label);
            e.label({file.data(),file.size()});
        }
    }
    if(kind!=Recycle&&kind!=StopPlayer&&kind!=StopId){
        auto& c=e.counts;
        if(!sample(r->image,c.used,c.limit,c.free))c={};
        if(kind==Check||kind==Refresh)c.free=int(id);
    }
    r->queue.send(e);
    // Coalescing wakeups only. No synchronous I/O, locks, Objective-C
    // messaging or calls into the player from the sound callback.
    if(kind==Frame?(++r->frames%12==0||e.name[0]):kind>=Returned&&kind!=Check)
        dispatch_source_merge_data(r->reader,1);
}
}

extern "C" void magiaAudioInstall64(void){
    using namespace mg64::audio;
    if(recorder)return;
    const Address image=reinterpret_cast<Address>(_dyld_get_image_header(0));
    if(!Bindings::compatible(image)){
        magiaStage(@"audio",@"audio_bind64",NO,@"layout");
        return;
    }
    // Owned by the process. No per-match teardown races with the CRI worker.
    Recorder *r=new Recorder{};
    r->image=image;
    r->reader=dispatch_source_create(DISPATCH_SOURCE_TYPE_DATA_ADD,0,0,
        dispatch_queue_create("magia.audio.observer",DISPATCH_QUEUE_SERIAL));
    if(!r->reader){delete r;return;}
    dispatch_source_set_event_handler(r->reader,^{ r->drain(); });
    dispatch_resume(r->reader);
    recorder=r;
    if(!r->binding.bind(image,capture)){
        recorder=nullptr;
        dispatch_source_cancel(r->reader);
        delete r;
        magiaStage(@"audio",@"audio_bind64",NO,@"occupied");
        return;
    }
    magiaStage(@"audio",@"audio_bind64",YES,MG_DIAGNOSTICS56?@"detail=all":@"detail=pressure");
}
extern "C" void magiaAudioPhase64(int phase){
    using namespace mg64::audio;
    capture(phase>3?FollowUp:Phase,nullptr,nullptr,unsigned(phase));
}
extern "C" void magiaAudioCast64(unsigned form,const std::string *file){
    using namespace mg64::audio;
    capture(form?Cast:EndCast,nullptr,file,form);
}
extern "C" void magiaChargeMotion(unsigned point,void *object){
    using namespace mg64::audio;
    auto *r=recorder;
    if(!r)return;
    int discId;
    if(!chargeDisc(object,point,discId))return;
    Event e;
    e.kind=ChargeMotion;e.id=point;e.discId=discId;e.ms=magiaElapsed64();
    if(r->queue.send(e))dispatch_source_merge_data(r->reader,1);
}
