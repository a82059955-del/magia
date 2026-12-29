// MagiaEngine：JavaScriptCore 宿主——加载 engine.js（web46 离线引擎）并暴露 dispatch。
// 同时编译进 macOS 测试壳与 iOS dylib。存储桥接到传入的 storage 块。
#import <Foundation/Foundation.h>
#import <JavaScriptCore/JavaScriptCore.h>

@interface MagiaEngine : NSObject
// storage: ^NSString*(NSString *op, NSString *slot, NSString *value)  读返回内容，写返回 nil
- (instancetype)initWithEnginePath:(NSString *)enginePath
                          masterPath:(NSString *)masterPath
                             storage:(NSString *(^)(NSString *op, NSString *slot, NSString *value))storage
                             onEvent:(void (^)(NSString *kind))onEvent;
// 异步准备：执行引擎、创建 profile 会话。完成时回调（NSDictionary *api 描述或 nil）。
- (void)prepare:(void (^)(BOOL ok, NSString *detail))done;
// 同步 dispatch（在 prepare 完成后调用）：返回 JSON 字符串响应。
- (NSString *)dispatch:(NSString *)method path:(NSString *)path body:(NSString *)body;
@end

@implementation MagiaEngine {
    JSContext *_ctx;
    JSValue *_api;
    JSValue *_session;
    NSString *(^_storage)(NSString *, NSString *, NSString *);
    void (^_onEvent)(NSString *);
    NSString *_enginePath;
    NSString *_masterPath;
    dispatch_queue_t _engineQueue;
}

- (instancetype)initWithEnginePath:(NSString *)enginePath
                        masterPath:(NSString *)masterPath
                           storage:(NSString *(^)(NSString *, NSString *, NSString *))storage
                           onEvent:(void (^)(NSString *))onEvent {
    if ((self = [super init])) {
        _enginePath = enginePath;
        _masterPath = masterPath;
        _storage = [storage copy];
        _onEvent = [onEvent copy];
        _engineQueue = dispatch_queue_create("magia.engine", DISPATCH_QUEUE_SERIAL);
    }
    return self;
}

