// Observe WKWebView navigation without recording URLs or query data.
// Route the CN entry page locally and forward navigation callbacks.
#import "MagiaHostRoute.h"
#import <Foundation/Foundation.h>
#import <CoreFoundation/CoreFoundation.h>
#import <mach-o/dyld.h>
#import <objc/runtime.h>
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
extern "C" void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail);
extern "C" uint64_t magiaClockMs(void);
extern "C" int magiaSdkAttemptSeq;

extern "C" void magiaFileLog(NSString *fmt, ...);

#import "MagiaWebHTTP.h"
#include "MagiaBootSource.h"
#include "MagiaVisibility.h"
#include "MagiaWin61.hpp"
extern "C" NSString *magiaWebTicket(void);
extern "C" BOOL magiaDeferBoot51(dispatch_block_t resume);
extern "C" void magiaBootIssue51(NSString *reason);

static BOOL localIndex(NSURL *url) {
    return [url.scheme isEqualToString:@"http"] && [url.host isEqualToString:@"127.0.0.1"] &&
        url.port.integerValue==8982 && [url.path isEqualToString:@"/magica/index.html"];
}

// Forward optional policy, auth and other decisions to the game's delegate.
@interface MagiaWebObserver : NSObject <WKNavigationDelegate>
@property(nonatomic,weak) id<WKNavigationDelegate> original;
@property(nonatomic) unsigned int requestID;
@property(nonatomic) unsigned int serial;
@property(nonatomic) BOOL tested;
@end
@implementation MagiaWebObserver
- (BOOL)respondsToSelector:(SEL)sel {
    return [super respondsToSelector:sel] || [self.original respondsToSelector:sel];
}
- (id)forwardingTargetForSelector:(SEL)sel {
    id target=self.original;
    return [target respondsToSelector:sel] ? target : [super forwardingTargetForSelector:sel];
}
- (void)note:(NSString *)phase view:(WKWebView *)view error:(NSError *)error {
    magiaStage(@"web",@"web_navigation",error==nil,[NSString stringWithFormat:
        @"req=W%u phase=%@ local_index=%d hidden=%d domain=%@ code=%ld",
        self.requestID,phase,localIndex(view.URL),view.hidden,error.domain ?: @"none",(long)error.code]);
}
- (void)webView:(WKWebView *)view didStartProvisionalNavigation:(WKNavigation *)nav {
    [self note:@"start" view:view error:nil];
    if ([self.original respondsToSelector:_cmd]) [self.original webView:view didStartProvisionalNavigation:nav];
}
- (void)webView:(WKWebView *)view didReceiveServerRedirectForProvisionalNavigation:(WKNavigation *)nav {
    [self note:@"redirect" view:view error:nil];
    if ([self.original respondsToSelector:_cmd]) [self.original webView:view didReceiveServerRedirectForProvisionalNavigation:nav];
}
- (void)webView:(WKWebView *)view didCommitNavigation:(WKNavigation *)nav {
    [self note:@"commit" view:view error:nil];
    if ([self.original respondsToSelector:_cmd]) [self.original webView:view didCommitNavigation:nav];
}
- (void)webView:(WKWebView *)view didFinishNavigation:(WKNavigation *)nav {
    [self note:@"finish" view:view error:nil];
    if (localIndex(view.URL) && view.window) {
        CGRect rect=[view convertRect:view.bounds toView:view.window];
        CGSize screen=view.window.bounds.size;
        magiaStage(@"web",@"viewport7113",YES,[NSString stringWithFormat:
            @"window=%.1fx%.1f view=%.1f,%.1f,%.1fx%.1f bottom=%.1f inset=%.1f",
            screen.width,screen.height,rect.origin.x,rect.origin.y,rect.size.width,rect.size.height,
            screen.height-CGRectGetMaxY(rect),view.scrollView.adjustedContentInset.bottom]);
    }
    if ([self.original respondsToSelector:_cmd]) [self.original webView:view didFinishNavigation:nav];
}
- (void)webView:(WKWebView *)view didFailProvisionalNavigation:(WKNavigation *)nav withError:(NSError *)error {
    [self note:@"provisional_failed" view:view error:error];
    if ([self.original respondsToSelector:_cmd]) [self.original webView:view didFailProvisionalNavigation:nav withError:error];
}
- (void)webView:(WKWebView *)view didFailNavigation:(WKNavigation *)nav withError:(NSError *)error {
    [self note:@"failed" view:view error:error];
    if ([self.original respondsToSelector:_cmd]) [self.original webView:view didFailNavigation:nav withError:error];
}
@end

static char observerKey;
// One stateless handler per configuration, even when a controller is shared.
// Recheck the live page after async JS and do not retain views in the handler.
@interface MagiaVisibility15 : NSObject <WKScriptMessageHandler>
@end
static char installKey;
static BOOL activeIndex(WKWebView *view, MagiaWebObserver *watch, unsigned requestID) {
    return view && watch && watch.requestID==requestID && localIndex(view.URL) &&
        objc_getAssociatedObject(view,&observerKey)==watch;
}

