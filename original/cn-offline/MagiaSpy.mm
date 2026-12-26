// MagiaSpy：网页加载与登录调用间谍。
// 游戏加载任何网页必经 WKWebView 的加载方法——swizzle 它们记录
// 目标 URL + 调用者（返回地址 - slide = 反汇编 VA，离线定位决策函数）。
// 同时记录 CBLGameSdkWrapper 的 checkLogin 调用。
#import <Foundation/Foundation.h>
#import <mach-o/dyld.h>
#import <objc/runtime.h>
#import <WebKit/WebKit.h>

extern "C" void magiaFileLog(NSString *fmt, ...);

static void spyLogCaller(NSString *tag, NSString *urlOrInfo) {
    void *ret = __builtin_return_address(0);
    uintptr_t slide = _dyld_get_image_vmaddr_slide(0);
    magiaFileLog(@"[MagiaSpy] %@ 目标=\"%@\" 调用者VA=0x%llx（slide=0x%llx）",
                 tag, urlOrInfo, (unsigned long long)((uintptr_t)ret - slide), (unsigned long long)slide);
}

// ---- WKWebView loadRequest: ----
static void (*realLoadRequest)(id, SEL, NSURLRequest *) = NULL;
static void spyLoadRequest(id self, SEL _cmd, NSURLRequest *req) {
    spyLogCaller(@"WKWebView loadRequest", req.URL.absoluteString ?: @"?");
    if (realLoadRequest) realLoadRequest(self, _cmd, req);
}

// ---- WKWebView loadFileURL:allowingReadAccessToURL: ----
static void (*realLoadFileURL)(id, SEL, NSURL *, NSURL *) = NULL;
static void spyLoadFileURL(id self, SEL _cmd, NSURL *url, NSURL *readAccess) {
    spyLogCaller(@"WKWebView loadFileURL", url.absoluteString ?: @"?");
    if (realLoadFileURL) realLoadFileURL(self, _cmd, url, readAccess);
}

// ---- WKWebView loadHTMLString:baseURL: ----
static void (*realLoadHTML)(id, SEL, NSString *, NSURL *) = NULL;
static void spyLoadHTML(id self, SEL _cmd, NSString *html, NSURL *base) {
    spyLogCaller(@"WKWebView loadHTML", base.absoluteString ?: @"?");
    if (realLoadHTML) realLoadHTML(self, _cmd, html, base);
}

// ---- CBLGameSdkWrapper checkLogin ----
static void (*realCheckLogin)(id, SEL) = NULL;
static void spyCheckLogin(id self, SEL _cmd) {
    magiaFileLog(@"[MagiaSpy] CBLGameSdkWrapper checkLogin 被调用（调用者VA=0x%llx）",
                 (unsigned long long)((uintptr_t)__builtin_return_address(0) - _dyld_get_image_vmaddr_slide(0)));
    if (realCheckLogin) realCheckLogin(self, _cmd);
}

static void spyInstall(void) {
    @try {
        Class wk = NSClassFromString(@"WKWebView");
        if (!wk) { magiaFileLog(@"[MagiaSpy] WKWebView 类不存在"); return; }
        Method m1 = class_getInstanceMethod(wk, @selector(loadRequest:));
        if (m1) {
            realLoadRequest = (void (*)(id, SEL, NSURLRequest *))method_getImplementation(m1);
            method_setImplementation(m1, (IMP)spyLoadRequest);
        }
        Method m2 = class_getInstanceMethod(wk, @selector(loadFileURL:allowingReadAccessToURL:));
        if (m2) {
            realLoadFileURL = (void (*)(id, SEL, NSURL *, NSURL *))method_getImplementation(m2);
            method_setImplementation(m2, (IMP)spyLoadFileURL);
        }
        Method m3 = class_getInstanceMethod(wk, @selector(loadHTMLString:baseURL:));
        if (m3) {
            realLoadHTML = (void (*)(id, SEL, NSString *, NSURL *))method_getImplementation(m3);
            method_setImplementation(m3, (IMP)spyLoadHTML);
        }
        magiaFileLog(@"[MagiaSpy] WKWebView 三个加载方法已接管");
    } @catch (NSException *e) {
        magiaFileLog(@"[MagiaSpy] WKWebView 接管异常: %@", e);
    }
    Class cbl = NSClassFromString(@"CBLGameSdkWrapper");
    if (cbl) {
        Method m = class_getInstanceMethod(cbl, sel_registerName("checkLogin"));
        if (m) {
            realCheckLogin = (void (*)(id, SEL))method_getImplementation(m);
            method_setImplementation(m, (IMP)spyCheckLogin);
            magiaFileLog(@"[MagiaSpy] CBLGameSdkWrapper checkLogin 已接管");
        }
    } else {
        magiaFileLog(@"[MagiaSpy] CBLGameSdkWrapper 类不存在");
    }
}

__attribute__((constructor))
static void magiaSpyInit(void) {
    // 稍后安装（WebKit 与游戏类注册完成之后）
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(3 * NSEC_PER_SEC)),
                   dispatch_get_main_queue(), ^{ spyInstall(); });
}


// ---- SDK 门钩子：b_Init getter 恒返 YES ----
// 依据：-[CBLGameSdkWrapper showLoginView] (0x10024e1f8) 检查 b_Init==0 → 只弹 Error；
// getter/setter 选择子实锤为 "b_Init"/"setB_Init:"（__objc_selrefs 槽 0x101131dc0/0xe08）。
// b_Init 钩子已撤（phase3n 闪退嫌疑）：SDK 信封修好后链路自然走通，
// 强置 YES 会让游戏在 SDK 真正初始化完成前提前开登录界面。保留缓存预置。
static void magiaSdkInstall(void) {
    NSUserDefaults *ud = [NSUserDefaults standardUserDefaults];
    [ud setBool:YES forKey:@"GSCAgreementRunFlag"];
    [ud setObject:@"{\"code\":\"0000\",\"data\":{\"content\":[{\"name\":\"biligame://agreement\",\"subRouters\":[]}]}}"
           forKey:@"gsc_config_cache/api_route_config_json"];
    [ud synchronize];
    magiaFileLog(@"[MagiaSdk] SDK 缓存已预置（b_Init 钩子已撤，走自然链路）");
}

__attribute__((constructor))
static void magiaSdkInit(void) {
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(1 * NSEC_PER_SEC)),
                   dispatch_get_main_queue(), ^{ magiaSdkInstall(); });
}


// ---- country.list nil-data 崩溃诊断 ----
// 钩住 -[GSCCountryList saveJson:] 记录入参（nil 还是字符串）
static void (*realSaveJson)(id, SEL, id) = NULL;
static void spySaveJson(id self, SEL _cmd, id arg) {
    if (arg) {
        NSString *desc = [arg isKindOfClass:NSString.class] ? (NSString *)arg
                       : [arg isKindOfClass:NSData.class] ? [NSString stringWithFormat:@"<NSData %luB>", (unsigned long)[(NSData *)arg length]]
                       : [NSString stringWithFormat:@"<%@>", [arg class]];
        magiaFileLog(@"[MagiaSpy] saveJson: 入参非空 %@", desc);
    } else {
        magiaFileLog(@"[MagiaSpy] saveJson: 入参 nil！");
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
