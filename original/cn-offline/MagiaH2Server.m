// MagiaH2Server：进程内 HTTP/2 cleartext（h2c）应答服务端。
// 原生自研 http2 栈指向 API 主机的连接被 getaddrinfo 插桩重定向到
// 127.0.0.1:<port>，本服务端以 nghttp2 服务端会话应答，请求交给 MagiaEngine。
// 模型：每连接单请求串行（与游戏原生调用模式一致）。
#import <Foundation/Foundation.h>
#import <sys/socket.h>
#import <netinet/in.h>
#import <arpa/inet.h>
#include <nghttp2/nghttp2.h>
#include <errno.h>
#include <string.h>
extern BOOL magiaEngineIsReady(void);

@interface MagiaEngine : NSObject
- (NSString *)dispatch:(NSString *)method path:(NSString *)path body:(NSString *)body;
@end

@interface MagiaH2Server : NSObject
+ (instancetype)shared;
- (BOOL)startOnPort:(uint16_t)port engine:(MagiaEngine *)engine;
@end

extern void magiaFileLog(NSString *fmt, ...);

// ---- 连接上下文（ObjC 持有，含待发送响应体）----
@interface MagiaH2Conn : NSObject
@property(nonatomic) int fd;
@property(nonatomic) unsigned traceID;
@property(nonatomic,assign) nghttp2_session *session;
@property(nonatomic,strong) MagiaEngine *engine;
@property(nonatomic,strong) NSMutableString *method, *path, *authority, *body;
@property(nonatomic,strong) NSData *pending;
@property(nonatomic) NSUInteger pendingOff;
@property(nonatomic) void *tlsCtx;   // V12：非空 = TLS 连接（SSLContextRef）
@end

@implementation MagiaH2Conn
@end

// ---- nghttp2 回调 ----
static ssize_t h2_on_data_src(nghttp2_session *s, int32_t stream_id,
                              uint8_t *buf, size_t length, uint32_t *flags,
                              nghttp2_data_source *source, void *ud);

static int h2_on_begin_headers(nghttp2_session *s, const nghttp2_frame *f, void *ud) {
    if (f->hd.type != NGHTTP2_HEADERS || f->headers.cat != NGHTTP2_HCAT_REQUEST) return 0;
    MagiaH2Conn *c = (__bridge MagiaH2Conn *)ud;
    c.method = [NSMutableString string];
    c.path = [NSMutableString string];
    c.authority = [NSMutableString string];
    c.body = [NSMutableString string];
    return 0;
}

static int h2_on_header(nghttp2_session *s, const nghttp2_frame *f,
                        const uint8_t *name, size_t namelen,
                        const uint8_t *value, size_t valuelen,
                        uint8_t flags, void *ud) {
    if (f->hd.type != NGHTTP2_HEADERS || f->headers.cat != NGHTTP2_HCAT_REQUEST) return 0;
    MagiaH2Conn *c = (__bridge MagiaH2Conn *)ud;
    NSString *n = [[NSString alloc] initWithBytes:name length:namelen encoding:NSUTF8StringEncoding];
    NSString *v = [[NSString alloc] initWithBytes:value length:valuelen encoding:NSUTF8StringEncoding];
    if ([n isEqualToString:@":method"]) c.method = [v mutableCopy];
    else if ([n isEqualToString:@":path"]) c.path = [v mutableCopy];
    else if ([n isEqualToString:@":authority"]) c.authority = [v mutableCopy];
    return 0;
}

static int h2_on_data_chunk(nghttp2_session *s, uint8_t flags, int32_t stream_id,
                            const uint8_t *data, size_t len, void *ud) {
    MagiaH2Conn *c = (__bridge MagiaH2Conn *)ud;
    [c.body appendString:[[NSString alloc] initWithBytes:data length:len encoding:NSUTF8StringEncoding] ?: @""];
    return 0;
}

extern void magiaStage(NSString *, NSString *, BOOL, NSString *);
static int traceStreamClose(nghttp2_session *s, int32_t stream, uint32_t code, void *ud) {
    MagiaH2Conn *c = (__bridge MagiaH2Conn *)ud;
    magiaStage(@"h2",@"stream_closed",code==0,[NSString stringWithFormat:@"req=H%u.%d code=%u",c.traceID,stream,code]);
    return 0;
}

