#import "MagiaResources.h"
// MagiaOffline 注入 dylib（离线引擎与网络接管）。
// 加载顺序：constructor → NSURLSessionConfiguration swizzle +
// NSURLProtocol 注册 + 若包内存在 engine.js/master.bin 则按需启动 JSC 引擎。
#import <UIKit/UIKit.h>
#import <Foundation/Foundation.h>
extern void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail);
extern void magiaEngineSetReady(BOOL ready);
#import "MagiaUpdates43.h"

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
    NSString *enginePath = [res stringByAppendingPathComponent:@"offline-web/www/magica/engine.js"];
    NSString *masterPath = [res stringByAppendingPathComponent:@"offline-web/www/magica/master.bin"];
    if (![[NSFileManager defaultManager] fileExistsAtPath:enginePath] ||
        ![[NSFileManager defaultManager] fileExistsAtPath:masterPath]) {
        magiaLog(@"包内无 engine.js/master.bin（网页打包阶段未到），引擎不启动");
        return;
    }
    // Private fallback only. Take a snapshot on the engine queue at
    // first use, never write it back over the live WebKit session.
    extern NSMutableDictionary *magiaBootstrap33(void);
    __block NSMutableDictionary *slots=nil;
    NSString *(^storage)(NSString *, NSString *, NSString *) =
        ^NSString *(NSString *op, NSString *slot, NSString *value) {
            if (!slots) slots=magiaBootstrap33();
            if ([op isEqualToString:@"read"]) return slots[slot] ?: @"";
            slots[slot] = value ?: @"";
            return @"";
        };
    gEngine = [[MagiaEngine alloc] initWithEnginePath:enginePath masterPath:masterPath
                                              storage:storage
                                              onEvent:^(NSString *kind) { magiaLog(@"event: %@", kind); }];
    // Readiness denotes routes + completed import. Both fallback
    // dispatch methods initialize the private VM on the same serial queue.
    dispatch_group_notify(updates43,dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),^{
        [MagiaURLProtocol setEngine:gEngine];
        [MagiaURLProtocol setWebRoot:[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web/www"]];
        magiaEngineSetReady(YES);
        magiaStage(@"host", @"routes_ready", YES, @"fallback=lazy497");
    });
    BOOL submitted=[MagiaH2Server.shared startOnPort:8980 engine:gEngine];
    magiaStage(@"service",@"listener_submitted",submitted,@"backend=network");
}

// 资源导入：把「文件」App 拷入的 Documents/madomagi 合并进原生资源目录
// （Library/Application Support/madomagi），目录级递归合并、逐文件覆盖。
static int gMergeOK = 0, gMergeFail = 0, gMergeSkip = 0;
static NSMutableArray<NSString *> *gMergeErrors;

static void mergeInto(NSURL *src, NSURL *dst, NSFileManager *fm, NSString *marker) {
    for (NSString *sub in [fm contentsOfDirectoryAtPath:src.path error:nil] ?: @[]) {
        NSURL *s = [src URLByAppendingPathComponent:sub];
        NSURL *d = [dst URLByAppendingPathComponent:sub];
        BOOL isDir = NO;
        BOOL exists=[fm fileExistsAtPath:d.path isDirectory:&isDir];
        if (exists && isDir) {
            mergeInto(s, d, fm, marker);
            continue;
        }
        // An empty import tree must leave the receipt intact. Invalidate
        // before the first actual move, including interrupted imports.
        if (!gMergeOK && [fm fileExistsAtPath:marker] && ![fm removeItemAtPath:marker error:NULL]) {
            gMergeFail++;
            return;
        }
        if (exists) {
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

static void finishImport43(NSURL *dst,BOOL imported) {
    BOOL refreshed=NO;
    if(!apply43(dst.path,imported,&refreshed))magiaStage(@"resource",@"updates43_retry",NO,@"incomplete; retry next launch");
    magiaInventoryStart(imported || refreshed);
}
static void importResources(void) {
    dispatch_group_async(updates43,dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{ @autoreleasepool {
        NSFileManager *fm = NSFileManager.defaultManager;
        NSURL *docs = [fm URLsForDirectory:NSDocumentDirectory inDomains:NSUserDomainMask].firstObject;
        NSURL *support = [fm URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
        NSURL *src = [docs URLByAppendingPathComponent:@"madomagi"];
        NSURL *dst = [support URLByAppendingPathComponent:@"madomagi"];
        if (![fm fileExistsAtPath:src.path]) {
            [fm createDirectoryAtURL:support withIntermediateDirectories:YES attributes:nil error:NULL];
            finishImport43(dst,NO);
            magiaLog(@"Documents 无 madomagi 目录，跳过资源导入");
            return;
        }
        // A killed import must not allow the previous cache receipt to win on relaunch.
        NSString *marker=[support.path stringByAppendingPathComponent:@"MagiaUpdates43/installed.plist"];

        magiaLog(@"检测到 Documents/madomagi，开始导入资源…");
        [fm createDirectoryAtURL:dst withIntermediateDirectories:YES attributes:nil error:nil];
        mergeInto(src, dst, fm, marker);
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
        finishImport43(dst,gMergeOK || gMergeFail);
        magiaStage(@"host", @"keyfiles", YES, check);
    }});
}

__attribute__((constructor))
static void magiaOfflineInit(void) {
    magiaStage(@"host", @"dylib_loaded", YES, [NSString stringWithFormat:@"pid=%d", getpid()]);
    updates43=dispatch_group_create();
    importResources();
    [MagiaInterceptor install];
    [NSURLProtocol registerClass:[MagiaURLProtocol class]];
    bootEngine();
}