static __weak WKWebView *questView;
static NSString *questID32;
static BOOL mirror60,viewing60,draining60,eventMenu64;
extern "C" void magiaReplayClear60(void);
extern "C" void magiaReplayPrepareFailed66(WKWebView *,NSString *);
extern "C" BOOL magiaReplayGet60(WKWebView *,NSString *,NSString *,BOOL);
extern "C" void magiaEventMenu64(void);
extern "C" id magiaReplayMessage60(WKWebView *,NSDictionary *,NSString *);
extern "C" id magiaReplayRequest60(WKWebView *view,NSDictionary *body){
    if(![NSThread isMainThread]||view!=questView||!localIndex(view.URL))return nil;
    return magiaReplayMessage60(view,body,questID32);
}
// Only observe default fatal dispositions during a quest. The handler uses no
// Foundation, heap or loader calls. Never consume a signal.
#include <signal.h>
#include <unistd.h>
#include <fcntl.h>
#include <sys/ucontext.h>
#include <mach/mach.h>
#include "MagiaDiagnostics56.h"
#include "MagiaSamples56.hpp"
#include "MagiaProbe49.hpp"
#include <sys/stat.h>
#include <initializer_list>
#include <mach-o/getsect.h>
#include <string.h>
#if MG_DIAGNOSTICS56
static mg49::Images images49;
static void snapshot49(){
    const uint32_t n=_dyld_image_count();
    for(uint32_t i=0;i<n;++i){
        const auto *h=reinterpret_cast<const mach_header_64 *>(_dyld_get_image_header(i));
        const char *path=_dyld_get_image_name(i);
        if(!h || !path || h->magic!=MH_MAGIC_64)continue;
        if(i && strncmp(path,"/System/Library/",16) && strncmp(path,"/usr/lib/",9))continue;
        unsigned long size=0;
        const char *leaf=strrchr(path,'/');
        if(getsegmentdata(h,"__TEXT",&size))
            images49.add((uintptr_t)h,size,i?(leaf?leaf+1:path):"main");
    }
}
#endif
// Six main-thread counters reserved by cn_battle_v497.py. Read them
// only with the staged manager entry and the verified data extent.
struct Lifetime497 { unsigned made,failed,deleted,held,dropped,compiled; };
static const volatile unsigned *events497;
static volatile unsigned *effects621;
static mg56::Samples samples56;
static void bind497(){
    const auto *h=reinterpret_cast<const mach_header_64 *>(_dyld_get_image_header(0));
    if(!h || h->magic!=MH_MAGIC_64)return;
    unsigned long size=0;
    auto *text=getsegmentdata(h,"__TEXT",&size);
    if(!text || size<0x20d718 || *reinterpret_cast<const unsigned *>(text+0x20d714)!=0x14000150)return;
    bool trace621=*reinterpret_cast<const unsigned *>(text+0xf66f0)==0x17fc3674 &&
                  *reinterpret_cast<const unsigned *>(text+0x424c)==0x1407a14b;
    auto *data=getsegmentdata(h,"__DATA",&size);
    constexpr size_t offset=0x1203000-0xf48000;
    if(data && size>=offset+sizeof(Lifetime497))
        events497=reinterpret_cast<const volatile unsigned *>(data+offset);
    constexpr size_t fx=0x1203020-0xf48000;
    if(trace621 && data && size>=fx+12*sizeof(unsigned))
        effects621=reinterpret_cast<volatile unsigned *>(data+fx);
}
// One summary per battle. Slot 0 gates events between native cast and
// cleanup. The remaining counters are separate from lifetime497.
static void castEffects621(unsigned change){
    using Window=mg56::Samples;
    auto *v=effects621;
    if(!v)return;
    if(change&Window::Leave){
        magiaStage(@"battle",@"cast_fx621",YES,[NSString stringWithFormat:
            @"magia=%u doppel=%u skip=%u config=%u nonempty=%u dummy=%u nodes=%u events=%u matched=%u play=%u kick=%u",
            v[1],v[2],v[3],v[4],v[5],v[6],v[7],v[8],v[9],v[10],v[11]]);
        v[0]=0;
    }
    if(change&(Window::Start|Window::Reset))
        for(unsigned i=0;i<12;++i)v[i]=0;
}
static Lifetime497 read497(){
    if(!events497)return {};
    return {events497[0],events497[1],events497[2],events497[3],events497[4],events497[5]};
}
static void report497(NSString *point,Lifetime497 c){
    magiaStage(@"battle",@"lifetime497",YES,[NSString stringWithFormat:
        @"point=%@ made=%u loadFail=%u deleted=%u held=%u dropped=%u grayBuild=%u",
        point,c.made,c.failed,c.deleted,c.held,c.dropped,c.compiled]);
}
static unsigned footprint56(){
    task_vm_info_data_t info={};
    mach_msg_type_number_t count=TASK_VM_INFO_COUNT;
    if(task_info(mach_task_self(),TASK_VM_INFO,(task_info_t)&info,&count)!=KERN_SUCCESS)return 0;
    return (unsigned)(info.phys_footprint>>20);
}
static void sample497(NSString *point,unsigned mib){
    if(events497)report497(point,read497());
    if(mib)magiaStage(@"battle",@"footprint497",YES,[NSString stringWithFormat:
        @"point=%@ footprintMiB=%u thermal=%ld",point,mib,(long)NSProcessInfo.processInfo.thermalState]);
}
extern "C" void magiaAudioPhase64(int phase);
static void later56(bool closed){
    // Do not retain the scene, WebView or quest. The close sample runs after
    // the current handler finishes restoring the native skill dispatch table.
    unsigned ticket=samples56.generation;
    uint64_t start=magiaClockMs();
    for(unsigned delay : {0u,5u,30u}){
        if(!closed && !delay)continue;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW,(int64_t)delay*NSEC_PER_SEC),dispatch_get_main_queue(),^{
            if(!samples56.due(ticket,start,magiaClockMs(),delay) ||
               UIApplication.sharedApplication.applicationState!=UIApplicationStateActive)return;
            NSString *point=closed?(delay==0?@"close":delay==5?@"close5":@"close30"):
                                   (delay==5?@"leave5":@"leave30");
            if(closed&&delay)magiaAudioPhase64(int(delay));
            sample497(point,footprint56());
        });
    }
}
static volatile sig_atomic_t phase46=0;
#if MG_DIAGNOSTICS56
static volatile sig_atomic_t peak49, gap49;
static mg49::Pulse pulse49;
static NSTimer *timer49;
static uint64_t nextReport497;
static unsigned failures497;
static void tick49(){
    if(UIApplication.sharedApplication.applicationState!=UIApplicationStateActive){
        pulse49.pause();
        return;
    }
    uint64_t now=magiaClockMs();
    bool point=now>=nextReport497 || (events497 && events497[1]!=failures497);
    bool report=pulse49.tick(now);
    gap49=(sig_atomic_t)pulse49.longest;
    // Previously the five-second samples and the peak used independent
    // reads. A measured playing point could exceed its own battle summary.
    if(point || report || pulse49.due(now)){
        unsigned mib=footprint56();
        if(mib)pulse49.sample(now,mib);
        peak49=(sig_atomic_t)pulse49.high;
        if(point){
            nextReport497=now+5000;
            failures497=read497().failed;
            sample497(@"playing",mib);
        }
    }
    if(report)magiaStage(@"battle",@"main_gap49",YES,[NSString stringWithFormat:@"gaps=%u maxMs=%u peakMiB=%u",pulse49.gaps,pulse49.longest,pulse49.high]);
}
#endif
static void monitor49(int phase,unsigned mib){
    using Window=mg56::Samples;
    unsigned change=samples56.change(phase);
    castEffects621(change);
#if MG_DIAGNOSTICS56
    if(change&(Window::Leave|Window::Reset)){
        [timer49 invalidate];
        timer49=nil;
        if(change&Window::Leave){
            if(mib)pulse49.sample(magiaClockMs(),mib);
            magiaStage(@"battle",@"summary49",YES,[NSString stringWithFormat:@"gaps=%u maxMs=%u peakMiB=%u",pulse49.gaps,pulse49.longest,pulse49.high]);
        }
        peak49=0;
        gap49=0;
    }
#endif
    if(change&Window::Leave){
        sample497(@"leave",mib);
        later56(false);
    }
    if(change&Window::Close)later56(true);
    if(!(change&Window::Start))return;
    sample497(@"playing",mib);
#if MG_DIAGNOSTICS56
    uint64_t now=magiaClockMs();
    nextReport497=now+5000;
    failures497=read497().failed;
    pulse49={};
    pulse49.tick(now);
    if(mib)pulse49.sample(now,mib);
    peak49=(sig_atomic_t)pulse49.high;
    timer49=[NSTimer timerWithTimeInterval:0.1 repeats:YES block:^(NSTimer *timer){tick49();}];
    [NSRunLoop.mainRunLoop addTimer:timer49 forMode:NSRunLoopCommonModes];
#endif
}
#if MG_DIAGNOSTICS56
struct MGExit46 { int signo, phase; unsigned pc, lr; };
struct MGExit49 { MGExit46 base; mg49::Site pc,lr; int peak,gap; };
static volatile sig_atomic_t fd46=-1;
static uintptr_t main46;
static int framePipe492[2]={-1,-1};
static struct sigaction default46;
static const int signals46[]={SIGTRAP,SIGABRT,SIGBUS,SIGSEGV};
static unsigned offset46(uintptr_t address){
    // Only retain main-image offsets, never system or heap addresses.
    return address>=main46 && address-main46<0xf00000u?(unsigned)(address-main46):0;
}
static void fault46(int signo,siginfo_t *,void *ctx){
    MGExit49 record={{signo,(int)phase46,0,0},{},{},(int)peak49,(int)gap49};
#if defined(__arm64__) && !defined(__arm64e__)
    auto u=static_cast<ucontext_t *>(ctx);
    if(u&&u->uc_mcontext){
        images49.locate(u->uc_mcontext->__ss.__pc,record.pc);
        record.base.pc=offset46(u->uc_mcontext->__ss.__pc);
        images49.locate(u->uc_mcontext->__ss.__lr,record.lr);
        record.base.lr=offset46(u->uc_mcontext->__ss.__lr);
    }
#endif
    if(fd46>=0)(void)write(fd46,&record,sizeof record);
#if defined(__arm64__) && !defined(__arm64e__)
    // Preserve the existing fault record even when no frames are readable.
    if(signo==SIGTRAP && fd46>=0 && phase46==2 && u && u->uc_mcontext){
        mg49::Stack492 stack={};
        stack.collect(images49,u->uc_mcontext->__ss.__sp,u->uc_mcontext->__ss.__fp,framePipe492);
        if(stack.count)(void)write(fd46,&stack,sizeof stack);
    }
#endif
    // Append to the original fault format, including when no stack was available.
    if(fd46>=0 && events497){
        Lifetime497 counts=read497();
        (void)write(fd46,&counts,sizeof counts);
    }
    sigaction(signo,&default46,nullptr);
    raise(signo);
}
static void diagnosticSession56(int phase){
    static dispatch_once_t once;
    dispatch_once(&once,^{
        NSString *cache=NSSearchPathForDirectoriesInDomains(NSCachesDirectory,NSUserDomainMask,YES).firstObject;
        if(!cache.length)return;
        NSString *file=[cache stringByAppendingPathComponent:@"magia-quest46.bin"];
        int fd=open(file.fileSystemRepresentation,O_CREAT|O_RDWR|O_APPEND|O_CLOEXEC|O_NOFOLLOW,0600);
        if(fd<0)return;
        MGExit49 prev={};
        ssize_t bytes=read(fd,&prev,sizeof prev);
        const auto &r=prev.base;
        if(bytes==sizeof r || bytes==sizeof prev)
            magiaStage(@"battle",@"previous_fault46",NO,[NSString stringWithFormat:@"signal=%d phase=%d pc=%x lr=%x",r.signo,r.phase,r.pc,r.lr]);
        if(bytes==sizeof prev){
            prev.pc.image[47]=prev.lr.image[47]=0;
            magiaStage(@"battle",@"previous_fault49",NO,[NSString stringWithFormat:@"pc=%s+%x lr=%s+%x peakMiB=%d maxMs=%d",
                prev.pc.image[0]?prev.pc.image:"unknown",prev.pc.offset,prev.lr.image[0]?prev.lr.image:"unknown",prev.lr.offset,prev.peak,prev.gap]);
        }
        mg49::Stack492 stack={};
        if(bytes==sizeof prev && read(fd,&stack,sizeof stack)==sizeof stack && stack.count<=24){
            for(unsigned i=0;i<stack.count;++i){
                auto &site=stack.frames[i];
                site.image[47]=0;
                magiaStage(@"battle",@"fault_frame492",NO,[NSString stringWithFormat:@"frame=%u image=%s offset=%x",i,site.image,site.offset]);
            }
        }
        struct stat reportInfo={};
        if(bytes==sizeof prev && !fstat(fd,&reportInfo) &&
           (reportInfo.st_size==sizeof prev+sizeof(Lifetime497) ||
            reportInfo.st_size==sizeof prev+sizeof stack+sizeof(Lifetime497))){
            Lifetime497 counts={};
            if(pread(fd,&counts,sizeof counts,reportInfo.st_size-sizeof counts)==sizeof counts)
                report497(@"previous_fault",counts);
        }
        if(ftruncate(fd,0)!=0){close(fd);return;}
        default46.sa_handler=SIG_DFL;
        sigemptyset(&default46.sa_mask);
        main46=(uintptr_t)_dyld_get_image_header(0);
        snapshot49();
        int pair[2];
        if(pipe(pair)==0){
            if(fcntl(pair[0],F_SETFL,O_NONBLOCK)==0 && fcntl(pair[1],F_SETFL,O_NONBLOCK)==0 &&
               fcntl(pair[0],F_SETFD,FD_CLOEXEC)==0 && fcntl(pair[1],F_SETFD,FD_CLOEXEC)==0){
                framePipe492[0]=pair[0];
                framePipe492[1]=pair[1];
            }else{close(pair[0]);close(pair[1]);}
        }
        [[NSNotificationCenter defaultCenter] addObserverForName:UIApplicationWillResignActiveNotification object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note){
            pulse49.pause();
        }];
        fd46=fd;
    });
    if(fd46<0)return;
    for(int signo:signals46){
        struct sigaction old={},action={};
        if(sigaction(signo,nullptr,&old)!=0)continue;
        if(!phase){
            if((old.sa_flags&SA_SIGINFO)&&old.sa_sigaction==fault46)sigaction(signo,&default46,nullptr);
        }else if(old.sa_handler==SIG_DFL){
            action.sa_flags=SA_SIGINFO;
            action.sa_sigaction=fault46;
            sigemptyset(&action.sa_mask);
            sigaction(signo,&action,nullptr);
        }
    }
}
#endif
extern "C" void magiaFrameSession63(int phase);
static void session46(int phase){
    magiaAudioPhase64(phase);
    magiaFrameSession63(phase);
    static dispatch_once_t once;
    dispatch_once(&once,^{
        bind497();
        [[NSNotificationCenter defaultCenter] addObserverForName:UIApplicationDidReceiveMemoryWarningNotification object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note){
            if(phase46)magiaStage(@"battle",@"memory_warning46",NO,@(phase46).stringValue);
        }];
    });
    phase46=phase;