static int h2_on_frame_recv(nghttp2_session *s, const nghttp2_frame *f, void *ud) {
    MagiaH2Conn *c = (__bridge MagiaH2Conn *)ud;
    if (f->hd.type == NGHTTP2_HEADERS)
        NSLog(@"[MagiaH2Server] on_frame_recv HEADERS stream=%d flags=%02x cat=%d", f->hd.stream_id, f->hd.flags, f->headers.cat);
    if (f->hd.type != NGHTTP2_HEADERS && f->hd.type != NGHTTP2_DATA) return 0;
    BOOL endStream = (f->hd.flags & NGHTTP2_FLAG_END_STREAM) != 0;
    if (!endStream) { NSLog(@"[MagiaH2Server] HEADERS 无 END_STREAM，忽略"); return 0; }
    // 完整请求：/magica/api/* → 引擎；其余 → 包内 offline-web/www 静态文件
    NSData *payload;
    NSInteger status = 200;
    NSString *ctype = @"application/json; charset=utf-8";
    extern NSString *magiaFakeSdkReply(NSString *path);
    extern NSString *magiaEarlyReply(NSString *path);
    NSString *pathOnly = [c.path componentsSeparatedByString:@"?"].firstObject;
    NSString *rid = [NSString stringWithFormat:@"H%u.%d",c.traceID,f->hd.stream_id];
    NSString *early = magiaEarlyReply(c.path);
    magiaStage(@"h2",@"received",YES,[NSString stringWithFormat:@"req=%@ method=%@ path=%@ query=%d early=%d host_ready=%d",
        rid,c.method,pathOnly,![pathOnly isEqualToString:c.path],early != nil,magiaEngineIsReady()]);
    if (early) {
        payload = [early dataUsingEncoding:NSUTF8StringEncoding];
        magiaFileLog(@"[MagiaH2Server] 早答路由 %@", pathOnly);
    } else {
    NSString *sdkReply = magiaFakeSdkReply(c.path);
    if (sdkReply) {
        payload = [sdkReply dataUsingEncoding:NSUTF8StringEncoding];
        magiaFileLog(@"[MagiaH2Server] SDK 信封应答 %@", pathOnly);
    } else if ([c.path hasPrefix:@"/magica/api/"]) {
        NSString *json = [c.engine dispatch:c.method path:c.path body:c.body];
        NSDictionary *env = [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:NSUTF8StringEncoding]
                                                            options:0 error:nil];
        id bodyObj = env;
        if ([env isKindOfClass:NSDictionary.class] && [env[@"status"] isKindOfClass:NSNumber.class]) {
            status = [env[@"status"] integerValue];
            bodyObj = env[@"body"] ?: @{};
        }
        payload = [NSJSONSerialization dataWithJSONObject:bodyObj ?: @{} options:0 error:nil] ?: [NSData data];
    } else {
        NSString *webRoot = [NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web/www"];
        NSString *rel = c.path;
        NSRange q = [rel rangeOfString:@"?"];
        if (q.location != NSNotFound) rel = [rel substringToIndex:q.location];  // 分离查询参数
        if ([rel isEqualToString:@"/magica"] || [rel isEqualToString:@"/magica/"] || [rel isEqualToString:@""])
            rel = @"magica/index.html";
        NSString *full = [webRoot stringByAppendingPathComponent:rel];
        BOOL isDir = NO;
        if ([[NSFileManager defaultManager] fileExistsAtPath:full isDirectory:&isDir] && !isDir) {
            payload = [NSData dataWithContentsOfFile:full] ?: [NSData data];
        } else {
            // 缺失：仅页面入口（.html）回退首页，脚本/JSON/图片返回 404
            if ([rel hasSuffix:@".html"]) {
                full = [webRoot stringByAppendingPathComponent:@"magica/index.html"];
                payload = [NSData dataWithContentsOfFile:full] ?: [NSData data];
            } else {
                payload = [NSData data];
                status = 404;
                magiaFileLog(@"[MagiaH2Server] 静态缺失 404 %@", rel);
            }
        }
        if ([full hasSuffix:@".html"]) ctype = @"text/html; charset=utf-8";
        else if ([full hasSuffix:@".js"]) ctype = @"application/javascript";
        else if ([full hasSuffix:@".json"]) ctype = @"application/json";
        else if ([full hasSuffix:@".css"]) ctype = @"text/css";
        magiaFileLog(@"[MagiaH2Server] 静态服务 %@ -> %lu 字节", pathOnly, (unsigned long)payload.length);
    }
    }
    c.pending = payload;
    c.pendingOff = 0;
    NSString *statusStr = [NSString stringWithFormat:@"%ld", (long)status];
    const char *ct = ctype.UTF8String;
    nghttp2_nv hdrs[] = {
        // nghttp2_nv 的 namelen/valuelen 分别为字段名与字段值的字节数（核查文档 P0）
        { (uint8_t *)":status", (uint8_t *)statusStr.UTF8String, sizeof(":status") - 1, statusStr.length, NGHTTP2_NV_FLAG_NONE },
        { (uint8_t *)"content-type", (uint8_t *)ct, sizeof("content-type") - 1, strlen(ct), NGHTTP2_NV_FLAG_NONE },
    };
    nghttp2_data_provider dp;
    dp.source.ptr = NULL;
    dp.read_callback = h2_on_data_src;
    int rc = nghttp2_submit_response(s, f->hd.stream_id, hdrs, 2, &dp);
    magiaStage(@"h2",@"response_submitted",rc==0,[NSString stringWithFormat:@"req=%@ status=%ld bytes=%lu rc=%d",
        rid,(long)status,(unsigned long)payload.length,rc]);
    if (rc != 0) {
        magiaFileLog(@"[MagiaH2Server] 响应提交失败 rc=%d stream=%d", rc, f->hd.stream_id);
    }
    return 0;
}

