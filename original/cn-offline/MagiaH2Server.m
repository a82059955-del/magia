// V13: one serial Network.framework queue per connection. Only that queue
#include <stdio.h>
#import "MagiaMaintenance.h"
#include <stdbool.h>
// touches nghttp2. Engine replies are delivered asynchronously by stream ID.
#import "MagiaTlsServer.h"
extern void magiaStage(NSString *,NSString *,BOOL,NSString *);
extern BOOL magiaEngineIsReady(void);
extern NSData *magiaSplitImage51(NSString *path,BOOL *managed);
extern NSString *magiaFakeSdkReply(NSString *);
extern NSString *magiaEarlyReply(NSString *);

extern BOOL magiaQuestRequest(NSString *method, NSString *path, NSString *body, BOOL (^allowed)(void), void (^reply)(NSString *));
@interface MagiaEngine : NSObject
- (void)enqueueMethod:(NSString *)method path:(NSString *)path body:(NSString *)body
             canStart:(BOOL (^)(void))canStart complete:(void (^)(NSString *))complete;
@end

@interface MagiaStream : NSObject
@property(nonatomic,copy) NSString *method,*path,*rid;
@property(nonatomic,strong) NSMutableData *input;
@property(nonatomic,strong) NSData *output;
@property(nonatomic) NSUInteger offset,headerBytes;
@property(nonatomic) uint64_t started;
@property(nonatomic) BOOL dispatched,submitted;
@property(atomic) BOOL cancelled;
@end
@implementation MagiaStream
@end

@interface MagiaH2Conn : NSObject
@property(nonatomic,strong) nw_connection_t wire;
@property(nonatomic,strong) dispatch_queue_t queue;
@property(nonatomic,strong) MagiaEngine *engine;
@property(nonatomic,strong) NSMutableDictionary<NSNumber *,MagiaStream *> *streams;
@property(nonatomic) nghttp2_session *session;
@property(nonatomic) unsigned tid;
@property(nonatomic) BOOL tls,closed,sending,started;
@property(nonatomic) uint64_t active,sendStart;
@property(nonatomic) size_t prefix;
- (void)start;
- (void)flush;
- (void)receive;
- (void)route:(int32_t)sid;
- (void)stop:(NSString *)reason;
@end

