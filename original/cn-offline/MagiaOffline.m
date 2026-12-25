// MagiaOffline 注入 dylib（Phase 1 标记 + Phase 2/3 引擎与网络接管骨架）。
// 加载顺序：constructor → 标记窗口 + NSURLSessionConfiguration swizzle +
// NSURLProtocol 注册 + 若包内存在 engine.js/master.bin 则启动 JSC 引擎。
#import <UIKit/UIKit.h>
#import <Foundation/Foundation.h>

@interface MagiaEngine : NSObject
- (instancetype)initWithEnginePath:(NSString *)enginePath masterPath:(NSString *)masterPath
                           storage:(NSString *(^)(NSString *, NSString *, NSString *))storage
                           onEvent:(void (^)(NSString *))onEvent;
- (void)prepare:(void (^)(BOOL, NSString *))done;
- (NSString *)dispatch:(NSString *)method path:(NSString *)path body:(NSString *)body;
@end

@interface MagiaInterceptor : NSObject
+ (void)install;
@end

@interface MagiaURLProtocol : NSURLProtocol
+ (void)setEngine:(id)engine;
+ (void)setWebRoot:(NSString *)webRoot;
@end

static void magiaLog(NSString *fmt, ...) {
    va_list ap;
    va_start(ap, fmt);
    NSString *msg = [[NSString alloc] initWithFormat:fmt arguments:ap];
    va_end(ap);
    NSLog(@"[MagiaOffline] %@", msg);
    NSArray *paths = NSSearchPathForDirectoriesInDomains(NSDocumentDirectory, NSUserDomainMask, YES);
    NSString *doc = paths.firstObject ?: NSTemporaryDirectory();
    NSString *line = [NSString stringWithFormat:@"%@ %@\n", [NSDate date].description, msg];
    NSString *file = [doc stringByAppendingPathComponent:@"magia_offline.log"];
    NSFileHandle *fh = [NSFileHandle fileHandleForWritingAtPath:file];
    if (!fh) {
        [line writeToFile:file atomically:YES encoding:NSUTF8StringEncoding error:nil];
    } else {
        [fh seekToEndOfFile];
        [fh writeData:[line dataUsingEncoding:NSUTF8StringEncoding]];
        [fh closeFile];
    }
}

static MagiaEngine *gEngine;

static void bootEngine(void) {
    // 网页打包阶段（Phase 2）会把 engine.js/master.bin 放进包内资源
    NSString *res = NSBundle.mainBundle.resourcePath;
    NSString *enginePath = [res stringByAppendingPathComponent:@"offline-web/engine.js"];
    NSString *masterPath = [res stringByAppendingPathComponent:@"offline-web/master.bin"];
    if (![[NSFileManager defaultManager] fileExistsAtPath:enginePath] ||
        ![[NSFileManager defaultManager] fileExistsAtPath:masterPath]) {
        magiaLog(@"包内无 engine.js/master.bin（网页打包阶段未到），引擎不启动");
        return;
    }
    NSString *storePath = [NSSearchPathForDirectoriesInDomains(NSDocumentDirectory, NSUserDomainMask, YES)
                           .firstObject stringByAppendingPathComponent:@"magia_offline_slots.plist"];
    NSMutableDictionary *slots = [NSMutableDictionary dictionaryWithContentsOfFile:storePath] ?: [NSMutableDictionary dictionary];
    NSString *(^storage)(NSString *, NSString *, NSString *) =
        ^NSString *(NSString *op, NSString *slot, NSString *value) {
            @synchronized (slots) {
                if ([op isEqualToString:@"read"]) return slots[slot] ?: @"";
                slots[slot] = value ?: @"";
                [slots writeToFile:storePath atomically:YES];
                return @"";
            }
        };
    gEngine = [[MagiaEngine alloc] initWithEnginePath:enginePath masterPath:masterPath
                                              storage:storage
                                              onEvent:^(NSString *kind) { magiaLog(@"event: %@", kind); }];
    [gEngine prepare:^(BOOL ok, NSString *detail) {
        magiaLog(@"引擎准备: %@ %@", ok ? @"成功" : @"失败", detail ?: @"");
        if (ok) {
            [MagiaURLProtocol setEngine:gEngine];
            [MagiaURLProtocol setWebRoot:[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web/www"]];
            magiaLog(@"网络接管就绪（NSURLProtocol 已接引擎与静态网页）");
        }
    }];
}

static void showMarker(void) {
    static UIWindow *win;
    for (NSNumber *delayNumber in @[@1.0, @3.0, @6.0]) {
        double delay = delayNumber.doubleValue;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(delay * NSEC_PER_SEC)),
                       dispatch_get_main_queue(), ^{
            if (!win) {
                win = [[UIWindow alloc] initWithFrame:[UIScreen mainScreen].bounds];
                win.windowLevel = UIWindowLevelAlert + 100000;  // 压过一切窗口
                win.backgroundColor = [[UIColor magentaColor] colorWithAlphaComponent:0.9f];
                UILabel *label = [[UILabel alloc] initWithFrame:win.bounds];
                label.text = @"MagiaOffline 注入成功\n(Phase 1 marker)";
                label.numberOfLines = 0;
                label.textAlignment = NSTextAlignmentCenter;
                label.font = [UIFont boldSystemFontOfSize:22];
                label.textColor = [UIColor whiteColor];
                [win addSubview:label];
                magiaLog(@"marker window shown");
            }
            win.hidden = NO;
        });
    }
}

__attribute__((constructor))
static void magiaOfflineInit(void) {
    magiaLog(@"dylib loaded, pid=%d", getpid());
    [MagiaInterceptor install];
    [NSURLProtocol registerClass:[MagiaURLProtocol class]];
    showMarker();
    bootEngine();
}