static ssize_t h2_on_data_src(nghttp2_session *s, int32_t stream_id,
                              uint8_t *buf, size_t length, uint32_t *flags,
                              nghttp2_data_source *source, void *ud) {
    MagiaH2Conn *c = (__bridge MagiaH2Conn *)ud;
    if (!c.pending) return NGHTTP2_ERR_DEFERRED;
    NSUInteger left = c.pending.length - c.pendingOff;
    if (left == 0) {
        *flags |= NGHTTP2_DATA_FLAG_EOF;
        return 0;
    }
    NSUInteger chunk = MIN(left, length);
    memcpy(buf, c.pending.bytes + c.pendingOff, chunk);
    c.pendingOff += chunk;
    if (c.pendingOff == c.pending.length) {
        *flags |= NGHTTP2_DATA_FLAG_EOF;
        c.pending = nil;
    }
    return (ssize_t)chunk;
}

static int h2_invalid_frame(nghttp2_session *s, const nghttp2_frame *f, int code, void *ud) {
    NSLog(@"[MagiaH2Server] 无效帧 type=%d error=%d %s", f->hd.type, code, nghttp2_strerror(code));
    return 0;
}

static int h2_frame_not_send(nghttp2_session *s, const nghttp2_frame *f, int code, void *ud) {
    NSLog(@"[MagiaH2Server] 帧未发送 type=%d error=%d %s", f->hd.type, code, nghttp2_strerror(code));
    return 0;
}

// 统一循环发送：处理短写与 EINTR，写完整个缓冲区
static ssize_t magiaH2SendAll(int fd, const uint8_t *data, size_t length) {
    size_t sent = 0;
    while (sent < length) {
        ssize_t n = send(fd, data + sent, length - sent, 0);
        if (n < 0) {
            if (errno == EINTR) continue;
            return sent > 0 ? (ssize_t)sent : n;
        }
        if (n == 0) break;
        sent += (size_t)n;
    }
    return (ssize_t)sent;
}

static ssize_t h2ReadForConn(MagiaH2Conn *conn, uint8_t *buf, size_t len);
static ssize_t h2WriteForConn(MagiaH2Conn *conn, const uint8_t *data, size_t len);
static void serveConnBody(MagiaH2Conn *conn, int clientPort);

static ssize_t h2_send_cb(nghttp2_session *s, const uint8_t *data, size_t length, int flags, void *ud) {
    MagiaH2Conn *c = (__bridge MagiaH2Conn *)ud;
    return h2WriteForConn(c, data, length);
}

// Classify the first bytes only. Preserve recv boundaries and all input bytes.
static const char *clientProtocol(const unsigned char *p, size_t n) {
    static const char magic[]="PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n";
    if (!n) return NULL;
    if (p[0]==0x16) {
        if (n<6) return NULL;
        return p[1]==3 && p[5]==1 ? "tls_client_hello" : "other";
    }
    if (memcmp(p,magic,n<24?n:24)) return "other";
    return n>=24 ? "h2c" : NULL;
}

extern void magiaServeTls(int fd, unsigned *traceID, void (^onHttp2)(void *, unsigned));

