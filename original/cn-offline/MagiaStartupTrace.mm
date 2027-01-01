// V10: read-only scene snapshots. No scene creation, no changes to the render loop.
#import <UIKit/UIKit.h>
#import <mach-o/dyld.h>
#import <mach-o/loader.h>
#import <dlfcn.h>
#include <string.h>
#include "MagiaDiagnostics56.h"
#import "MagiaMaintenance.h"
#import <mach/mach.h>

extern "C" void magiaStage(NSString *, NSString *, BOOL, NSString *);
extern "C" BOOL magiaEngineIsReady(void);

static NSString *imageUUID(const struct mach_header *header) {
    if (!header || header->magic != MH_MAGIC_64) return @"unavailable";
    const auto *h = (const struct mach_header_64 *)header;
    const auto *cmd = (const struct load_command *)(h + 1);
    for (uint32_t i = 0; i < h->ncmds; i++) {
        if (cmd->cmd == LC_UUID)
            return [[NSUUID alloc] initWithUUIDBytes:((const struct uuid_command *)cmd)->uuid].UUIDString;
        cmd = (const struct load_command *)((const char *)cmd + cmd->cmdsize);
    }
    return @"unavailable";
}

struct SceneAPI {
    using Query = bool (*)(void *, int);
    void **manager;
    void **config;
    const unsigned char *needsSDK;
    Query exists, visible;
};
static SceneAPI api = {};
static NSString *coverage;

static void configureScenes(void) {
    NSString *uuid = imageUUID(_dyld_get_image_header(0));
    Dl_info info = {};
    dladdr((const void *)&configureScenes, &info);
    NSString *module = imageUUID((const struct mach_header *)info.dli_fbase);
    // Only the CN build whose createSceneLayer switch and query ABI were checked.
    if (![uuid isEqualToString:@"57BF2F10-9D72-3BF1-84C0-FF8775DF451D"]) {
        coverage = @"unsupported_main_uuid";
    } else {
        api.manager = (void **)dlsym(RTLD_MAIN_ONLY, "_ZN17SceneLayerManager9_instanceE");
        api.config = (void **)dlsym(RTLD_MAIN_ONLY, "_ZN10GameConfig9_instanceE");
        api.needsSDK = (const unsigned char *)dlsym(RTLD_MAIN_ONLY, "_ZN17StartUpSceneLayer14s_bNeedInitSdkE");
        api.exists = (SceneAPI::Query)dlsym(RTLD_MAIN_ONLY, "_ZN17SceneLayerManager7isExistE15ESceneLayerType");
        api.visible = (SceneAPI::Query)dlsym(RTLD_MAIN_ONLY, "_ZN17SceneLayerManager9isVisibleE15ESceneLayerType");
        coverage = api.manager && api.exists && api.visible ? @"available" : @"missing_exports";
    }
    magiaStage(@"scene", @"coverage", api.manager && api.exists && api.visible,
        [NSString stringWithFormat:@"main_uuid=%@ module_uuid=%@ query=%@ config_symbol=%d sdk_symbol=%d",
         uuid, module, coverage, api.config != nullptr, api.needsSDK != nullptr]);
}

// CN 2.2.1 (92) only. Read from our own process without retaining game objects.
// A mismatched vtable, unmapped field or new build must produce unknown, never code 0.
template<typename T> static bool field(uintptr_t p, size_t offset, T &out) {
    if (!p || p > UINTPTR_MAX - offset - sizeof(T)) return false;
    vm_size_t size = 0;
    return vm_read_overwrite(mach_task_self(),p+offset,sizeof(T),
        (vm_address_t)&out,&size)==KERN_SUCCESS && size==sizeof(T);
}

static bool hasTable(uintptr_t object, uintptr_t relative) {
    uintptr_t table = 0;
    return field(object,0,table) && table == (uintptr_t)_dyld_get_image_header(0)+relative;
}

using SceneLookup7112 = void *(*)(const void *,int);
static SceneLookup7112 sceneLookup7112(uintptr_t manager, uintptr_t &root) {
    uintptr_t table=0, child=0;
    // Same const getChildByTag call as SceneLayerManager::isExist. The method
    // is local to this image. Check both the actual dispatch slot and the RVA.
    if (!field(manager,8,root) || !hasTable(root,0xf9ed68) ||
        !field(root,0,table) || !field(table,552,child) ||
        child != (uintptr_t)_dyld_get_image_header(0)+0x960d88)
        return nullptr;
    return (SceneLookup7112)child;
}

// Build 92 only. Sample at the existing layer check/callback, with no
// touch interception or scene changes. Mode 2 is the result button, not
// a tap count. Read only the queue length, never the linked list.
extern "C" int magiaGachaSkip7112(int *pending) {
    uintptr_t manager=0,root=0,param=0;
    if (!pending || ![NSThread isMainThread] ||
        !field((uintptr_t)api.manager,0,manager)) return -1;
    auto lookup=sceneLookup7112(manager,root);
    if (!lookup) return -1;
    uintptr_t layer=(uintptr_t)lookup((const void *)root,17);
    int mode=-1;
    uint64_t count=0;
    if (!hasTable(layer,0xfa7b68) || !field(layer,0x320,mode) || mode<0 || mode>2 ||
        !field(layer,0x2f8,param) || !hasTable(param,0xf82698) ||
        !field(param,0x68,count) || count>100) return -1;
    *pending=(int)count;
    return mode;
}

#if MG_DIAGNOSTICS56
// Build 92 getURI and getDomain return copies of Apple libc++ strings at
// +40 and +64. Read bounded snapshots. Never log userinfo, query or fragment.
static NSString *sessionText(uintptr_t session, size_t offset) {
    struct Storage { unsigned char bytes[24]; } a={}, b={};
    if (!field(session,offset,a)) return nil;
    uint64_t length=a.bytes[23];
    const void *bytes=a.bytes;
    unsigned char scratch[2048];
    if (length & 128) {
        uintptr_t ptr=0;
        memcpy(&ptr,a.bytes,8);
        memcpy(&length,a.bytes+8,8);
        if (!ptr || !length || length>sizeof(scratch)) return nil;
        vm_size_t readSize=0;
        if (vm_read_overwrite(mach_task_self(),ptr,length,(vm_address_t)scratch,&readSize)
            !=KERN_SUCCESS || readSize!=length) return nil;
        bytes=scratch;
    } else if (length>22) return nil;
    if (!field(session,offset,b) || memcmp(&a,&b,sizeof(a))) return nil;
    return [[NSString alloc] initWithBytes:bytes length:length encoding:NSUTF8StringEncoding];
}

