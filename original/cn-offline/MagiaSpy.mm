// Observe WKWebView navigation without recording URLs or query data.
// Keep the original navigation objects and the application's delegate intact.
#import "MagiaHostRoute.h"
#import <Foundation/Foundation.h>
#import <mach-o/dyld.h>
#import <objc/runtime.h>
#import <WebKit/WebKit.h>
extern "C" void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail);
extern "C" uint64_t magiaClockMs(void);
extern "C" int magiaSdkAttemptSeq;

extern "C" void magiaFileLog(NSString *fmt, ...);

static BOOL isGameIndex(NSURL *url) {
    return magiaHostRoute(url.host.UTF8String)==MagiaCNGame &&
        [url.path isEqualToString:@"/magica/index.html"];
}

static void observeIndex(WKWebView *view, unsigned int requestID, int seconds) {
    __weak WKWebView *weakView=view;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,(int64_t)seconds*NSEC_PER_SEC),
                   dispatch_get_main_queue(),^{
        WKWebView *current=weakView;
        NSURL *url=current.URL;
        magiaStage(@"web",@"index_snapshot",current!=nil,[NSString stringWithFormat:
            @"req=W%u delay_s=%d alive=%d loading=%d progress_pct=%ld game_index=%d top_page=%d",
            requestID,seconds,current!=nil,current.loading,(long)(current.estimatedProgress*100),
            isGameIndex(url),[url.fragment isEqualToString:@"/TopPage"]]);
    });
}

static WKNavigation *(*realLoadRequest)(id, SEL, NSURLRequest *);
static WKNavigation *spyLoadRequest(id self, SEL sel, NSURLRequest *req) {
    static unsigned int seq;
    unsigned int requestID=__atomic_add_fetch(&seq,1,__ATOMIC_RELAXED);
    BOOL index=isGameIndex(req.URL);
    magiaStage(@"web",@"load_requested",YES,[NSString stringWithFormat:
        @"req=W%u kind=request game_index=%d top_page=%d query=%d",requestID,index,
        [req.URL.fragment isEqualToString:@"/TopPage"],req.URL.query!=nil]);
    WKNavigation *navigation=realLoadRequest(self,sel,req);
    if (index) {
        magiaStage(@"web",@"index_navigation",navigation!=nil,[NSString stringWithFormat:@"req=W%u",requestID]);
        observeIndex(self,requestID,3);
        observeIndex(self,requestID,15);
    }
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
