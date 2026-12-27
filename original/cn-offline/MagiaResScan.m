// MagiaResScan：资源目录实际扫描 + 游戏原生读取观测（用户要求 5 项）。
// 1) Application Support/madomagi 文件总数 2) 总容量 GB 3) 一级/二级目录名
// 4) 数据库文件真实名称与路径 5) 游戏原生 open() 实际读取的资源路径。
#import <Foundation/Foundation.h>
#import <dlfcn.h>
#import <sys/types.h>
#import <sys/stat.h>
#import <fcntl.h>
#import <unistd.h>
#include <stdarg.h>
#include <sqlite3.h>

extern void magiaFileLog(NSString *fmt, ...);
extern void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail);
extern int magiaRebindSymbol(const char *name, void *replacement, void **original);

static uint64_t gScanFiles = 0, gScanBytes = 0;
static NSMutableArray<NSString *> *gScanDirs1;
static NSMutableArray<NSString *> *gScanDirs2;
static NSMutableArray<NSString *> *gDbFiles;

static void scanDir(NSString *path, int depth) {
    NSFileManager *fm = NSFileManager.defaultManager;
    for (NSString *sub in [fm contentsOfDirectoryAtPath:path error:nil] ?: @[]) {
        NSString *fp = [path stringByAppendingPathComponent:sub];
        BOOL isDir = NO;
        if (![fm fileExistsAtPath:fp isDirectory:&isDir]) continue;
        if (isDir) {
            if (depth == 0 && gScanDirs1.count < 40) [gScanDirs1 addObject:sub];
            else if (depth == 1 && gScanDirs2.count < 60) [gScanDirs2 addObject:[NSString stringWithFormat:@"%@/%@", path.lastPathComponent, sub]];
            if (depth < 2) scanDir(fp, depth + 1);
        } else {
            gScanFiles++;
            gScanBytes += [[fm attributesOfItemAtPath:fp error:nil] fileSize];
            if ([sub hasSuffix:@".db"] || [sub hasSuffix:@".sqlite"] || [sub hasSuffix:@".sqlite3"]) {
                [gDbFiles addObject:fp];
            }
        }
    }
}

static void magiaResScan(void) {
    NSString *asRoot = [NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory, NSUserDomainMask, YES).firstObject
                        stringByAppendingPathComponent:@"madomagi"];
    gScanFiles = 0; gScanBytes = 0;
    gScanDirs1 = [NSMutableArray array];
    gScanDirs2 = [NSMutableArray array];
    gDbFiles = [NSMutableArray array];
    if ([[NSFileManager defaultManager] fileExistsAtPath:asRoot]) {
        scanDir(asRoot, 0);
        magiaFileLog(@"[MagiaResScan] 目录: %@", asRoot);
        magiaFileLog(@"[MagiaResScan] 文件总数: %llu", (unsigned long long)gScanFiles);
        magiaFileLog(@"[MagiaResScan] 总容量: %.2f GB (%llu 字节)",
                     (double)gScanBytes / 1073741824.0, (unsigned long long)gScanBytes);
        magiaFileLog(@"[MagiaResScan] 一级目录: %@", [gScanDirs1 componentsJoinedByString:@", "]);
        magiaFileLog(@"[MagiaResScan] 二级目录: %@", [gScanDirs2 componentsJoinedByString:@", "]);
        for (NSString *db in gDbFiles) {
            magiaFileLog(@"[MagiaResScan] 数据库文件: %@", db);
        }
        magiaStage(@"res", @"scan_done", YES,
                   [NSString stringWithFormat:@"files=%llu bytes=%llu dirs1=%lu db=%lu",
                    (unsigned long long)gScanFiles, (unsigned long long)gScanBytes,
                    (unsigned long)gScanDirs1.count, (unsigned long)gDbFiles.count]);
    } else {
        magiaFileLog(@"[MagiaResScan] Application Support/madomagi 不存在: %@", asRoot);
        magiaStage(@"res", @"scan_done", NO, @"dir_missing");
    }
}