// Called only from _engineQueue. The synchronous web bridge and native
// HTTP/2 requests share ordering with the initial prepare block.
- (NSString *)executeMethod:(NSString *)method path:(NSString *)path body:(NSString *)body {
    if (!_session) return @"{\"status\":503,\"body\":{\"resultCode\":\"error\",\"errorCode\":\"engine_not_ready\"}}";
    JSValue *res=[_session[@"dispatch"] callWithArguments:@[method ?: @"",path ?: @"",body ?: @""]];
    NSDictionary *obj=[res toDictionary];
    if ([obj isKindOfClass:NSDictionary.class] && [NSJSONSerialization isValidJSONObject:obj]) {
        NSData *data=[NSJSONSerialization dataWithJSONObject:obj options:0 error:NULL];
        if (data) return [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
    }
    return @"{\"status\":500,\"body\":{\"resultCode\":\"error\",\"errorCode\":\"dispatch_failed\"}}";
}

- (NSString *)dispatch:(NSString *)method path:(NSString *)path body:(NSString *)body {
    __block NSString *result;
    dispatch_sync(_engineQueue, ^{ result=[self executeMethod:method path:path body:body]; });
    return result;
}

- (void)enqueueMethod:(NSString *)method path:(NSString *)path body:(NSString *)body
             canStart:(BOOL (^)(void))canStart complete:(void (^)(NSString *))complete {
    dispatch_async(_engineQueue, ^{
        if (canStart()) complete([self executeMethod:method path:path body:body]);
    });
}

- (void)prepare:(void (^)(BOOL, NSString *))done {
    dispatch_async(_engineQueue, ^{ [self prepareOnEngineThread:done]; });
}

- (void)prepareOnEngineThread:(void (^)(BOOL, NSString *))done {
    NSString *engineSrc = [NSString stringWithContentsOfFile:_enginePath
                                                    encoding:NSUTF8StringEncoding error:nil];
    NSData *master = [NSData dataWithContentsOfFile:_masterPath];
    if (!engineSrc || !master) {
        done(NO, @"engine.js 或 master.bin 缺失");
        return;
    }
    _ctx = [[JSContext alloc] init];
    _ctx.exceptionHandler = ^(JSContext *c, JSValue *e) {
        NSLog(@"[MagiaEngine] JS 异常: %@", [e toString]);
    };
    // 全局桥：window.webkit.messageHandlers.magiaSaves（异步存储）
    dispatch_queue_t engineQueue = _engineQueue;
    __typeof__(_storage) storage = _storage;
    __typeof__(_onEvent) onEvent = _onEvent;
    JSValue *win = [JSValue valueWithNewObjectInContext:_ctx];
    JSValue *handlers = [JSValue valueWithNewObjectInContext:_ctx];
    JSValue *saves = [JSValue valueWithNewObjectInContext:_ctx];
    saves[@"postMessage"] = ^(NSDictionary *msg) {
        NSString *op = [msg[@"op"] description];
        NSString *slot = [msg[@"slot"] description];
        NSString *value = [msg[@"value"] description];
        NSString *r = storage(op, slot, value);
        return r ?: @"";
    };
    handlers[@"magiaSaves"] = saves;
    win[@"webkit"] = @{@"messageHandlers": handlers};
    win[@"mg97"] = @{@"saved": ^(void) { if (onEvent) onEvent(@"saved"); },
                     @"failed": ^(void) { if (onEvent) onEvent(@"failed"); },
                     @"response": ^(void) { if (onEvent) onEvent(@"response"); }};
    _ctx[@"window"] = win;
    _ctx[@"document"] = @{@"getElementById": ^(NSString *s) { return (id)nil; },
                          @"createElement": ^(NSString *s) { return @{@"style": @{}, @"remove": ^(void) {}}; }};
    _ctx[@"console"] = @{@"log": ^(NSString *s) { NSLog(@"[MagiaEngine] %@", s); }};
    // JSC 无 Web API：补 setTimeout/setInterval（引擎内部 4+1 处使用）
    _ctx[@"setTimeout"] = ^(JSValue *fn, NSNumber *ms) {
        double d = ms ? [ms doubleValue] : 0;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(d * NSEC_PER_MSEC)),
                       engineQueue, ^{ [fn callWithArguments:@[]]; });
        return @0;
    };
    _ctx[@"setInterval"] = ^(JSValue *fn, NSNumber *ms) {
        double d = ms ? [ms doubleValue] : 1000;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(d * NSEC_PER_MSEC)),
                       engineQueue, ^{ [fn callWithArguments:@[]]; });
        return @1;
    };
    // JSC 无 Web API：补 crypto（档案 id 生成用到）
    [_ctx evaluateScript:@"var crypto={getRandomValues:function(a){for(var i=0;i<a.length;i++)a[i]=(Math.random()*256)|0;return a;},"
     "randomUUID:function(){var h='0123456789abcdef',s='';for(var i=0;i<36;i++){if(i===8||i===13||i===18||i===23)s+='-';else s+=h[(Math.random()*16)|0];}return s;}};"];
    // JSC 无 Web API：补 TextDecoder（catalog 解码用到）
    [_ctx evaluateScript:@"var TextDecoder=function(){};TextDecoder.prototype.decode=function(u8){"
     "var s='',CH=0x8000;for(var i=0;i<u8.length;i+=CH){s+=String.fromCharCode.apply(null,u8.subarray(i,i+CH));}return s;};"];
    // master.bin：base64 → Uint8Array（JSC 无 atob，内置解码器）
    NSString *b64 = [master base64EncodedStringWithOptions:0];
    NSString *makeU8 = @"(function(s){const T='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';"
                       "const pad=s.endsWith('==')?2:(s.endsWith('=')?1:0);"
                       "const out=new Uint8Array((s.length/4)*3-pad);let oi=0;"
                       "for(let i=0;i<s.length;i+=4){"
                       "const a=T.indexOf(s[i]),b=T.indexOf(s[i+1]);"
                       "const c=s[i+2]==='='?-1:T.indexOf(s[i+2]),d=s[i+3]==='='?-1:T.indexOf(s[i+3]);"
                       "out[oi++]=(a<<2)|(b>>4);"
                       "if(c>=0)out[oi++]=((b&15)<<4)|(c>>2);"
                       "if(d>=0)out[oi++]=(c<<6)|d;"
                       "}return out;})";
    JSValue *masterJS = [[_ctx evaluateScript:makeU8] callWithArguments:@[b64]];
    _ctx[@"mg97"] = @{@"saved": ^(void) { if (onEvent) onEvent(@"saved"); },
                      @"failed": ^(void) { if (onEvent) onEvent(@"failed"); },
                      @"response": ^(void) { if (onEvent) onEvent(@"response"); }};
    // 存储函数（profileStore 的 io 契约：async (op,slot,value)）
    _ctx[@"__magiaStorage"] = ^(NSString *op, NSString *slot, NSString *value) {
        NSString *r = storage(op, slot, value ?: @"");
        return r ?: @"";
    };
    // 提取工厂闭包里的 API：与仓库 Node 测试逐字同款（字符串含结尾的 }})(）
    NSRange cut = [engineSrc rangeOfString:@"async function run(){"];
    NSString *prefix = cut.location == NSNotFound ? engineSrc : [engineSrc substringToIndex:cut.location];
    NSString *body = [NSString stringWithFormat:
        @"return %@return {profileStore,setupGame,S:require(\"./session\"),P:require(\"./profiles\"),decode}})()",
        prefix];
    JSValue *Fn = _ctx[@"Function"];
    JSValue *fn = [Fn constructWithArguments:@[body]];
    JSValue *api = [fn callWithArguments:@[]];
    if (![api isObject]) {
        done(NO, @"engine 提取失败");
        return;
    }
    _api = api;
    // 异步启动：catalog 解码 → 档案（无档自动建新号）→ setupGame
    NSString *boot = @"(async function(api,master){"
        "const cat=api.decode(master.buffer.slice(master.byteOffset,master.byteOffset+master.byteLength));"
        "const store=await api.profileStore(api.P,cat,globalThis.__magiaStorage);"
        "let active=null;try{active=store.active();}catch(e){}"
        "if(!active){try{active=await store.add('新号','new');}catch(e){try{const pl=store.list();if(pl&&pl.length){store.select(pl[0].id||pl[0].name||pl[0]);active=store.active();}}catch(e2){}}}"
        "const session=await api.setupGame(api.P,api.S,cat);"
        "globalThis.__magiaSession=session;globalThis.__magiaProfileStore=store;globalThis.__magiaCatalog=cat;"
        "return 'ready';"
        "})(globalThis.__magiaApi,globalThis.__magiaMaster).catch(e=>{globalThis.__magiaError=String((e&&e.message)||e)+' || '+(e&&e.stack)})";
    _ctx[@"__magiaApi"] = _api;
    _ctx[@"__magiaMaster"] = masterJS;
    JSValue *bootFn = [_ctx evaluateScript:boot];
    [bootFn callWithArguments:@[_api, masterJS]];
    // 泵 runloop 直到 __magiaSession 就绪或出错（最久 90 秒：首次建档要生成整份档案）
    __block BOOL ready = NO;
    NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:90.0];
    while (!ready && [deadline timeIntervalSinceNow] > 0) {
        [[NSRunLoop currentRunLoop] runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.02]];
        ready = ![_ctx[@"__magiaSession"] isUndefined] && ![_ctx[@"__magiaSession"] isNull];
        if (![_ctx[@"__magiaError"] isUndefined] && ![_ctx[@"__magiaError"] isNull]) break;
    }
    if (!ready) {
        NSString *err = [[_ctx[@"__magiaError"] toString] stringByTrimmingCharactersInSet:
                         [NSCharacterSet whitespaceAndNewlineCharacterSet]];
        done(NO, err.length ? [@"引擎启动失败: " stringByAppendingString:err] : @"引擎启动超时");
        return;
    }
    _session = _ctx[@"__magiaSession"];
    done(YES, @"engine ready");
}

@end