static NSString *endpoint(uintptr_t session) {
    NSString *uri=sessionText(session,40);
    NSString *domain=sessionText(session,64);
    NSURLComponents *parts=uri.length ? [NSURLComponents componentsWithString:uri] : nil;
    NSString *scheme=parts.scheme.lowercaseString;
    BOOL tls=[scheme isEqualToString:@"https"];
    BOOL http=[scheme isEqualToString:@"http"];
    NSString *host=parts.host.lowercaseString;
    NSCharacterSet *bad=[[NSCharacterSet characterSetWithCharactersInString:
        @"abcdefghijklmnopqrstuvwxyz0123456789.:-"] invertedSet];
    if (!host.length || host.length>253 || [host rangeOfCharacterFromSet:bad].location!=NSNotFound)
        host=@"unknown";
    NSString *path=parts.percentEncodedPath;
    NSString *route=([path isEqualToString:@MAGIA_CONFIG_PATH] ||
                     [path isEqualToString:@"/magica/api/system/native/getDomainPath"] ||
                     [path isEqualToString:@"/magica/index.html"]) ?
        path : (!path.length || [path isEqualToString:@"/"] ? @"root_or_empty" : @"other");
    return [NSString stringWithFormat:
        @"endpoint_scheme=%@ host=%@ port=%@ route=%@ domain_present=%d service=network",
        (tls || http) ? scheme : @"unknown",host,
        parts.port.stringValue ?: (tls ? @"443" : (http ? @"80" : @"unknown")),route,domain.length>0];
}

static NSString *nativeState(void *manager, BOOL enter, BOOL error) {
    if (!enter && !error) return @"inactive";
    uintptr_t root=0;
    auto lookup=sceneLookup7112((uintptr_t)manager,root);
    if (!lookup) return @"unsupported_layout";
    uintptr_t session=0, failed=0;
    NSMutableString *s=[NSMutableString stringWithString:@"sample"];
    if (enter) {
        uintptr_t layer=(uintptr_t)lookup((const void *)root,4);
        int retries=0;
        if (hasTable(layer,0xf6c0b0) && field(layer,744,retries) &&
            field(layer,736,session) && hasTable(session,0xf5fc30)) {
            // Snapshot scalar queue lengths only. Never pop or follow queue nodes.
            int status=0;
            uint64_t requests=0,responses=0,errors=0;
            [s appendFormat:@" retries=%d %@",retries,endpoint(session)];
            if (field(session,36,status) && field(session,112,requests) &&
                field(session,136,responses) && field(session,160,errors))
                [s appendFormat:@" status_raw=%d request_q=%llu response_q=%llu error_q=%llu",
                    status,(unsigned long long)requests,(unsigned long long)responses,(unsigned long long)errors];
            else [s appendString:@" queues=unknown"];
        } else {
            session=0;
            [s appendString:@" session=unknown"];
        }
    }
    if (error) {
        uintptr_t layer=(uintptr_t)lookup((const void *)root,28),info=0;
        int tag=0,code=0;
        if (hasTable(layer,0xfa0320) && field(layer,736,info) && hasTable(info,0xf538c8)
            && field(info,36,tag) && tag==28 && field(info,40,code)) {
            int same=-1;
            if (session && field(info,48,failed) && failed && hasTable(failed,0xf5fc30))
                same=(session==failed);
            // getMessage(int) mapping, not proof that the dialog was rendered.
            [s appendFormat:@" code=%d same_enter_session=%d mapped_message=%@",code,same,
                (code==500 || code==-1) ? @"连接网络失败。" : @"网络连接失败。要尝试再次连接吗？"];
        } else [s appendString:@" code=unknown"];
    }
    return s;
}
#endif

// SceneLayerManager::createSceneLayer, CN 2.2.1 build 92. Multiple layers may coexist.
extern "C" int magiaMovieVisible22(void) {
    void *manager = api.manager ? *api.manager : nullptr;
    if (!manager || !api.exists || !api.visible) return -1;
    // Only an absent layer may trigger web recovery. A hidden native movie
    // still owns its decoder and callback during scene transitions.
    if (!api.exists(manager,21)) return 0;
    return api.visible(manager,21) ? 1 : -1;
}

// A hidden scene still owns the draw. A GachaResult callback can arrive
// while the layer is still observable, so do not use a snapshot to veto it.
extern "C" int magiaGachaState551(void) {
    void *manager=api.manager?*api.manager:nullptr;
    if(!manager||!api.exists||!api.visible)return -1;
    if(!api.exists(manager,17))return 0;
    return api.visible(manager,17)?1:2;
}

// During replay the WebView remains hidden until the quest layer is gone.
extern "C" BOOL magiaReplayPopped60(void) {
    if (![NSThread isMainThread] || !api.manager || !api.exists) return NO;
    void *manager=*api.manager;
    return manager && !api.exists(manager,13) && !api.exists(manager,26);
}

// A hidden quest layer still belongs to the result view. Unknown state
// cannot authorize a return to MyPage. Independent of the diagnostic timer.
extern "C" BOOL magiaQuestPopped481(void) {
    if (![NSThread isMainThread] || !api.manager || !api.exists || !api.visible) return NO;
    void *manager=*api.manager;
    constexpr int web=2, quest=13, loading=26, error=27, networkError=28;
    return manager && api.exists(manager,web) && api.visible(manager,web) &&
        !api.exists(manager,quest) && !api.exists(manager,loading) &&
        !api.exists(manager,error) && !api.exists(manager,networkError);
}

