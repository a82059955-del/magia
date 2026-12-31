// MagiaURLProtocol：进程内拦截游戏 API 请求（NSURLProtocol，替代 swizzle）。
// 对 *.biligame.net 等游戏域名直接由 MagiaEngine 应答，请求不发出进程——
// 从而绕开证书锁定与死域名，与安卓的 shadowhook 进程内应答等价。
#import <Foundation/Foundation.h>
#import "MagiaHostRoute.h"
#import "MagiaMaintenance.h"
#import "MagiaResources.h"

extern BOOL magiaEngineIsReady(void);

// WKWebView uses magiaResourceOpen. The native HTTP/2 and URL loading
// paths also need the exact signed web images removed from a split IPA.
// Never expose arbitrary Documents files on these alternate transports.
NSData *magiaSplitImage51(NSString *path,BOOL *managed) {
    if(managed)*managed=NO;
    if(![path hasPrefix:@"/magica/resource/image_web/"]||!magiaEngineIsReady())return nil;
    static NSDictionary *images;
    static NSString *support;
    static dispatch_once_t once;
    dispatch_once(&once,^{ @autoreleasepool {
        NSString *plan=[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web/resources51.json"];
        NSData *raw=[NSData dataWithContentsOfFile:plan];
        if(!raw)return;
        NSDictionary *info=[NSJSONSerialization JSONObjectWithData:raw options:0 error:NULL];
        if(![info isKindOfClass:NSDictionary.class]||![info[@"web"] isKindOfClass:NSDictionary.class])return;
        images=info[@"web"];
        support=NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory,NSUserDomainMask,YES).firstObject;
    }});
    NSString *key=[path substringFromIndex:8];
    NSDictionary *row=images[key];
    if(![row[@"path"] isEqual:[path substringFromIndex:1]])return nil;
    if(managed)*managed=YES;
    int fd;
    if(row[@"reuse"]||[row[@"source"] isEqual:@"delta"]){
        NSString *original=[@"MagiaUpdates43/external55/" stringByAppendingString:row[@"path"]];
        fd=mgOpen(support.fileSystemRepresentation,original.UTF8String,0);
        off_t size=0;
        if(fd>=0&&!mgCheckFile(fd,NULL,&size)){close(fd);return nil;}
    }else fd=mgWebOpen27(support.fileSystemRepresentation,0,key.UTF8String);
    if(fd<0)return nil;
    struct stat st;
    NSMutableData *data=nil;
    if(!fstat(fd,&st)&&st.st_size>0&&st.st_size<=16777216&&st.st_size==[row[@"bytes"] longLongValue]){
        data=[NSMutableData dataWithLength:(NSUInteger)st.st_size];
        NSUInteger done=0;
        while(done<data.length){
            ssize_t n=read(fd,(unsigned char *)data.mutableBytes+done,data.length-done);
            if(n<0&&errno==EINTR)continue;
            if(n<=0){data=nil;break;}
            done+=(NSUInteger)n;
        }
    }
    close(fd);
    return data;
}

static BOOL isCNConfig(NSURLRequest *request) {
    NSURLComponents *url=[NSURLComponents componentsWithURL:request.URL resolvingAgainstBaseURL:YES];
    return [url.scheme.lowercaseString isEqualToString:@"https"] &&
        magiaHostRoute(url.host.UTF8String)==MagiaCNGame &&
        magiaMaintenanceGET(request.HTTPMethod.UTF8String,url.percentEncodedPath.UTF8String);
}

extern void magiaFileLog(NSString *fmt, ...);

extern BOOL magiaQuestRequest(NSString *method, NSString *path, NSString *body, BOOL (^allowed)(void), void (^reply)(NSString *));
@interface MagiaEngine : NSObject
- (NSString *)dispatch:(NSString *)method path:(NSString *)path body:(NSString *)body;
@end
@interface MagiaURLProtocol : NSURLProtocol
@property(atomic) BOOL stopped;
+ (void)setEngine:(id)engine;
+ (void)setWebRoot:(NSString *)webRoot;   // 游戏网页静态目录（offline-web/www）
@end

@implementation MagiaURLProtocol {
    int _traceID;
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
    if (isCNConfig(request)) return YES;
    BOOL yes = NO;
    for (NSString *dead in deadHostSuffixes()) {
        if ([host isEqualToString:dead] || [host hasSuffix:dead]) { yes = YES; break; }
    }
    return yes;
}

+ (NSURLRequest *)canonicalRequestForRequest:(NSURLRequest *)request {
    return request;
}

static int gReqSeq = 0;
extern void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail);
extern BOOL magiaWebRootExists(void);

