// MagiaH2Server：进程内 HTTP/2（TLS / h2c）应答服务端。
// 原生自研 http2 栈指向 API 主机的连接被 getaddrinfo 插桩重定向到
// 127.0.0.1:<port>，本服务端以 nghttp2 服务端会话应答，请求交给 MagiaEngine。
// 模型：每连接单请求串行（与游戏原生调用模式一致）。
#import "MagiaTlsServer.h"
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
@property(nonatomic,assign) MagiaSocket *io;
@property(nonatomic) unsigned traceID;
@property(nonatomic,assign) nghttp2_session *session;
@property(nonatomic,strong) MagiaEngine *engine;
@property(nonatomic,strong) NSMutableString *method, *path, *authority, *body;
@property(nonatomic,strong) NSData *pending;
@property(nonatomic) NSUInteger pendingOff;
@property(nonatomic,assign) SSLContextRef tlsCtx;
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

// A buffer returned by nghttp2_session_mem_send expires on the next call.
// Drain it completely, including any outstanding TLS flush, before advancing.
static BOOL writeBuffer(MagiaH2Conn *conn,const uint8_t *data,size_t length) {
    MagiaSocket *io=conn.io;
    io->deadline=magiaIOTime()+15000;
    io->error=0;
    size_t sent=0;
    OSStatus status=noErr;
    if (!conn.tlsCtx) {
        sent=length;
        if (magiaExact(io,NULL,data,&sent)==1) return YES;
    } else {
        do {
            size_t written=0;
            status=SSLWrite(conn.tlsCtx,sent==length ? NULL : data+sent,length-sent,&written);
            if (written>length-sent) break;
            sent+=written;
            if (status==noErr && sent==length) return YES;
            if (status!=noErr && status!=errSSLWouldBlock) break;
            if (status==noErr && !written) break;
            if (magiaIOTime()>=io->deadline) { io->error=ETIMEDOUT; break; }
            if (status==errSSLWouldBlock) usleep(1000);
        } while (1);
    }
    magiaStage(@"h2",@"write_failed",NO,[NSString stringWithFormat:
        @"conn=H%u sent=%zu total=%zu status=%d socket_errno=%d",
        conn.traceID,sent,length,(int)status,io->error]);
    return NO;
}

static BOOL flushH2(MagiaH2Conn *conn) {
    for (;;) {
        const uint8_t *out=NULL;
        ssize_t n=nghttp2_session_mem_send(conn.session,&out);
        if (!n) return YES;
        if (n<0) {
            magiaStage(@"h2",@"serialize_failed",NO,
                [NSString stringWithFormat:@"conn=H%u rc=%zd",conn.traceID,n]);
            return NO;
        }
        if (!writeBuffer(conn,out,(size_t)n)) return NO;
    }
}

static ssize_t readBuffer(MagiaH2Conn *conn,uint8_t *buf,size_t size,OSStatus *status) {
    MagiaSocket *io=conn.io;
    io->deadline=magiaIOTime()+60000;
    io->error=0;
    *status=noErr;
    if (!conn.tlsCtx) return magiaTransfer(io,buf,NULL,size,0);
    for (;;) {
        size_t got=0;
        *status=SSLRead(conn.tlsCtx,buf,size,&got);
        if (got) return (ssize_t)got;
        if (*status==errSSLClosedGraceful || *status==noErr) return 0;
        if (*status!=errSSLWouldBlock) return -1;
        if (magiaIOTime()>=io->deadline) { io->error=ETIMEDOUT; return -1; }
        usleep(1000);
    }
}