#if MG_DIAGNOSTICS56
    diagnosticSession56(phase);
#endif
    unsigned mib=(phase||samples56.playing)?footprint56():0;
    monitor49(phase,mib);
    if(phase&&mib)
        magiaStage(@"battle",@"memory46",YES,[NSString stringWithFormat:@"phase=%d footprintMiB=%u thermal=%ld",phase,mib,(long)NSProcessInfo.processInfo.thermalState]);
}

extern "C" BOOL magiaQuestPopped481(void);
static unsigned questEpoch37;
// Retirement and defeat share a FAILED receipt. Observe the scene manager
// between main-loop passes; never guess from the elapsed time or pop again.
static CFRunLoopObserverRef retireWatch62;
static void stopRetireWatch62(void){
    auto watch=retireWatch62;
    retireWatch62=nullptr;
    if(watch){
        CFRunLoopObserverInvalidate(watch);
        CFRelease(watch);
    }
}
static BOOL slotsLive33;
extern "C" BOOL magiaActiveSkillsAvailable(void);
extern "C" NSDictionary *magiaHitSkills(void);
extern "C" BOOL magiaActiveSkills(NSString *,NSDictionary *);
extern "C" id magiaRestore532(NSDictionary *);
extern "C" void magiaNewBattle532(void);
static NSString *armed532;
extern "C" id magiaCheckpoint532(WKWebView *view,NSDictionary *body){
    if(![NSThread isMainThread]||!view||view!=questView||questID32||
       ![body[@"id"] isKindOfClass:NSString.class]||![body[@"quest"] isKindOfClass:NSNumber.class])return nil;
    if([body[@"op"] isEqual:@"cancel"]){
        if([armed532 isEqual:body[@"id"]]){magiaActiveSkills(nil,nil);armed532=nil;}
        return nil;
    }
    if(armed532){magiaActiveSkills(nil,nil);armed532=nil;}
    id result=magiaRestore532(body);
    if([result isEqual:@1]&&[body[@"op"] isEqual:@"arm"])armed532=[body[@"id"] copy];
    return result;
}
extern "C" BOOL magiaQuestRequest(NSString *method, NSString *path, NSString *body, BOOL (^allowed)(void), void (^reply)(NSString *)) {
    BOOL battle=[path isEqual:@"/magica/api/quest/native/get"]||[path isEqual:@"/magica/api/quest/native/result/send"];
    NSString *expected;
    BOOL live,mirror,viewing,draining;
    unsigned epoch;
    @synchronized([MagiaVisibility15 class]) { epoch=questEpoch37; expected=questID32; live=slotsLive33; mirror=mirror60; viewing=viewing60; draining=draining60; }
    // A spectator owns no live receipt. Consume any late native write here,
    // before it could fall through to another transport or the slot engine.
    auto denyReplay=[&]() -> BOOL {
        if(!viewing&&!draining)return NO;
        reply(@"{\"status\":409,\"body\":{\"resultCode\":\"error\",\"errorCode\":\"replay_read_only\"}}");
        return YES;
    };
    if((battle&&draining)||(viewing&&[method isEqual:@"POST"]&&![path isEqual:@"/magica/api/quest/native/get"]&&
       ([path hasPrefix:@"/magica/api/quest/"]||[path hasPrefix:@"/magica/api/arena/"])))return denyReplay();
    if (battle) {
        if (![method isEqual:@"POST"] || !expected || !body.length) return denyReplay();
        id input=[NSJSONSerialization JSONObjectWithData:[body dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
        if (![input isKindOfClass:NSDictionary.class]) return denyReplay();
        if ([path hasSuffix:@"/result/send"]) {
            // CN serializes UserIdConfig's account cache. Only the live WebKit
            // reservation can reconcile an empty account ID with a native get.
            id sent=input[@"userQuestBattleResultId"];
            NSString *state=[expected isEqual:sent]?@"match":(!sent || [sent isEqual:@""] || sent==NSNull.null)?@"empty":@"different";
            magiaStage(@"battle",@"result38",YES,[NSString stringWithFormat:@"id=%@ fields=%lu",state,(unsigned long)[input count]]);
            if ([input count]==1) {
                NSString *field=[[input allKeys] firstObject];
                id payload=input[field];
                NSString *key=[field rangeOfString:@"^[A-Za-z_]{1,40}$" options:NSRegularExpressionSearch].location==0?field:@"other";
                NSString *kind=[payload isKindOfClass:NSString.class]?@"string":[payload isKindOfClass:NSDictionary.class]?@"object":@"other";
                magiaStage(@"battle",@"result40",YES,[NSString stringWithFormat:@"key=%@ type=%@ bytes=%lu",key,kind,(unsigned long)[body lengthOfBytesUsingEncoding:NSUTF8StringEncoding]]);
            }
        } else if (![expected isEqual:input[@"userQuestBattleResultId"]]) return denyReplay();
    } else if (!live || ![path hasPrefix:@"/magica/api/"]) return NO;
    if (@available(iOS 14.0, *)) {
        dispatch_async(dispatch_get_main_queue(), ^{
            WKWebView *view=questView;
            void (^prepareFailed)(void)=^{
                // Even the same saved replay can be opened again. Do not
                // attribute the prior request's failure to its next epoch.
                if(viewing&&battle&&viewing60&&epoch==questEpoch37&&view==questView&&[expected isEqual:questID32])
                    magiaReplayPrepareFailed66(view,expected);
            };
            if (!allowed()) { prepareFailed(); return; }
            MagiaWebObserver *watch=objc_getAssociatedObject(view,&observerKey);
            unsigned token=watch.requestID;
            NSString *failure=@"{\"status\":503,\"body\":{\"resultCode\":\"error\",\"errorCode\":\"quest_session_unavailable\"}}";
            if (!watch || !activeIndex(view,watch,token)) { prepareFailed(); reply(failure); return; }
            if(battle && epoch!=questEpoch37){reply(failure);return;}
            BOOL settling=battle && [path hasSuffix:@"/result/send"];
            if(settling)session46(3);
            if(settling)magiaStage(@"battle",@"result37",YES,@"begin");
            BOOL active=battle && [path hasSuffix:@"/native/get"] && magiaActiveSkillsAvailable();
            NSDictionary *offered=active?magiaHitSkills():@{};
            [view callAsyncJavaScript:(battle ? @"return await window.__mgBattleAPI(path,body,active,hits)" : @"return await window.__mgSlotAPI33(method,path,body)")
                arguments:@{@"method":method,@"path":path,@"body":body ?: @"",@"active":@(active),@"hits":offered} inFrame:nil
                inContentWorld:WKContentWorld.pageWorld completionHandler:^(id value,NSError *error){
                    BOOL ok=!error && [value isKindOfClass:NSString.class] && activeIndex(view,watch,token);
                    // An expired or closed quest must not reinstall battle handlers.
                    if(battle && !settling && (!allowed() || epoch!=questEpoch37 || ![expected isEqual:questID32]))ok=NO;
                    if(active && ok)ok=magiaActiveSkills(value,offered);
                    if(mirror&&battle&&!settling&&ok){
                        if(active||!viewing)ok=magiaReplayGet60(view,expected,value,viewing);
                        else if(viewing)ok=NO;
                    }else if(battle&&!settling&&ok&&eventMenu64)magiaEventMenu64();
                    if(!ok)prepareFailed();
                    if(settling)magiaStage(@"battle",@"result37",ok,ok?@"bridge_return":@"bridge_failed");
                    magiaStage(@"web",battle?@"quest_dispatch":@"slot_dispatch",ok,[path componentsSeparatedByString:@"?"].firstObject);
                    if(battle && !settling && ok)session46(2);
                    reply(ok ? (NSString *)value : failure);
                }];
        });
        return YES;
    }
    return NO;
}

static void changeVisibility(WKWebView *view, MagiaWebObserver *watch, BOOL show, BOOL fallback) {
    if (!view.window || (fallback && (watch.tested || !view.hidden))) return;
    if (fallback) watch.tested=YES;
    BOOL was=view.hidden;
    view.hidden=!show;
    magiaStage(@"web",@"web_visibility",view.hidden==!show,[NSString stringWithFormat:
        @"req=W%u source=%@ was_hidden=%d hidden=%d",watch.requestID,
        fallback ? @"probe" : @"command400",was,view.hidden]);
}

@implementation MagiaVisibility15
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    WKWebView *view=message.webView;
    if (!view || !message.frameInfo.mainFrame || !localIndex(message.frameInfo.request.URL) ||
        ![message.body isKindOfClass:NSString.class]) return;
    MagiaWebObserver *watch=objc_getAssociatedObject(view,&observerKey);
    unsigned requestID=watch.requestID;
    if (!activeIndex(view,watch,requestID)) return;
    BOOL show=[message.body isEqual:@"show"];
    if (!show && ![message.body isEqual:@"hide"]) return;
    watch.serial=watch.serial+1;
    unsigned serial=watch.serial;
    NSString *check=@"window.__MAGIA_OFFLINE_DOCUMENT__===true && !!window.iosGame && "
        @"typeof window.__mg15==='function' ? window.__mg15()[18] : 0";
    [view evaluateJavaScript:check completionHandler:^(id value,NSError *error){
        if (!error && [value isKindOfClass:NSNumber.class] && [value intValue]==(show ? 1 : -1) &&
            activeIndex(view,watch,requestID) && serial==watch.serial)
            changeVisibility(view,watch,show,NO);
    }];
}
@end

@interface MagiaTrace17 : NSObject <WKScriptMessageHandler>
@end
@implementation MagiaTrace17
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    WKWebView *view=message.webView;
    if (!view || !message.frameInfo.mainFrame || !localIndex(view.URL) ||
        !localIndex(message.frameInfo.request.URL) || !objc_getAssociatedObject(view,&observerKey) ||
        ![message.body isKindOfClass:NSDictionary.class]) return;
    NSDictionary *d=message.body;
    if ([d[@"kind"] isEqual:@"slotsLive33"] && view==questView) {
        @synchronized([MagiaVisibility15 class]) { slotsLive33=YES; }
        return;
    }
    if ([d[@"kind"] isEqual:@"questExitCheck481"] && view==questView) {
        // A FAILED result alone is not a retirement. Wait for the CN scene
        // manager to confirm removal. Never issue a second native pop.
        if (@available(iOS 14.0, *)) {
            NSString *qid=d[@"id"];
            NSNumber *jsEpoch=d[@"epoch"];
            if (![qid isKindOfClass:NSString.class] || ![qid isEqual:questID32] ||
                ![jsEpoch isKindOfClass:NSNumber.class]) return;
            unsigned epoch=questEpoch37;
            MagiaWebObserver *watch=objc_getAssociatedObject(view,&observerKey);
            unsigned token=watch.requestID;
            __weak WKWebView *weakView=view;
            stopRetireWatch62();
            retireWatch62=CFRunLoopObserverCreateWithHandler(kCFAllocatorDefault,kCFRunLoopBeforeWaiting,
                true,0,^(CFRunLoopObserverRef observer,CFRunLoopActivity activity){
                    (void)activity;
                    if(observer!=retireWatch62)return;
                    WKWebView *current=weakView;
                    if(epoch!=questEpoch37 || current!=questView || ![qid isEqual:questID32] ||
                       !activeIndex(current,watch,token)){
                        stopRetireWatch62();
                        return;
                    }
                    if(!magiaQuestPopped481())return;
                    // JS rechecks the session, destination and receipt before
                    // acknowledging. Only one handoff can be in flight.
                    [current callAsyncJavaScript:@"return await window.__mgRetired481?.(id,epoch)"
                        arguments:@{@"id":qid,@"epoch":jsEpoch} inFrame:nil
                        inContentWorld:WKContentWorld.pageWorld completionHandler:nil];
                    if(observer==retireWatch62)stopRetireWatch62();
                });
            if(retireWatch62)CFRunLoopAddObserver(CFRunLoopGetMain(),retireWatch62,kCFRunLoopCommonModes);
        }
        return;
    }
    if ([d[@"kind"] isEqual:@"questShown62"] && view==questView) {
        if([questID32 isEqual:d[@"id"]])stopRetireWatch62();
        return;
    }
    if ([d[@"kind"] isEqual:@"questSession"] && view==questView) {
        NSString *qid=d[@"id"];
        if (![qid isKindOfClass:NSString.class] || qid.length>180) return;
        stopRetireWatch62();
        session46(qid.length?1:0);
        magiaStage(@"battle",@"session37",YES,qid.length?@"open":@"close");
        const BOOL watching=qid.length&&[d[@"replay60"] isEqual:@YES];
        if(!watching)magiaReplayClear60();
        const auto *playImage=qid.length&&!watching?
            reinterpret_cast<const uint8_t*>(_dyld_get_image_header(0)):nullptr;
        if(!mgwin61::configure(playImage))magiaStage(@"battle",@"win_tap61",NO,@"layout");
        BOOL loading=[d[@"checkpoint532"] isEqual:@1]&&[armed532 isEqual:qid];
        armed532=nil;
        if(!loading){
            magiaActiveSkills(nil,nil);
            if(qid.length&&!watching)magiaNewBattle532();
        }
        @synchronized([MagiaVisibility15 class]) {
            ++questEpoch37; questID32=qid.length ? [qid copy] : nil;
            // Late battle requests remain read-only until the next real
            // reservation announces its own id, even after a delayed pop.
            draining60=!qid.length&&(viewing60||draining60);
            viewing60=watching;
            mirror60=watching||(qid.length&&[d[@"mirror60"] isEqual:@YES]);
            eventMenu64=!mirror60&&!loading&&[d[@"menu62"] isEqual:@YES]&&
                ([qid hasPrefix:@"offline-original-ranking-"]||[qid hasPrefix:@"offline-local-ranking-"]||
                 [qid hasPrefix:@"offline-arena-mission-"]);
        }
        return;
    }
    if ([d[@"kind"] isEqual:@"exception21"]) {
        for (NSString *key in @[@"file",@"line",@"col",@"type",@"step"])
            if (![d[key] isKindOfClass:NSNumber.class]) return;
        int screen = [d[@"screen"] isKindOfClass:NSNumber.class] ? [d[@"screen"] intValue] : 0;
        magiaStage(@"web",@"web_exception21",NO,[NSString stringWithFormat:
            @"file=%d line=%d col=%d type=%d quest_step=%d screen=%d",[d[@"file"] intValue],
            [d[@"line"] intValue],[d[@"col"] intValue],[d[@"type"] intValue],[d[@"step"] intValue],
            (screen >= 1 && screen <= 21) ? screen : 0]);
        return;
    }
    if ([d[@"kind"] isEqual:@"display"]) {
        if (![d[@"op"] isKindOfClass:NSNumber.class] || ![d[@"sent"] isKindOfClass:NSNumber.class]) return;
        magiaStage(@"web",@"cn_display",[d[@"sent"] boolValue],[NSString stringWithFormat:
            @"op=%d sent=%d",[d[@"op"] intValue],[d[@"sent"] boolValue]]);
        return;
    }
    if ([d[@"kind"] isEqual:@"sound"]) {
        for (NSString *key in @[@"op",@"sent",@"section",@"available"])
            if (![d[key] isKindOfClass:NSNumber.class]) return;
        magiaStage(@"web",@"cn_audio", [d[@"sent"] boolValue], [NSString stringWithFormat:
            @"op=%d handler=%d sent=%d section=%d",[d[@"op"] intValue],[d[@"available"] boolValue],
            [d[@"sent"] boolValue],[d[@"section"] boolValue]]);
        return;
    }
    if ([d[@"kind"] isEqual:@"story"]) {
        NSString *phase=d[@"phase"], *asset=d[@"asset"];
        if (![@[@"mounted",@"loaded",@"fallback",@"drawn",@"failed",@"finish",@"saved",@"skip",
                @"voiceShow261",@"voiceHide261",@"home",@"homeCanvas",@"homeLost",@"homeBound",@"homeRebind",
                @"miniSent",@"shopSent",@"voiceMap",@"models",@"requested",@"live",@"portrait"] containsObject:phase ?: @""] ||
            ![asset isKindOfClass:NSString.class] || asset.length>40 ||
            [asset rangeOfString:@"[^A-Za-z0-9_-]" options:NSRegularExpressionSearch].location!=NSNotFound ||
            ![d[@"count"] isKindOfClass:NSNumber.class] || ![d[@"panel"] isKindOfClass:NSNumber.class]) return;
        magiaStage(@"web",@"web_story",![phase isEqual:@"failed"],[NSString stringWithFormat:
            @"phase=%@ asset=%@ count=%d panel=%d hidden=%d",phase,asset,[d[@"count"] intValue],
            [d[@"panel"] boolValue],view.hidden]);
        return;
    }
    for (NSString *key in @[@"kind",@"path",@"method",@"reason"]) {
        NSString *v=d[key];
        if (![v isKindOfClass:NSString.class] || !v.length || v.length>160 ||
            [v rangeOfString:@"[^A-Za-z_/]" options:NSRegularExpressionSearch].location!=NSNotFound) return;
    }
    for (NSString *key in @[@"seq",@"status",@"requested",@"missing"])
        if (![d[key] isKindOfClass:NSNumber.class]) return;
    int status=[d[@"status"] intValue];
    NSString *event=[d[@"kind"] isEqual:@"popup"] ? @"ajax_popup" :
        ([d[@"kind"] isEqual:@"reward"] ? @"reward_callback" : @"web_api");
    magiaStage(@"web",event,[event isEqual:@"reward_callback"] || (status>=200 && status<400),[NSString stringWithFormat:
        @"seq=%d method=%@ path=%@ status=%d reason=%@ requested=%06x missing=%06x",
        [d[@"seq"] intValue],d[@"method"],d[@"path"],status,d[@"reason"],
        [d[@"requested"] unsignedIntValue],[d[@"missing"] unsignedIntValue]]);
}
@end