// TLS 版 IO：数据源/发送回调按 conn.tlsCtx 选择 SSL 或裸 fd
static ssize_t h2ReadForConn(MagiaH2Conn *conn, uint8_t *buf, size_t len) {
    if (conn.tlsCtx) {
        size_t got = 0;
        OSStatus st = SSLRead((SSLContextRef)conn.tlsCtx, buf, len, &got);
        if (st == noErr) return (ssize_t)got;
        if (st == errSSLWouldBlock) { errno = EAGAIN; return -1; }
        return -1;
    }
    return recv(conn.fd, buf, len, 0);
}
static ssize_t h2WriteForConn(MagiaH2Conn *conn, const uint8_t *data, size_t len) {
    if (conn.tlsCtx) {
        size_t written = 0;
        OSStatus st = SSLWrite((SSLContextRef)conn.tlsCtx, data, len, &written);
        if (st == noErr) return (ssize_t)written;
        if (st == errSSLWouldBlock) { errno = EAGAIN; return -1; }
        return -1;
    }
    return send(conn.fd, data, len, 0);
}

static void serveConnTls(void *ctxPtr, MagiaEngine *engine, int clientPort, unsigned tid) {
    MagiaH2Conn *conn = [MagiaH2Conn new];
    conn.traceID = tid;
    conn.fd = -1;
    conn.tlsCtx = ctxPtr;
    conn.engine = engine;
    magiaStage(@"h2", @"accepted", YES, [NSString stringWithFormat:@"conn=H%u client_port=%d tls=1 host_ready=%d", tid, clientPort, magiaEngineIsReady()]);
    serveConnBody(conn, clientPort);
}

static void serveConn(int fd, MagiaEngine *engine, int clientPort) {
    MagiaH2Conn *conn = [MagiaH2Conn new];
    static unsigned nextID;
    conn.traceID = __atomic_add_fetch(&nextID,1,__ATOMIC_RELAXED);
    magiaStage(@"h2",@"accepted",YES,[NSString stringWithFormat:@"conn=H%u client_port=%d host_ready=%d",conn.traceID,clientPort,magiaEngineIsReady()]);
    conn.fd = fd;
    int noSignal=1;
    setsockopt(fd,SOL_SOCKET,SO_NOSIGPIPE,&noSignal,sizeof(noSignal));
    conn.engine = engine;
    serveConnBody(conn, clientPort);
    close(fd);
}

static void serveConnBody(MagiaH2Conn *conn, int clientPort) {
    nghttp2_session_callbacks *cbs = NULL;
    nghttp2_session_callbacks_new(&cbs);
    nghttp2_session_callbacks_set_on_begin_headers_callback(cbs, h2_on_begin_headers);
    nghttp2_session_callbacks_set_on_header_callback(cbs, h2_on_header);
    nghttp2_session_callbacks_set_on_data_chunk_recv_callback(cbs, h2_on_data_chunk);
    nghttp2_session_callbacks_set_on_frame_recv_callback(cbs, h2_on_frame_recv);
    nghttp2_session_callbacks_set_on_stream_close_callback(cbs, traceStreamClose);
    nghttp2_session_callbacks_set_send_callback(cbs, h2_send_cb);
    nghttp2_session_callbacks_set_on_invalid_frame_recv_callback(cbs, h2_invalid_frame);
    nghttp2_session_callbacks_set_on_frame_not_send_callback(cbs, h2_frame_not_send);
    nghttp2_session *session = NULL;
    nghttp2_session_server_new(&session, cbs, (__bridge void *)conn);
    nghttp2_session_callbacks_del(cbs);
    conn.session = session;
    int fd = conn.fd;
    // 核查文档 P0：创建会话后提交并发送初始 SETTINGS（检查返回码）
    int rc = nghttp2_submit_settings(session, NGHTTP2_FLAG_NONE, NULL, 0);
    if (rc != 0) {
        magiaFileLog(@"[MagiaH2Server] 初始 SETTINGS 提交失败 rc=%d", rc);
    }
    for (;;) {
        const uint8_t *out = NULL;
        ssize_t outlen = nghttp2_session_mem_send(session, &out);
        if (outlen <= 0) break;
        h2WriteForConn(conn, out, (size_t)outlen);
    }
    uint8_t buf[65536], prefix[24];
    size_t have=0;
    const char *protocol=NULL;
    BOOL isTls = conn.tlsCtx != NULL;
    if (isTls) magiaStage(@"h2", @"h2_session_ready", YES, [NSString stringWithFormat:@"conn=H%u", conn.traceID]);
    NSLog(@"[MagiaH2Server] 连接进入服务循环 tls=%d", isTls ? 1 : 0);
    for (;;) {
        ssize_t n = h2ReadForConn(conn, buf, sizeof(buf));
        if (n <= 0) {
            if (isTls && n < 0 && errno == EAGAIN) { usleep(10000); continue; }
            int err=n<0?errno:0;
            magiaStage(@"h2",@"recv_end",n==0,[NSString stringWithFormat:@"conn=H%u errno=%d",conn.traceID,err]);
            break;
        }
        NSLog(@"[MagiaH2Server] 收到 %zd 字节", n);
        if (!protocol && !isTls) {
            size_t take=MIN((size_t)n,sizeof(prefix)-have);
            memcpy(prefix+have,buf,take);
            have+=take;
            protocol=clientProtocol(prefix,have);
            if (protocol)
                magiaStage(@"h2",@"client_preface",strcmp(protocol,"h2c")==0,
                    [NSString stringWithFormat:@"conn=H%u observed=%s expected=h2c host_ready=%d client_port=%d",
                        conn.traceID,protocol,magiaEngineIsReady(),clientPort]);
        }
        ssize_t used = nghttp2_session_mem_recv(conn.session, buf, (size_t)n);
        NSLog(@"[MagiaH2Server] mem_recv 用 %zd", used);
        if (used < 0) {
            magiaStage(@"h2",@"frame_error",NO,[NSString stringWithFormat:@"conn=H%u rc=%zd reason=%s",
                conn.traceID,used,nghttp2_strerror((int)used)]);
            break;
        }
        for (;;) {
            const uint8_t *out = NULL;
            ssize_t outlen = nghttp2_session_mem_send(conn.session, &out);
            if (outlen <= 0) break;
            h2WriteForConn(conn, out, (size_t)outlen);
        }
    }
    if (!protocol && !isTls)
        magiaStage(@"h2",@"client_preface",NO,[NSString stringWithFormat:
            @"conn=H%u observed=incomplete bytes=%zu",conn.traceID,have]);
    nghttp2_session_del(conn.session);
}