static void event(MagiaH2Conn *c,NSString *name,BOOL ok,NSString *extra) {
    magiaStage(@"h2",name,ok,[NSString stringWithFormat:@"conn=H%u %@",c.tid,extra ?: @""]);
}
static NSString *failure(nw_error_t err) {
    return err ? [NSString stringWithFormat:@"domain=%d code=%d",
        (int)nw_error_get_error_domain(err),nw_error_get_error_code(err)] : @"error=none";
}
static int beginRequest(nghttp2_session *s,const nghttp2_frame *f,void *ud) {
    if (f->hd.type!=NGHTTP2_HEADERS || f->headers.cat!=NGHTTP2_HCAT_REQUEST) return 0;
    MagiaH2Conn *c=(__bridge MagiaH2Conn *)ud;
    int32_t sid=f->hd.stream_id;
    MagiaStream *r=[MagiaStream new];
    r.rid=[NSString stringWithFormat:@"H%u.%d",c.tid,sid];
    r.input=[NSMutableData data];
    r.started=magiaIOTime();
    c.streams[@(sid)]=r;
    return 0;
}
static int header(nghttp2_session *s,const nghttp2_frame *f,const uint8_t *n,size_t nl,
                  const uint8_t *v,size_t vl,uint8_t flags,void *ud) {
    if (f->headers.cat!=NGHTTP2_HCAT_REQUEST) return 0;
    MagiaH2Conn *c=(__bridge MagiaH2Conn *)ud;
    MagiaStream *r=c.streams[@(f->hd.stream_id)];
    if (!r || nl+vl>65536-r.headerBytes) return NGHTTP2_ERR_TEMPORAL_CALLBACK_FAILURE;
    r.headerBytes+=nl+vl;
    if (nl==7 && !memcmp(n,":method",7))
        r.method=[[NSString alloc] initWithBytes:v length:vl encoding:NSUTF8StringEncoding];
    if (nl==5 && !memcmp(n,":path",5))
        r.path=[[NSString alloc] initWithBytes:v length:vl encoding:NSUTF8StringEncoding];
    return 0;
}
static int chunk(nghttp2_session *s,uint8_t flags,int32_t sid,const uint8_t *data,size_t len,void *ud) {
    MagiaH2Conn *c=(__bridge MagiaH2Conn *)ud;
    MagiaStream *r=c.streams[@(sid)];
    if (!r || r.cancelled) return 0;
    if (len>16*1024*1024-r.input.length) {
        r.cancelled=YES;
        nghttp2_submit_rst_stream(s,NGHTTP2_FLAG_NONE,sid,NGHTTP2_ENHANCE_YOUR_CALM);
        return 0;
    }
    [r.input appendBytes:data length:len];
    return 0;
}
static int frameReceived(nghttp2_session *s,const nghttp2_frame *f,void *ud) {
    MagiaH2Conn *c=(__bridge MagiaH2Conn *)ud;
    if (f->hd.type==NGHTTP2_SETTINGS)
        event(c,@"settings_received",YES,[NSString stringWithFormat:@"ack=%d count=%zu",
            !!(f->hd.flags&NGHTTP2_FLAG_ACK),f->settings.niv]);
    if ((f->hd.type==NGHTTP2_DATA || f->hd.type==NGHTTP2_HEADERS) &&
        (f->hd.flags&NGHTTP2_FLAG_END_STREAM)) {
        int32_t sid=f->hd.stream_id;
        // Leave nghttp2_session_mem_recv before submitting a response.
        dispatch_async(c.queue,^{ [c route:sid]; });
    }
    return 0;
}
static int streamClosed(nghttp2_session *s,int32_t sid,uint32_t code,void *ud) {
    MagiaH2Conn *c=(__bridge MagiaH2Conn *)ud;
    c.streams[@(sid)].cancelled=YES;
    c.streams[@(sid)].output=nil;
    [c.streams removeObjectForKey:@(sid)];
    event(c,@"stream_closed",!code,[NSString stringWithFormat:@"req=H%u.%d code=%u",c.tid,sid,code]);
    return 0;
}
static ssize_t responseBytes(nghttp2_session *s,int32_t sid,uint8_t *buf,size_t size,
                             uint32_t *flags,nghttp2_data_source *src,void *ud) {
    MagiaH2Conn *c=(__bridge MagiaH2Conn *)ud;
    MagiaStream *r=c.streams[@(sid)];
    if (!r || !r.output) return NGHTTP2_ERR_TEMPORAL_CALLBACK_FAILURE;
    size_t n=MIN(size,r.output.length-r.offset);
    if (n) memcpy(buf,(const uint8_t *)r.output.bytes+r.offset,n);
    r.offset+=n;
    if (r.offset==r.output.length) *flags|=NGHTTP2_DATA_FLAG_EOF;
    return (ssize_t)n;
}
static int openSession(MagiaH2Conn *c) {
    nghttp2_session_callbacks *cb=NULL;
    int rc=nghttp2_session_callbacks_new(&cb);
    if (rc) return rc;
    nghttp2_session_callbacks_set_on_begin_headers_callback(cb,beginRequest);
    nghttp2_session_callbacks_set_on_header_callback(cb,header);
    nghttp2_session_callbacks_set_on_data_chunk_recv_callback(cb,chunk);
    nghttp2_session_callbacks_set_on_frame_recv_callback(cb,frameReceived);
    nghttp2_session_callbacks_set_on_stream_close_callback(cb,streamClosed);
    nghttp2_session *s=NULL;
    rc=nghttp2_session_server_new(&s,cb,(__bridge void *)c);
    nghttp2_session_callbacks_del(cb);
    if (rc) return rc;
    c.session=s;
    return magiaSettings(s);
}

@implementation MagiaH2Conn
- (void)stop:(NSString *)reason {
    if (_closed) return;
    _closed=YES;
    event(self,@"connection_end",YES,reason);
    for (MagiaStream *r in _streams.allValues) { r.cancelled=YES; r.output=nil; }
    [_streams removeAllObjects];
    if (_session) { nghttp2_session_del(_session); _session=NULL; }
    nw_connection_cancel(_wire);
    _wire=nil;
}

