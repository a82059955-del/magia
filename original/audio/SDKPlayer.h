#import "VoiceZip.h"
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
@property(nonatomic) float volume;
@property(nonatomic,copy) void (^answer)(id,NSString*);
@property(nonatomic) CriAtomPlayerHn player;
@property(nonatomic) NSUInteger token,ticks;
@property(nonatomic) BOOL started;
@end
@implementation MagiaVoice
- (instancetype)init {
 if((self=[super init])){
  self.io=dispatch_queue_create("magia.voice",DISPATCH_QUEUE_SERIAL);
  self.indexes=[NSMutableDictionary dictionary];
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
 else if(++_ticks>7200||(!self.started&&self.ticks>180))[self finish:@"timeout"];
}
- (void)play:(NSData*)data {
 // Only ordinary HCA playback. Reject protected or unrecognized files before playback.
 const U8 *b=data.bytes;NSUInteger n=data.length;
 if(n<12){[self finish:@"shortFile"];return;}
 if(memcmp(b,"HCA\0",4)){[self finish:@"unknownFormat"];return;}
 unsigned head=b[6]*256u+b[7];BOOL plain=NO,known=NO;
 if(head<8||head>n){[self finish:@"invalidHeader"];return;}
 if(head<=n)for(unsigned j=8;j+6<=head;j++){
  if(!memcmp(b+j,"ciph",4)){known=YES;plain=b[j+4]==0&&b[j+5]==0;break;}
 }
 if(!plain){[self finish:known?@"protectedAudio":@"unknownProfile"];return;}
 if(!criAtomEx_IsInitialized()){
  criAtomEx_SetUserAllocator(mgAlloc,mgFree,NULL);
  CriAtomExConfig_IOS cfg={0};criAtomEx_SetDefaultConfig_IOS(&cfg);
  criAtomEx_Initialize_IOS(&cfg,NULL,0);
 }
 if(!criAtomEx_IsInitialized()){[self finish:@"initError"];return;}
 CriAtomHcaPlayerConfig hc={0};criAtomPlayer_SetDefaultConfigForHcaPlayer(&hc);
 self.player=criAtomPlayer_CreateHcaPlayer(&hc,NULL,0);
 if(!self.player){[self finish:@"playerError"];return;}
 self.audio=data;self.ticks=0;self.started=NO;
 criAtomPlayer_SetData(self.player,(void*)data.bytes,(CriSint32)n);
 criAtomPlayer_SetVolume(self.player,self.volume);
 criAtomPlayer_Start(self.player);
 self.timer=[NSTimer scheduledTimerWithTimeInterval:1.0/60 target:self selector:@selector(tick:) userInfo:nil repeats:YES];
}
- (void)userContentController:(WKUserContentController*)ctl didReceiveScriptMessage:(WKScriptMessage*)m replyHandler:(void (^)(id,NSString*))reply {
 NSURL *src=m.frameInfo.request.URL;
 if(!m.frameInfo.isMainFrame||!self.packs.port||![src.scheme isEqual:@"http"]||![src.host isEqual:@"127.0.0.1"]||src.port.integerValue!=self.packs.port||
    ![@[@"/magica/index.html",@"/magica/collection.html"] containsObject:src.path]||![m.body isKindOfClass:NSDictionary.class]){reply(nil,@"无效来源");return;}
 NSDictionary *args=m.body;
 [self finish:@"stopped"];
 if([args[@"op"] isEqual:@"stop"]){reply(@"stopped",nil);return;}
 NSString *cue=args[@"cue"];
 if(![args[@"op"] isEqual:@"play"]||![cue isKindOfClass:NSString.class]||cue.length>128||![cue hasPrefix:@"vo_"]||
    [cue rangeOfCharacterFromSet:[[NSCharacterSet characterSetWithCharactersInString:@"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-"] invertedSet]].location!=NSNotFound){reply(nil,@"无效语音编号");return;}
 NSNumber *volume=args[@"volume"];
 self.volume=[volume isKindOfClass:NSNumber.class]?MAX(0.f,MIN(1.f,volume.floatValue)):1.f;
 self.answer=reply;NSUInteger token=self.token;
 NSArray *order=[args[@"pack"] isEqual:@"13"]?@[@"13",@"12"]:@[@"12",@"13"];
 dispatch_async(self.io,^{
  NSData *result=nil;NSString *reason=@"notInstalled";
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
   if(result)[self play:result];else [self finish:reason];
  });
 });
}
@end