extern "C" void magiaInstallPacks(WKUserContentController *);
static void installWebProbe(WKWebView *view) {
    WKUserContentController *controller=view.configuration.userContentController;
    if (!controller || objc_getAssociatedObject(controller,&installKey)) return;
    NSString *js=[NSString stringWithUTF8String:magiaWebBootSource];
    if (@available(iOS 14.0, *)) {
        js=[@"window.__mgQuestWK=true;\n" stringByAppendingString:js];
    }
    WKUserScript *script=[[WKUserScript alloc] initWithSource:js
        injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES];
    MagiaVisibility15 *handler=[MagiaVisibility15 new];
    [controller addScriptMessageHandler:handler name:@"mgWebVisibility15"];
    [controller addScriptMessageHandler:[MagiaTrace17 new] name:@"mgTrace17"];
    magiaInstallPacks(controller);
    [controller addUserScript:script];
    objc_setAssociatedObject(controller,&installKey,handler,OBJC_ASSOCIATION_RETAIN_NONATOMIC);
}

static void observeIndex(WKWebView *view, unsigned int requestID, int seconds) {
    __weak WKWebView *weakView=view;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,(int64_t)seconds*NSEC_PER_SEC),
                   dispatch_get_main_queue(),^{
        WKWebView *current=weakView;
        MagiaWebObserver *watch=objc_getAssociatedObject(current,&observerKey);
        if (current && watch.requestID!=requestID) return;
        BOOL local=localIndex(current.URL);
        magiaStage(@"web",@"index_snapshot",current!=nil,[NSString stringWithFormat:
            @"req=W%u delay_s=%d alive=%d loading=%d progress_pct=%ld local_index=%d hidden=%d delegate=%d",
            requestID,seconds,current!=nil,current.loading,(long)(current.estimatedProgress*100),
            local,current.hidden,current && current.navigationDelegate==watch]);
        if (!local) return;
        NSString *probe=@"(function(){var v=[document.readyState==='complete',!!window.iosGame,"
            @"!!window.__MAGIA_OFFLINE_DOCUMENT__,location.hash==='#/MyPage',"
            @"!!document.getElementById('MyPage'),!!document.body && document.body.innerText.startsWith('启动失败'),"
            @"!!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.magiaSaves)];"
            @"return typeof window.__mg15==='function' ? v.concat(window.__mg15()) : v;})()";
        unsigned serial=watch.serial;
        [current evaluateJavaScript:probe completionHandler:^(id result,NSError *error){
            if (!activeIndex(current,watch,requestID)) return;
            BOOL valid=!error && [result isKindOfClass:NSArray.class] &&
                ([result count]==7 || [result count]==40);
            if (valid) for (id n in (NSArray *)result) if (![n isKindOfClass:NSNumber.class]) valid=NO;
            NSArray *a=valid ? result : nil;
            magiaStage(@"web",@"web_js_state",valid,[NSString stringWithFormat:
                @"req=W%u delay_s=%d complete=%d game=%d offline=%d my_route=%d my_dom=%d boot_error=%d saves_bridge=%d error=%ld probe=%d",
                requestID,seconds,[a[0] boolValue],[a[1] boolValue],[a[2] boolValue],[a[3] boolValue],
                [a[4] boolValue],[a[5] boolValue],[a[6] boolValue],(long)error.code,a.count==40]);
            if (a.count!=40) return;
            int d[33];
            for (int i=0;i<33;i++) d[i]=[a[i+7] intValue];
            magiaStage(@"web",@"web_boot_modules",d[1]==31 && !d[2] && !d[6],[NSString stringWithFormat:
                @"req=W%u delay_s=%d open=%d loaded=%d failed=%d flags=%d defined=%d waiting=%d broken=%d dom_seen=%d alias=%d",
                requestID,seconds,d[0],d[1],d[2],d[3],d[4],d[5],d[6],d[19],d[20]]);
            magiaStage(@"web",@"web_boot_errors",!(d[7] || d[8] || d[12]),[NSString stringWithFormat:
                @"req=W%u errors=%d rejections=%d file=%d line=%d col=%d amd=%d module=%d",
                requestID,d[7],d[8],d[9],d[10],d[11],d[12],d[13]]);
            magiaStage(@"web",@"web_bridges",d[14]!=0,[NSString stringWithFormat:
                @"req=W%u relay=%d commands=%d show=%d hide=%d last=%d saves=%d packs=%d game_handler=%d visibility=%d",
                requestID,d[14],d[15],d[16],d[17],d[18],!!(d[3]&256),!!(d[3]&512),!!(d[3]&1024),!!(d[3]&2048)]);
            magiaStage(@"web",@"web_v16",d[21]==0,[NSString stringWithFormat:
                @"req=W%u delay_s=%d error_type=%d bg=%d storage=%d frames=%d:%d:%d,%d:%d:%d,%d:%d:%d",
                requestID,seconds,d[21],d[22],d[23],d[24],d[25],d[26],d[27],d[28],d[29],d[30],d[31],d[32]]);
            // One bounded display test. Never override an explicit hide or
            // a newer command, never reveal a different navigation or scene.
            BOOL ready=!current.loading && [a[0] boolValue] && [a[1] boolValue] &&
                [a[2] boolValue] && d[0]>0;
            if (serial==watch.serial && magiaProbeAllowsReveal(seconds,ready,[a[3] boolValue],
                [a[5] boolValue],(d[3]&32)!=0,d[18],d[17],watch.tested))
                changeVisibility(current,watch,YES,YES);
        }];
    });
}