- (void)flush {
    if (_closed || _sending || !_session) return;
    const uint8_t *out=NULL;
    ssize_t n=nghttp2_session_mem_send(_session,&out);
    if (n<0) {
        event(self,@"serialize_failed",NO,[NSString stringWithFormat:@"rc=%zd",n]);
        [self stop:@"serialize"];
        return;
    }
    if (!n) {
        if (!nghttp2_session_want_read(_session) && !nghttp2_session_want_write(_session))
            [self stop:@"session_done"];
        return;
    }
    // DISPATCH_DATA_DESTRUCTOR_DEFAULT copies the transient nghttp2 buffer.
    dispatch_data_t data=dispatch_data_create(out,(size_t)n,_queue,DISPATCH_DATA_DESTRUCTOR_DEFAULT);
    _sending=YES;
    _sendStart=magiaIOTime();
    nw_connection_send(_wire,data,NW_CONNECTION_DEFAULT_MESSAGE_CONTEXT,true,^(nw_error_t err){
        if (self.closed) return;
        self.sending=NO;
        if (err) {
            event(self,@"write_failed",NO,failure(err));
            [self stop:@"send_error"];
            return;
        }
        self.active=magiaIOTime();
        if (!self.started) {
            self.started=YES;
            event(self,@"h2_session_ready",YES,@"settings_sent=1");
        }
        [self flush];
    });
}

- (void)receive {
    if (_closed) return;
    nw_connection_receive(_wire,1,65536,^(dispatch_data_t data,nw_content_context_t context,
                                        bool complete,nw_error_t err){
        if (self.closed) return;
        if (data && dispatch_data_get_size(data)) {
            const void *bytes=NULL;
            size_t n=0;
            __attribute__((objc_precise_lifetime)) dispatch_data_t mapped=dispatch_data_create_map(data,&bytes,&n);
            if (!mapped || !bytes) { [self stop:@"map_error"]; return; }
            self.active=magiaIOTime();
            if (self.prefix<24) {
                int check=magiaPreface(&self->_prefix,bytes,n);
                if (check) event(self,@"client_preface",check>0,[NSString stringWithFormat:@"tls=%d",self.tls]);
                if (check<0) { [self stop:@"bad_preface"]; return; }
            }
            int rc=magiaFeed(self.session,bytes,n);
            if (rc) {
                event(self,@"frame_error",NO,[NSString stringWithFormat:@"rc=%d",rc]);
                [self stop:@"frame_error"];
                return;
            }
            [self flush];
        }
        if (err || complete) {
            event(self,@"recv_end",!err,failure(err));
            [self stop:@"peer_end"];
        } else [self receive];
    });
}

- (void)watch {
    __weak MagiaH2Conn *weak=self;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,NSEC_PER_SEC),_queue,^{
        MagiaH2Conn *c=weak;
        if (!c || c.closed) return;
        uint64_t now=magiaIOTime();
        if ((!c.session && now-c.active>=10000) || (c.sending && now-c.sendStart>=15000)
            || now-c.active>=60000) {
            event(c,@"timeout",NO,!c.session ? @"phase=ready" : c.sending ? @"phase=send" : @"phase=idle");
            [c stop:@"timeout"];
            return;
        }
        [c watch];
    });
}