- (void)startLoading {
    _traceID = __atomic_add_fetch(&gReqSeq,1,__ATOMIC_RELAXED);
    magiaStage(@"url",@"received",YES,[NSString stringWithFormat:@"req=U%d method=%@ path=%@ query=%d",
        _traceID,self.request.HTTPMethod,self.request.URL.path,self.request.URL.query != nil]);
    NSString *path = self.request.URL.path ?: @"/";
    if (isCNConfig(self.request)) {
        magiaStage(@"url",@"maintenance_response",YES,[NSString stringWithFormat:
            @"req=U%d source=local http=200 game_status=0 host_ready=%d",_traceID,magiaEngineIsReady()]);
        [self answerJSON:[NSString stringWithUTF8String:magiaMaintenanceJSON] status:200];
        return;
    }
    // 游戏 API → 引擎；游戏网页/静态资源 → 包内 offline-web/www
    if ([path hasPrefix:@"/magica/api/"]) {
        extern NSString *magiaEarlyReply(NSString *path);
        NSString *early = magiaEarlyReply(path);
        if (early) {
            [self answerJSON:early status:200];
            magiaFileLog(@"[MagiaURLProtocol] 早答路由 %@", path);
            return;
        }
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
    extern NSString *magiaFakeSdkReply(NSString *path);
    return magiaFakeSdkReply(path);
}

- (void)answerJSON:(NSString *)json status:(NSInteger)status {
    NSData *data = [json dataUsingEncoding:NSUTF8StringEncoding] ?: [NSData data];
    magiaFileLog(@"[MagiaURLProtocol] 应答 %@ %lu 字节", self.request.URL.path, (unsigned long)data.length);
    NSHTTPURLResponse *resp = [[NSHTTPURLResponse alloc] initWithURL:self.request.URL
                                                          statusCode:status
                                                         HTTPVersion:@"HTTP/1.1"
                                                        headerFields:@{@"Content-Type": @"application/json; charset=utf-8"}];
    [self.client URLProtocol:self didReceiveResponse:resp cacheStoragePolicy:NSURLCacheStorageNotAllowed];
    [self.client URLProtocol:self didLoadData:data];
    [self.client URLProtocolDidFinishLoading:self];
    magiaStage(@"url",@"finished",YES,[NSString stringWithFormat:@"req=U%d status=%ld",_traceID,(long)resp.statusCode]);
}

- (void)answerFromEngine {
    NSString *path = self.request.URL.path ?: @"/";
    if (!gEngine) {
        NSError *err = [NSError errorWithDomain:@"MagiaOffline" code:1
                                       userInfo:@{NSLocalizedDescriptionKey: @"engine not ready"}];
        magiaStage(@"url",@"failed",NO,[NSString stringWithFormat:@"req=U%d code=%ld",_traceID,(long)err.code]);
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
    // 引擎自带队列调度（内部 dispatch_sync 到引擎线程），协议线程直接调用
    if (magiaQuestRequest(method,path,bodyStr,^BOOL{ return !self.stopped; },^(NSString *json){
        if (!self.stopped) [self answerEngineJSON:json];
    })) return;
    [self answerEngineJSON:[gEngine dispatch:method path:path body:bodyStr]];
}

- (void)answerEngineJSON:(NSString *)json {
    NSURLRequest *req=self.request;
    if (!json) {
        NSError *err = [NSError errorWithDomain:@"MagiaOffline" code:2
                                       userInfo:@{NSLocalizedDescriptionKey: @"dispatch failed"}];
        magiaStage(@"url",@"failed",NO,[NSString stringWithFormat:@"req=U%d code=%ld",_traceID,(long)err.code]);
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
    magiaStage(@"url",@"finished",YES,[NSString stringWithFormat:@"req=U%d status=%ld",_traceID,(long)resp.statusCode]);
}

- (void)stopLoading {
    self.stopped=YES;
}

- (void)answerStatic:(NSString *)path {
    NSString *rel = path;
    if ([rel isEqualToString:@"/magica"] || [rel isEqualToString:@"/magica/"]) rel = @"/magica/index.html";
    if (!gWebRoot) {
        NSError *err = [NSError errorWithDomain:@"MagiaOffline" code:3
                                       userInfo:@{NSLocalizedDescriptionKey: @"web root missing"}];
        magiaStage(@"url",@"failed",NO,[NSString stringWithFormat:@"req=U%d code=%ld",_traceID,(long)err.code]);
        [self.client URLProtocol:self didFailWithError:err];
        return;
    }
    NSString *full = [gWebRoot stringByAppendingPathComponent:rel];
    BOOL isDir = NO;
    BOOL managed=NO;
    NSData *data=nil;
    if (![[NSFileManager defaultManager] fileExistsAtPath:full isDirectory:&isDir] || isDir) {
        data=magiaSplitImage51(rel,&managed);
        if(!managed)full = [gWebRoot stringByAppendingPathComponent:@"/magica/index.html"];
    }
    if(!managed)data = [NSData dataWithContentsOfFile:full];
    if (!data) {
        NSError *err = [NSError errorWithDomain:@"MagiaOffline" code:404
                                       userInfo:@{NSLocalizedDescriptionKey: [@"未找到静态资源: " stringByAppendingString:rel]}];
        magiaStage(@"url",@"failed",NO,[NSString stringWithFormat:@"req=U%d code=%ld",_traceID,(long)err.code]);
        [self.client URLProtocol:self didFailWithError:err];
        return;
    }
    NSString *mime = @"application/octet-stream";
    if (managed) mime = [rel.pathExtension.lowercaseString isEqual:@"png"] ? @"image/png" : @"image/jpeg";
    else if ([full hasSuffix:@".html"]) mime = @"text/html; charset=utf-8";
    else if ([full hasSuffix:@".js"]) mime = @"application/javascript";
    else if ([full hasSuffix:@".json"]) mime = @"application/json";
    else if ([full hasSuffix:@".png"]) mime = @"image/png";
    else if ([full hasSuffix:@".jpg"] || [full hasSuffix:@".jpeg"]) mime = @"image/jpeg";
    else if ([full hasSuffix:@".css"]) mime = @"text/css";
    NSHTTPURLResponse *resp = [[NSHTTPURLResponse alloc] initWithURL:self.request.URL
                                                          statusCode:200
                                                         HTTPVersion:@"HTTP/1.1"
                                                        headerFields:@{@"Content-Type": mime}];
    [self.client URLProtocol:self didReceiveResponse:resp cacheStoragePolicy:managed?NSURLCacheStorageNotAllowed:NSURLCacheStorageAllowed];
    [self.client URLProtocol:self didLoadData:data];
    [self.client URLProtocolDidFinishLoading:self];
    magiaStage(@"url",@"finished",YES,[NSString stringWithFormat:@"req=U%d status=%ld",_traceID,(long)resp.statusCode]);
}

@end
