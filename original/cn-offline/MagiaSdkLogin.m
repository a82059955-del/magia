// V9: identify only a live receiver supplied by the SDK. Do not infer a
// login result from the receiver type, or dereference a guessed singleton.
#import <Foundation/Foundation.h>
#import <objc/runtime.h>
#import <unistd.h>
#import <string.h>
#import <mach-o/dyld.h>
extern void magiaFileLog(NSString *fmt, ...);
extern void magiaStage(NSString *, NSString *, BOOL, NSString *);

void magiaNoteSDKReceiver(id receiver) {
    Class expected = NSClassFromString(@"CBLGameSdkWrapper");
    Class actual = object_getClass(receiver);
    Class current = actual;
    while (current && current != expected) current = class_getSuperclass(current);
    BOOL match = expected && current == expected;
    magiaStage(@"sdk",@"receiver_verified",match,
        [NSString stringWithFormat:@"class=%@ expected_loaded=%d match=%d",
            actual ? NSStringFromClass(actual) : @"none",expected != Nil,match]);
}

// ---- 卡死诊断：每 30s 转储各线程 PC/LR（离线符号化定位游戏卡在哪个函数） ----
#include <mach/mach.h>
#include <mach/thread_act.h>

static void magiaDumpImages(void) {
    NSMutableString *line = [NSMutableString stringWithString:@"[MagiaDump] images"];
    uint32_t n = _dyld_image_count();
    for (uint32_t i = 0; i < n && i < 12; i++) {
        const char *name = _dyld_get_image_name(i);
        const char *base = (const char *)_dyld_get_image_header(i);
        [line appendFormat:@" %u:%s@%p", i, name ? name : "?", base];
    }
    magiaFileLog(@"%@", line);
}

static void magiaDumpThreads(void) {
    thread_act_array_t threads = NULL;
    mach_msg_type_number_t count = 0;
    if (task_threads(mach_task_self(), &threads, &count) != KERN_SUCCESS || count == 0) return;
    NSMutableString *line = [NSMutableString stringWithFormat:@"slide=%llx",
                              (unsigned long long)_dyld_get_image_vmaddr_slide(0)];
    for (mach_msg_type_number_t i = 0; i < count && i < 8; i++) {
        arm_thread_state64_t st;
        mach_msg_type_number_t sc = ARM_THREAD_STATE64_COUNT;
        if (thread_get_state(threads[i], ARM_THREAD_STATE64, (thread_state_t)&st, &sc) == KERN_SUCCESS) {
            [line appendFormat:@" T%u:pc=%016llx,lr=%016llx", i,
             (unsigned long long)st.__pc, (unsigned long long)st.__lr];
            // 帧指针回溯（尽力而为）：沿 x29 链最多 8 帧
            uintptr_t fp = st.__fp;
            int frames = 0;
            while (fp && frames < 8) {
                uintptr_t prevFp = 0, prevLr = 0;
                if (fp < 0x100000000ULL || fp > 0x8000000000ULL) break;  // 粗粒度界防
                prevFp = *(uintptr_t *)(fp);
                prevLr = *(uintptr_t *)(fp + 8);
                if (!prevLr) break;
                [line appendFormat:@" |%llx", (unsigned long long)prevLr];
                if (prevFp <= fp) break;  // 链不前进即止
                fp = prevFp;
                frames++;
            }
        }
    }
    magiaFileLog(@"[MagiaDump]%@", line);
    for (mach_msg_type_number_t i = 0; i < count; i++) mach_port_deallocate(mach_task_self(), threads[i]);
    vm_deallocate(mach_task_self(), (vm_address_t)threads, count * sizeof(thread_t));
}

// 统计采样：每 100ms 抓各线程 PC，30 秒聚合输出 top-8 热地址
static uint64_t gSamples[8][300];
static int gSampleCounts[8];
static NSMutableString *gSampleDump(void) {
    // 聚合：按地址计数
    NSMutableDictionary *agg = [NSMutableDictionary dictionary];
    for (int t = 0; t < 8; t++) {
        for (int i = 0; i < gSampleCounts[t]; i++) {
            NSString *k = [NSString stringWithFormat:@"T%d:%llx", t, (unsigned long long)gSamples[t][i]];
            agg[k] = @([agg[k] intValue] + 1);
        }
    }
    NSArray *sorted = [agg keysSortedByValueUsingComparator:^NSComparisonResult(id a, id b) {
        return [agg[b] compare:agg[a]];
    }];
    NSMutableString *out = [NSMutableString stringWithString:@"[MagiaSample] top:"];
    for (int i = 0; i < 8 && i < sorted.count; i++) {
        [out appendFormat:@" %@×%d", sorted[i], [agg[sorted[i]] intValue]];
    }
    return out;
}

// V4 状态摘要：5/15/30/60/120 秒
extern int magiaSdkAttemptSeq;
static void magiaStatusSummary(void) {
    extern void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail);
    extern BOOL magiaEngineIsReady(void);
    extern BOOL magiaWebRootExists(void);
    magiaStage(@"summary", @"status", YES,
               [NSString stringWithFormat:@"engine=%d webroot=%d sdk_attempt=%d",
                magiaEngineIsReady() ? 1 : 0, magiaWebRootExists() ? 1 : 0, magiaSdkAttemptSeq]);
}

__attribute__((constructor))
static void magiaDumpInit(void) {
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
        sleep(20);
        magiaDumpImages();
        uint32_t cycle = 0;
        uint64_t startT = (uint64_t)[[NSProcessInfo processInfo] systemUptime];
        for (;;) {
            thread_act_array_t threads = NULL;
            mach_msg_type_number_t count = 0;
            if (task_threads(mach_task_self(), &threads, &count) == KERN_SUCCESS && count > 0) {
                for (mach_msg_type_number_t i = 0; i < count && i < 8; i++) {
                    arm_thread_state64_t st;
                    mach_msg_type_number_t sc = ARM_THREAD_STATE64_COUNT;
                    if (thread_get_state(threads[i], ARM_THREAD_STATE64, (thread_state_t)&st, &sc) == KERN_SUCCESS) {
                        int idx = gSampleCounts[i];
                        if (idx < 300) gSamples[i][idx++] = st.__pc;
                        gSampleCounts[i] = idx;
                    }
                }
                for (mach_msg_type_number_t i = 0; i < count; i++) mach_port_deallocate(mach_task_self(), threads[i]);
                vm_deallocate(mach_task_self(), (vm_address_t)threads, count * sizeof(thread_t));
            }
            usleep(100000);
            uint64_t elapsed = (uint64_t)[[NSProcessInfo processInfo] systemUptime] - startT;
            static uint64_t nextSummary = 5;
            if (elapsed >= nextSummary) {
                magiaStatusSummary();
                if (nextSummary == 5) nextSummary = 15;
                else if (nextSummary == 15) nextSummary = 30;
                else if (nextSummary == 30) nextSummary = 60;
                else if (nextSummary == 60) nextSummary = 120;
                else nextSummary += 3600;  // 之后每小时一次
            }
            cycle++;
            if (cycle % 300 == 0) {  // 每 30 秒输出
                magiaFileLog(@"%@", gSampleDump());
                memset(gSamples, 0, sizeof(gSamples));
                memset(gSampleCounts, 0, sizeof(gSampleCounts));
            }
        }
    });
}