- (void)start {
    _streams=[NSMutableDictionary dictionary];
    _queue=dispatch_queue_create("magia.h2.connection",DISPATCH_QUEUE_SERIAL);
    _active=magiaIOTime();
    nw_endpoint_t peer=nw_connection_copy_endpoint(_wire);
    event(self,@"accepted",YES,[NSString stringWithFormat:@"tls=%d client_port=%u host_ready=%d",
        _tls,peer ? (unsigned)nw_endpoint_get_port(peer) : 0,magiaEngineIsReady()]);
    if (_tls) magiaStage(@"tls",@"tls_start",YES,[NSString stringWithFormat:@"conn=H%u",_tid]);
    nw_connection_set_queue(_wire,_queue);
    nw_connection_set_state_changed_handler(_wire,^(nw_connection_state_t state,nw_error_t err){
        if (self.closed) return;
        if (state==nw_connection_state_failed || state==nw_connection_state_cancelled) {
            event(self,self.tls && !self.session ? @"tls_handshake_failed" : @"connection_failed",NO,failure(err));
            [self stop:@"transport"];
        } else if (state==nw_connection_state_ready && !self.session) {
            if (self.tls) {
                magiaStage(@"tls",@"tls_handshake_ok",YES,[NSString stringWithFormat:
                    @"conn=H%u dur_ms=%llu",self.tid,(unsigned long long)(magiaIOTime()-self.active)]);
                if (!magiaNegotiatedH2(self.wire,self.tid)) { [self stop:@"alpn"]; return; }
            }
            int rc=openSession(self);
            if (rc) {
                event(self,@"session_failed",NO,[NSString stringWithFormat:@"rc=%d",rc]);
                [self stop:@"open"];
                return;
            }
            [self flush];
            [self receive];
        }
    });
    [self watch];
    nw_connection_start(_wire);
}

- (void)reply:(int32_t)sid status:(NSInteger)status data:(NSData *)payload type:(NSString *)type {
    MagiaStream *r=_streams[@(sid)];
    if (_closed || !r || r.submitted || r.cancelled) return;
    r.submitted=YES;
    r.output=payload;
    char digits[4];
    snprintf(digits,sizeof(digits),"%03d",(int)status);
    const char *mime=type.UTF8String;
    nghttp2_nv headers[]={
        {(uint8_t *)":status",(uint8_t *)digits,7,3,NGHTTP2_NV_FLAG_NONE},
        {(uint8_t *)"content-type",(uint8_t *)mime,12,strlen(mime),NGHTTP2_NV_FLAG_NONE}
    };
    nghttp2_data_provider provider={0};
    provider.read_callback=responseBytes;
    int rc=nghttp2_submit_response(_session,sid,headers,2,payload.length ? &provider : NULL);
    event(self,@"response_submitted",rc==0,[NSString stringWithFormat:
        @"req=%@ status=%ld bytes=%lu rc=%d dur_ms=%llu",r.rid,(long)status,
        (unsigned long)payload.length,rc,(unsigned long long)(magiaIOTime()-r.started)]);
    if (rc && nghttp2_submit_rst_stream(_session,NGHTTP2_FLAG_NONE,sid,NGHTTP2_INTERNAL_ERROR)) {
        [self stop:@"reset_failed"];
        return;
    }
    [self flush];
}

- (void)api:(int32_t)sid json:(NSString *)json source:(NSString *)source {
    MagiaStream *r=_streams[@(sid)];
    if (_closed || !r || r.submitted || r.cancelled) return;
    NSData *input=[json dataUsingEncoding:NSUTF8StringEncoding];
    id obj=input.length ? [NSJSONSerialization JSONObjectWithData:input options:0 error:NULL] : nil;
    NSInteger status=200;
    if ([obj isKindOfClass:NSDictionary.class] && [obj[@"status"] isKindOfClass:NSNumber.class]) {
        status=[obj[@"status"] integerValue];
        obj=obj[@"body"];
    }
    BOOL dict=[obj isKindOfClass:NSDictionary.class];
    BOOL valid=status>=200 && status<=599 && (dict || [obj isKindOfClass:NSArray.class]);
    NSData *payload=valid ? [NSJSONSerialization dataWithJSONObject:obj options:0 error:NULL] : nil;
    BOOL success=dict && [obj[@"resultCode"] isEqual:@"success"];
    if ([[r.path componentsSeparatedByString:@"?"].firstObject isEqualToString:@"/magica/api/system/native/getDomainPath"]) {
        // A valid JSON envelope alone cannot prove CN domain configuration is complete.
        BOOL minimal=dict && [obj count]==1 && obj[@"resultCode"]!=nil;
        event(self,@"domain_response_shape",dict && !minimal,[NSString stringWithFormat:
            @"req=%@ result_only=%d schema_verified=0",r.rid,minimal]);
    }
    NSString *qid = @"-";
    if (dict && [obj[@"userQuestBattleResultList"] isKindOfClass:NSArray.class] &&
        [obj[@"userQuestBattleResultList"] count]) {
        NSDictionary *row = obj[@"userQuestBattleResultList"][0];
        NSDictionary *qb = row[@"questBattle"];
        qid = [NSString stringWithFormat:@"%@", qb[@"questBattleId"] ?: @"?"];
    }
    // quest/start 的请求体：记录实际点的是哪一关
    id inObj = input.length ? [NSJSONSerialization JSONObjectWithData:input options:0 error:NULL] : nil;
    NSString *inQid = [inObj isKindOfClass:NSDictionary.class] ? [NSString stringWithFormat:@"%@", inObj[@"questBattleId"] ?: @"-"] : @"-";
    event(self,@"api_response",payload && status<400,[NSString stringWithFormat:
        @"req=%@ source=%@ status=%ld path=%@ json_valid=%d fields=%lu result=%@ battle=%@ in_qid=%@",
        r.rid,source,(long)status,r.path,payload!=nil,dict ? (unsigned long)[obj count] : 0UL,
        success ? @"success" : (dict && obj[@"resultCode"] ? @"other" : @"absent"),qid,inQid]);
    if (!payload) {
        status=502;
        payload=[@"{\"resultCode\":\"error\",\"errorCode\":\"invalid_response\"}" dataUsingEncoding:NSUTF8StringEncoding];
    }
    [self reply:sid status:status data:payload type:@"application/json; charset=utf-8"];
}