#if MG_DIAGNOSTICS56
static void sampleScenes(BOOL force) {
    static NSString *previous;
    static const char *names[] = {
        "Debug","Camera","Web","StartUp","EnterGame","Prologue","AnotherQuest","Top",
        "StoryRaid","Branch","SingleRaid","Dungeon","Raid","QuestBattle","UnitTest",
        "Evolution","Memoria","Gacha","Story","StoryViewer","Live2D","Movie","Download",
        "SelectURL","StoredData","Input","Loading","Error","NetworkError","Exit","Tap","Emotion","Ending"
    };
    void *manager = api.manager ? *api.manager : nullptr;
    BOOL ready = manager && api.exists && api.visible;
    NSMutableArray *layers = [NSMutableArray array];
    BOOL enter=NO,error=NO;
    if (ready) {
        for (int i = 0; i < 33; ++i) {
            if (api.exists(manager, i)) {
                if (i==4) enter=YES;
                if (i==28) error=YES;
                [layers addObject:[NSString stringWithFormat:@"%s:%s", names[i], api.visible(manager,i) ? "shown" : "hidden"]];
            }
        }
    }
    NSString *state = [NSString stringWithFormat:@"query=%@ manager=%d config_instance=%d sdk_init_flag=%d host_ready=%d layers=%@",
        coverage, api.manager ? (manager != nullptr) : -1, api.config ? (*api.config != nullptr) : -1,
        api.needsSDK ? (int)*api.needsSDK : -1, magiaEngineIsReady(),
        ready ? (layers.count ? [layers componentsJoinedByString:@","] : @"none") : @"unobserved"];
    if (force || ![previous isEqualToString:state]) magiaStage(@"scene", @"scene_snapshot", ready, state);
    if (ready && previous && ![previous isEqualToString:state])
        magiaStage(@"scene",@"scene_transition",YES,state);
    previous = state;
    static NSString *lastNative;
    NSString *snapshot = ready ? nativeState(manager,enter,error) : @"unobserved";
    NSString *detail = [NSString stringWithFormat:@"enter=%d network_error=%d host_ready=%d native=%@",
        enter,error,magiaEngineIsReady(),snapshot];
    if (force || ![lastNative isEqualToString:detail])
        magiaStage(@"enter", @"native_snapshot",ready && ![snapshot hasPrefix:@"unsupported"]
            && ![snapshot containsString:@"unknown"],detail);
    // State transitions only. Sampling cannot prove absence of short retries.
    static BOOL sawError=NO, sawReady=NO, previousError=NO;
    if (ready) {
        BOOL host=magiaEngineIsReady();
        if (error) sawError=YES;
        if (sawError && (force || host!=sawReady || error!=previousError))
            magiaStage(@"enter",@"recovery_sample",YES,[NSString stringWithFormat:
                @"host_ready=%d error_layer=%d enter=%d transition=%@",host,error,enter,
                error!=previousError ? (error ? @"appeared" : @"cleared") :
                (host!=sawReady ? @"host_changed" : @"checkpoint")]);
        sawReady=host;
        previousError=error;
    }
    lastNative=detail;
}

static void dumpViews(void) {
    NSMutableOrderedSet<UIWindow *> *wins = [NSMutableOrderedSet orderedSet];
    if (@available(iOS 13.0, *)) {
        for (UIScene *scene in UIApplication.sharedApplication.connectedScenes)
            if ([scene isKindOfClass:UIWindowScene.class])
                [wins addObjectsFromArray:((UIWindowScene *)scene).windows];
    }
    [wins addObjectsFromArray:UIApplication.sharedApplication.windows];
    for (UIWindow *win in wins) {
        NSMutableArray<UIView *> *queue = [NSMutableArray arrayWithObject:win];
        NSMutableArray *parents = [NSMutableArray arrayWithObject:@(-1)];
        NSUInteger i = 0;
        while (i < queue.count) {
            UIView *v = queue[i];
            for (UIView *child in v.subviews) {
                [queue addObject:child];
                [parents addObject:@(i)];
            }
            ++i;
        }
        for (NSUInteger start = 0; start < queue.count; start += 24) {
            NSMutableString *s = [NSMutableString stringWithFormat:@"window=%lu key=%d level=%.1f vc=%@ count=%lu",
                (unsigned long)[wins indexOfObject:win],win.isKeyWindow,win.windowLevel,
                win.rootViewController ? NSStringFromClass(win.rootViewController.class) : @"none", (unsigned long)queue.count];
            for (NSUInteger j=start; j<MIN(start+24,queue.count); j++) {
                UIView *v=queue[j];
                [s appendFormat:@" %lu<%@:%@(hidden=%d,alpha=%.2f,input=%d)",(unsigned long)j,
                    parents[j],NSStringFromClass(v.class),v.hidden,v.alpha,v.userInteractionEnabled];
            }
            magiaStage(@"ui",@"layer_tree",YES,s);
        }
    }
}

#endif

__attribute__((constructor))
static void magiaStartupTraceInit(void) {
    dispatch_async(dispatch_get_main_queue(), ^{
        // Required by movie, gacha and retirement checks in both builds.
        configureScenes();
#if MG_DIAGNOSTICS56
        // Main queue only. Log transitions plus checkpoints; never infer a callback from a snapshot.
        static dispatch_source_t timer;
        timer = dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER,0,0,dispatch_get_main_queue());
        dispatch_source_set_timer(timer, DISPATCH_TIME_NOW, NSEC_PER_SEC, 100*NSEC_PER_MSEC);
        double start = [NSProcessInfo processInfo].systemUptime;
        dispatch_source_set_event_handler(timer, ^{
            if ([NSProcessInfo processInfo].systemUptime-start > 30) {
                dispatch_source_cancel(timer);
                timer = nil;
                return;
            }
            if (UIApplication.sharedApplication.applicationState == UIApplicationStateActive)
                sampleScenes(NO);
        });
        dispatch_resume(timer);
        const int marks[] = {5,15};
        for (int m : marks) {
            dispatch_after(dispatch_time(DISPATCH_TIME_NOW,(int64_t)m*NSEC_PER_SEC),dispatch_get_main_queue(), ^{
                magiaStage(@"ui",@"layer_mark",YES,[NSString stringWithFormat:@"t=%ds",m]);
                if (UIApplication.sharedApplication.applicationState == UIApplicationStateActive) {
                    sampleScenes(YES);
                    dumpViews();
                }
            });
        }
#endif
    });
}

extern "C" void magiaLayers24(void) {
#if MG_DIAGNOSTICS56
    dispatch_async(dispatch_get_main_queue(),^{sampleScenes(YES);});
#endif
}

