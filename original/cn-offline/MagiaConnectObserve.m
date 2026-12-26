// MagiaConnectObserve：connect 改写（fishhook 式，MagiaRebind）。
// 只记录进程内所有 IPv4 连接目标（游戏自研 http2/tcp::Socket 栈与 SDK），
// 不改任何行为——用于在设备日志中确认原生 API 走哪条链路。
#import <Foundation/Foundation.h>
#import <sys/socket.h>
#import <netinet/in.h>
#import <arpa/inet.h>
#import <dlfcn.h>

extern int magiaRebindSymbol(const char *name, void *replacement, void **original);
extern void magiaFileLog(NSString *fmt, ...);

static int (*realConnect)(int, const struct sockaddr *, socklen_t);

static void magiaObserveConnect(const struct sockaddr *addr) {
    if (!addr || addr->sa_family != AF_INET) return;
    struct sockaddr_in *sin = (struct sockaddr_in *)addr;
    char ip[INET_ADDRSTRLEN] = {0};
    inet_ntop(AF_INET, &sin->sin_addr, ip, sizeof(ip));
    magiaFileLog(@"[MagiaConnectObserve] connect %s:%d", ip, ntohs(sin->sin_port));
}

int magia_interposed_connect(int fd, const struct sockaddr *addr, socklen_t len) {
    magiaObserveConnect(addr);
    if (realConnect) return realConnect(fd, addr, len);
    return -1;
}

__attribute__((constructor))
static void magiaConnectObserveInit(void) {
    realConnect = dlsym(RTLD_DEFAULT, "connect");
    int slots = magiaRebindSymbol("_connect", magia_interposed_connect, NULL);
    magiaFileLog(@"[MagiaConnectObserve] connect 改写安装 real=%p 补槽=%d", (void *)realConnect, slots);
}
