// MagiaRedirect：getaddrinfo 改写（fishhook 式，MagiaRebind）。
// 游戏 API 主机（*realtime-api.biligame.net）的解析重写为 127.0.0.1:8980，
// 使原生自研 http2 栈的请求落到进程内 h2c 服务端；其余主机走原实现。
#import <Foundation/Foundation.h>
#import <sys/socket.h>
#import <netinet/in.h>
#import <arpa/inet.h>
#import <netdb.h>
#import <errno.h>
extern BOOL magiaEngineIsReady(void);
#import <stdlib.h>
#import <dlfcn.h>
#import <string.h>
extern void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail);

#include <strings.h>
static BOOL gameHost(const char *node) {
    if (!node) return NO;
    size_t n=strlen(node);
    if (n && node[n-1]=='.') --n;
    const size_t len=sizeof("biligame.net")-1;
    return n>=len && (n==len || node[n-len-1]=='.') &&
        strncasecmp(node+n-len,"biligame.net",len)==0;
}

extern int magiaRebindSymbol(const char *name, void *replacement, void **original);
extern void magiaFileLog(NSString *fmt, ...);

static int (*realGetaddrinfo)(const char *, const char *, const struct addrinfo *, struct addrinfo **);

static int resolveAddress(const char *node, const char *service,
                                 const struct addrinfo *hints, struct addrinfo **res) {
    if (gameHost(node)) {
        // Use system-owned results so freeaddrinfo and Darwin sockaddr lengths
        // follow the same ABI as other resolver results. Preserve the local route.
        struct addrinfo local = {0};
        local.ai_family=AF_INET;
        local.ai_socktype=SOCK_STREAM;
        local.ai_protocol=IPPROTO_TCP;
        local.ai_flags=AI_NUMERICHOST | AI_NUMERICSERV;
        return realGetaddrinfo("127.0.0.1","8980",&local,res);
    }
    if (realGetaddrinfo) return realGetaddrinfo(node, service, hints, res);
    return EAI_SYSTEM;
}

int magia_interposed_getaddrinfo(const char *node, const char *service,
                                 const struct addrinfo *hints, struct addrinfo **res) {
    BOOL ready=magiaEngineIsReady();
    int rc=resolveAddress(node,service,hints,res);
    int saved=errno;
    static _Thread_local int logging;
    if (!logging) {
        logging=1;
        @autoreleasepool {
            magiaStage(@"request",@"dns_result",rc==0,
                [NSString stringWithFormat:@"redirect=%d rc=%d errno=%d host_ready=%d resolver_msg=%s",
                    gameHost(node),rc,rc==EAI_SYSTEM?saved:0,ready,rc?gai_strerror(rc):"ok"]);
        }
        logging=0;
    }
    errno=saved;
    return rc;
}

static int magiaRedirectTries = 0;

static void magiaRedirectInstall(void) {
    int slots = magiaRebindSymbol("_getaddrinfo", magia_interposed_getaddrinfo, NULL);
    magiaStage(@"request",@"binding_verified",slots>0,
        [NSString stringWithFormat:@"symbol=getaddrinfo slots=%d attempt=%d",slots,magiaRedirectTries]);
    magiaFileLog(@"[MagiaRedirect] getaddrinfo 改写安装 real=%p 补槽=%d（第 %d 次）",
                 (void *)realGetaddrinfo, slots, magiaRedirectTries);
    if (slots == 0 && magiaRedirectTries < 30) {
        magiaRedirectTries++;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.2 * NSEC_PER_SEC)),
                       dispatch_get_main_queue(), ^{ magiaRedirectInstall(); });
    }
}

__attribute__((constructor))
static void magiaRedirectInit(void) {
    // 无 DYLD_INTERPOSE 时 dlsym 是干净的：直接取真实实现
    realGetaddrinfo = dlsym(RTLD_DEFAULT, "getaddrinfo");
    if (!realGetaddrinfo) { magiaStage(@"request",@"binding_verified",NO,@"symbol=getaddrinfo missing=1"); return; }
    magiaRedirectTries = 1;
    magiaRedirectInstall();
}
