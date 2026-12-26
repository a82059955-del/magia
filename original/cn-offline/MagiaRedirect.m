// MagiaRedirect：getaddrinfo 插桩（DYLD_INTERPOSE）。
// 游戏 API 主机（*realtime-api.biligame.net）的解析重写为 127.0.0.1:8980，
// 使原生自研 http2 栈的请求落到进程内 h2c 服务端；其余主机走真实解析。
#import <Foundation/Foundation.h>
#import <dlfcn.h>
#import <sys/socket.h>
#import <netinet/in.h>
#import <arpa/inet.h>
#import <netdb.h>
#import <stdlib.h>

#define MAGIA_H2C_PORT 8980

static int magiaRealGetaddrinfo(const char *node, const char *service,
                                const struct addrinfo *hints, struct addrinfo **res) {
    static int (*real)(const char *, const char *, const struct addrinfo *, struct addrinfo **);
    if (!real) real = dlsym(RTLD_NEXT, "getaddrinfo");
    return real(node, service, hints, res);
}

int magia_interposed_getaddrinfo(const char *node, const char *service,
                                 const struct addrinfo *hints, struct addrinfo **res) {
    if (node && strstr(node, "realtime-api.biligame.net")) {
        NSLog(@"[MagiaRedirect] 重定向解析 %s -> 127.0.0.1:%d", node, MAGIA_H2C_PORT);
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
    return magiaRealGetaddrinfo(node, service, hints, res);
}

__attribute__((used))
static const struct {
    const void *replacement;
    const void *replacee;
} magia_getaddrinfo_interpose[] __attribute__((section("__DATA,__interpose"))) = {
    { magia_interposed_getaddrinfo, getaddrinfo },
};