// Same CN engine calls as SPFXNode::loadFromFile, before SPFXArmature can
// dereference a failed node. Never attach the probe to a scene or start it.
extern "C" BOOL magiaProbe251(NSArray<NSString *> *paths) {
    using Exists=bool (*)(const char *);
    using Load=void *(*)(const char *,void *,const char *,int,const char *);
    using Create=void *(*)(void *,const void *,void *,const char *,int,const char *);
    using Error=bool (*)(void *);
    using Drop=void (*)(void *);
    static const auto exists=(Exists)dlsym(RTLD_MAIN_ONLY,"_ZN9LbUtility11isExistFileEPKc");
    static const auto load=(Load)dlsym(RTLD_MAIN_ONLY,"_Z30SPFXEngine_CreateData_FromFilePKcPvS0_iS0_");
    static const auto create=(Create)dlsym(RTLD_MAIN_ONLY,"_Z25SPFXEngine_CreateInstanceP15SPFXEngine_DataPK37SPFXEngine_InstanceCallbackParametersPvPKciS6_");
    static const auto dataError=(Error)dlsym(RTLD_MAIN_ONLY,"_Z22SPFXEngine_IsLoadErrorP15SPFXEngine_Data");
    static const auto instanceError=(Error)dlsym(RTLD_MAIN_ONLY,"_Z30SPFXEngine_IsLoadErrorInstanceP19SPFXEngine_Instance");
    static const auto dropInstance=(Drop)dlsym(RTLD_MAIN_ONLY,"_Z25SPFXEngine_DeleteInstanceP19SPFXEngine_Instance");
    static const auto dropData=(Drop)dlsym(RTLD_MAIN_ONLY,"_Z21SPFXEngine_DeleteDataP15SPFXEngine_Data");
    if(![NSThread isMainThread]||![imageUUID(_dyld_get_image_header(0)) isEqual:@"57BF2F10-9D72-3BF1-84C0-FF8775DF451D"]||
       !exists||!load||!create||!dataError||!instanceError||!dropData||!dropInstance||!paths.count){
        magiaStage(@"resource",@"spfx_probe251",NO,@"unsupported");return NO;
    }
    for(NSString *path in paths){
        const char *file=path.UTF8String;
        bool found=exists(file);
        void *data=found?load(file,nullptr,__FILE__,__LINE__,__func__):nullptr;
        bool ready=data&&!dataError(data);
        void *instance=ready?create(data,nullptr,nullptr,__FILE__,__LINE__,__func__):nullptr;
        bool valid=instance&&!instanceError(instance);
        if(instance)dropInstance(instance);
        if(data)dropData(data);
        if(MG_DIAGNOSTICS56||!valid)
            magiaStage(@"resource",@"spfx_probe251",valid,[NSString stringWithFormat:@"path=%@ found=%d data=%d instance=%d",path,found,ready,valid]);
        if(!valid)return NO;
    }
    return YES;
}

#include "MagiaHitSkills.hpp"
#include "MagiaAuto66.hpp"
#include "MagiaResume532.hpp"
void mgactive::reportSuperior36(int state) {
#if MG_DIAGNOSTICS56
    if(state>=2){
        magiaStage(@"battle",@"superior_path53",YES,state==2?@"trigger":state==3?@"ordinary":@"enhanced");
        return;
    }
    magiaStage(@"battle",@"superior_query36",YES,state<0?@"begin":state?@"active":@"inactive");
#endif
}
void mgactive::reportHit(HitNotice event,int value) {
#if MG_DIAGNOSTICS56
    // One per kind per battle. Marker eligibility alone does not indicate
    // that a special ticket actually spent Charge.
    switch(event){
        case HitNotice::Shield: case HitNotice::Mp:
            magiaStage(@"battle",event==HitNotice::Shield?@"barrier_absorb":@"mp_damaged",YES,
                       [NSString stringWithFormat:@"amount=%d",value]);
            break;
        case HitNotice::ChargeMarker:
            magiaStage(@"battle",@"charge_marker531",YES,[NSString stringWithFormat:@"disc=%d",value]);
            break;
        case HitNotice::Reflect:
            magiaStage(@"battle",@"reflect531",YES,value?@"source_alive":@"source_dead");
            break;
    }
#endif
}

