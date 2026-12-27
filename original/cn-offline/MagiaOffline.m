#import "MagiaResources.h"
// MagiaOffline 注入 dylib（Phase 1 标记 + Phase 2/3 引擎与网络接管骨架）。
// 加载顺序：constructor → 标记窗口 + NSURLSessionConfiguration swizzle +
// NSURLProtocol 注册 + 若包内存在 engine.js/master.bin 则启动 JSC 引擎。
#import <UIKit/UIKit.h>
#import <Foundation/Foundation.h>
extern void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail);
extern void magiaEngineSetReady(BOOL ready);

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

@interface MagiaH2Server : NSObject
+ (instancetype)shared;
- (BOOL)startOnPort:(uint16_t)port engine:(MagiaEngine *)engine;
@end

extern void magiaFileLog(NSString *fmt, ...);
#define magiaLog magiaFileLog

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
    // 不自动清档（核查文档 01）：档案持久化，boot 脚本 add 幂等已防重名
    NSString *storePath = [NSSearchPathForDirectoriesInDomains(NSDocumentDirectory, NSUserDomainMask, YES)
                           .firstObject stringByAppendingPathComponent:@"magia_offline_slots.plist"];
    NSMutableDictionary *slots = [NSMutableDictionary dictionaryWithContentsOfFile:storePath];
    magiaStage(@"host",@"slot_store",slots != nil,
        [NSString stringWithFormat:@"entries=%lu profiles=%d",(unsigned long)slots.count,slots[@"profiles"] != nil]);
    if (!slots) slots = [NSMutableDictionary dictionary];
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
    // Submit prepare before listeners can enqueue engine work.
    magiaStage(@"host", @"engine_boot_submit", YES, nil);
    [gEngine prepare:^(BOOL ok, NSString *detail) {
        magiaLog(@"引擎准备: %@ %@", ok ? @"成功" : @"失败", detail ?: @"");
        magiaEngineSetReady(ok);
        magiaStage(@"host", @"engine_ready", ok, detail);
        if (ok) {
            [MagiaURLProtocol setEngine:gEngine];
            [MagiaURLProtocol setWebRoot:[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web/www"]];
            magiaStage(@"host", @"routes_ready", YES, nil);
            magiaLog(@"引擎及网页路由已就绪");
        }
    }];
    BOOL submitted=[MagiaH2Server.shared startOnPort:8980 engine:gEngine];
    magiaStage(@"service",@"listener_submitted",submitted,@"backend=network");
}

static void showMarker(void) {
    static UIWindow *win;
    for (NSNumber *delayNumber in @[@1.0, @3.0, @6.0]) {
        double delay = delayNumber.doubleValue;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(delay * NSEC_PER_SEC)),
                       dispatch_get_main_queue(), ^{
            if (!win) {
                // 角落小横幅：不遮挡游戏画面
                CGSize ss = [UIScreen mainScreen].bounds.size;
                win = [[UIWindow alloc] initWithFrame:CGRectMake(8, ss.height - 64, MIN(ss.width - 16, 220), 56)];
                win.windowLevel = UIWindowLevelAlert + 100000;
                win.userInteractionEnabled = NO;
                win.backgroundColor = [[UIColor magentaColor] colorWithAlphaComponent:0.9f];
                win.layer.cornerRadius = 10;
                win.clipsToBounds = YES;
                UILabel *label = [[UILabel alloc] initWithFrame:win.bounds];
                label.text = @"MagiaOffline";
                label.textAlignment = NSTextAlignmentCenter;
                label.font = [UIFont boldSystemFontOfSize:16];
                label.textColor = [UIColor whiteColor];
                [win addSubview:label];
                magiaLog(@"marker window shown");
            }
            win.hidden = NO;
        });
    }
}

