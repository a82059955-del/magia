#import "VoiceZip.h"
#import "HcaDecrypt.h"
#import "PlainVoice.h"
#include <cri_adx2le.h>
static void *CRIAPI mgAlloc(void *u,CriUint32 n){return malloc(n);}
static void CRIAPI mgFree(void *u,void *p){free(p);}
static void mgInsert(void *ctx,const char *name,VEntry entry){
 NSMutableDictionary *map=(__bridge NSMutableDictionary*)ctx;
 NSString *k=[NSString stringWithUTF8String:name];
 if(k)map[k]=[NSValue valueWithBytes:&entry objCType:@encode(VEntry)];
}
@interface MagiaVoice : NSObject <WKScriptMessageHandlerWithReply>
@property(nonatomic,strong) MagiaPacks *packs;
@property(nonatomic,strong) NSMutableDictionary *indexes;
@property(nonatomic,strong) dispatch_queue_t io;
@property(nonatomic,strong) NSTimer *timer;
@property(nonatomic,strong) NSData *audio;
@property(nonatomic,strong) NSData *acf;
@property(nonatomic,copy) void (^answer)(id,NSString*);
@property(nonatomic) CriAtomPlayerHn player;
@property(nonatomic) NSUInteger token,ticks;
@property(nonatomic) BOOL started,loopBgm;
@property(nonatomic) float volume;
@end
@implementation MagiaVoice
- (instancetype)init {
 if((self=[super init])){
  self.io=dispatch_queue_create("magia.voice",DISPATCH_QUEUE_SERIAL);
  self.indexes=[NSMutableDictionary dictionary];
  self.volume=1.0f;
  [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(background:) name:UIApplicationWillResignActiveNotification object:nil];
 }
 return self;
}
- (void)finish:(NSString*)status {
 self.token++;
 [self.timer invalidate];self.timer=nil;
 if(self.player){criAtomPlayer_Stop(self.player);criAtomPlayer_Destroy(self.player);self.player=NULL;}
 self.audio=nil;
 if(self.answer){void (^reply)(id,NSString*)=self.answer;self.answer=nil;reply(status,nil);}
}
- (void)background:(NSNotification*)n {[self finish:@"stopped"];}
- (void)tick:(NSTimer*)timer {
 criAtomEx_ExecuteMain();
 CriAtomPlayerStatus status=criAtomPlayer_GetStatus(self.player);
 CriSint64 count=0;CriSint32 hz=0;
 if(criAtomPlayer_GetNumPlayedSamples(self.player,&count,&hz)&&count>0)self.started=YES;
 if(status==CRIATOMPLAYER_STATUS_PLAYEND)[self finish:self.started?@"ended":@"noSamples"];
 else if(status==CRIATOMPLAYER_STATUS_ERROR)[self finish:@"decoderError"];
 // 与安卓离线版一致：BGM 带 HCA 循环点，由 CRI 原生无限循环（PLAYEND 不会触发），
 // 只保留「始终没出样本」超时；语音无循环点，PLAYEND 即结束，7200 帧仍作兜底。
 else if((!self.started&&self.ticks>180)||(!self.loopBgm&&_ticks>7200))[self finish:@"timeout"];
}
- (void)play:(NSMutableData*)data {
 int r=hca_decrypt(data.mutableBytes,(unsigned)data.length,MAGIA_HCA_KEY);
 if(r<0){[self finish:(r==-1?@"unknownFormat":(r==-3||r==-4?@"unknownProfile":@"invalidHeader"))];return;}
 VoiceInfo info;
 if(!plainVoice(data.bytes,data.length,&info)){[self finish:@"unsupported"];return;}
 if(!criAtomEx_IsInitialized()){
  criAtomEx_SetUserAllocator(mgAlloc,mgFree,NULL);
  CriAtomExConfig_IOS cfg={0};criAtomEx_SetDefaultConfig_IOS(&cfg);
  criAtomEx_Initialize_IOS(&cfg,NULL,0);
 }
 if(!criAtomEx_IsInitialized()){[self finish:@"initError"];return;}
 // 注册 magireco.acf（国服与安卓离线版同款）：HCA-MX mixer 与 DSP/Bus 配置。
 // 缺它时 44.1kHz 单声道语音与 BGM 经默认 mixer 输出会成杂音。
 if(!self.acf){
  NSString *acfPath=[NSBundle.mainBundle pathForResource:@"magireco" ofType:@"acf"];
  NSData *raw=acfPath?[NSData dataWithContentsOfFile:acfPath]:nil;
  NSMutableData *acfData=raw?[raw mutableCopy]:nil;
  if(acfData.length&&criAtomEx_RegisterAcfData(acfData.mutableBytes,(CriSint32)acfData.length,NULL,0))self.acf=acfData;
 }
 // 游戏语音/BGM 是 HCA v2.0（CRIATOM_FORMAT_HCA_MX），必须用 HCA-MX 播放器
 // 走 HCA-MX mixer（与安卓离线版/国服一致，ACF 的 Hcamx 配置作用于该 mixer）；
 // 旧 HCA 播放器解码 v1 格式，对 v2 数据会解出杂音。
 // HCA-MX 播放器要求 max_sampling_rate 与数据完全一致（语音 44100 单声道、
 // BGM 44100 立体声），默认 48000 会导致解码失败，按 HCA 头实际值配置。
 CriAtomHcaMxPlayerConfig hc={0};criAtomPlayer_SetDefaultConfigForHcaMxPlayer(&hc);
 hc.max_channels=(CriSint32)info.channels;
 hc.max_sampling_rate=(CriSint32)info.rate;
 self.player=criAtomPlayer_CreateHcaMxPlayer(&hc,NULL,0);
 if(!self.player){[self finish:@"playerError"];return;}
 criAtomPlayer_SetHcaMxMixerId(self.player,0);
 self.audio=data;self.ticks=0;self.started=NO;
 // 循环与安卓离线版一致：BGM 按 HCA 头部循环点无限循环（CRI 默认即如此，这里显式声明）；
 // 语音无循环点，单次播放结束即回执。
 criAtomPlayer_LimitLoopCount(self.player,self.loopBgm?CRIATOMPLAYER_NO_LOOP_LIMITATION:CRIATOMPLAYER_IGNORE_LOOP);
 criAtomPlayer_SetVolume(self.player,self.volume);
 criAtomPlayer_SetData(self.player,(void*)data.bytes,(CriSint32)data.length);
 criAtomPlayer_Start(self.player);
 self.timer=[NSTimer scheduledTimerWithTimeInterval:1.0/60 target:self selector:@selector(tick:) userInfo:nil repeats:YES];
}
- (void)userContentController:(WKUserContentController*)ctl didReceiveScriptMessage:(WKScriptMessage*)m replyHandler:(void (^)(id,NSString*))reply {
 NSURL *src=m.frameInfo.request.URL;
 if(!m.frameInfo.isMainFrame||!self.packs.port||![src.scheme isEqual:@"http"]||![src.host isEqual:@"127.0.0.1"]||src.port.integerValue!=self.packs.port||
    ![@[@"/magica/index.html",@"/magica/collection.html"] containsObject:src.path]||![m.body isKindOfClass:NSDictionary.class]){reply(nil,@"无效来源");return;}
 NSDictionary *args=m.body;
 // 音量即时调节：不打断正在播放的语音/BGM（与安卓/国服一致的实时生效行为）
 if([args[@"op"] isEqual:@"volume"]){
  NSNumber *v=args[@"value"];
  if(![v isKindOfClass:NSNumber.class]){reply(nil,@"无效音量");return;}
  float level=v.floatValue;if(level<0)level=0;else if(level>1)level=1;
  self.volume=level;
  if(self.player)criAtomPlayer_SetVolume(self.player,self.volume);
  reply(@"ok",nil);return;
 }
 [self finish:@"stopped"];
 if([args[@"op"] isEqual:@"stop"]){reply(@"stopped",nil);return;}
 // BGM：声音包 12 的 sound_native/bgm/<file>_hca.hca，按 HCA 循环点原生无限循环，stop 才回执
 if([args[@"op"] isEqual:@"bgm"]){
  NSString *file=args[@"file"];
  if(![file isKindOfClass:NSString.class]||file.length>96||![file hasPrefix:@"bgm"]||
     [file rangeOfCharacterFromSet:[[NSCharacterSet characterSetWithCharactersInString:@"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_"] invertedSet]].location!=NSNotFound){reply(nil,@"无效音乐编号");return;}
  NSNumber *vol=args[@"volume"];
  if([vol isKindOfClass:NSNumber.class]){float level=vol.floatValue;if(level<0)level=0;else if(level>1)level=1;self.volume=level;}
  self.answer=reply;self.loopBgm=YES;NSUInteger token=self.token;
  dispatch_async(self.io,^{
   NSMutableData *result=nil;NSString *reason=@"notInstalled";
   NSArray *spec=self.packs.spec[@"12"];
   if(spec){
    NSURL *path=[self.packs.dir URLByAppendingPathComponent:spec[0]];
    FILE *f=fopen(path.fileSystemRepresentation,"rb");
    if(f){
     if(!fseek(f,0,SEEK_END)&&ftell(f)==[spec[1] longValue]){
      NSMutableDictionary *map=self.indexes[@"12"];
      if(!map){
       map=[NSMutableDictionary dictionary];
       if(vindex(f,mgInsert,(__bridge void*)map))self.indexes[@"12"]=map;else reason=@"invalidPack";
      }
      if(map){
       NSValue *v=map[file];
       if(!v)reason=@"notFound";
       else{
        VEntry entry;[v getValue:&entry size:sizeof(entry)];
        NSMutableData *data=[NSMutableData dataWithLength:entry.length];
        if(vread(f,entry,data.mutableBytes))result=data;else reason=@"invalidPack";
       }
      }
     }else reason=@"invalidPack";
     fclose(f);
    }
   }
   dispatch_async(dispatch_get_main_queue(),^{
    if(token!=self.token)return;
    if(result)[self play:result];else [self finish:reason];
   });
  });
  return;
 }
 NSString *cue=args[@"cue"];
 if(![args[@"op"] isEqual:@"play"]||![cue isKindOfClass:NSString.class]||cue.length>128||![cue hasPrefix:@"vo_"]||
    [cue rangeOfCharacterFromSet:[[NSCharacterSet characterSetWithCharactersInString:@"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-"] invertedSet]].location!=NSNotFound){reply(nil,@"无效语音编号");return;}
 NSNumber *vol=args[@"volume"];
 if([vol isKindOfClass:NSNumber.class]){float level=vol.floatValue;if(level<0)level=0;else if(level>1)level=1;self.volume=level;}
 self.answer=reply;NSUInteger token=self.token;
 NSArray *order=[args[@"pack"] isEqual:@"13"]?@[@"13",@"12"]:@[@"12",@"13"];
 dispatch_async(self.io,^{
  NSMutableData *result=nil;NSString *reason=@"notInstalled";
  for(NSString *key in order){
   NSArray *spec=self.packs.spec[key];
   NSURL *path=[self.packs.dir URLByAppendingPathComponent:spec[0]];
   FILE *f=fopen(path.fileSystemRepresentation,"rb");if(!f)continue;
   if(fseek(f,0,SEEK_END)||ftell(f)!=[spec[1] longValue]){reason=@"invalidPack";fclose(f);continue;}
   NSMutableDictionary *map=self.indexes[key];
   if(!map){
    map=[NSMutableDictionary dictionary];
    if(!vindex(f,mgInsert,(__bridge void*)map)){reason=@"invalidPack";fclose(f);continue;}
    self.indexes[key]=map;
   }
   NSValue *v=map[cue];
   if(!v){fclose(f);if([reason isEqual:@"notInstalled"])reason=@"notFound";continue;}
   VEntry entry;[v getValue:&entry size:sizeof(entry)];
   NSMutableData *data=[NSMutableData dataWithLength:entry.length];
   if(vread(f,entry,data.mutableBytes))result=data;else reason=@"invalidPack";
   fclose(f);break;
  }
  dispatch_async(dispatch_get_main_queue(),^{
   if(token!=self.token)return;
   if(result){self.loopBgm=NO;[self play:result];}else [self finish:reason];
  });
 });
}
@end