- (void)route:(int32_t)sid {
    MagiaStream *r=_streams[@(sid)];
    if (_closed || !r || r.dispatched || r.cancelled) return;
    r.dispatched=YES;
    NSString *path=[r.path componentsSeparatedByString:@"?"].firstObject;
    NSString *body=[[NSString alloc] initWithData:r.input encoding:NSUTF8StringEncoding];
    r.input=nil;
    if (!r.method.length || ![path hasPrefix:@"/"] || !body) {
        [self reply:sid status:400 data:nil type:@"text/plain"];
        return;
    }
    BOOL api=[path hasPrefix:@"/magica/api/"];
    BOOL maintenance=magiaMaintenanceGET(r.method.UTF8String,r.path.UTF8String);
    NSString *early=magiaEarlyReply(path);
    NSString *detail=[NSString stringWithFormat:@"req=%@ method=%@ path=%@ query=%d early=%d host_ready=%d",
        r.rid,r.method,path,![path isEqualToString:r.path],(maintenance || early!=nil),magiaEngineIsReady()];
    event(self,@"received",YES,detail);
    if (maintenance) {
        NSData *payload=[NSData dataWithBytes:magiaMaintenanceJSON length:sizeof(magiaMaintenanceJSON)-1];
        event(self,@"maintenance_response",YES,[NSString stringWithFormat:
            @"req=%@ source=local http=200 game_status=0 bytes=%lu host_ready=%d",
            r.rid,(unsigned long)payload.length,magiaEngineIsReady()]);
        [self reply:sid status:200 data:payload type:@"application/json; charset=utf-8"];
        return;
    }
    if (api) {
        static dispatch_once_t first;
        dispatch_once(&first,^{ event(self,@"first_api",YES,detail); });
    }
    if (early) { [self api:sid json:early source:@"early"]; return; }
    NSString *sdk=magiaFakeSdkReply(r.path);
    if (sdk) {
        [self reply:sid status:200 data:[sdk dataUsingEncoding:NSUTF8StringEncoding]
                 type:@"application/json; charset=utf-8"];
        return;
    }
    if (api) {
        uint64_t queued=magiaIOTime();
        __weak MagiaH2Conn *weak=self;
        dispatch_queue_t q=_queue;
        event(self,@"engine_wait",YES,detail);
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW,30LL*NSEC_PER_SEC),q,^{
            MagiaH2Conn *c=weak;
            if (!c || c.closed || r.cancelled || r.submitted) return;
            event(c,@"engine_timeout",NO,r.rid);
            [c api:sid json:@"{\"status\":504,\"body\":{\"resultCode\":\"error\",\"errorCode\":\"engine_timeout\"}}" source:@"timeout"];
            r.cancelled=YES;
        });
        if (magiaQuestRequest(r.method,path,body,^BOOL{
            return !r.cancelled && magiaIOTime()-queued<30000;
        },^(NSString *json){
            dispatch_async(q,^{ [weak api:sid json:json source:@"quest"]; });
        })) return;
        [_engine enqueueMethod:r.method path:r.path body:body canStart:^BOOL{
            uint64_t wait=magiaIOTime()-queued;
            if (r.cancelled || wait>=30000) return NO;
            magiaStage(@"h2",@"engine_dispatch",magiaEngineIsReady(),[NSString stringWithFormat:
                @"req=%@ wait_ms=%llu",r.rid,(unsigned long long)wait]);
            return YES;
        } complete:^(NSString *json){
            dispatch_async(q,^{ [weak api:sid json:json source:@"engine"]; });
        }];
        return;
    }
    NSString *root=[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web/www"];
    NSString *rel=[path substringFromIndex:1];
    if ([rel isEqualToString:@"magica"] || [rel isEqualToString:@"magica/"])
        rel=@"magica/index.html";
    NSString *full=[root stringByAppendingPathComponent:rel].stringByStandardizingPath;
    if (![full hasPrefix:[root stringByAppendingString:@"/"]]) {
        [self reply:sid status:404 data:nil type:@"text/plain"];
        return;
    }
    NSData *data=[NSData dataWithContentsOfFile:full];
    if(!data){
        NSData *image=magiaSplitImage51(path,NULL);
        if(image){
            NSString *type=[path.pathExtension.lowercaseString isEqual:@"png"]?@"image/png":@"image/jpeg";
            [self reply:sid status:200 data:image type:type];
            return;
        }
    }
    if (!data && [rel hasSuffix:@".html"])
        data=[NSData dataWithContentsOfFile:[root stringByAppendingPathComponent:@"magica/index.html"]];
    NSDictionary *types=@{@"html":@"text/html; charset=utf-8",@"css":@"text/css",
                          @"js":@"application/javascript",@"json":@"application/json"};
    [self reply:sid status:data ? 200 : 404 data:data type:types[full.pathExtension] ?: @"application/octet-stream"];
}
@end