static WKNavigation *(*realLoadRequest)(id, SEL, NSURLRequest *);
static WKNavigation *spyLoadRequest(id self, SEL sel, NSURLRequest *req) {
    static unsigned int seq;
    unsigned int requestID=__atomic_add_fetch(&seq,1,__ATOMIC_RELAXED);
    NSURLComponents *url=[NSURLComponents componentsWithURL:req.URL resolvingAgainstBaseURL:YES];
    BOOL index=[req.HTTPMethod isEqualToString:@"GET"] &&
        [url.scheme.lowercaseString isEqualToString:@"https"] && (!url.port || url.port.integerValue==443) &&
        magiaHostRoute(url.host.UTF8String)==MagiaCNGame &&
        [url.percentEncodedPath isEqualToString:@"/magica/index.html"];
    magiaStage(@"web",@"load_requested",YES,[NSString stringWithFormat:
        @"req=W%u kind=request game_index=%d top_page=%d query=%d",requestID,index,
        [req.URL.fragment isEqualToString:@"/TopPage"],req.URL.query!=nil]);
    // The local WK request times out after 60 seconds. Start that timer
    // only after import, including the first installation of legacy aliases.
    // A subsequent navigation on this view supersedes the deferred one.
    static char deferred51;
    objc_setAssociatedObject(self,&deferred51,nil,OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    if (!index) return realLoadRequest(self,sel,req);
    __weak WKWebView *pendingView=self;
    NSURLRequest *pendingRequest=[req copy];
    NSObject *token=[NSObject new];
    if(magiaDeferBoot51(^{
        WKWebView *current=pendingView;
        if(current&&objc_getAssociatedObject(current,&deferred51)==token)
            spyLoadRequest(current,sel,pendingRequest);
    })){
        objc_setAssociatedObject(self,&deferred51,token,OBJC_ASSOCIATION_RETAIN_NONATOMIC);
        return nil;
    }
    NSString *ticket=magiaWebTicket();
    if (!ticket) {
        magiaStage(@"web",@"index_navigation",NO,@"listener_unavailable");
        magiaBootIssue51(@"无法启动本地页面服务。请完全关闭游戏后重新打开。");
        return nil;
    }
    NSURLComponents *dest=[NSURLComponents componentsWithString:@MAGIA_WEB_ORIGIN @"/magica/index.html"];
    dest.percentEncodedQuery=url.percentEncodedQuery;
    dest.percentEncodedFragment=url.percentEncodedFragment;
    NSMutableURLRequest *local=[NSMutableURLRequest requestWithURL:dest.URL
        cachePolicy:NSURLRequestReloadIgnoringLocalCacheData timeoutInterval:60];
    [local setValue:ticket forHTTPHeaderField:@"X-Magia-Entry"];
    WKWebView *view=self;
    MagiaWebObserver *watch=objc_getAssociatedObject(view,&observerKey);
    if (!watch || view.navigationDelegate!=watch) {
        watch=[MagiaWebObserver new];
        watch.original=view.navigationDelegate;
        objc_setAssociatedObject(view,&observerKey,watch,OBJC_ASSOCIATION_RETAIN_NONATOMIC);
        view.navigationDelegate=watch;
    }
    watch.requestID=requestID;
    watch.tested=NO;
    watch.serial=0;
    view.opaque=NO;
    view.backgroundColor=UIColor.clearColor;
    view.scrollView.backgroundColor=UIColor.clearColor;
    armed532=nil;
    magiaActiveSkills(nil,nil);
    magiaReplayClear60();
    stopRetireWatch62();
    mgwin61::configure(nullptr);
    @synchronized([MagiaVisibility15 class]) { ++questEpoch37; questID32=nil; slotsLive33=mirror60=viewing60=draining60=eventMenu64=NO; }
    session46(0);
    // The local game is already inside CN's aspect-fitted GL view.
    view.scrollView.contentInsetAdjustmentBehavior=UIScrollViewContentInsetAdjustmentNever;
    questView=view;
    installWebProbe(view);
    WKNavigation *navigation=realLoadRequest(self,sel,local);
    if(!navigation)magiaBootIssue51(@"无法打开本地游戏页面。请完全关闭游戏后重新打开。");
    magiaStage(@"web",@"index_navigation",navigation!=nil,[NSString stringWithFormat:@"req=W%u local=1",requestID]);
    // Only the 6, 9 and 15 second observations can restore a hidden home view.
    if(MG_DIAGNOSTICS56)observeIndex(view,requestID,3);
    observeIndex(view,requestID,6);
    observeIndex(view,requestID,9);
    observeIndex(view,requestID,15);
    if(MG_DIAGNOSTICS56)observeIndex(view,requestID,45);
    return navigation;
}

static WKNavigation *(*realLoadFileURL)(id, SEL, NSURL *, NSURL *);
static WKNavigation *spyLoadFileURL(id self, SEL sel, NSURL *url, NSURL *readAccess) {
    magiaStage(@"web",@"load_requested",YES,@"kind=file");
    return realLoadFileURL(self,sel,url,readAccess);
}

static WKNavigation *(*realLoadHTML)(id, SEL, NSString *, NSURL *);
static WKNavigation *spyLoadHTML(id self, SEL sel, NSString *html, NSURL *base) {
    magiaStage(@"web",@"load_requested",YES,@"kind=html");
    return realLoadHTML(self,sel,html,base);
}

// ---- CBLGameSdkWrapper checkLogin ----
static void (*realCheckLogin)(id, SEL) = NULL;
static void spyCheckLogin(id self, SEL _cmd) {
    magiaStage(@"sdk",@"check_login_enter",YES,NSStringFromClass(object_getClass(self)));
    if (realCheckLogin) realCheckLogin(self, _cmd);
    magiaStage(@"sdk",@"check_login_return",YES,nil);
}

static void spyInstall(void) {
    @try {
        Class wk = NSClassFromString(@"WKWebView");
        if (!wk) { magiaFileLog(@"[MagiaSpy] WKWebView 类不存在"); return; }
        Method m1 = class_getInstanceMethod(wk, @selector(loadRequest:));
        if (m1) {
            realLoadRequest = (__typeof__(realLoadRequest))method_getImplementation(m1);
            method_setImplementation(m1, (IMP)spyLoadRequest);
        }
        Method m2 = class_getInstanceMethod(wk, @selector(loadFileURL:allowingReadAccessToURL:));
        if (m2) {
            realLoadFileURL = (__typeof__(realLoadFileURL))method_getImplementation(m2);
            method_setImplementation(m2, (IMP)spyLoadFileURL);
        }
        Method m3 = class_getInstanceMethod(wk, @selector(loadHTMLString:baseURL:));
        if (m3) {
            realLoadHTML = (__typeof__(realLoadHTML))method_getImplementation(m3);
            method_setImplementation(m3, (IMP)spyLoadHTML);
        }
        magiaFileLog(@"[MagiaSpy] WKWebView 三个加载方法已接管");
    } @catch (NSException *e) {
        magiaFileLog(@"[MagiaSpy] WKWebView 接管异常: %@", e);
    }
}

// The login observer must not depend on WKWebView registration.
static void installCheckLogin(void) {
    static int attempts;
    if (realCheckLogin) return;
    ++attempts;
    Class cls = NSClassFromString(@"CBLGameSdkWrapper");
    Method method = cls ? class_getInstanceMethod(cls, sel_registerName("checkLogin")) : NULL;
    if (method) {
        realCheckLogin = (void (*)(id, SEL))method_getImplementation(method);
        method_setImplementation(method, (IMP)spyCheckLogin);
        magiaStage(@"sdk",@"check_observer",YES,[NSString stringWithFormat:@"attempt=%d",attempts]);
    } else if (attempts < 200) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW,100*NSEC_PER_MSEC),dispatch_get_main_queue(), ^{
            installCheckLogin();
        });
    } else {
        magiaStage(@"sdk",@"check_observer",NO,cls ? @"missing_method" : @"missing_class");
    }
}