// ---- 5) 游戏原生 open() 读取观测（fishhook） ----
static int (*realOpen)(const char *, int, ...) = NULL;
static __thread int inOpenHook = 0;

static int spyOpen(const char *path, int flags, ...) {
    if (inOpenHook) {
        if (realOpen) {
            va_list ap; va_start(ap, flags);
            mode_t mode = va_arg(ap, mode_t);
            va_end(ap);
            return realOpen(path, flags, mode);
        }
        return -1;
    }
    inOpenHook = 1;
    int fd = -1;
    if (path) {
        const char *hit = strstr(path, "madomagi");
        if (hit) {
            // 只记录资源相关的读取（去噪：跳过我们自己的日志/临时文件）
            magiaFileLog(@"[MagiaResScan] 原生读取: %s flags=0x%x", path, flags);
        }
    }
    if (realOpen) {
        va_list ap; va_start(ap, flags);
        mode_t mode = va_arg(ap, mode_t);
        va_end(ap);
        fd = realOpen(path, flags, mode);
    }
    inOpenHook = 0;
    return fd;
}

// V5-A：全数据目录扫描（分 Documents / Library/Application Support / Library/Caches / tmp）
static uint64_t countDir(NSString *root, NSMutableString *biggest, uint64_t *alloc) {
    NSFileManager *fm = NSFileManager.defaultManager;
    uint64_t files = 0, logical = 0, allocated = 0;
    NSMutableArray *q = [NSMutableArray arrayWithObject:root];
    while (q.count) {
        NSString *dir = q.lastObject; [q removeLastObject];
        for (NSString *sub in [fm contentsOfDirectoryAtPath:dir error:nil] ?: @[]) {
            NSString *fp = [dir stringByAppendingPathComponent:sub];
            BOOL isDir = NO;
            NSDictionary *attrs = [fm attributesOfItemAtPath:fp error:nil];
            if (!attrs) continue;
            if ([attrs.fileType isEqualToString:NSFileTypeDirectory]) { [q addObject:fp]; continue; }
            files++;
            logical += attrs.fileSize;
            NSNumber *allocN = nil;
            NSURL *fu = [NSURL fileURLWithPath:fp];
            if ([fu getResourceValue:&allocN forKey:NSURLFileAllocatedSizeKey error:nil] && allocN)
                allocated += allocN.unsignedLongLongValue;
        }
    }
    if (alloc) *alloc = allocated;
    [biggest appendFormat:@"files=%llu logical=%.2fGB allocated=%.2fGB",
     (unsigned long long)files, logical/1073741824.0, allocated/1073741824.0];
    return logical;
}

static void magiaDbInspect(NSString *dbPath);

