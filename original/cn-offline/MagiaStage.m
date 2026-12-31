// MagiaStage：boot-diag 分阶段日志（核查文档 boot-diag-01 规格）。
// 统一格式：run=Rxx build=boot-diag-01 t_ms=… thread=… stage=… event=… ok=… detail
// 单调时钟从启动计毫秒；只在诊断构建使用。
#import <Foundation/Foundation.h>
#import <time.h>

extern void magiaFileLog(NSString *fmt, ...);

#ifndef MAGIA_BUILD_ID
#define MAGIA_BUILD_ID "boot-diag-dev"
#endif
#define MAGIA_NS_LITERAL_(value) @value
#define MAGIA_NS_LITERAL(value) MAGIA_NS_LITERAL_(value)
static NSString *const gBuildId = MAGIA_NS_LITERAL(MAGIA_BUILD_ID);
static NSString *gRunId;
static uint64_t gStartMs = 0;
static dispatch_once_t gStageOnce;

static void magiaStageInitOnce(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC_RAW, &ts);
    gStartMs = (uint64_t)ts.tv_sec * 1000 + ts.tv_nsec / 1000000;
    gRunId = NSUUID.UUID.UUIDString;
}

// 每次使用前确保初始化（修复 MagiaOffline 构造器先于本模块导致的 R00/乱序）
static uint64_t magiaNowMs(void) {
    dispatch_once(&gStageOnce, ^{ magiaStageInitOnce(); });
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC_RAW, &ts);
    uint64_t now = (uint64_t)ts.tv_sec * 1000 + ts.tv_nsec / 1000000;
    return now - gStartMs;
}

// Audio events are delivered asynchronously. Retain their time of capture
// on the same monotonic timeline as t_ms, independent of file write latency.
uint64_t magiaElapsed64(void) { return magiaNowMs(); }

uint64_t magiaClockMs(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC_RAW, &ts);
    uint64_t now = (uint64_t)ts.tv_sec * 1000 + ts.tv_nsec / 1000000;
    return now;
}



void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail) {
    uint64_t elapsed = magiaNowMs();
    NSString *thread = [NSThread currentThread].isMainThread ? @"main" : @"bg";
    magiaFileLog(@"run=%@ build=%@ t_ms=%llu thread=%@ stage=%@ event=%@ ok=%d %@",
                 gRunId, gBuildId, (unsigned long long)elapsed,
                 thread, stage, event, ok ? 1 : 0, detail ?: @"");
}

int magiaSdkAttemptSeq = 0;
static _Atomic(BOOL) gEngineReady = NO;
void magiaEngineSetReady(BOOL ready) { gEngineReady = ready; }
BOOL magiaEngineIsReady(void) { return gEngineReady; }
BOOL magiaWebRootExists(void) {
    NSString *p = [NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web/www/magica/index.html"];
    return [[NSFileManager defaultManager] fileExistsAtPath:p];
}