@interface MagiaH2Server : NSObject
@property(nonatomic,strong) nw_listener_t secure,plain;
@end
@implementation MagiaH2Server
+ (instancetype)shared {
    static MagiaH2Server *server;
    static dispatch_once_t once;
    dispatch_once(&once,^{ server=[MagiaH2Server new]; });
    return server;
}
- (nw_listener_t)listen:(uint16_t)port tls:(BOOL)tls engine:(MagiaEngine *)engine {
    nw_listener_t listener=magiaListener(port,tls);
    if (!listener) {
        magiaStage(@"service",@"listener",NO,[NSString stringWithFormat:@"port=%u config_failed=1",port]);
        return nil;
    }
    nw_listener_set_queue(listener,dispatch_queue_create("magia.listener",DISPATCH_QUEUE_SERIAL));
    nw_listener_set_state_changed_handler(listener,^(nw_listener_state_t state,nw_error_t err){
        if (state==nw_listener_state_ready || state==nw_listener_state_failed)
            magiaStage(@"service",@"listener",state==nw_listener_state_ready,[NSString stringWithFormat:
                @"port=%u tls=%d backend=network %@",port,tls,failure(err)]);
    });
    nw_listener_set_new_connection_handler(listener,^(nw_connection_t wire){
        static unsigned nextID;
        MagiaH2Conn *c=[MagiaH2Conn new];
        c.wire=wire;
        c.engine=engine;
        c.tls=tls;
        c.tid=__atomic_add_fetch(&nextID,1,__ATOMIC_RELAXED);
        [c start];
    });
    nw_listener_start(listener);
    return listener;
}
- (BOOL)startOnPort:(uint16_t)port engine:(MagiaEngine *)engine {
    self.secure=[self listen:port tls:YES engine:engine];
    self.plain=[self listen:port+1 tls:NO engine:engine];
    return self.secure!=nil;
}
@end
