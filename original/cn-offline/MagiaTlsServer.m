#import "MagiaTlsServer.h"
#import <Security/Security.h>
#import <Security/SecProtocolOptions.h>
#if __has_include(<Security/SecProtocolMetadata.h>)
#import <Security/SecProtocolMetadata.h>
#endif
#import <Security/SecProtocolTypes.h>
#include <arpa/inet.h>

extern void magiaStage(NSString *,NSString *,BOOL,NSString *);
extern const unsigned char magiaDevP12[];
extern const unsigned long magiaDevP12Len;

static sec_identity_t localIdentity(void) {
    NSData *data=[NSData dataWithBytes:magiaDevP12 length:magiaDevP12Len];
    NSDictionary *options=@{(__bridge NSString *)kSecImportExportPassphrase:@""};
    CFArrayRef result=NULL;
    OSStatus st=SecPKCS12Import((__bridge CFDataRef)data,(__bridge CFDictionaryRef)options,&result);
    NSArray *items=CFBridgingRelease(result);
    magiaStage(@"tls",@"tls_setup",st==errSecSuccess,
               [NSString stringWithFormat:@"step=p12_import status=%d",(int)st]);
    if (st!=errSecSuccess) return nil;
    NSDictionary *item=items.firstObject;
    if (![item isKindOfClass:NSDictionary.class]) return nil;
    id identity=item[(__bridge NSString *)kSecImportItemIdentity];
    if (!identity || CFGetTypeID((__bridge CFTypeRef)identity)!=SecIdentityGetTypeID()) return nil;
    NSArray *chain=item[(__bridge NSString *)kSecImportItemCertChain];
    if ([chain isKindOfClass:NSArray.class] && chain.count>1) {
        NSArray *issuers=[chain subarrayWithRange:NSMakeRange(1,chain.count-1)];
        return sec_identity_create_with_certificates((__bridge SecIdentityRef)identity,
                                                    (__bridge CFArrayRef)issuers);
    }
    return sec_identity_create((__bridge SecIdentityRef)identity);
}

nw_listener_t magiaListener(uint16_t port,BOOL tls) {
    nw_parameters_t params=nil;
    if (tls) {
        sec_identity_t identity=localIdentity();
        magiaStage(@"tls",@"tls_setup",identity!=nil,@"step=identity");
        if (!identity) return nil;
        __block BOOL configured=NO;
        params=nw_parameters_create_secure_tcp(^(nw_protocol_options_t proto){
            sec_protocol_options_t opts=nw_tls_copy_sec_protocol_options(proto);
            if (!opts) return;
            sec_protocol_options_set_local_identity(opts,identity);
            sec_protocol_options_add_tls_application_protocol(opts,"h2");
            configured=YES;
        },NW_PARAMETERS_DEFAULT_CONFIGURATION);
        magiaStage(@"tls",@"tls_setup",configured,@"step=alpn_config backend=network");
        if (!configured) return nil;
    } else {
        params=nw_parameters_create_secure_tcp(NW_PARAMETERS_DISABLE_PROTOCOL,
                                               NW_PARAMETERS_DEFAULT_CONFIGURATION);
    }
    if (!params) return nil;
    struct sockaddr_in addr={0};
    addr.sin_len=sizeof(addr);
    addr.sin_family=AF_INET;
    addr.sin_addr.s_addr=htonl(INADDR_LOOPBACK);
    addr.sin_port=htons(port);
    nw_endpoint_t local=nw_endpoint_create_address((const struct sockaddr *)&addr);
    if (!local) return nil;
    nw_parameters_set_local_endpoint(params,local);
    return nw_listener_create(params);
}

BOOL magiaNegotiatedH2(nw_connection_t connection,unsigned tid) {
    nw_protocol_metadata_t proto=nw_connection_copy_protocol_metadata(connection,nw_protocol_copy_tls_definition());
    __attribute__((objc_precise_lifetime)) sec_protocol_metadata_t meta=proto ? nw_tls_copy_sec_protocol_metadata(proto) : nil;
    // The returned pointer is owned by the metadata.
    const char *value=meta ? sec_protocol_metadata_get_negotiated_protocol(meta) : NULL;
    BOOL ok=magiaIsH2(value);
    NSString *result=!meta ? @"metadata_unavailable" : (!value || !*value) ?
        @"not_negotiated" : ok ? @"h2" : @"other";
    magiaStage(@"tls",@"alpn_selected",ok,[NSString stringWithFormat:
        @"conn=H%u backend=network alpn=%@",tid,result]);
    (void)meta;
    return ok;
}