static void serveConnBody(MagiaH2Conn *conn,int clientPort) {
    nghttp2_session_callbacks *cbs=NULL;
    int rc=nghttp2_session_callbacks_new(&cbs);
    if (rc) {
        magiaStage(@"h2",@"callbacks_failed",NO,[NSString stringWithFormat:@"conn=H%u rc=%d",conn.traceID,rc]);
        return;
    }
    nghttp2_session_callbacks_set_on_begin_headers_callback(cbs,h2_on_begin_headers);
    nghttp2_session_callbacks_set_on_header_callback(cbs,h2_on_header);
    nghttp2_session_callbacks_set_on_data_chunk_recv_callback(cbs,h2_on_data_chunk);
    nghttp2_session_callbacks_set_on_frame_recv_callback(cbs,h2_on_frame_recv);
    nghttp2_session_callbacks_set_on_stream_close_callback(cbs,traceStreamClose);
    nghttp2_session_callbacks_set_on_invalid_frame_recv_callback(cbs,h2_invalid_frame);
    nghttp2_session_callbacks_set_on_frame_not_send_callback(cbs,h2_frame_not_send);
    nghttp2_session *session=NULL;
    rc=nghttp2_session_server_new(&session,cbs,(__bridge void *)conn);
    nghttp2_session_callbacks_del(cbs);
    if (rc) {
        magiaStage(@"h2",@"session_failed",NO,[NSString stringWithFormat:@"conn=H%u rc=%d",conn.traceID,rc]);
        return;
    }
    conn.session=session;
    rc=nghttp2_submit_settings(session,NGHTTP2_FLAG_NONE,NULL,0);
    BOOL ready=!rc && flushH2(conn);
    magiaStage(@"h2",@"h2_session_ready",ready,[NSString stringWithFormat:
        @"conn=H%u tls=%d client_port=%d settings_rc=%d",conn.traceID,conn.tlsCtx!=NULL,clientPort,rc]);
    uint8_t buf[65536];
    size_t prefix=0;
    static const char magic[]="PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n";
    while (ready && nghttp2_session_want_read(session)) {
        @autoreleasepool {
            OSStatus status=noErr;
            ssize_t n=readBuffer(conn,buf,sizeof(buf),&status);
            if (n<=0) {
                magiaStage(@"h2",@"recv_end",n==0,[NSString stringWithFormat:
                    @"conn=H%u status=%d socket_errno=%d",conn.traceID,(int)status,conn.io->error]);
                break;
            }
            if (prefix<sizeof(magic)-1) {
                size_t count=MIN((size_t)n,sizeof(magic)-1-prefix);
                BOOL valid=memcmp(magic+prefix,buf,count)==0;
                prefix+=count;
                if (!valid || prefix==sizeof(magic)-1)
                    magiaStage(@"h2",@"client_preface",valid,[NSString stringWithFormat:
                        @"conn=H%u tls=%d bytes=%zu",conn.traceID,conn.tlsCtx!=NULL,prefix]);
                if (!valid) break;
            }
            size_t offset=0;
            while (offset<(size_t)n) {
                ssize_t used=nghttp2_session_mem_recv(session,buf+offset,(size_t)n-offset);
                if (used<=0) {
                    magiaStage(@"h2",@"frame_error",NO,[NSString stringWithFormat:
                        @"conn=H%u rc=%zd",conn.traceID,used]);
                    ready=NO;
                    break;
                }
                offset+=(size_t)used;
            }
            if (!ready || !flushH2(conn)) break;
            if (status!=noErr && status!=errSSLWouldBlock) {
                magiaStage(@"h2",@"recv_end",status==errSSLClosedGraceful,
                    [NSString stringWithFormat:@"conn=H%u status=%d",conn.traceID,(int)status]);
                break;
            }
        }
    }
    nghttp2_session_del(session);
    conn.session=NULL;
}

static void serveClient(int fd,MagiaEngine *engine,int port) {
    static unsigned nextID;
    unsigned tid=__atomic_add_fetch(&nextID,1,__ATOMIC_RELAXED);
    MagiaSocket io={fd,magiaIOTime()+10000,0};
    int yes=1;
    if (setsockopt(fd,SOL_SOCKET,SO_NOSIGPIPE,&yes,sizeof(yes))<0) {
        int err=errno;
        magiaStage(@"h2",@"socket_failed",NO,[NSString stringWithFormat:@"conn=H%u errno=%d",tid,err]);
        return;
    }
    magiaStage(@"h2",@"accepted",YES,[NSString stringWithFormat:
        @"conn=H%u client_port=%d host_ready=%d",tid,port,magiaEngineIsReady()]);
    uint8_t first=0;
    if (magiaTransfer(&io,&first,NULL,1,MSG_PEEK)!=1) {
        magiaStage(@"h2",@"peek_failed",NO,[NSString stringWithFormat:@"conn=H%u socket_errno=%d",tid,io.error]);
        return;
    }
    MagiaH2Conn *conn=[MagiaH2Conn new];
    conn.traceID=tid;
    conn.io=&io;
    conn.engine=engine;
    if (first==0x16) {
        magiaServeTls(&io,tid,^(SSLContextRef ctx){
            conn.tlsCtx=ctx;
            serveConnBody(conn,port);
            conn.tlsCtx=NULL;
        });
    } else if (first=='P') {
        serveConnBody(conn,port);
    } else {
        magiaStage(@"h2",@"client_preface",NO,[NSString stringWithFormat:@"conn=H%u observed=unknown",tid]);
    }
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
    NSLog(@"[MagiaH2Server] HTTP/2 服务监听 127.0.0.1:%d", port);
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
                @autoreleasepool {
                    serveClient(fd,engine,clientPort);
                    close(fd);
                }
            });
        }
    });
    return YES;
}

@end