@implementation MagiaH2Server {
    uint16_t _port;
    int _listener;
}

+ (instancetype)shared {
    static MagiaH2Server *s;
    static dispatch_once_t once;
    dispatch_once(&once, ^{ s = [MagiaH2Server new]; });
    return s;
}

- (BOOL)startOnPort:(uint16_t)port engine:(MagiaEngine *)engine {
    _port = port;
    _listener = socket(AF_INET, SOCK_STREAM, 0);
    if (_listener < 0) return NO;
    int one = 1;
    setsockopt(_listener, SOL_SOCKET, SO_REUSEADDR, &one, sizeof(one));
    struct sockaddr_in sa = {0};
    sa.sin_family = AF_INET;
    sa.sin_port = htons(port);
    sa.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    if (bind(_listener, (struct sockaddr *)&sa, sizeof(sa)) != 0 ||
        listen(_listener, 16) != 0) {
        close(_listener);
        return NO;
    }
    NSLog(@"[MagiaH2Server] h2c 服务监听 127.0.0.1:%d", port);
    extern void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail);
    magiaStage(@"service", @"listener", YES, [NSString stringWithFormat:@"port=%d", port]);
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
        NSLog(@"[MagiaH2Server] accept 循环启动");
        for (;;) {
            struct sockaddr_in peer = {0};
            socklen_t plen = sizeof(peer);
            int fd = accept(_listener, (struct sockaddr *)&peer, &plen);
            if (fd < 0) { NSLog(@"[MagiaH2Server] accept 失败 errno=%d", errno); continue; }
            NSLog(@"[MagiaH2Server] 接受连接 fd=%d", fd);
            int clientPort = ntohs(peer.sin_port);
            dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
                uint8_t first = 0;
                ssize_t peekN = recv(fd, &first, 1, MSG_PEEK);
                if (peekN > 0 && first == 0x16) {
                    // V12：TLS ClientHello → SecureTransport 握手 + ALPN=h2 后进入 HTTP/2
                    extern void magiaServeTls(int fd, unsigned *traceID, void (^onHttp2)(void *, unsigned));
                    magiaServeTls(fd, NULL, ^(void *ctxPtr, unsigned tid) {
                        serveConnTls(ctxPtr, engine, clientPort, tid);
                    });
                } else {
                    serveConn(fd, engine, clientPort);
                }
            });
        }
    });
    return YES;
}

@end
