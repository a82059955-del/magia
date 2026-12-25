// MagiaConnectObserve：connect 被动观察器（DYLD_INTERPOSE）。
// 只记录进程内所有 IPv4 连接（游戏自研 http2/tcp::Socket 栈与 SDK 都走这里），
// 不改任何行为——用于在设备日志中确认原生 API 走哪条链路。
#import <Foundation/Foundation.h>
#import <dlfcn.h>
#import <sys/socket.h>
#import <netinet/in.h>
#import <arpa/inet.h>

static int magiaRealConnect(int fd, const struct sockaddr *addr, socklen_t len) {
    // 原实现：直接调用 libSystem 的 connect（RTLD_NEXT 找真实符号）
    static int (*real)(int, const struct sockaddr *, socklen_t);
    if (!real) real = dlsym(RTLD_NEXT, "connect");
    return real(fd, addr, len);
}

static void magiaObserveConnect(const struct sockaddr *addr) {
    if (!addr || addr->sa_family != AF_INET) return;
    struct sockaddr_in *sin = (struct sockaddr_in *)addr;
    char ip[INET_ADDRSTRLEN] = {0};
    inet_ntop(AF_INET, &sin->sin_addr, ip, sizeof(ip));
    NSLog(@"[MagiaConnectObserve] connect %s:%d", ip, ntohs(sin->sin_port));
}

int magia_interposed_connect(int fd, const struct sockaddr *addr, socklen_t len) {
    magiaObserveConnect(addr);
    return magiaRealConnect(fd, addr, len);
}

// DYLD_INTERPOSE：以符号名 connect 替换
__attribute__((used))
static const struct {
    const void *replacement;
    const void *replacee;
} magia_connect_interpose[] __attribute__((section("__DATA,__interpose"))) = {
    { magia_interposed_connect, connect },
};
