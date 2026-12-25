// MagiaURLProtocol：进程内拦截游戏 API 请求（NSURLProtocol，替代 swizzle）。
// 对 *.biligame.net 等游戏域名直接由 MagiaEngine 应答，请求不发出进程——
// 从而绕开证书锁定与死域名，与安卓的 shadowhook 进程内应答等价。
#import <Foundation/Foundation.h>

@interface MagiaEngine : NSObject
- (NSString *)dispatch:(NSString *)method path:(NSString *)path body:(NSString *)body;
@end
@interface MagiaURLProtocol : NSURLProtocol
+ (void)setEngine:(id)engine;
@end

@implementation MagiaURLProtocol {
    NSMutableData *_body;
}

static MagiaEngine *gEngine;

+ (void)setEngine:(id)engine {
    gEngine = engine;
}

+ (BOOL)canInitWithRequest:(NSURLRequest *)request {
    NSString *host = request.URL.host ?: @"";
    // 游戏域名全量接管；B 站通用设施（api.bilibili.com 等）放行原路径
    BOOL yes = [host hasSuffix:@".biligame.net"] || [host hasSuffix:@".biligame.com"] ||
        [host hasSuffix:@".bilibiligame.net"] || [host isEqualToString:@"gameinfoc.biligame.net"];
    NSLog(@"[MagiaURLProtocol] canInit %@ -> %d", host, yes);
    return yes;
}

+ (NSURLRequest *)canonicalRequestForRequest:(NSURLRequest *)request {
    return request;
}

- (void)startLoading {
    NSLog(@"[MagiaURLProtocol] startLoading %@ %@", self.request.HTTPMethod, self.request.URL.path);
    if (!gEngine) {
        NSError *err = [NSError errorWithDomain:@"MagiaOffline" code:1
                                       userInfo:@{NSLocalizedDescriptionKey: @"engine not ready"}];
        [self.client URLProtocol:self didFailWithError:err];
        return;
    }
    NSURLRequest *req = self.request;
    NSString *method = req.HTTPMethod ?: @"GET";
    NSString *path = req.URL.path ?: @"/";
    NSData *bodyData = req.HTTPBody;
    if (!bodyData && req.HTTPBodyStream) {  // NSURLSession 把 body 挪到流里；流必须单次绑定读取
        NSInputStream *stream = req.HTTPBodyStream;
        [stream open];
        NSMutableData *acc = [NSMutableData data];
        uint8_t buf[8192];
        NSInteger n;
        while ((n = [stream read:buf maxLength:sizeof(buf)]) > 0) [acc appendBytes:buf length:n];
        [stream close];
        bodyData = acc;
    }
    NSString *bodyStr = bodyData ? ([[NSString alloc] initWithData:bodyData encoding:NSUTF8StringEncoding] ?: @"") : @"";
    NSLog(@"[MagiaURLProtocol] body len=%lu str=%@", (unsigned long)bodyData.length, bodyStr);
    // JSC 上下文在主线程：同步调度到主线程执行 dispatch
    __block NSString *json = nil;
    dispatch_sync(dispatch_get_main_queue(), ^{
        json = [gEngine dispatch:method path:path body:bodyStr];
    });
    if (!json) {
        NSError *err = [NSError errorWithDomain:@"MagiaOffline" code:2
                                       userInfo:@{NSLocalizedDescriptionKey: @"dispatch failed"}];
        [self.client URLProtocol:self didFailWithError:err];
        return;
    }
    NSDictionary *env = [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:NSUTF8StringEncoding]
                                                        options:0 error:nil];
    NSInteger status = 200;
    id bodyObj = env;
    if ([env isKindOfClass:NSDictionary.class] && [env[@"status"] isKindOfClass:NSNumber.class]) {
        status = [env[@"status"] integerValue];
        bodyObj = env[@"body"] ?: @{};
    }
    NSData *out = [NSJSONSerialization dataWithJSONObject:bodyObj ?: @{} options:0 error:nil] ?: [NSData data];
    NSHTTPURLResponse *resp = [[NSHTTPURLResponse alloc] initWithURL:req.URL
                                                          statusCode:status
                                                         HTTPVersion:@"HTTP/1.1"
                                                        headerFields:@{@"Content-Type": @"application/json; charset=utf-8"}];
    [self.client URLProtocol:self didReceiveResponse:resp cacheStoragePolicy:NSURLCacheStorageNotAllowed];
    [self.client URLProtocol:self didLoadData:out];
    [self.client URLProtocolDidFinishLoading:self];
}

- (void)stopLoading {
}

@end
