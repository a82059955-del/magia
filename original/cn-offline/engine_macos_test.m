// MagiaEngine 的 macOS 验证壳：用 web46 的 engine.js + master.bin 全流程验证 JSC 宿主。
// 编译：clang -fobjc-arc -framework JavaScriptCore -framework Foundation MagiaEngine.m engine_macos_test.m -o engine_macos_test
// 运行：./engine_macos_test <engine.js路径> <master.bin路径>
#import <Foundation/Foundation.h>

@interface MagiaEngine : NSObject
- (instancetype)initWithEnginePath:(NSString *)enginePath masterPath:(NSString *)masterPath
                           storage:(NSString *(^)(NSString *, NSString *, NSString *))storage
                           onEvent:(void (^)(NSString *))onEvent;
- (void)prepare:(void (^)(BOOL, NSString *))done;
- (NSString *)dispatch:(NSString *)method path:(NSString *)path body:(NSString *)body;
@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if (argc < 3) {
            fprintf(stderr, "用法: engine_macos_test <engine.js> <master.bin>\n");
            return 2;
        }
        NSMutableDictionary *slots = [NSMutableDictionary dictionary];
        NSString *(^storage)(NSString *, NSString *, NSString *) =
            ^NSString *(NSString *op, NSString *slot, NSString *value) {
                if ([op isEqualToString:@"read"]) return slots[slot] ?: @"";
                slots[slot] = value ?: @"";
                return @"";
            };
        __block NSString *lastEvent = @"";
        MagiaEngine *engine = [[MagiaEngine alloc]
            initWithEnginePath:[NSString stringWithUTF8String:argv[1]]
                    masterPath:[NSString stringWithUTF8String:argv[2]]
                       storage:storage
                       onEvent:^(NSString *kind) { lastEvent = kind; }];
        NSLog(@"== prepare（JSC 加载 engine.js + 建档 + setupGame）==");
        __block BOOL prepared = NO;
        __block NSString *detail = @"";
        [engine prepare:^(BOOL ok, NSString *d) {
            prepared = ok;
            detail = d;
        }];
        NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:120.0];
        while (!prepared && [deadline timeIntervalSinceNow] > 0) {
            [[NSRunLoop currentRunLoop] runMode:NSDefaultRunLoopMode
                                     beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
        }
        if (!prepared) {
            NSLog(@"FAIL prepare: %@", detail);
            return 1;
        }
        NSLog(@"OK prepare: %@", detail);
        NSString *page = [engine dispatch:@"GET" path:@"/magica/api/page/MyPage" body:@"{\"value\":[]}"];
        NSLog(@"MyPage → %@", [page substringToIndex:MIN(160, page.length)]);
        NSString *tree = [engine dispatch:@"POST" path:@"/magica/api/page/CharaEnhancementTree"
                                     body:@"{\"charaId\":\"1001\"}"];
        NSLog(@"精神强化页 → %@", [tree substringToIndex:MIN(160, tree.length)]);
        BOOL pass = [page containsString:@"\"status\":200"]
                 && [tree containsString:@"\"status\":200"];
        NSLog(@"%@", pass ? @"PASS JSC 宿主全流程" : @"FAIL 响应异常");
        return pass ? 0 : 1;
    }
}