__attribute__((constructor))
static void magiaSpyInit(void) {
    installCheckLogin();
    dispatch_async(dispatch_get_main_queue(), ^{ spyInstall(); });
}

// ---- SDK 门钩子：b_Init getter 恒返 YES ----
// 依据：-[CBLGameSdkWrapper showLoginView] (0x10024e1f8) 检查 b_Init==0 → 只弹 Error；
// getter/setter 选择子实锤为 "b_Init"/"setB_Init:"（__objc_selrefs 槽 0x101131dc0/0xe08）。
// b_Init 钩子已撤（phase3n 闪退嫌疑）：SDK 信封修好后链路自然走通，
// 强置 YES 会让游戏在 SDK 真正初始化完成前提前开登录界面。保留缓存预置。
// b_Init getter 恒 YES（重新启用）：启动场景等 SDK 初始化完成（b_Init=1），
// 自然链路的 initSuccess 在离线态可能不触发；此前 phase3n 的闪退已被证明是
// country.list nil-data（已修），与本钩子无关。
static BOOL spyBInit(id self, SEL _cmd) { return YES; }

static void magiaSdkInstall(void) {
    Class cls = NSClassFromString(@"CBLGameSdkWrapper");
    if (cls) {
        Method m = class_getInstanceMethod(cls, sel_registerName("b_Init"));
        if (m) {
            method_setImplementation(m, (IMP)spyBInit);
            magiaFileLog(@"[MagiaSdk] CBLGameSdkWrapper b_Init getter 已接管（恒 YES）");
        }
    }
    NSUserDefaults *ud = [NSUserDefaults standardUserDefaults];
    [ud setBool:YES forKey:@"GSCAgreementRunFlag"];
    [ud setObject:@"{\"code\":\"0000\",\"data\":{\"content\":[{\"name\":\"biligame://agreement\",\"subRouters\":[]}]}}"
           forKey:@"gsc_config_cache/api_route_config_json"];
    // 预置激活标记：两条 activate 路径短路，7.5s 重试风暴消除（报告2 §4A）
    [ud setBool:YES forKey:@"bilibili_game_activated"];
    [[[NSUserDefaults alloc] initWithSuiteName:@"gsc_game_cache"] setObject:@YES forKey:@"game_activate"];
    [ud synchronize];
    magiaFileLog(@"[MagiaSdk] SDK 缓存已预置");
}

