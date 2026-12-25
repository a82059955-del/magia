// MagiaEngine 全栈 macOS 验证壳 v2：
// JSC 引擎 prepare → 注册 NSURLProtocol → 真 NSURLSession 请求走进程内应答。
// 编译：clang -fobjc-arc -framework JavaScriptCore -framework Foundation \
//        MagiaEngine.m MagiaURLProtocol.m MagiaInterceptor.m engine_macos_test.m -o engine_macos_test
// 运行：./engine_macos_test <engine.js路径> <master.bin路径>
#import <Foundation/Foundation.h>

@interface MagiaEngine : NSObject
- (instancetype)initWithEnginePath:(NSString *)enginePath masterPath:(NSString *)masterPath
                           storage:(NSString *(^)(NSString *, NSString *, NSString *))storage
                           onEvent:(void (^)(NSString *))onEvent;
- (void)prepare:(void (^)(BOOL, NSString *))done;
- (NSString *)dispatch:(NSString *)method path:(NSString *)path body:(NSString *)body;
@end

@interface MagiaURLProtocol : NSURLProtocol
+ (void)setEngine:(id)engine;
+ (void)setWebRoot:(NSString *)webRoot;
@end

@interface MagiaInterceptor : NSObject
+ (void)install;
@end

static void pump(NSDate *deadline) {
    while ([deadline timeIntervalSinceNow] > 0) {
        [[NSRunLoop currentRunLoop] runMode:NSDefaultRunLoopMode
                                 beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
    }
}

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if (argc < 4) {
            fprintf(stderr, "用法: engine_macos_test <engine.js> <master.bin> <www目录>\n");
            return 2;
        }
        NSMutableDictionary *slots = [NSMutableDictionary dictionary];
        NSString *(^storage)(NSString *, NSString *, NSString *) =
            ^NSString *(NSString *op, NSString *slot, NSString *value) {
                if ([op isEqualToString:@"read"]) return slots[slot] ?: @"";
                slots[slot] = value ?: @"";
                return @"";
            };
        MagiaEngine *engine = [[MagiaEngine alloc]
            initWithEnginePath:[NSString stringWithUTF8String:argv[1]]
                    masterPath:[NSString stringWithUTF8String:argv[2]]
                       storage:storage
                       onEvent:^(NSString *kind) { }];
        NSLog(@"== prepare ==");
        __block BOOL prepared = NO;
        __block NSString *detail = @"";
        [engine prepare:^(BOOL ok, NSString *d) { prepared = ok; detail = d; }];
        pump([NSDate dateWithTimeIntervalSinceNow:120.0]);
        if (!prepared) {
            NSLog(@"FAIL prepare: %@", detail);
            return 1;
        }
        NSLog(@"OK prepare: %@", detail);
        [MagiaURLProtocol setEngine:engine];
        [MagiaURLProtocol setWebRoot:[NSString stringWithUTF8String:argv[3]]]; // offline-web/www
        [MagiaInterceptor install];   // swizzle NSURLSessionConfiguration 注入协议
        NSLog(@"== 真 NSURLSession 请求（经 swizzle+NSURLProtocol 进程内应答）==");
        __block NSInteger status = 0;
        __block NSString *fragment = @"";
        NSMutableURLRequest *req = [NSMutableURLRequest requestWithURL:
            [NSURL URLWithString:@"http://line1-realtime-api.biligame.net/magica/api/page/MyPage"]];
        req.HTTPMethod = @"POST";
        req.HTTPBody = [@"{\"value\":[]}" dataUsingEncoding:NSUTF8StringEncoding];
        NSURLSession *session = [NSURLSession sessionWithConfiguration:
                                 NSURLSessionConfiguration.defaultSessionConfiguration];
        __block BOOL finished = NO;
        [[session dataTaskWithRequest:req completionHandler:^(NSData *data, NSURLResponse *resp, NSError *e) {
            status = [(NSHTTPURLResponse *)resp statusCode];
            fragment = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
            finished = YES;
        }] resume];
        {   // 主线程泵 runloop 直到完成（最多 30 秒）
            NSDate *dl = [NSDate dateWithTimeIntervalSinceNow:30.0];
            while (!finished && [dl timeIntervalSinceNow] > 0) {
                [[NSRunLoop currentRunLoop] runMode:NSDefaultRunLoopMode
                                         beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
            }
        }
        NSLog(@"HTTP %ld %@", (long)status, [fragment substringToIndex:MIN(120, fragment.length)]);
        BOOL apiPass = status == 200 && [fragment containsString:@"gameUser"];
        // 静态网页服务测试
        __block NSInteger webStatus = 0;
        __block NSString *webFrag = @"";
        __block BOOL webDone = NO;
        NSMutableURLRequest *webReq = [NSMutableURLRequest requestWithURL:
            [NSURL URLWithString:@"http://line1-realtime-api.biligame.net/magica/index.html"]];
        NSURLSession *webSession = [NSURLSession sessionWithConfiguration:
                                    NSURLSessionConfiguration.defaultSessionConfiguration];
        [[webSession dataTaskWithRequest:webReq completionHandler:^(NSData *data, NSURLResponse *resp, NSError *e) {
            webStatus = [(NSHTTPURLResponse *)resp statusCode];
            webFrag = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
            webDone = YES;
        }] resume];
        {   NSDate *dl = [NSDate dateWithTimeIntervalSinceNow:15.0];
            while (!webDone && [dl timeIntervalSinceNow] > 0) {
                [[NSRunLoop currentRunLoop] runMode:NSDefaultRunLoopMode
                                         beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
            }
        }
        NSLog(@"网页 HTTP %ld 长度=%lu", (long)webStatus, (unsigned long)webFrag.length);
        BOOL webPass = webStatus == 200 && webFrag.length > 500;
        BOOL pass = apiPass && webPass;
        NSLog(@"%@", pass ? @"PASS 全栈（API+静态网页）" : @"FAIL");
        return pass ? 0 : 1;
    }
}
