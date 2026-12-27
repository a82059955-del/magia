// MagiaConnectObserve：connect 改写（fishhook 式，MagiaRebind）。
// 只记录进程内所有 IPv4 连接目标（游戏自研 http2/tcp::Socket 栈与 SDK），
// 不改任何行为——用于在设备日志中确认原生 API 走哪条链路。
#import <Foundation/Foundation.h>
#import <sys/socket.h>
#import <netinet/in.h>
#import <arpa/inet.h>
#import <dlfcn.h>
#import <stdarg.h>
#import <errno.h>
extern BOOL magiaEngineIsReady(void);
extern void magiaStage(NSString *, NSString *, BOOL, NSString *);

extern int magiaRebindSymbol(const char *name, void *replacement, void **original);
extern void magiaFileLog(NSString *fmt, ...);

static int (*realConnect)(int, const struct sockaddr *, socklen_t);

int magia_interposed_connect(int fd, const struct sockaddr *addr, socklen_t len) {
    BOOL ready = magiaEngineIsReady();
    if (!realConnect) { errno=ENOSYS; return -1; }
    int rc=realConnect(fd,addr,len);
    int saved=errno;
    static _Thread_local int logging;
    if (!logging && addr && len>=sizeof(struct sockaddr) &&
        (addr->sa_family==AF_INET || addr->sa_family==AF_INET6)) {
        logging=1;
        @autoreleasepool {
            BOOL pending=rc<0 && (saved==EINPROGRESS || saved==EALREADY);
            int port=-1,loopback=-1;
            if (addr->sa_family==AF_INET && len>=sizeof(struct sockaddr_in)) {
                const struct sockaddr_in *v4=(const struct sockaddr_in *)addr;
                port=ntohs(v4->sin_port);
                loopback=(ntohl(v4->sin_addr.s_addr)>>24)==127;
            } else if (addr->sa_family==AF_INET6 && len>=sizeof(struct sockaddr_in6)) {
                const struct sockaddr_in6 *v6=(const struct sockaddr_in6 *)addr;
                port=ntohs(v6->sin6_port);
                loopback=IN6_IS_ADDR_LOOPBACK(&v6->sin6_addr);
            }
            // Pair the local client with the accepted H2 socket even on
            // nonblocking connects. A missing local port is not a failure.
            int sourcePort=-1;
            if (loopback==1 && (port==8980 || port==8981) && (rc==0 || pending)) {
                struct sockaddr_storage local={0};
                socklen_t size=sizeof(local);
                if (getsockname(fd,(struct sockaddr *)&local,&size)==0 &&
                    local.ss_family==AF_INET && size>=sizeof(struct sockaddr_in))
                    sourcePort=ntohs(((struct sockaddr_in *)&local)->sin_port);
            }
            magiaStage(@"request",@"connect_result",rc==0 || pending,
                [NSString stringWithFormat:@"family=%d loopback=%d port=%d client_port=%d rc=%d errno=%d pending=%d host_ready=%d",
                addr->sa_family,loopback,port,sourcePort,rc,rc<0?saved:0,pending,ready]);
        }
        logging=0;
    }
    errno=saved;
    return rc;
}

extern void magiaRebindSetLogger(void (*)(const char *, ...));
static void rebindLogBridge(const char *fmt, ...) {
    va_list ap; va_start(ap, fmt);
    NSString *s = [[NSString alloc] initWithFormat:[NSString stringWithUTF8String:fmt] arguments:ap];
    va_end(ap);
    magiaFileLog(@"%@", s);
}

static int magiaConnectObserveTries = 0;

static void magiaConnectObserveInstall(void) {
    int slots = magiaRebindSymbol("_connect", magia_interposed_connect, NULL);
    magiaStage(@"request",@"binding_verified",slots>0,
        [NSString stringWithFormat:@"symbol=connect slots=%d attempt=%d",slots,magiaConnectObserveTries]);
    magiaFileLog(@"[MagiaConnectObserve] connect 改写安装 real=%p 补槽=%d（第 %d 次）",
                 (void *)realConnect, slots, magiaConnectObserveTries);
    if (slots == 0 && magiaConnectObserveTries < 30) {
        magiaConnectObserveTries++;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.2 * NSEC_PER_SEC)),
                       dispatch_get_main_queue(), ^{ magiaConnectObserveInstall(); });
    }
}

__attribute__((constructor))
static void magiaConnectObserveInit(void) {
    realConnect = dlsym(RTLD_DEFAULT, "connect");
    if (!realConnect) { magiaStage(@"request",@"binding_verified",NO,@"symbol=connect missing=1"); return; }
    magiaRebindSetLogger(rebindLogBridge);
    // 尽早安装；dyld 惰性 LINKEDIT 映射未就绪时补槽=0，重试至命中
    magiaConnectObserveTries = 1;
    magiaConnectObserveInstall();
}
