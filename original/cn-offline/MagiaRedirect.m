// V11: route the CN game service and existing legacy hosts to local HTTP/2.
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

#include "MagiaHostRoute.h"

extern int magiaRebindSymbol(const char *name, void *replacement, void **original);
extern void magiaFileLog(NSString *fmt, ...);

static int (*realGetaddrinfo)(const char *, const char *, const struct addrinfo *, struct addrinfo **);

// Keep the existing host policy. Never retry TLS as plaintext.
static BOOL explicitHTTP(const char *service) {
    return service && (!strcasecmp(service,"http") || !strcmp(service,"80"));
}

static int resolveAddress(enum MagiaRoute route, const char *node, const char *service,
                                 const struct addrinfo *hints, struct addrinfo **res) {
    if (route!=MagiaDirect) {
        // Use system-owned results so freeaddrinfo and Darwin sockaddr lengths
        // follow the same ABI as other resolver results. Preserve the local route.
        struct addrinfo local = {0};
        local.ai_family=AF_INET;
        local.ai_socktype=SOCK_STREAM;
        local.ai_protocol=IPPROTO_TCP;
        local.ai_flags=AI_NUMERICHOST | AI_NUMERICSERV;
        return realGetaddrinfo("127.0.0.1",explicitHTTP(service) ? "8981" : "8980",&local,res);
    }
    if (realGetaddrinfo) return realGetaddrinfo(node, service, hints, res);
    return EAI_SYSTEM;
}

int magia_interposed_getaddrinfo(const char *node, const char *service,
                                 const struct addrinfo *hints, struct addrinfo **res) {
    BOOL ready=magiaEngineIsReady();
    static unsigned sequence;
    unsigned seq=__atomic_add_fetch(&sequence,1,__ATOMIC_RELAXED);
    enum MagiaRoute route=magiaHostRoute(node);
    int rc=resolveAddress(route,node,service,hints,res);
    int saved=errno;
    static _Thread_local int logging;
    if (!logging) {
        logging=1;
        @autoreleasepool {
            const char *rule=route==MagiaCNGame ? "cn_game" :
                (route==MagiaLegacy ? "legacy" : "direct");
            magiaStage(@"request",@"dns_result",rc==0,
                [NSString stringWithFormat:@"dns=D%u host=%s service=%s rule=%s redirect=%d target=%s rc=%d errno=%d host_ready=%d resolver_msg=%s",
                    seq,magiaDnsToken(node),magiaDnsToken(service),rule,route!=MagiaDirect,
                    route==MagiaDirect ? "system" : (explicitHTTP(service) ? "127.0.0.1:8981" : "127.0.0.1:8980"),rc,
                    rc==EAI_SYSTEM?saved:0,ready,rc?gai_strerror(rc):"ok"]);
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
