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

__attribute__((constructor))
static void magiaResScanInit(void) {
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(8 * NSEC_PER_SEC)),
                   dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
        magiaResScan();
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