__attribute__((constructor))
static void magiaSdkInit(void) {
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(1 * NSEC_PER_SEC)),
                   dispatch_get_main_queue(), ^{ magiaSdkInstall(); });
}


// ---- country.list nil-data 崩溃诊断 ----
// 钩住 -[GSCCountryList saveJson:] 记录入参（nil 还是字符串）
static void (*realSaveJson)(id, SEL, id) = NULL;
// 设备捕获的真实国家列表（18 条，真实格式）
static NSString *kCountryListLocal =
@"{\"ts\":1798299907,\"code\":0,\"list\":["
@"{\"id\":1,\"cname\":\"中国大陆\",\"country_id\":\"86\"},"
@"{\"id\":5,\"cname\":\"中国香港特别行政区\",\"country_id\":\"852\"},"
@"{\"id\":2,\"cname\":\"中国澳门特别行政区\",\"country_id\":\"853\"},"
@"{\"id\":3,\"cname\":\"中国台湾\",\"country_id\":\"886\"},"
@"{\"id\":4,\"cname\":\"美国\",\"country_id\":\"1\"},"
@"{\"id\":6,\"cname\":\"比利时\",\"country_id\":\"32\"},"
@"{\"id\":7,\"cname\":\"澳大利亚\",\"country_id\":\"61\"},"
@"{\"id\":8,\"cname\":\"法国\",\"country_id\":\"33\"},"
@"{\"id\":9,\"cname\":\"加拿大\",\"country_id\":\"1\"},"
@"{\"id\":10,\"cname\":\"日本\",\"country_id\":\"81\"},"
@"{\"id\":11,\"cname\":\"新加坡\",\"country_id\":\"65\"},"
@"{\"id\":12,\"cname\":\"韩国\",\"country_id\":\"82\"},"
@"{\"id\":13,\"cname\":\"马来西亚\",\"country_id\":\"60\"},"
@"{\"id\":14,\"cname\":\"英国\",\"country_id\":\"44\"},"
@"{\"id\":15,\"cname\":\"意大利\",\"country_id\":\"39\"},"
@"{\"id\":16,\"cname\":\"德国\",\"country_id\":\"49\"},"
@"{\"id\":18,\"cname\":\"俄罗斯\",\"country_id\":\"7\"},"
@"{\"id\":19,\"cname\":\"新西兰\",\"country_id\":\"64\"}]}";
static void spySaveJson(id self, SEL _cmd, id arg) {
    if (!arg) {
        // nil 兜底：注入本地国家列表——游戏不再拿到 nil，崩溃根除
        magiaFileLog(@"[MagiaSpy] saveJson: 入参 nil——注入本地国家列表");
        arg = kCountryListLocal;
    }
    if (arg) {
        NSString *desc = [arg isKindOfClass:NSString.class] ? (NSString *)arg
                       : [arg isKindOfClass:NSData.class] ? [NSString stringWithFormat:@"<NSData %luB>", (unsigned long)[(NSData *)arg length]]
                       : [NSString stringWithFormat:@"<%@>", [arg class]];
        magiaFileLog(@"[MagiaSpy] saveJson: 入参非空 %@", desc);
    }
    if (realSaveJson) realSaveJson(self, _cmd, arg);
}

