// MagiaURLProtocol：进程内拦截游戏 API 请求（NSURLProtocol，替代 swizzle）。
// 对 *.biligame.net 等游戏域名直接由 MagiaEngine 应答，请求不发出进程——
// 从而绕开证书锁定与死域名，与安卓的 shadowhook 进程内应答等价。
#import <Foundation/Foundation.h>

@interface MagiaEngine : NSObject
- (NSString *)dispatch:(NSString *)method path:(NSString *)path body:(NSString *)body;
@end
@interface MagiaURLProtocol : NSURLProtocol
+ (void)setEngine:(id)engine;
+ (void)setWebRoot:(NSString *)webRoot;   // 游戏网页静态目录（offline-web/www）
@end

@implementation MagiaURLProtocol {
    NSMutableData *_body;
}

static MagiaEngine *gEngine;
static NSString *gWebRoot;

+ (void)setEngine:(id)engine {
    gEngine = engine;
}

+ (void)setWebRoot:(NSString *)webRoot {
    gWebRoot = [webRoot copy];
}

// 死游戏域名：进程内接管（绕过 TLS 锁定与死域名）。活主机放行原网络。
static NSArray<NSString *> *deadHostSuffixes(void) {
    return @[@"realtime-api.biligame.net",
             @"line1-sdk-app-api.biligame.net",
             @"line3-sdk-app-api.biligame.net",
             @"line1-sdk-center-login-sh.biligame.net",
             @"line3-sdk-center-login-sh.biligame.net",
             @"line3-sdkcenter-login.bilibiligame.net",
             @"line1-login.biligame.net",
             @"line3-login.biligame.net",
             @"line1-log.biligame.net",
             @"gameinfoc.biligame.net"];
}

+ (BOOL)canInitWithRequest:(NSURLRequest *)request {
    NSString *host = request.URL.host ?: @"";
    BOOL yes = NO;
    for (NSString *dead in deadHostSuffixes()) {
        if ([host isEqualToString:dead] || [host hasSuffix:dead]) { yes = YES; break; }
    }
    return yes;
}

+ (NSURLRequest *)canonicalRequestForRequest:(NSURLRequest *)request {
    return request;
}

- (void)startLoading {
    NSLog(@"[MagiaURLProtocol] startLoading %@ %@", self.request.HTTPMethod, self.request.URL.path);
    NSString *path = self.request.URL.path ?: @"/";
    // 游戏 API → 引擎；游戏网页/静态资源 → 包内 offline-web/www
    if ([path hasPrefix:@"/magica/api/"]) {
        [self answerFromEngine];
        return;
    }
    // SDK 死域名：按 MITM 阶段学到的信封伪造成功应答（旁路登录链）
    NSString *fake = [self fakeSdkReply:path];
    if (fake) {
        [self answerJSON:fake status:200];
        return;
    }
    [self answerStatic:path];
}

- (NSString *)fakeSdkReply:(NSString *)path {
    if ([path isEqualToString:@"/api/agreement/config"]) {
        return @"{""code"":0,""message"":""success"",""data"":{""agreement_list"":[],""user_agreement"":{},""show"":false}}";
    }
    if ([path isEqualToString:@"/api/client/verify_channel"]) {
        return @"{""code"":0,""message"":""success"",""data"":{""channel_id"":""1000"",""sdk_type"":2}}";
    }
    if ([path hasPrefix:@"/api/client/share"]) {
        return @"{""code"":0,""message"":""success"",""data"":{}}";
    }
    if ([path hasPrefix:@"/collector/api/report"]) {
        return @"{""code"":0}";
    }
    return nil;
}

- (void)answerJSON:(NSString *)json status:(NSInteger)status {
    NSData *data = [json dataUsingEncoding:NSUTF8StringEncoding] ?: [NSData data];
    NSHTTPURLResponse *resp = [[NSHTTPURLResponse alloc] initWithURL:self.request.URL
                                                          statusCode:status
                                                         HTTPVersion:@"HTTP/1.1"
                                                        headerFields:@{@"Content-Type": @"application/json; charset=utf-8"}];
    [self.client URLProtocol:self didReceiveResponse:resp cacheStoragePolicy:NSURLCacheStorageNotAllowed];
    [self.client URLProtocol:self didLoadData:data];
    [self.client URLProtocolDidFinishLoading:self];
}

- (void)answerFromEngine {
    NSString *path = self.request.URL.path ?: @"/";
    if (!gEngine) {
        NSError *err = [NSError errorWithDomain:@"MagiaOffline" code:1
                                       userInfo:@{NSLocalizedDescriptionKey: @"engine not ready"}];
        [self.client URLProtocol:self didFailWithError:err];
        return;
    }
    NSURLRequest *req = self.request;
    NSString *method = req.HTTPMethod ?: @"GET";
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

- (void)answerStatic:(NSString *)path {
    NSString *rel = path;
    if ([rel isEqualToString:@"/magica"] || [rel isEqualToString:@"/magica/"]) rel = @"/magica/index.html";
    NSString *file = rel;
    if (!gWebRoot) {
        NSError *err = [NSError errorWithDomain:@"MagiaOffline" code:3
                                       userInfo:@{NSLocalizedDescriptionKey: @"web root missing"}];
        [self.client URLProtocol:self didFailWithError:err];
        return;
    }
    NSString *full = [gWebRoot stringByAppendingPathComponent:rel];
    BOOL isDir = NO;
    if (![[NSFileManager defaultManager] fileExistsAtPath:full isDirectory:&isDir] || isDir) {
        full = [gWebRoot stringByAppendingPathComponent:@"/magica/index.html"];
    }
    NSData *data = [NSData dataWithContentsOfFile:full];
    if (!data) {
        NSError *err = [NSError errorWithDomain:@"MagiaOffline" code:404
                                       userInfo:@{NSLocalizedDescriptionKey: [@"未找到静态资源: " stringByAppendingString:rel]}];
        [self.client URLProtocol:self didFailWithError:err];
        return;
    }
    NSString *mime = @"application/octet-stream";
    if ([full hasSuffix:@".html"]) mime = @"text/html; charset=utf-8";
    else if ([full hasSuffix:@".js"]) mime = @"application/javascript";
    else if ([full hasSuffix:@".json"]) mime = @"application/json";
    else if ([full hasSuffix:@".png"]) mime = @"image/png";
    else if ([full hasSuffix:@".jpg"] || [full hasSuffix:@".jpeg"]) mime = @"image/jpeg";
    else if ([full hasSuffix:@".css"]) mime = @"text/css";
    NSHTTPURLResponse *resp = [[NSHTTPURLResponse alloc] initWithURL:self.request.URL
                                                          statusCode:200
                                                         HTTPVersion:@"HTTP/1.1"
                                                        headerFields:@{@"Content-Type": mime}];
    [self.client URLProtocol:self didReceiveResponse:resp cacheStoragePolicy:NSURLCacheStorageAllowed];
    [self.client URLProtocol:self didLoadData:data];
    [self.client URLProtocolDidFinishLoading:self];
}

@end
