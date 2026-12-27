// MagiaStage：boot-diag 分阶段日志（核查文档 boot-diag-01 规格）。
// 统一格式：run=Rxx build=boot-diag-01 t_ms=… thread=… stage=… event=… ok=… detail
// 单调时钟从启动计毫秒；只在诊断构建使用。
#import <Foundation/Foundation.h>
#import <time.h>

extern void magiaFileLog(NSString *fmt, ...);

#ifndef MAGIA_BUILD_ID
#define MAGIA_BUILD_ID "boot-diag-dev"
#endif
static NSString *gBuildId = @(MAGIA_BUILD_ID);
static NSString *gRunId = @"R00";
static uint64_t gStartMs = 0;
static dispatch_once_t gStageOnce;

static void magiaStageInitOnce(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC_RAW, &ts);
    gStartMs = (uint64_t)ts.tv_sec * 1000 + ts.tv_nsec / 1000000;
    gRunId = [NSString stringWithFormat:@"R%llu", (unsigned long long)(gStartMs % 100000)];
}

// 每次使用前确保初始化（修复 MagiaOffline 构造器先于本模块导致的 R00/乱序）
static uint64_t magiaNowMs(void) {
    dispatch_once(&gStageOnce, ^{ magiaStageInitOnce(); });
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC_RAW, &ts);
    uint64_t now = (uint64_t)ts.tv_sec * 1000 + ts.tv_nsec / 1000000;
    return now - gStartMs;
}

uint64_t magiaClockMs(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC_RAW, &ts);
    uint64_t now = (uint64_t)ts.tv_sec * 1000 + ts.tv_nsec / 1000000;
    return now;
}



void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail) {
    NSString *thread = [NSThread currentThread].isMainThread ? @"main" : @"bg";
    magiaFileLog(@"run=%@ build=%@ t_ms=%llu thread=%@ stage=%@ event=%@ ok=%d %@",
                 gRunId, gBuildId, (unsigned long long)magiaNowMs(),
                 thread, stage, event, ok ? 1 : 0, detail ?: @"");
}

int magiaSdkAttemptSeq = 0;
static BOOL gEngineReady = NO;
void magiaEngineSetReady(BOOL ready) { gEngineReady = ready; }
BOOL magiaEngineIsReady(void) { return gEngineReady; }
BOOL magiaWebRootExists(void) {
    NSString *p = [NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web/www/magica/index.html"];
    return [[NSFileManager defaultManager] fileExistsAtPath:p];
}
