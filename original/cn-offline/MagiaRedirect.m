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

#define MAGIA_H2C_PORT 8980

extern int magiaRebindSymbol(const char *name, void *replacement, void **original);
extern void magiaFileLog(NSString *fmt, ...);

static int (*realGetaddrinfo)(const char *, const char *, const struct addrinfo *, struct addrinfo **);

static int resolveAddress(const char *node, const char *service,
                                 const struct addrinfo *hints, struct addrinfo **res) {
    if (node && strstr(node, "biligame.net")) {
        magiaFileLog(@"[MagiaRedirect] 重定向解析 %s -> 127.0.0.1:%d", node, MAGIA_H2C_PORT);
        magiaStage(@"request", @"dns_redirect", YES, [NSString stringWithUTF8String:node]);
        struct addrinfo *ai = calloc(1, sizeof(struct addrinfo));
        if (!ai) return EAI_MEMORY;
        struct sockaddr_in *sin = calloc(1, sizeof(struct sockaddr_in));
        if (!sin) { free(ai); return EAI_MEMORY; }
        sin->sin_family = AF_INET;
        sin->sin_addr.s_addr = htonl(INADDR_LOOPBACK);
        sin->sin_port = htons(MAGIA_H2C_PORT);
        ai->ai_family = AF_INET;
        ai->ai_socktype = SOCK_STREAM;
        ai->ai_protocol = IPPROTO_TCP;
        ai->ai_addrlen = sizeof(struct sockaddr_in);
        ai->ai_addr = (struct sockaddr *)sin;
        ai->ai_next = NULL;
        *res = ai;
        return 0;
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
                [NSString stringWithFormat:@"redirect=%d rc=%d errno=%d host_ready=%d",
                    node && strstr(node,"biligame.net")!=NULL,rc,rc==EAI_SYSTEM?saved:0,ready]);
        }
        logging=0;
    }
    errno=saved;
    return rc;
}

static int magiaRedirectTries = 0;

static void magiaRedirectInstall(void) {
    int slots = magiaRebindSymbol("_getaddrinfo", magia_interposed_getaddrinfo, NULL);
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
    magiaRedirectTries = 1;
    magiaRedirectInstall();
}
