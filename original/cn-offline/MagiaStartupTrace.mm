// V8: read-only scene snapshots. No scene creation, no changes to the render loop.
#import <UIKit/UIKit.h>
#import <mach-o/dyld.h>
#import <mach-o/loader.h>
#import <dlfcn.h>
#include <string.h>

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

// SceneLayerManager::createSceneLayer, CN 2.2.1 build 92. Multiple layers may coexist.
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
    if (ready) {
        for (int i = 0; i < 33; ++i) {
            if (api.exists(manager, i))
                [layers addObject:[NSString stringWithFormat:@"%s:%s", names[i], api.visible(manager,i) ? "shown" : "hidden"]];
        }
    }
    NSString *state = [NSString stringWithFormat:@"query=%@ manager=%d config_instance=%d sdk_init_flag=%d host_ready=%d layers=%@",
        coverage, api.manager ? (manager != nullptr) : -1, api.config ? (*api.config != nullptr) : -1,
        api.needsSDK ? (int)*api.needsSDK : -1, magiaEngineIsReady(),
        ready ? (layers.count ? [layers componentsJoinedByString:@","] : @"none") : @"unobserved"];
    if (force || ![previous isEqualToString:state]) magiaStage(@"scene", @"scene_snapshot", ready, state);
    previous = state;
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
        dispatch_source_set_timer(timer, DISPATCH_TIME_NOW, NSEC_PER_SEC/4, 25*NSEC_PER_MSEC);
        double start = [NSProcessInfo processInfo].systemUptime;
        dispatch_source_set_event_handler(timer, ^{
            if ([NSProcessInfo processInfo].systemUptime-start > 360) {
                dispatch_source_cancel(timer);
                timer = nil;
                return;
            }
            if (UIApplication.sharedApplication.applicationState == UIApplicationStateActive)
                sampleScenes(NO);
        });
        dispatch_resume(timer);
        const int marks[] = {5,15,30,60,120,330};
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