static void magiaSaveJsonInstall(void) {
    Class cls = NSClassFromString(@"GSCCountryList");
    if (cls) {
        Method m = class_getInstanceMethod(cls, sel_registerName("saveJson:"));
        if (m) {
            realSaveJson = (void (*)(id, SEL, id))method_getImplementation(m);
            method_setImplementation(m, (IMP)spySaveJson);
            magiaFileLog(@"[MagiaSpy] GSCCountryList saveJson: 已接管");
        }
    }
}

__attribute__((constructor))
static void magiaSaveJsonInit(void) {
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(1 * NSEC_PER_SEC)),
                   dispatch_get_main_queue(), ^{ magiaSaveJsonInstall(); });
}


// ---- v2：SDK 生命周期纯日志钩子（不改行为） ----
static void (*realDidInitSDKSuccess)(id, SEL) = NULL;

extern "C" void magiaNoteSDKReceiver(id receiver);
static void spyDidInitSDKSuccess(id self, SEL _cmd) {
    magiaNoteSDKReceiver(self);
    magiaStage(@"sdk",@"callback_receiver",YES,
        [NSString stringWithFormat:@"class=%@ check_observer=%s", NSStringFromClass(object_getClass(self)),
         realCheckLogin ? "ready" : "early_gap"]);
    int attempt = ++magiaSdkAttemptSeq;
    magiaStage(@"sdk", @"didInitSDKSuccess_enter", YES, [NSString stringWithFormat:@"attempt=%d", attempt]);
    magiaFileLog(@"[MagiaSdkLife] didInitSDKSuccess 进入 attempt=%d", attempt);
    uint64_t t0 = magiaClockMs();
    if (realDidInitSDKSuccess) realDidInitSDKSuccess(self, _cmd);
    magiaStage(@"sdk", @"didInitSDKSuccess_return", YES, [NSString stringWithFormat:@"attempt=%d dur_ms=%llu", attempt, (unsigned long long)(magiaClockMs() - t0)]);
    magiaFileLog(@"[MagiaSdkLife] didInitSDKSuccess 返回 attempt=%d dur=%llu", attempt, (unsigned long long)(magiaClockMs() - t0));
}
static void (*realDidGetUserInfoSuccess)(id, SEL, id) = NULL;
static void spyDidGetUserInfoSuccess(id self, SEL _cmd, id auth) {
    magiaStage(@"sdk", @"userInfo_success", YES, nil);
    if (realDidGetUserInfoSuccess) realDidGetUserInfoSuccess(self, _cmd, auth);
}
static void (*realDidGetUserInfoFailure)(id, SEL, id) = NULL;
static void spyDidGetUserInfoFailure(id self, SEL _cmd, id err) {
    magiaStage(@"sdk", @"userInfo_failure", NO, err ? NSStringFromClass(object_getClass(err)) : @"none");
    if (realDidGetUserInfoFailure) realDidGetUserInfoFailure(self, _cmd, err);
}
static void (*realDidLoginSuccess)(id, SEL, id, id) = NULL;
static void spyDidLoginSuccess(id self, SEL _cmd, id ak, id uid) {
    magiaStage(@"sdk", @"login_success", YES, nil);
    if (realDidLoginSuccess) realDidLoginSuccess(self, _cmd, ak, uid);
}
static void (*realDidLoginFailure)(id, SEL, id) = NULL;
static void spyDidLoginFailure(id self, SEL _cmd, id err) {
    magiaStage(@"sdk", @"login_failure", NO, err ? NSStringFromClass(object_getClass(err)) : @"none");
    if (realDidLoginFailure) realDidLoginFailure(self, _cmd, err);
}

static BOOL magiaSdkLifeInstalled = NO;
static void magiaSdkLifeInstall(void) {
    if (magiaSdkLifeInstalled) return;
    Class cls = NSClassFromString(@"CBLGameSdkWrapper");
    if (!cls) { magiaFileLog(@"[MagiaSdkLife] 类不存在"); return; }
    magiaSdkLifeInstalled = YES;
    Method m;
    if ((m = class_getInstanceMethod(cls, sel_registerName("didInitSDKSuccess")))) {
        realDidInitSDKSuccess = (void (*)(id, SEL))method_getImplementation(m);
        method_setImplementation(m, (IMP)spyDidInitSDKSuccess);
    }
    if ((m = class_getInstanceMethod(cls, sel_registerName("didGetUserInfoSuccessWithBLAuth:")))) {
        realDidGetUserInfoSuccess = (void (*)(id, SEL, id))method_getImplementation(m);
        method_setImplementation(m, (IMP)spyDidGetUserInfoSuccess);
    }
    if ((m = class_getInstanceMethod(cls, sel_registerName("didGetUserInfoFailureWithError:")))) {
        realDidGetUserInfoFailure = (void (*)(id, SEL, id))method_getImplementation(m);
        method_setImplementation(m, (IMP)spyDidGetUserInfoFailure);
    }
    if ((m = class_getInstanceMethod(cls, sel_registerName("didLoginSuccessWithAccessKey:uid:")))) {
        realDidLoginSuccess = (void (*)(id, SEL, id, id))method_getImplementation(m);
        method_setImplementation(m, (IMP)spyDidLoginSuccess);
    }
    if ((m = class_getInstanceMethod(cls, sel_registerName("didLoginFailureWithError:")))) {
        realDidLoginFailure = (void (*)(id, SEL, id))method_getImplementation(m);
        method_setImplementation(m, (IMP)spyDidLoginFailure);
    }
    magiaFileLog(@"[MagiaSdkLife] SDK 生命周期钩子已装（纯日志）");
}

static int magiaSdkLifeTries = 0;
static void magiaSdkLifeInstallRetry(void) {
    Class cls = NSClassFromString(@"CBLGameSdkWrapper");
    if (cls) { magiaSdkLifeInstall(); return; }
    if (++magiaSdkLifeTries < 200) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.1 * NSEC_PER_SEC)),
                       dispatch_get_main_queue(), ^{ magiaSdkLifeInstallRetry(); });
    } else {
        magiaFileLog(@"[MagiaSdkLife] 200 次未等到 CBLGameSdkWrapper 类，观测放弃");
    }
}

__attribute__((constructor))
static void magiaSdkLifeInit(void) {
    // 立即开始探测（SDK 回调在启动 ~2 秒即发生，1 秒延迟会漏记）
    magiaSdkLifeInstallRetry();
}
