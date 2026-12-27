#import "MagiaTlsServer.h"

extern void magiaStage(NSString *,NSString *,BOOL,NSString *);
extern const unsigned char magiaDevP12[];
extern const unsigned long magiaDevP12Len;

static OSStatus tlsRead(SSLConnectionRef ref, void *data, size_t *length) {
    int rc=magiaExact((MagiaSocket *)ref,data,NULL,length);
    return rc==1 ? noErr : errSSLClosedAbort;
}
static OSStatus tlsWrite(SSLConnectionRef ref, const void *data, size_t *length) {
    int rc=magiaExact((MagiaSocket *)ref,NULL,data,length);
    return rc==1 ? noErr : errSSLClosedAbort;
}

static BOOL checked(unsigned tid, NSString *step, OSStatus code) {
    magiaStage(@"tls",@"tls_setup",code==noErr,
        [NSString stringWithFormat:@"conn=H%u step=%@ status=%d",tid,step,(int)code]);
    return code==noErr;
}

static BOOL installIdentity(SSLContextRef ctx, unsigned tid) {
    NSData *p12=[NSData dataWithBytes:magiaDevP12 length:magiaDevP12Len];
    if (!p12.length) return checked(tid,@"p12_data",errSecDecode);
    NSDictionary *options=@{(__bridge NSString *)kSecImportExportPassphrase:@""};
    CFArrayRef imported=NULL;
    OSStatus status=SecPKCS12Import((__bridge CFDataRef)p12,
        (__bridge CFDictionaryRef)options,&imported);
    NSArray *items=CFBridgingRelease(imported);
    if (!checked(tid,@"p12_import",status)) return NO;
    NSDictionary *item=items.firstObject;
    if (![item isKindOfClass:NSDictionary.class]) return checked(tid,@"p12_item",errSecDecode);
    id identity=item[(__bridge NSString *)kSecImportItemIdentity];
    if (!identity || CFGetTypeID((__bridge CFTypeRef)identity)!=SecIdentityGetTypeID())
        return checked(tid,@"identity",errSecItemNotFound);
    NSMutableArray *certs=[NSMutableArray arrayWithObject:identity];
    NSArray *chain=item[(__bridge NSString *)kSecImportItemCertChain];
    // PKCS#12 chain starts with the leaf already represented by the identity.
    if ([chain isKindOfClass:NSArray.class]) {
        for (NSUInteger i=1;i<chain.count;i++) {
            id cert=chain[i];
            if (CFGetTypeID((__bridge CFTypeRef)cert)!=SecCertificateGetTypeID())
                return checked(tid,@"chain",errSecDecode);
            [certs addObject:cert];
        }
    }
    return checked(tid,@"certificate",SSLSetCertificate(ctx,(__bridge CFArrayRef)certs));
}

static BOOL configure(SSLContextRef ctx, MagiaSocket *io, unsigned tid) {
    if (!checked(tid,@"io",SSLSetIOFuncs(ctx,tlsRead,tlsWrite)) ||
        !checked(tid,@"connection",SSLSetConnection(ctx,io)) ||
        !installIdentity(ctx,tid)) return NO;
    NSArray<NSString *> *protocols=@[@"h2"];
    return checked(tid,@"alpn_config",SSLSetALPNProtocols(ctx,(__bridge CFArrayRef)protocols));
}

static BOOL negotiatedH2(SSLContextRef ctx,unsigned tid) {
    CFArrayRef result=NULL;
    OSStatus status=SSLCopyALPNProtocols(ctx,&result);
    NSArray *values=CFBridgingRelease(result);
    id first=values.firstObject;
    BOOL valid=status==noErr && values.count==1 && [first isKindOfClass:NSString.class]
        && [first isEqualToString:@"h2"];
    magiaStage(@"tls",@"alpn_selected",valid,[NSString stringWithFormat:
        @"conn=H%u status=%d count=%lu alpn=%@",tid,(int)status,
        (unsigned long)values.count,valid ? @"h2" : (first ? @"unexpected" : @"none")]);
    return valid;
}

void magiaServeTls(MagiaSocket *io,unsigned tid,void (^onHttp2)(SSLContextRef)) {
    uint64_t start=magiaIOTime();
    magiaStage(@"tls",@"tls_start",YES,[NSString stringWithFormat:@"conn=H%u",tid]);
    SSLContextRef ctx=SSLCreateContext(NULL,kSSLServerSide,kSSLStreamType);
    if (!ctx) { checked(tid,@"context",errSecAllocate); return; }
    if (configure(ctx,io,tid)) {
        io->deadline=magiaIOTime()+10000;
        OSStatus status;
        do {
            status=SSLHandshake(ctx);
            if (status!=errSSLWouldBlock) break;
            if (magiaIOTime()>=io->deadline) { io->error=ETIMEDOUT; break; }
            usleep(1000);
        } while (1);
        magiaStage(@"tls",status==noErr ? @"tls_handshake_ok" : @"tls_handshake_failed",
            status==noErr,[NSString stringWithFormat:
            @"conn=H%u dur_ms=%llu status=%d socket_errno=%d",tid,
            (unsigned long long)(magiaIOTime()-start),(int)status,io->error]);
        if (status==noErr) {
            if (negotiatedH2(ctx,tid)) onHttp2(ctx);
            io->deadline=magiaIOTime()+1000;
            SSLClose(ctx);
        }
    }
    CFRelease(ctx);
}