// The CN92 game stores these battle dispatch entries in writable __DATA.
// Never change page permissions or executable instructions.
// Discovery must not modify the dispatch table. Revalidate ownership before
// each transition, including restoration when the native battle closes.
enum Hit35 { Barrier35=1, Mp35=2, Keep35=4, Superior35=8, Reflect35=16, Modifier35=32, Bad532=64, Save532=128, Auto66=256 };
static int hitMask35(id mapping){
    if([mapping isKindOfClass:NSDictionary.class])
        return [mapping[@"sub"] isEqual:@"DAMAGE_UP_BAD_NUM"]?Bad532:Modifier35;
    if([mapping isEqual:@"GUARD_BAD532"])return Bad532;
    if([mapping isEqual:@"BARRIER"])return Barrier35;
    if([mapping isEqual:@"MP_PLUS_DAMAGED"])return Mp35;
    if([mapping isEqual:@"NO_COST_CHARGE"])return Keep35;
    if([mapping isEqual:@"IMITATE_ATTRIBUTE"])return Superior35;
    if([mapping isEqual:@"REFLECT_DEBUFF"])return Reflect35;
    return 0;
}
static NSDictionary *hitDispatch34(int enable) {
    using namespace mgactive;
    if(!image||![NSThread isMainThread])return @{};
    static int installed=0;
    if(!installed&&enable==0)return @{};
    NSDictionary *available=@{};
    const unsigned calls[]={0x195fcc,0x196028,0x2bd610,0x2c1154,0x2bdd70,0x2bd4d8,0x2be450,0x2be650,0x2beae8,0x2beafc};
    for(unsigned call:calls){
        unsigned op=0;
        if(!field((uintptr_t)image,call,op)||op!=0xd63f0100)return available;
    }
    const unsigned roundSites[][2]={{0x23d24,0xf9400c00},{0x2bf5c8,0x1400001e},
        {0x2bf5d8,0x2d4a33eb},{0x2bf640,0x910103e1},{0x2bf644,0xa9005436},
        {0x2bf64c,0x2d02302b},{0x2bf650,0xb900183f},{0x2bf654,0xd63f0100},
        {0x2bf658,0x17ffffdd},{0x2bf69c,0xbd405be1},{0x2bf6a0,0x1e212800},{0x2bf710,0x1e264128}};
    const unsigned saveSites[][2]={{0x1880c0,0x79000928},{0x1882a0,0x97fef55d},
        {0x11ca64,0xb9001128},{0x11cae4,0xb9001b20},{0x11cc18,0xb9401397},{0x11cca0,0x97ff5657},
        {0x244aa0,0xd63f0100},{0x245620,0xd63f0120},{0x1416d4,0x97fb8d2b},{0x141684,0xaa048035},{0x1416c4,0x2a1503e1},{0x1416d8,0xcb558001},
        {0x1416e8,0xd63f0100},{0x140cb4,0xa9be4ff4},{0x140e10,0xd10103ff},{0x140ddc,0xa9be4ff4}};
    const unsigned badSites[][2]={{0xf2718,0xf9404902},{0xf272c,0xd61f0040},
        {0xf27e4,0x54000d08},{0xf2984,0xd2800014},{0xf2988,0x17ffff63},{0x2690a4,0xa9bd57f6},
        {0x269188,0xf9400401},{0x269194,0xa9be4ff4},{0x11f2f0,0xf9000a68},{0x11deb8,0x9102a000},
        {0x237c04,0xb240b508},{0x1c6370,0x34000108},{0x11cca0,0x97ff5657},{0x23af40,0xf9403508},
        {0x23af48,0xd63f0100},{0xc4068,0xd101c3ff},{0x2b60dc,0x528005e0}};
    const unsigned autoSites66[][2]={
        {0xaa6fc,0x54ac7e20},{0x36c0,0x7100069f},{0x291310,0x17f5c910},{0x23c888,0x97f71b9e},
        {0xf125c,0xa9bd57f6},{0xf12c0,0x1403b3a8},{0xf13bc,0xa947d414},{0xf1400,0xa9bc5ff8},
        {0xf14a8,0x94020f80},{0xf14d0,0x94020f4f},{0x11dec8,0xb940e800},{0x122394,0xf9400c00},
        {0x174bb4,0xf9401268},{0x175184,0x91004015},{0x175188,0xf9400c16},{0x1751ac,0xf9400ac0},{0x1c081c,0xb9407008},
        {0x23d0c,0xb9400800},{0x23d24,0xf9400c00},{0x23a34,0x528000a1},{0x23a44,0x52800108},
        {0x196070,0xf9400401},{0x196078,0x17fd6cb0},{0x14d9c,0xf9400401},{0x2d76c0,0x52800000}};
    const auto matches=[](const auto &sites){
        for(const auto &site:sites){
            unsigned op=0;
            if(!field((uintptr_t)image,site[0],op)||op!=site[1])return false;
        }
        return true;
    };
    if(!matches(roundSites)||!matches(saveSites)||!matches(badSites)||!matches(autoSites66))return available;
    struct Dispatch { unsigned slot,original; uintptr_t handler; };
    Dispatch slots[]={
        {0xf86058,0x19606c,(uintptr_t)mgactive::scanBlast66},
        {0xf54928,0x14d98,(uintptr_t)mgactive::scanCritical66},
        {0xfa1a38,0x2d76c0,(uintptr_t)mgactive::scanDoppel66},
        {0xf82f18,0x185598,(uintptr_t)mgactive::afterSave532},
        {0xf83ac8,0x187fd8,(uintptr_t)mgactive::packAct532},
        {0xf83ad0,0x1881a0,(uintptr_t)mgactive::unpackAct532},
        {0xf750a8,0x11dee0,(uintptr_t)mgactive::setBehavior532},
        {0xf75080,0x11deb8,(uintptr_t)mgactive::getCondition532},
        {0xf75098,0x11ded0,(uintptr_t)mgactive::setTrigger},
        {0xf87ba0,0x1bbdcc,(uintptr_t)mgactive::setDamage},
        {0xf87bc0,0x1bbdec,(uintptr_t)mgactive::setGaugeMp},
        {0xf87bd0,0x1bbdfc,(uintptr_t)mgactive::setEffectValueMp},
        {0xf86038,0x196050,(uintptr_t)mgactive::resolveBlast},
        {0xf61d80+104,0x23d84,(uintptr_t)mgactive::discType},
        {0xf67750+96,0xbc9c0,(uintptr_t)mgactive::combatAlignment},
        {0xf7f738+96,0xbc9c0,(uintptr_t)mgactive::combatAlignment},
        {0xf9be80+96,0xbc9c0,(uintptr_t)mgactive::combatAlignment},
        // Attack, Magia, Doppel, skill, pursuit and counter tickets.
        {0xf61d80+40,0x23d24,(uintptr_t)mgactive::ticketUnit},
        {0xf5c020+40,0x23d24,(uintptr_t)mgactive::ticketUnit},
        {0xf57498+40,0x23d24,(uintptr_t)mgactive::ticketUnit},
        {0xfa0bb0+40,0x23d24,(uintptr_t)mgactive::ticketUnit},
        {0xf6b0f0+40,0x23d24,(uintptr_t)mgactive::ticketUnit},
        {0xf92d20+40,0x23d24,(uintptr_t)mgactive::ticketUnit},
        {0xf88ce0+40,0x23d24,(uintptr_t)mgactive::ticketUnit},
        // CN debuff classes sharing the same native resolve implementation.
        {0xfabeb0+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff},
        {0xf588b0+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff},
        {0xf73128+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff},
        {0xf6e4e8+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff},
        {0xf5cfc8+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff},
        {0xf6cf80+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff},
        {0xf6e828+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff},
        {0xf57730+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff},
        {0xf9e660+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff},
        {0xf80b48+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff},
        {0xf95da8+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff},
        {0xf9ac28+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff},
        {0xf8b738+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff},
        {0xf95e48+32,0x2b634c,(uintptr_t)mgactive::resolveDebuff}
    };
    // Match handlers, not table order. A single passive must not replace
    // unrelated ticket, gauge, targeting or debuff methods for the whole scene.
    const auto selected=[](const Dispatch &d,int mask)->bool{
        if(d.handler==(uintptr_t)mgactive::scanBlast66||d.handler==(uintptr_t)mgactive::scanCritical66||
           d.handler==(uintptr_t)mgactive::scanDoppel66)return mask&Auto66;
        if(d.handler==(uintptr_t)mgactive::afterSave532)return mask&Save532;
        if(d.handler==(uintptr_t)mgactive::packAct532||d.handler==(uintptr_t)mgactive::unpackAct532)
            return mask&(Barrier35|Reflect35);
        if(d.handler==(uintptr_t)mgactive::setBehavior532||d.handler==(uintptr_t)mgactive::getCondition532)
            return mask&Bad532;
        if(d.handler==(uintptr_t)mgactive::setTrigger)return mask&(Barrier35|Mp35|Keep35|Superior35|Reflect35);
        if(d.handler==(uintptr_t)mgactive::setDamage)return mask&Barrier35;
        if(d.handler==(uintptr_t)mgactive::setGaugeMp||d.handler==(uintptr_t)mgactive::setEffectValueMp)
            return mask&Mp35;
        if(d.handler==(uintptr_t)mgactive::resolveBlast)return mask&Barrier35;
        if(d.handler==(uintptr_t)mgactive::discType)return mask&Keep35;
        if(d.handler==(uintptr_t)mgactive::combatAlignment)return mask&Superior35;
        if(d.handler==(uintptr_t)mgactive::ticketUnit)return mask&(Superior35|Modifier35|Bad532);
        if(d.handler==(uintptr_t)mgactive::resolveDebuff)return mask&(Reflect35|Modifier35);
        return false;
    };
    for(const auto &d:slots){
        vm_address_t address=(vm_address_t)(image+d.slot),start=address;
        vm_size_t size=0;
        vm_region_basic_info_data_64_t info={};
        mach_msg_type_number_t n=VM_REGION_BASIC_INFO_COUNT_64;
        mach_port_t object=MACH_PORT_NULL;
        kern_return_t ok=vm_region_64(mach_task_self(),&start,&size,VM_REGION_BASIC_INFO_64,
                                     (vm_region_info_t)&info,&n,&object);
        if(object!=MACH_PORT_NULL)mach_port_deallocate(mach_task_self(),object);
        uintptr_t current=0;
        if(ok!=KERN_SUCCESS||start>address||size<address-start+sizeof current||
           !(info.protection&VM_PROT_WRITE)||(info.protection&VM_PROT_EXECUTE)||
           !field((uintptr_t)image,d.slot,current)||current!=(selected(d,installed)?d.handler:(uintptr_t)(image+d.original))){
            magiaStage(@"battle",@"hit_bind",NO,@"CN92 dispatch mismatch");
            return available;
        }
    }
    NSMutableDictionary *ids=[NSMutableDictionary dictionary];
    for(int key:shieldIds)ids[@(key).stringValue]=@"BARRIER";
    const unsigned mpSites[][2]={{0x2bdd54,0xf9402908},{0x2bdd5c,0xd63f0100},
        {0x2aef14,0xf9402908},{0x2aef20,0xd63f0100},{0x1bbdf4,0xb9403400},
        {0x1bbdfc,0xb9003401},{0x2bdd68,0xf9402108},{0x2bdd70,0xd63f0100}};
    bool mpOK=true;
    for(const auto &site:mpSites){
        unsigned op=0;
        if(!field((uintptr_t)image,site[0],op)||op!=site[1]){mpOK=false;break;}
    }
    if(mpOK){
        for(int key:mpIds)ids[@(key).stringValue]=@"MP_PLUS_DAMAGED";
    }else if(enable>0&&(enable&Mp35))return available;
    // Do not return a tagged enum to a caller that cannot consume it.
    const unsigned keepSites[][2]={{0x2bd4ec,0x12177a60},{0x2bd4f0,0xb90033e0},
        {0x2bd530,0xb94033e8},{0x2bd588,0x37400073},{0x23e0a4,0xd10203ff},
        {0x23e2dc,0x6b15001f},{0xa8924,0xb940ec08}};
    bool keepOK=true;
    for(const auto &site:keepSites){
        unsigned op=0;
        if(!field((uintptr_t)image,site[0],op)||op!=site[1]){keepOK=false;break;}
    }
    if(keepOK){
        for(int key:keepIds)ids[@(key).stringValue]=@"NO_COST_CHARGE";
    }else if(enable>0&&(enable&Keep35))return available;
    // The two Blast constructors pass trigger 10 to the same setter. Check
    // both, the per-unit scalar query and the ordinary CN92 rate call sites
    // before offering superior markers, and again before handing them off.
    const unsigned superiorSites[][2]={{0x195fc0,0xf9404108},{0x195fc8,0x52800141},
        {0x19601c,0xf9404108},{0x196024,0x52800141},{0x11dcb4,0xb9400c00},
        {0x23e0a4,0xd10203ff},{0x23e2dc,0x6b15001f},{0x12128c,0xb9404008},
        {0x2be660,0x97fdf494},{0x2beb10,0x97f98be2},{0x23b8e0,0x340000a0},
        {0x23b8f4,0x7100001f},{0x23b914,0x52800a69},{0x23b918,0x4b093049},
        {0x23b91c,0x35000069},{0x23b920,0x52800021},{0x23b924,0x52800062},
        {0x23b928,0x54000041},{0x23b92c,0x14000002},{0x23b930,0x17fb9897},{0x23b934,0x17fb9859}};
    bool superiorOK=true;
    for(const auto &site:superiorSites){
        unsigned op=0;
        if(!field((uintptr_t)image,site[0],op)||op!=site[1]){superiorOK=false;break;}
    }
    if(superiorOK){
        for(int key:superiorIds)ids[@(key).stringValue]=@"IMITATE_ATTRIBUTE";
    }else if(enable>0&&(enable&Superior35))return available;
    for(int key=1800000100;key<=1800000110;++key)ids[@(key).stringValue]=@"GUARD_BAD532";
    for(int key:reflectIds)ids[@(key).stringValue]=@"REFLECT_DEBUFF";
    for(const auto &m:modifiers)
        ids[@(m.key).stringValue]=@{@"sub":[NSString stringWithUTF8String:m.sub],@"effect":@(m.amount)};
    if(enable>=0&&installed!=enable){
        for(const auto &d:slots){
            if(selected(d,installed)==selected(d,enable))continue;
            uintptr_t value=selected(d,enable)?d.handler:(uintptr_t)(image+d.original);
            std::memcpy(const_cast<unsigned char*>(image)+d.slot,&value,sizeof value);
        }
        installed=enable;
        magiaStage(@"battle",@"hit_bind",YES,installed?@"CN92":@"restored");
    }
    return [ids copy];
}
extern "C" NSDictionary *magiaHitSkills(void) {
    return hitDispatch34(-1);
}

