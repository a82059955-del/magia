// V10: read-only scene snapshots. No scene creation, no changes to the render loop.
#import <UIKit/UIKit.h>
#import <mach-o/dyld.h>
#import <mach-o/loader.h>
#import <dlfcn.h>
#include <string.h>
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
    uintptr_t root=0, table=0, child=0;
    // Same const getChildByTag call as SceneLayerManager::isExist. The method
    // is local to this image. Check both the actual dispatch slot and the RVA.
    if (!field((uintptr_t)manager,8,root) || !hasTable(root,0xf9ed68) ||
        !field(root,0,table) || !field(table,552,child) ||
        child != (uintptr_t)_dyld_get_image_header(0)+0x960d88)
        return @"unsupported_layout";
    using Lookup = void *(*)(const void *,int);
    auto lookup = (Lookup)child;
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

// SceneLayerManager::createSceneLayer, CN 2.2.1 build 92. Multiple layers may coexist.
extern "C" int magiaMovieVisible22(void) {
    void *manager = api.manager ? *api.manager : nullptr;
    if (!manager || !api.exists || !api.visible) return -1;
    return api.exists(manager,21) && api.visible(manager,21) ? 1 : 0;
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

__attribute__((constructor))
static void magiaStartupTraceInit(void) {
    dispatch_async(dispatch_get_main_queue(), ^{
        configureScenes();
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
    });
}

extern "C" void magiaLayers24(void) {
    dispatch_async(dispatch_get_main_queue(),^{sampleScenes(YES);});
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
        magiaStage(@"resource",@"spfx_probe251",valid,[NSString stringWithFormat:@"path=%@ found=%d data=%d instance=%d",path,found,ready,valid]);
        if(!valid)return NO;
    }
    return YES;
}

#include "MagiaHitSkills.hpp"
void mgactive::reportSuperior36(int state) {
    if(state>=2){
        magiaStage(@"battle",@"superior_path53",YES,state==2?@"trigger":state==3?@"ordinary":@"enhanced");
        return;
    }
    magiaStage(@"battle",@"superior_query36",YES,state<0?@"begin":state?@"active":@"inactive");
}
void mgactive::reportHit(HitNotice event,int value) {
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
}

// The CN92 game stores these battle dispatch entries in writable __DATA.
// Never change page permissions or executable instructions.
// Discovery must not modify the dispatch table. Revalidate ownership before
// each transition, including restoration when the native battle closes.
enum Hit35 { Barrier35=1, Mp35=2, Keep35=4, Superior35=8, Reflect35=16, Modifier35=32 };
static int hitMask35(id mapping){
    if([mapping isKindOfClass:NSDictionary.class])return Modifier35;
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
    struct Dispatch { unsigned slot,original; uintptr_t handler; };
    Dispatch slots[]={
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
        if(d.handler==(uintptr_t)mgactive::setTrigger)return mask&~Modifier35;
        if(d.handler==(uintptr_t)mgactive::setDamage)return mask&(Barrier35|Modifier35);
        if(d.handler==(uintptr_t)mgactive::setGaugeMp||d.handler==(uintptr_t)mgactive::setEffectValueMp)
            return mask&Mp35;
        if(d.handler==(uintptr_t)mgactive::resolveBlast)return mask&Barrier35;
        if(d.handler==(uintptr_t)mgactive::discType)return mask&Keep35;
        if(d.handler==(uintptr_t)mgactive::combatAlignment)return mask&Superior35;
        if(d.handler==(uintptr_t)mgactive::ticketUnit)return mask&(Superior35|Modifier35);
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
        {0x23b8f4,0x7100001f},{0x23b914,0x540000e1},{0x23b918,0x71414c5f},
        {0x23b91c,0x540000c1},{0x23b920,0x52800021},{0x23b924,0x52800062},
        {0x23b928,0x14000003}};
    bool superiorOK=true;
    for(const auto &site:superiorSites){
        unsigned op=0;
        if(!field((uintptr_t)image,site[0],op)||op!=site[1]){superiorOK=false;break;}
    }
    if(superiorOK){
        for(int key:superiorIds)ids[@(key).stringValue]=@"IMITATE_ATTRIBUTE";
    }else if(enable>0&&(enable&Superior35))return available;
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
    magiaStage(@"battle",@"active_resolve",YES,[NSString stringWithFormat:@"skill=%d applied=%d",skillId,amount]);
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

static unsigned activeGeneration;
// The web reply precedes Qb's unit construction. Retry only during setup,
// without retaining a camp, unit, art or ticket between main queue turns.
static void installSkills(NSMutableArray *pending,unsigned token,int tries) {
    if(token!=activeGeneration||!pending.count)return;
    mgactive::members(mgactive::get(mgactive::model(),0x1223ac),[&](mgactive::Obj unit){
        int charId=mgactive::number(unit,0xbc900);
        for(NSArray *row in [pending copy]){
            if([row[0] intValue]!=charId)continue;
            int skillId=[row[1] intValue];
            if(!mgactive::bind(unit,skillId,[row[2] intValue],[row[3] intValue]))continue;
            [pending removeObject:row];
            magiaStage(@"battle",@"active_bind",YES,[NSString stringWithFormat:@"char=%d skill=%d",charId,skillId]);
        }
    });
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
    unsigned superior=0;
    for(NSDictionary *art in body[@"artList"]){
        if(![art isKindOfClass:NSDictionary.class]||![art[@"artId"] isKindOfClass:NSNumber.class])continue;
        id mapping=offered[[art[@"artId"] stringValue]];
        if(!mapping)continue;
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
                   ![art[@"rate"] isEqual:@1000]||![art[@"turn"] isEqual:@(key==630220700?3:1)]||
                   ![art[@"target"] isEqual:(key==610320700?@"ALL":@"SELF")])return NO;
                superior|=mgactive::superiorBit53(key);
            }
            needHits|=hitMask35(mapping);
            magiaStage(@"battle",@"art35",YES,[NSString stringWithFormat:@"id=%@ mask=%d",art[@"artId"],hitMask35(mapping)]);
        }
    }
    magiaStage(@"battle",@"dispatch37",YES,[NSString stringWithFormat:@"mask=%d arts=%lu",needHits,(unsigned long)[body[@"artList"] count]]);
    NSDictionary *bound=hitDispatch34(needHits);
    if(needHits&&!bound.count){
        magiaStage(@"battle",@"dispatch34",NO,@"capabilities_changed");
        return NO;
    }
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
        for(NSDictionary *p in body[@"playerList"]){
            if(![p isKindOfClass:NSDictionary.class]||![p[@"memoriaList"] isKindOfClass:NSArray.class]||
               ![p[@"memoriaList"] containsObject:key]||![p[@"charId"] isKindOfClass:NSNumber.class]||
               ![p[@"hp"] isKindOfClass:NSNumber.class])continue;
            [pending addObject:@[p[@"charId"],key,marker,p[@"hp"]]];
        }
    }
    if(pending.count)dispatch_async(dispatch_get_main_queue(),^{installSkills(pending,token,300);});
    return YES;
}
