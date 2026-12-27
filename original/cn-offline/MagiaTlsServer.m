// MagiaTlsServer：V12 可信 TLS 入口（SecureTransport）。
// 游戏客户端是标准 h2-over-TLS：V11 已实测每条线路发 378 字节 TLS
// ClientHello，明文解析 -903。此处先握手、确认 ALPN=h2，再把解密后的
// 应用数据交给 nghttp2，响应经 TLS 回写。握手失败记录阶段后释放连接。
#import <Foundation/Foundation.h>
#import <Security/Security.h>
#import <sys/socket.h>
#import <unistd.h>
#import <errno.h>

extern void magiaFileLog(NSString *fmt, ...);
extern void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail);

// 包内证书（构建时嵌入的 PEM/P12 二进制）
extern const unsigned char magiaDevP12[];
extern const unsigned long magiaDevP12Len;

static SSLContextRef magiaMakeTlsContext(int fd, unsigned *traceID) {
    SSLContextRef ctx = SSLCreateContext(NULL, kSSLServerSide, kSSLStreamType);
    if (!ctx) return NULL;
    SSLSetIOFuncs(ctx,
        (SSLReadFunc)read, (SSLWriteFunc)write);
    SSLSetConnection(ctx, (SSLConnectionRef)(intptr_t)fd);
    // 证书身份
    CFDataRef p12 = CFDataCreate(NULL, magiaDevP12, (CFIndex)magiaDevP12Len);
    if (p12) {
        CFStringRef pass = CFSTR("");
        const void *keys[] = { kSecImportExportPassphrase };
        const void *vals[] = { pass };
        CFDictionaryRef opts = CFDictionaryCreate(NULL, keys, vals, 1, NULL, NULL);
        CFArrayRef items = NULL;
        if (SecPKCS12Import(p12, opts, &items) == errSecSuccess && items &&
            CFArrayGetCount(items) > 0) {
            CFDictionaryRef first = CFArrayGetValueAtIndex(items, 0);
            SecIdentityRef ident = (SecIdentityRef)CFDictionaryGetValue(first, kSecImportItemIdentity);
            CFArrayRef certs = CFArrayCreate(NULL, (const void **)&ident, 1, NULL);
            SSLSetCertificate(ctx, certs);
            CFRelease(certs);
        }
        if (items) CFRelease(items);
        if (opts) CFRelease(opts);
        CFRelease(p12);
    }
    // ALPN：只接受 h2（V12 要求）。iOS API 为两参：CFArray 的 CFData 列表
    const uint8_t h2bytes[] = {'h', '2'};
    CFDataRef h2data = CFDataCreate(NULL, h2bytes, 2);
    CFArrayRef alpnList = CFArrayCreate(NULL, (const void **)&h2data, 1, NULL);
    SSLSetALPNProtocols(ctx, alpnList);
    if (h2data) CFRelease(h2data);
    if (alpnList) CFRelease(alpnList);
    return ctx;
}

// 非阻塞握手循环：返回 0=完成，1=需重试，-1=失败
static int magiaTlsHandshake(SSLContextRef ctx, NSString **errDetail) {
    OSStatus st;
    for (int i = 0; i < 40; i++) {
        st = SSLHandshake(ctx);
        if (st == noErr) return 0;
        if (st == errSSLWouldBlock) {
            usleep(25000);
            continue;
        }
        *errDetail = [NSString stringWithFormat:@"OSStatus=%d", (int)st];
        return -1;
    }
    *errDetail = @"timeout";
    return -1;
}

void magiaServeTls(int fd, unsigned *traceID, void (^onHttp2)(SSLContextRef, unsigned)) {
    uint64_t t0 = (uint64_t)[[NSProcessInfo processInfo] systemUptime] * 1000;
    static unsigned localNext;
    unsigned tid = traceID ? __atomic_add_fetch(traceID, 1, __ATOMIC_RELAXED)
                           : __atomic_add_fetch(&localNext, 1, __ATOMIC_RELAXED);
    magiaStage(@"tls", @"tls_start", YES, [NSString stringWithFormat:@"conn=H%u", tid]);
    SSLContextRef ctx = magiaMakeTlsContext(fd, &tid);
    if (!ctx) {
        magiaStage(@"tls", @"tls_handshake_failed", NO, [NSString stringWithFormat:@"conn=H%u err=context", tid]);
        close(fd);
        return;
    }
    NSString *err = nil;
    int hr = magiaTlsHandshake(ctx, &err);
    uint64_t dur = (uint64_t)[[NSProcessInfo processInfo] systemUptime] * 1000 - t0;
    if (hr != 0) {
        magiaStage(@"tls", @"tls_handshake_failed", NO,
                   [NSString stringWithFormat:@"conn=H%u dur=%llums %@", tid, (unsigned long long)dur, err ?: @""]);
        SSLClose(ctx);
        CFRelease(ctx);
        close(fd);
        return;
    }
    // ALPN 结果：iOS 两参 API（返回 CFArray，元素为 CFData）
    CFArrayRef negotiated = NULL;
    SSLCopyALPNProtocols(ctx, &negotiated);
    NSString *alpn = @"none";
    if (negotiated && CFArrayGetCount(negotiated) > 0) {
        CFDataRef first = CFArrayGetValueAtIndex(negotiated, 0);
        if (first) alpn = [[NSString alloc] initWithBytes:CFDataGetBytePtr(first)
                                                   length:CFDataGetLength(first)
                                                 encoding:NSASCIIStringEncoding] ?: @"?";
    }
    if (negotiated) CFRelease(negotiated);
    magiaStage(@"tls", @"tls_handshake_ok", YES, [NSString stringWithFormat:@"conn=H%u dur=%llums", tid, (unsigned long long)dur]);
    magiaStage(@"tls", @"alpn_selected", YES, [NSString stringWithFormat:@"conn=H%u alpn=%@", tid, alpn ?: @"none"]);
    onHttp2(ctx, tid);
    SSLClose(ctx);
    CFRelease(ctx);
    close(fd);
}