void mgactive::Active::report(int skillId,int amount) {
#if MG_DIAGNOSTICS56
    magiaStage(@"battle",@"active_resolve",YES,[NSString stringWithFormat:@"skill=%d applied=%d",skillId,amount]);
#endif
}

extern "C" BOOL magiaActiveSkillsAvailable(void) {
    if(![NSThread isMainThread])return NO;
    const auto *header=_dyld_get_image_header(0);
    if(![imageUUID(header) isEqual:@"57BF2F10-9D72-3BF1-84C0-FF8775DF451D"])return NO;
    auto image=reinterpret_cast<const unsigned char*>(header);
    const unsigned checks[][2]={{0x11dee0,0xf9007801},{0x241a34,0xa9bd57f6},
        {0x23b938,0x6dba23e9},{0x1460e0,0xb9402800},{0x253b8c,0xf9400c00},{0x1c0a3c,0xa9bd57f6},
        {0x23a0a0,0xa9be4ff4},{0xbceb8,0xf9414800},{0xbcfb0,0xf941ac00},
        {0x189ac,0xf9406400},{0x23d2c,0xf9401000},{0x23a5c0,0xf9405808},
        {0x23b5ec,0xa9be4ff4},{0x239e48,0xf9405008},{0x145a24,0x36f800d4},{0x145a34,0x940000bf},
        {0x145a48,0x9400009e},{0x145a4c,0x34fffe40}};
    for(const auto &check:checks)if(std::memcmp(image+check[0],&check[1],4))return NO;
    mgactive::finiteExtension531=true;
    mgactive::image=image;
    return YES;
}

