// MagiaWebIndex：网页树图索引（image_web / bg 类资源的预建路径→位置映射）。
// 支持两种目录布局（用户要求）：
//   ① 我们的合并布局：<根>/madomagi/magica/resource/image_web/… 与 <根>/madomagi/resource/…
//   ② 安卓原始布局：<根>/magica/resource/image_web/…（magica 与 madomagi 平级）
// 启动后台扫描一次建索引；查找时索引命中直开文件，未命中回退逐目录探测。
#import <Foundation/Foundation.h>
#import <sys/types.h>
#import <sys/stat.h>
#import <fcntl.h>
#import <unistd.h>

extern void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail);

static NSMutableDictionary<NSString *, NSString *> *gWebIndex;
static dispatch_once_t gWebIndexOnce;
static BOOL gWebIndexReady;

// 候选扫描点：两类布局 × 两类资源
static NSArray<NSString *> *webIndexDirs(NSString *root) {
    return @[
        [root stringByAppendingPathComponent:@"madomagi/magica/resource"],
        [root stringByAppendingPathComponent:@"madomagi/resource"],
        [root stringByAppendingPathComponent:@"magica/resource"],   // 安卓平级布局
    ];
}

static void indexTree(NSString *dir, NSString *base, NSMutableDictionary *map) {
    NSFileManager *fm = NSFileManager.defaultManager;
    NSMutableArray<NSString *> *stack = [NSMutableArray arrayWithObject:dir];
    while (stack.count) {
        NSString *d = stack.lastObject;
        [stack removeLastObject];
        for (NSString *sub in [fm contentsOfDirectoryAtPath:d error:nil] ?: @[]) {
            NSString *fp = [d stringByAppendingPathComponent:sub];
            BOOL isDir = NO;
            if (![fm fileExistsAtPath:fp isDirectory:&isDir]) continue;
            if (isDir) {
                [stack addObject:fp];
                continue;
            }
            NSString *rel = [fp substringFromIndex:base.length + 1];
            if (!map[rel]) map[rel] = fp;   // 首个命中优先（合并布局在前）
        }
    }
}

static void buildWebIndex(void) {
    @autoreleasepool {
        NSMutableDictionary *map = [NSMutableDictionary dictionary];
        NSArray *roots = @[
            NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory, NSUserDomainMask, YES).firstObject ?: @"",
            NSSearchPathForDirectoriesInDomains(NSDocumentDirectory, NSUserDomainMask, YES).firstObject ?: @"",
        ];
        unsigned found = 0;
        for (NSString *r in roots) {
            if (!r.length) continue;
            for (NSString *d in webIndexDirs(r)) {
                NSFileManager *fm = NSFileManager.defaultManager;
                BOOL isDir = NO;
                if (![fm fileExistsAtPath:d isDirectory:&isDir] || !isDir) continue;
                unsigned before = (unsigned)map.count;
                indexTree(d, d, map);
                found += (unsigned)map.count - before;
            }
        }
        gWebIndex = map;
        gWebIndexReady = YES;
        magiaStage(@"web", @"index_built", YES,
                   [NSString stringWithFormat:@"entries=%lu", (unsigned long)gWebIndex.count]);
    }
}

// 索引查找：rel 形如 resource/image_web/xxx.png 或 resource/image_native/bg/xxx.jpg
int magiaWebIndexOpen(const char *relC) {
    dispatch_once(&gWebIndexOnce, ^{
        dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{ buildWebIndex(); });
    });
    if (!gWebIndexReady || !relC) return -1;
    NSString *rel = [NSString stringWithUTF8String:relC];
    NSString *hit = gWebIndex[rel];
    if (!hit) return -1;
    int fd = open(hit.fileSystemRepresentation, O_RDONLY | O_NONBLOCK);
    return fd >= 0 ? fd : -1;
}

BOOL magiaWebIndexReady(void) { return gWebIndexReady; }
