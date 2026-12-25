// MagiaInterceptor：swizzle NSURLSessionConfiguration，把 MagiaURLProtocol
// 注入每个会话配置的 protocolClasses 头部——等价于安卓 shadowhook 的网络接管。
// 只接管游戏域名（canInitWithRequest 里过滤），其余请求走原路径。
#import <Foundation/Foundation.h>
#import <objc/runtime.h>

@interface MagiaInterceptor : NSObject
+ (void)install;
@end

@implementation MagiaInterceptor

+ (NSURLSessionConfiguration *)magia_defaultSessionConfiguration {
    NSURLSessionConfiguration *cfg = [MagiaInterceptor magia_defaultSessionConfiguration];
    NSMutableArray *list = [cfg.protocolClasses mutableCopy] ?: [NSMutableArray array];
    Class proto = NSClassFromString(@"MagiaURLProtocol");
    if (proto && ![list containsObject:proto]) [list insertObject:proto atIndex:0];
    cfg.protocolClasses = list;
    return cfg;
}

+ (NSURLSessionConfiguration *)magia_ephemeralSessionConfiguration {
    NSURLSessionConfiguration *cfg = [MagiaInterceptor magia_ephemeralSessionConfiguration];
    NSMutableArray *list = [cfg.protocolClasses mutableCopy] ?: [NSMutableArray array];
    Class proto = NSClassFromString(@"MagiaURLProtocol");
    if (proto && ![list containsObject:proto]) [list insertObject:proto atIndex:0];
    cfg.protocolClasses = list;
    return cfg;
}

+ (void)install {
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        Class cls = NSURLSessionConfiguration.class;
        Method d1 = class_getClassMethod(cls, @selector(defaultSessionConfiguration));
        Method d2 = class_getClassMethod(self, @selector(magia_defaultSessionConfiguration));
        if (d1 && d2) method_exchangeImplementations(d1, d2);
        Method e1 = class_getClassMethod(cls, @selector(ephemeralSessionConfiguration));
        Method e2 = class_getClassMethod(self, @selector(magia_ephemeralSessionConfiguration));
        if (e1 && e2) method_exchangeImplementations(e1, e2);
        NSLog(@"[MagiaInterceptor] NSURLSessionConfiguration swizzle 已安装");
    });
}

@end