// Only the native serializer owns balances. Keep a small receipt for the
// one account save, never the Qb model, JSON reply, or pointers to units.
static NSString *const receiptKey532=@"mg.nativeCheckpoint.532";
static NSDictionary *current532;
void mgactive::didSave532(){
    @synchronized([NSUserDefaults class]){
        if(current532){
            [[NSUserDefaults standardUserDefaults] setObject:current532 forKey:receiptKey532];
            magiaStage(@"battle",@"checkpoint532",YES,@"written");
        }
    }
}
static NSDictionary *receipt532(NSDictionary *body,int mask,unsigned superior){
    NSDictionary *web=body[@"webData"];
    if(![web isKindOfClass:NSDictionary.class])return nil;
    NSArray *rows=web[@"userQuestBattleResultList"];
    NSDictionary *user=web[@"gameUser"];
    if(![rows isKindOfClass:NSArray.class]||rows.count!=1||![rows[0] isKindOfClass:NSDictionary.class]||
       ![user isKindOfClass:NSDictionary.class])return nil;
    NSDictionary *r=rows[0],*q=r[@"questBattle"];
    if([body[@"battleType"] isEqual:@"ARENA"]||[r[@"battleType"] isEqual:@"ARENA"])return nil;
    id qid=r[@"id"],uid=r[@"userId"],quest=r[@"questBattleId"];
    if(!quest&&[q isKindOfClass:NSDictionary.class])quest=q[@"questBattleId"];
    if(![qid isKindOfClass:NSString.class]||![qid isEqual:user[@"userQuestBattleResultId"]]||
       ![uid isKindOfClass:NSString.class]||(user[@"userId"]&&![uid isEqual:user[@"userId"]])||
       ![quest isKindOfClass:NSNumber.class]||
       ![r[@"questBattleStatus"] isEqual:@"LOTTERY"])return nil;
    NSMutableArray *units=[NSMutableArray array];
    for(NSDictionary *u in body[@"playerList"]){
        if(![u isKindOfClass:NSDictionary.class])return nil;
        for(NSString *field in @[@"pos",@"cardId",@"hp"])
            if(![u[field] isKindOfClass:NSNumber.class])return nil;
        [units addObject:@[u[@"pos"],u[@"cardId"],u[@"hp"]]];
    }
    if(!units.count)return nil;
    return @{@"id":qid,@"quest":quest,@"user":uid,@"units":units,@"mask":@(mask),@"superior":@(superior)};
}
static unsigned activeGeneration;
// The web reply precedes Qb's unit construction. Retry only during setup,
// without retaining a camp, unit, art or ticket between main queue turns.
static void installSkills(NSMutableArray *pending,unsigned token,int tries) {
    if(token!=activeGeneration||!pending.count)return;
    for(int side=0;side<2&&pending.count;++side){
        mgactive::members(mgactive::get(mgactive::model(),side?0x1223b4:0x1223ac),[&](mgactive::Obj unit){
            int charId=mgactive::number(unit,0xbc900);
            for(NSArray *row in [pending copy]){
                if([row[4] intValue]!=side||[row[0] intValue]!=charId)continue;
                int skillId=[row[1] intValue];
                if(!mgactive::bind(unit,skillId,[row[2] intValue],[row[3] intValue]))continue;
                [pending removeObject:row];
#if MG_DIAGNOSTICS56
                magiaStage(@"battle",@"active_bind",YES,[NSString stringWithFormat:@"char=%d skill=%d",charId,skillId]);
#endif
            }
        });
    }
    if(!pending.count)return;
    if(!tries){magiaStage(@"battle",@"active_bind",NO,[pending description]);return;}
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,100*NSEC_PER_MSEC),dispatch_get_main_queue(),^{
        installSkills(pending,token,tries-1);
    });
}