// 资源导入：把「文件」App 拷入的 Documents/madomagi 合并进原生资源目录
// （Library/Application Support/madomagi），目录级递归合并、逐文件覆盖。
static int gMergeOK = 0, gMergeFail = 0, gMergeSkip = 0;
static NSMutableArray<NSString *> *gMergeErrors;

static void mergeInto(NSURL *src, NSURL *dst, NSFileManager *fm) {
    for (NSString *sub in [fm contentsOfDirectoryAtPath:src.path error:nil] ?: @[]) {
        NSURL *s = [src URLByAppendingPathComponent:sub];
        NSURL *d = [dst URLByAppendingPathComponent:sub];
        BOOL isDir = NO;
        if ([fm fileExistsAtPath:d.path isDirectory:&isDir]) {
            if (isDir) {
                mergeInto(s, d, fm);
                continue;
            }
            [fm removeItemAtURL:d error:nil];
        }
        NSError *err = nil;
        if ([fm moveItemAtURL:s toURL:d error:&err]) {
            gMergeOK++;
        } else {
            gMergeFail++;
            if (!gMergeErrors) gMergeErrors = [NSMutableArray array];
            if (gMergeErrors.count < 20)
                [gMergeErrors addObject:[NSString stringWithFormat:@"%@ err=%@", sub, err.localizedDescription ?: @"?"]];
        }
    }
}

static void importResources(void) {
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
        NSFileManager *fm = NSFileManager.defaultManager;
        NSURL *docs = [fm URLsForDirectory:NSDocumentDirectory inDomains:NSUserDomainMask].firstObject;
        NSURL *support = [fm URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
        NSURL *src = [docs URLByAppendingPathComponent:@"madomagi"];
        NSURL *dst = [support URLByAppendingPathComponent:@"madomagi"];
        if (![fm fileExistsAtPath:src.path]) {
            magiaInventoryStart(0);
            magiaLog(@"Documents 无 madomagi 目录，跳过资源导入");
            return;
        }
        magiaLog(@"检测到 Documents/madomagi，开始导入资源…");
        [fm createDirectoryAtURL:dst withIntermediateDirectories:YES attributes:nil error:nil];
        mergeInto(src, dst, fm);
        magiaLog(@"资源导入完成 成功=%d 失败=%d 跳过=%d", gMergeOK, gMergeFail, gMergeSkip);
        if (gMergeFail > 0) {
            for (NSString *e in (gMergeErrors ?: @[])) magiaLog(@"导入失败项: %@", e);
        }
        magiaStage(@"host", @"import_done", gMergeFail == 0,
                   [NSString stringWithFormat:@"moved=%d fail=%d skip=%d", gMergeOK, gMergeFail, gMergeSkip]);
        NSString *asMadomagi = [NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory, NSUserDomainMask, YES).firstObject stringByAppendingPathComponent:@"madomagi"];
        NSArray *keys = @[@"magica/asset_main.json", @"magica/asset_config.json", @"magica/cn_base_done.flag", @"madomagi.db"];
        NSMutableString *check = [NSMutableString string];
        for (NSString *k in keys) {
            NSString *fp = [asMadomagi stringByAppendingPathComponent:k];
            BOOL isDir = NO;
            BOOL ex = [fm fileExistsAtPath:fp isDirectory:&isDir];
            unsigned long long sz = 0;
            if (ex && !isDir) sz = [[fm attributesOfItemAtPath:fp error:nil] fileSize];
            [check appendFormat:@" %@=%d/%llu", k, ex ? 1 : 0, sz];
        }
        magiaInventoryStart(gMergeOK || gMergeFail);
        magiaStage(@"host", @"keyfiles", YES, check);
    });
}

__attribute__((constructor))
static void magiaOfflineInit(void) {
    magiaStage(@"host", @"dylib_loaded", YES, [NSString stringWithFormat:@"pid=%d", getpid()]);
    [MagiaInterceptor install];
    [NSURLProtocol registerClass:[MagiaURLProtocol class]];
    showMarker();
    bootEngine();
    importResources();
}