static void magiaResScanFull(void) {
    NSFileManager *fm = NSFileManager.defaultManager;
    NSString *home = NSHomeDirectory();
    NSArray *paths = @[
        @[@"Documents", [home stringByAppendingPathComponent:@"Documents"]],
        @[@"AppSupport", [NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory, NSUserDomainMask, YES).firstObject substringToIndex:0]],
        @[@"Caches", [NSSearchPathForDirectoriesInDomains(NSCachesDirectory, NSUserDomainMask, YES).firstObject substringToIndex:0]],
        @[@"tmp", NSTemporaryDirectory()],
    ];
    NSMutableString *summary = [NSMutableString string];
    for (NSArray *pair in paths) {
        NSString *label = pair[0];
        NSString *dir = pair[1] ?: @"";
        if (![label isEqualToString:@"AppSupport"] && ![label isEqualToString:@"Caches"]) {
            dir = [home stringByAppendingPathComponent:label];
        }
        if (label.length == 0) continue;
        if (![fm fileExistsAtPath:dir]) { [summary appendFormat:@" %@=missing", label]; continue; }
        NSMutableString *det = [NSMutableString string];
        uint64_t alloc = 0;
        countDir(dir, det, &alloc);
        [summary appendFormat:@" %@(%@)=%@", label, dir, det];
    }
    // Application Support / Caches 的真实路径
    NSString *asDir = NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory, NSUserDomainMask, YES).firstObject;
    NSString *caDir = NSSearchPathForDirectoriesInDomains(NSCachesDirectory, NSUserDomainMask, YES).firstObject;
    for (NSString *d in @[asDir, caDir]) {
        if (![fm fileExistsAtPath:d]) continue;
        NSMutableString *det = [NSMutableString string];
        uint64_t alloc = 0;
        countDir(d, det, &alloc);
        [summary appendFormat:@" %@=%@", d.lastPathComponent, det];
    }
    magiaFileLog(@"[MagiaResScan] 数据目录全览:%@", summary);
    magiaStage(@"res", @"data_dirs", YES, summary);
    // 资源分类统计
    NSString *resRoot = [asDir stringByAppendingPathComponent:@"madomagi/resource"];
    if ([fm fileExistsAtPath:resRoot]) {
        NSMutableString *cat = [NSMutableString string];
        for (NSString *c in @[@"movie", @"image_native", @"scenario", @"sound_native"]) {
            NSString *cd = [resRoot stringByAppendingPathComponent:c];
            if ([fm fileExistsAtPath:cd]) {
                NSMutableString *det = [NSMutableString string];
                uint64_t alloc = 0;
                countDir(cd, det, &alloc);
                [cat appendFormat:@" %@=%@", c, det];
            } else {
                [cat appendFormat:@" %@=missing", c];
            }
        }
        magiaFileLog(@"[MagiaResScan] resource 分类:%@", cat);
        magiaStage(@"res", @"categories", YES, cat);
    } else {
        magiaFileLog(@"[MagiaResScan] resource 根目录不存在: %@", resRoot);
        magiaStage(@"res", @"categories", NO, @"resource_root_missing");
    }
    // madomagi.db 只读检查
    for (NSString *db in gDbFiles) {
        magiaDbInspect(db);
    }
}

// 只读检查 db 表结构与行数（不建库不写入）
static void magiaDbInspect(NSString *dbPath) {
    sqlite3 *db = NULL;
    if (sqlite3_open_v2(dbPath.UTF8String, &db, SQLITE_OPEN_READONLY, NULL) != SQLITE_OK) {
        magiaFileLog(@"[MagiaResScan] db 只读打开失败 %@: %s", dbPath, sqlite3_errmsg(db));
        if (db) sqlite3_close(db);
        return;
    }
    sqlite3_stmt *st = NULL;
    if (sqlite3_prepare_v2(db, "SELECT name FROM sqlite_master WHERE type='table'", -1, &st, NULL) == SQLITE_OK) {
        NSMutableString *tables = [NSMutableString string];
        while (sqlite3_step(st) == SQLITE_ROW) {
            const char *t = (const char *)sqlite3_column_text(st, 0);
            if (t) [tables appendFormat:@" %s", t];
        }
        magiaFileLog(@"[MagiaResScan] db 表: %@ 路径: %@", tables, dbPath);
    }
    sqlite3_finalize(st);
    for (NSString *tbl in @[@"download_asset", @"asset_json"]) {
        if (sqlite3_prepare_v2(db, [[NSString stringWithFormat:@"SELECT count(*) FROM %@", tbl] UTF8String], -1, &st, NULL) == SQLITE_OK) {
            if (sqlite3_step(st) == SQLITE_ROW) {
                magiaFileLog(@"[MagiaResScan] db %@ 行数: %d", tbl, sqlite3_column_int(st, 0));
            }
        }
        sqlite3_finalize(st); st = NULL;
    }
    sqlite3_close(db);
}

__attribute__((constructor))
static void magiaResScanInit(void) {
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(8 * NSEC_PER_SEC)),
                   dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
        magiaResScan();
        magiaResScanFull();
    });
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
        for (int i = 0; i < 30; i++) {
            usleep(200000);
            if (realOpen) break;
            magiaRebindSymbol("open", (void *)spyOpen, (void **)&realOpen);
        }
        if (realOpen) magiaFileLog(@"[MagiaResScan] open() 观测已装");
    });
}