extern "C" BOOL magiaActiveSkills(NSString *response,NSDictionary *offered) {
    if(![NSThread isMainThread]){
        if(!response)dispatch_async(dispatch_get_main_queue(),^{magiaActiveSkills(nil,nil);});
        return NO;
    }
    unsigned token=++activeGeneration;
    @synchronized([NSUserDefaults class]){current532=nil;}
    auto& scans=mgactive::scans66;
    if(scans.total())magiaStage(@"battle",@"auto66",YES,[NSString stringWithFormat:
        @"scans=%u blast=%u keep=%u critical=%u doppel=%u other=%u rejected=%u",
        scans.total(),scans.blast,scans.keep,scans.critical,scans.doppel,scans.other,scans.rejected]);
    scans={};
    mgactive::resetHits();
    if(!mgactive::image)return !response;
    if(!response){hitDispatch34(0);return YES;}
    NSDictionary *root=[NSJSONSerialization JSONObjectWithData:[response dataUsingEncoding:NSUTF8StringEncoding] options:0 error:NULL];
    if(![root isKindOfClass:NSDictionary.class])return NO;
    if(![root[@"status"] isEqual:@200])return YES;
    NSDictionary *body=root[@"body"];
    if(![body isKindOfClass:NSDictionary.class])return NO;
    if([body[@"resultCode"] isEqual:@"error"])return YES;
    for(NSString *key in @[@"playerList",@"memoriaList",@"artList"])
        if(body[key]&&![body[key] isKindOfClass:NSArray.class])return NO;
    // Use the capabilities given to this WebKit request. A later failed
    // lookup must not make an already projected Blast marker look native.
    int needHits=0;
    bool badPower=false;
    unsigned superior=0;
    for(NSDictionary *art in body[@"artList"]){
        if(![art isKindOfClass:NSDictionary.class]||![art[@"artId"] isKindOfClass:NSNumber.class])continue;
        id mapping=offered[[art[@"artId"] stringValue]];
        if(!mapping)continue;
        if(hitMask35(mapping)==Bad532){
            const BOOL guard=[mapping isEqual:@"GUARD_BAD532"];
            if(![art[@"sub"] isEqual:@"DEBUFF"]||![art[@"code"] isEqual:(guard?@"IGNORE":@"CONDITION_BAD")]||
               ![(art[@"growPoint"]?:@0) isEqual:@0]||
               (guard?![art[@"rate"] isEqual:@1000]:![art[@"effect"] isEqual:mapping[@"effect"]]))return NO;
            if(!guard)badPower=true;
            needHits|=Bad532;
            continue;
        }
        if(([mapping isKindOfClass:NSString.class]&&[art[@"code"] isEqual:@"CONDITION_GOOD"]&&
            [art[@"sub"] isEqual:@"MP_PLUS_BLAST"])||
           ([mapping isKindOfClass:NSDictionary.class]&&[art[@"code"] isEqual:@"DEBUFF"]&&
            [art[@"sub"] isEqual:@"WEAK_WATER"]&&[art[@"effect"] isEqual:@0])){
            if(hitMask35(mapping)==Keep35){
                const int key=[art[@"artId"] intValue], duration=key/10000000%10, target=key/100000%10;
                if(![art[@"effect"] isEqual:@1]||![art[@"growPoint"] isEqual:@0]||
                   ![art[@"rate"] isEqual:@1000]||![(art[@"turn"]?:@0) isEqual:@(duration==9?0:duration)]||
                   ![art[@"target"] isEqual:(target==4?@"CONNECT":target==3?@"ALL":@"SELF")])return NO;
            }
            if(hitMask35(mapping)==Superior35){
                int key=[art[@"artId"] intValue];
                if(![art[@"effect"] isEqual:@1]||![art[@"growPoint"] isEqual:@0]||
                   ![art[@"rate"] isEqual:@1000]||![(art[@"turn"]?:@0) isEqual:@(key==8227?0:key==630220700?3:1)]||
                   ![art[@"target"] isEqual:(key==610320700?@"ALL":@"SELF")])return NO;
                superior|=mgactive::superiorBit53(key);
            }
            needHits|=hitMask35(mapping);
#if MG_DIAGNOSTICS56
            magiaStage(@"battle",@"art35",YES,[NSString stringWithFormat:@"id=%@ mask=%d",art[@"artId"],hitMask35(mapping)]);
#endif
        }
    }
    magiaStage(@"battle",@"dispatch37",YES,[NSString stringWithFormat:@"mask=%d arts=%lu",needHits,(unsigned long)[body[@"artList"] count]]);
    NSDictionary *stamp=offered.count?receipt532(body,needHits,superior):nil;
    NSDictionary *bound=hitDispatch34(needHits|(stamp?Save532:0)|(offered.count?Auto66:0));
    if((needHits||offered.count)&&!bound.count){
        magiaStage(@"battle",@"dispatch34",NO,@"capabilities_changed");
        return NO;
    }
    if(stamp&&bound.count){
        @synchronized([NSUserDefaults class]){current532=stamp;}
    }
    // Unpacking an existing act does not replay its original cast.
    mgactive::haveModifiers=badPower||(needHits&Modifier35)!=0;
    mgactive::superiorMask53=superior;
    if(superior)magiaStage(@"battle",@"superior53",YES,[NSString stringWithFormat:@"armed=%u",superior]);
    magiaStage(@"battle",@"dispatch34",YES,needHits?@"adapted":@"native");
    NSMutableSet *markers=[NSMutableSet set];
    for(NSDictionary *art in body[@"artList"])
        if([art isKindOfClass:NSDictionary.class]&&[art[@"code"] isEqual:@"OTHER"]&&art[@"artId"])
            [markers addObject:art[@"artId"]];
    NSMutableArray *pending=[NSMutableArray array];
    for(NSDictionary *skill in body[@"memoriaList"]){
        if(![skill isKindOfClass:NSDictionary.class]||![skill[@"type"] isEqual:@"SKILL"]||
           ![skill[@"artList"] isKindOfClass:NSArray.class])continue;
        NSNumber *key=skill[@"memoriaId"];
        NSNumber *marker=[@[@197700,@197701,@2203113] containsObject:key]?@310322601:
            [@[@201600,@201601,@1113113,@3902113,@1021113,@1121113,@1216113] containsObject:key]?@100022215:nil;
        if(!marker||![markers containsObject:marker]||![skill[@"artList"] containsObject:marker])continue;
        auto collect=[&](NSArray *roster,int side){
            for(NSDictionary *p in roster){
                if(![p isKindOfClass:NSDictionary.class]||![p[@"memoriaList"] isKindOfClass:NSArray.class]||
                   ![p[@"memoriaList"] containsObject:key]||![p[@"charId"] isKindOfClass:NSNumber.class]||
                   ![p[@"hp"] isKindOfClass:NSNumber.class])continue;
                [pending addObject:@[p[@"charId"],key,marker,p[@"hp"],@(side)]];
            }
        };
        collect(body[@"playerList"],0);
        NSArray *waves=body[@"waveList"];
        if([waves isKindOfClass:NSArray.class]&&waves.count==1&&[waves[0] isKindOfClass:NSDictionary.class]&&
           [waves[0][@"enemyList"] isKindOfClass:NSArray.class])collect(waves[0][@"enemyList"],1);
    }
    if(pending.count)dispatch_async(dispatch_get_main_queue(),^{installSkills(pending,token,300);});
    return YES;
}

extern "C" void magiaNewBattle532(void){
    // Invalidate before the first write of a different battle, including a
    // regular restart of the same reservation after an unreadable checkpoint.
    [[NSUserDefaults standardUserDefaults] removeObjectForKey:receiptKey532];
}
extern "C" id magiaRestore532(NSDictionary *request){
    if(!magiaActiveSkillsAvailable())return nil;
    NSDictionary *saved=[[NSUserDefaults standardUserDefaults] dictionaryForKey:receiptKey532];
    if(!saved||![saved[@"id"] isEqual:request[@"id"]]||![saved[@"quest"] isEqual:request[@"quest"]])return nil;
    NSDictionary *offered=magiaHitSkills();
    if(!offered.count)return nil;
    if([request[@"op"] isEqual:@"probe"])return offered;
    if(![request[@"op"] isEqual:@"arm"]||![request[@"response"] isKindOfClass:NSString.class])return nil;
    // isExist loads and checks the current account file. getVersion alone
    // may instead observe the previous contents of the manager's buffer.
    using namespace mgactive;
    Obj manager=entry<Obj(*)()>(0x140cb4)();
    if(!manager||!entry<bool(*)(Obj)>(0x140e10)(manager)||number(manager,0x140ddc)!=1220)return nil;
    if(!magiaActiveSkills(request[@"response"],offered)||![saved isEqual:current532]){
        magiaActiveSkills(nil,nil);
        return nil;
    }
    magiaStage(@"battle",@"checkpoint532",YES,@"armed");
    return @1;
}
