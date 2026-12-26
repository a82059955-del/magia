// MagiaSdkLogin：登录旁路注入（报告3 的方案 A）。
// 1) 预置 BLAuthDictionary（SDK 登录态缓存）
// 2) hook setSDKImpl: 捕获游戏 wrapper 实例
// 3) 启动后 ~5s：didLoginSuccessWithAccessKey:uid: + checkLoginCallback:YES
//    → wrapper._isSDKLogin=1 → 游戏走已登录分支（WebSceneLayer loadSdkURL）
#import <Foundation/Foundation.h>
#import <objc/runtime.h>
#import <objc/message.h>
#import <mach-o/dyld.h>

extern void magiaFileLog(NSString *fmt, ...);

static id gSdkWrapper = nil;

// ---- setSDKImpl: 捕获 ----
static void (*realSetSDKImpl)(id, SEL, id) = NULL;
static void spySetSDKImpl(id self, SEL _cmd, id impl) {
    if (!gSdkWrapper) {
        gSdkWrapper = self;
        magiaFileLog(@"[MagiaSdkLogin] 捕获 CBLGameSdkWrapper 实例 %p", (__bridge void *)self);
    }
    if (realSetSDKImpl) realSetSDKImpl(self, _cmd, impl);
}

// ---- 注入登录态 ----
// 报告3 §3 的 C++ 单例链：CBLGameSdk::Instance 静态对象 @0x101163cc0
// → [+8]=CBLGameSdkImpl* → [+0]=CBLGameSdkWrapper*（实例获取不依赖 setSDKImpl 钩子）
static id magiaWrapperFromSingleton(void) {
    uintptr_t slide = _dyld_get_image_vmaddr_slide(0);
    void **sdkSlot = (void **)((uintptr_t)0x101163cc0 + slide);
    void *sdk = *sdkSlot;
    if (!sdk) return nil;
    void *impl = *(void **)((uint8_t *)sdk + 8);
    if (!impl) return nil;
    return (__bridge id)(*(void **)impl);
}

static void magiaLoginInject(void) {
    NSUserDefaults *ud = [NSUserDefaults standardUserDefaults];
    // BLAuthDictionary：SDK 登录态（mid/accessKey 与 user.info 假应答同源）
    NSDictionary *auth = @{
        @"mid": @"1000001",
        @"accessKey": @"offline-fake-access-key-0123456789abcdef",
        @"expire": @"4102444800",
        @"originalExpire": @"4102444800",
        @"activated": @YES,
        @"isTourist": @NO,
        @"nickname": @"离线玩家",
        @"avatar": @"",
        @"bigAvatar": @"",
    };
    [ud setObject:auth forKey:@"BLAuthDictionary"];
    [ud synchronize];

    if (!gSdkWrapper) gSdkWrapper = magiaWrapperFromSingleton();
    if (!gSdkWrapper) {
        magiaFileLog(@"[MagiaSdkLogin] wrapper 实例尚未就绪（单例链为空），跳过注入");
        return;
    }
    @try {
        SEL selLogin = sel_registerName("didLoginSuccessWithAccessKey:uid:");
        SEL selCb = sel_registerName("checkLoginCallback:");
        if ([gSdkWrapper respondsToSelector:selLogin] && [gSdkWrapper respondsToSelector:selCb]) {
            ((void (*)(id, SEL, NSString *, NSString *))objc_msgSend)(gSdkWrapper, selLogin,
                @"offline-fake-access-key-0123456789abcdef", @"1000001");
            ((void (*)(id, SEL, BOOL))objc_msgSend)(gSdkWrapper, selCb, YES);
            magiaFileLog(@"[MagiaSdkLogin] 登录态注入完成（didLoginSuccess + checkLoginCallback:YES）");
        } else {
            magiaFileLog(@"[MagiaSdkLogin] wrapper 缺少登录方法");
        }
    } @catch (NSException *e) {
        magiaFileLog(@"[MagiaSdkLogin] 注入异常: %@", e);
    }
}

static void magiaSdkLoginInstall(void) {
    Class cls = NSClassFromString(@"CBLGameSdkWrapper");
    if (cls) {
        Method m = class_getInstanceMethod(cls, sel_registerName("setSDKImpl:"));
        if (m) {
            realSetSDKImpl = (void (*)(id, SEL, id))method_getImplementation(m);
            method_setImplementation(m, (IMP)spySetSDKImpl);
            magiaFileLog(@"[MagiaSdkLogin] setSDKImpl: 已接管");
        }
    }
    // 注入时机：SDK 初始化完成后（~5s，晚于 SDK 路由链完成）
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(5 * NSEC_PER_SEC)),
                   dispatch_get_main_queue(), ^{ magiaLoginInject(); });
}

__attribute__((constructor))
static void magiaSdkLoginInit(void) {
    // 立即安装（类在镜像加载时已注册；+1s 会错过游戏早期 setSDKImpl 调用）
    magiaSdkLoginInstall();
}
