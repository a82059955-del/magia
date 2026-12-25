#import "VoiceZip.h"
#import "HcaDecrypt.h"
#import "AACWriter.h"
static void addVoice(void *ctx,const char *name,VEntry e){
 NSString *key=[NSString stringWithUTF8String:name];
 // 语音 vo_* 与音乐 bgm*（同为 _hca.hca；BGM 供主页/剧情配乐走同一条 AAC 通路）
 if(!([key hasPrefix:@"vo_"]||[key hasPrefix:@"bgm"])||key.length>128||
    [key rangeOfCharacterFromSet:[[NSCharacterSet characterSetWithCharactersInString:@"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-"] invertedSet]].location!=NSNotFound)return;
 NSMutableDictionary *map=(__bridge NSMutableDictionary*)ctx;
 map[key]=[NSValue valueWithBytes:&e objCType:@encode(VEntry)];
}
@interface MagiaVoice:NSObject<WKScriptMessageHandlerWithReply,AVAudioPlayerDelegate>
@property(nonatomic,strong) MagiaPacks *packs;
@property(nonatomic,strong) dispatch_queue_t io;
@property(nonatomic,strong) NSMutableDictionary *maps,*jobs,*states;
@property(nonatomic,strong) AVAudioPlayer *player;
@property(nonatomic,strong) AVAudioPlayer *bgm;
@property(nonatomic,copy) void (^answer)(id,NSString*);
@property(nonatomic,copy) void (^bgmAnswer)(id,NSString*);
@property(nonatomic) NSUInteger token;
@property(atomic) BOOL asleep;
@end
@implementation MagiaVoice
- (NSURL*)source:(NSString*)k {return [self.packs.dir URLByAppendingPathComponent:self.packs.spec[k][0]];}
- (NSURL*)folder:(NSString*)k {return [self.packs.dir URLByAppendingPathComponent:[@"AAC1-" stringByAppendingString:k]];}
- (NSString*)pref:(NSString*)k {return [@"AACPause-" stringByAppendingString:k];}
- (NSDictionary*)index:(NSString*)k {
 if(self.maps[k])return self.maps[k];
 FILE *f=fopen([self source:k].fileSystemRepresentation,"rb");
 if(!f)return nil;
 NSMutableDictionary *map=[NSMutableDictionary dictionary];
 BOOL ok=!fseek(f,0,SEEK_END)&&ftell(f)==[self.packs.spec[k][1] longValue]&&vindex(f,addVoice,(__bridge void*)map);
 fclose(f);
 if(!ok||!map.count)return nil;
 self.maps[k]=map;return map;
}
- (NSURL*)clip:(NSString*)cue key:(NSString*)k {
 return [[self folder:k] URLByAppendingPathComponent:[cue stringByAppendingString:@".m4a"]];
}
// All file access and all job state are serialized on io.
- (NSString*)convert:(NSString*)cue key:(NSString*)k {
 NSFileManager *fm=NSFileManager.defaultManager;
 NSURL *url=[self clip:cue key:k],*dir=[self folder:k];
 if([fm fileExistsAtPath:url.path])return @"ready";
 NSValue *item=[self index:k][cue];if(!item)return @"notFound";
 VEntry e;[item getValue:&e size:sizeof(e)];
 FILE *f=fopen([self source:k].fileSystemRepresentation,"rb");if(!f)return @"notInstalled";
 NSMutableData *data=[NSMutableData dataWithLength:e.length];
 BOOL read=vread(f,e,data.mutableBytes);fclose(f);if(!read)return @"invalidPack";
 int dr=hca_decrypt(data.mutableBytes,(unsigned)data.length,MAGIA_HCA_KEY);
 if(dr<0)return @"unsupported";
 VoiceInfo v;
 if(!plainVoice(data.bytes,data.length,&v))return @"unsupported";
 NSNumber *free=nil;
 [self.packs.dir getResourceValue:&free forKey:NSURLVolumeAvailableCapacityForImportantUsageKey error:NULL];
 if(free&&free.longLongValue<256LL*1024*1024)return @"space";
 if(![fm createDirectoryAtURL:dir withIntermediateDirectories:YES attributes:nil error:NULL])return @"space";
 NSURL *tmp=[dir URLByAppendingPathComponent:@".working.m4a"];
 [fm removeItemAtURL:tmp error:NULL];
 BOOL wrote=writeVoice(data,v,tmp);
 AVAudioFile *check=wrote?[[AVAudioFile alloc] initForReading:tmp error:NULL]:nil;
 if(check.length>0&&check.fileFormat.streamDescription->mFormatID==kAudioFormatMPEG4AAC){
  if([fm moveItemAtURL:tmp toURL:url error:NULL])return @"ready";
  [fm removeItemAtURL:tmp error:NULL];return @"space";
 }
 [fm removeItemAtURL:tmp error:NULL];return @"decoderError";
}
- (void)publish:(NSString*)k phase:(NSString*)phase {
 NSDictionary *job=self.jobs[k];
 NSDictionary *s=@{@"phase":phase,@"total":@([job[@"list"] count]),@"done":job[@"done"]?:@0,@"skip":job[@"skip"]?:@0};
 @synchronized(self.states){self.states[k]=s;}
}
- (void)saveProgress:(NSString*)k {
 NSDictionary *job=self.jobs[k];
 if(!job)return;
 NSDictionary *mark=@{@"done":job[@"done"],@"skip":job[@"skip"],@"total":@([job[@"list"] count]),@"hash":self.packs.spec[k][2]};
 [mark writeToURL:[[self folder:k] URLByAppendingPathComponent:@"progress.plist"] atomically:YES];
}
- (void)step:(NSString*)k {
 NSMutableDictionary *j=self.jobs[k];if(!j)return;
 if(self.asleep||[NSUserDefaults.standardUserDefaults boolForKey:[self pref:k]]){
  [self saveProgress:k];[self publish:k phase:@"paused"];return;
 }
 NSArray *list=j[@"list"];
 NSUInteger i=[j[@"done"] unsignedIntegerValue],skip=[j[@"skip"] unsignedIntegerValue];
 if(i>=list.count){[self publish:k phase:@"done"];return;}
 NSString *result=[self convert:list[i] key:k];
 if([result isEqual:@"space"]){[self saveProgress:k];[self publish:k phase:@"space"];return;}
 if([result isEqual:@"invalidPack"]||[result isEqual:@"notInstalled"]){[self publish:k phase:@"error"];return;}
 if(![result isEqual:@"ready"])skip++;
 j[@"done"]=@(i+1);j[@"skip"]=@(skip);
 if((i+1)%64==0||i+1==list.count)[self saveProgress:k];
 [self publish:k phase:@"running"];
 dispatch_async(self.io,^{@autoreleasepool{if(self.jobs[k]==j)[self step:k];}});
}
- (void)control:(NSString*)op key:(NSString*)k {
 if(![k isEqual:@"12"]&&![k isEqual:@"13"])return;
 dispatch_async(self.io,^{
  NSUserDefaults *prefs=NSUserDefaults.standardUserDefaults;
  NSFileManager *fm=NSFileManager.defaultManager;
  if([op isEqual:@"remove"]){
   [self.jobs removeObjectForKey:k];[self.maps removeObjectForKey:k];
   [prefs removeObjectForKey:[self pref:k]];
   [fm removeItemAtURL:[self folder:k] error:NULL];
   @synchronized(self.states){[self.states removeObjectForKey:k];}
   return;
  }
  if(![fm fileExistsAtPath:[self source:k].path])return;
  if([op isEqual:@"aacPause"]||[op isEqual:@"aacResume"])
   [prefs setBool:[op isEqual:@"aacPause"] forKey:[self pref:k]];
  if([op isEqual:@"aacPause"]||self.asleep||[prefs boolForKey:[self pref:k]]){
   [self saveProgress:k];[self publish:k phase:@"paused"];[self.jobs removeObjectForKey:k];return;
  }
  @synchronized(self.states){if([self.states[k][@"phase"] isEqual:@"running"]&&self.jobs[k])return;}
  [self publish:k phase:@"index"];
  // 批量转换只做语音；BGM 按需在 bgm op 里单条转换（安卓安装浮层同样只预转两条）
  NSArray *list=[[[self index:k] allKeys] filteredArrayUsingPredicate:[NSPredicate predicateWithBlock:^BOOL(id obj,NSDictionary *b){return [obj hasPrefix:@"vo_"];}]];
  list=[list sortedArrayUsingSelector:@selector(compare:)];
  if(!list.count){[self publish:k phase:@"error"];return;}
  NSURL *dir=[self folder:k];
  [fm createDirectoryAtURL:dir withIntermediateDirectories:YES attributes:nil error:NULL];
  NSDictionary *m=[NSDictionary dictionaryWithContentsOfURL:[dir URLByAppendingPathComponent:@"progress.plist"]];
  if(![m[@"hash"] isEqual:self.packs.spec[k][2]]||[m[@"total"] unsignedIntegerValue]!=list.count||
    [m[@"done"] unsignedIntegerValue]>list.count||[m[@"skip"] unsignedIntegerValue]>[m[@"done"] unsignedIntegerValue])m=nil;
  self.jobs[k]=[@{@"list":list,@"done":m[@"done"]?:@0,@"skip":m[@"skip"]?:@0} mutableCopy];
  [self step:k];
 });
}
- (void)start {
 self.io=dispatch_queue_create("magia.aac",dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL,QOS_CLASS_UTILITY,0));
 self.states=[NSMutableDictionary dictionary];self.maps=[NSMutableDictionary dictionary];self.jobs=[NSMutableDictionary dictionary];
 __weak MagiaVoice *weak=self;
 self.packs.audioControl=^(NSString *op,NSString *k){[weak control:op key:k];};
 self.packs.audioStatus=^NSDictionary*(NSString *k){
  MagiaVoice *v=weak;@synchronized(v.states){return v.states[k]?:@{};}
 };
 [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(sleep:) name:UIApplicationWillResignActiveNotification object:nil];
 [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(wake:) name:UIApplicationDidBecomeActiveNotification object:nil];
 [self wake:nil];
}
- (void)sleep:(NSNotification*)n {self.asleep=YES;[self finish:@"stopped"];}
- (void)wake:(NSNotification*)n {self.asleep=NO;for(NSString *k in @[@"12",@"13"])[self control:@"scan" key:k];}
- (void)finish:(NSString*)s {
 self.token++;self.player.delegate=nil;[self.player stop];self.player=nil;
 if(self.answer){void (^reply)(id,NSString*)=self.answer;self.answer=nil;reply(s,nil);}
}
// BGM 通道与语音通道相互独立（安卓的 BGM 同为独立通道）：语音停/换不打断 BGM
- (void)finishBgm:(NSString*)s {
 self.bgm.delegate=nil;[self.bgm stop];self.bgm=nil;
 if(self.bgmAnswer){void (^reply)(id,NSString*)=self.bgmAnswer;self.bgmAnswer=nil;reply(s,nil);}
}
- (void)audioPlayerDidFinishPlaying:(AVAudioPlayer*)p successfully:(BOOL)ok {
 if(p==self.player)[self finish:ok?@"ended":@"playerError"];
}
- (void)audioPlayerDecodeErrorDidOccur:(AVAudioPlayer*)p error:(NSError*)err {
 if(p==self.player)[self finish:@"decoderError"];
}
- (void)userContentController:(WKUserContentController*)c didReceiveScriptMessage:(WKScriptMessage*)m replyHandler:(void (^)(id,NSString*))reply {
 NSURL *u=m.frameInfo.request.URL;
 if(!m.frameInfo.isMainFrame||!self.packs.port||![u.scheme isEqual:@"http"]||![u.host isEqual:@"127.0.0.1"]||
    u.port.integerValue!=self.packs.port||![@[@"/magica/index.html",@"/magica/collection.html"] containsObject:u.path]||
    ![m.body isKindOfClass:NSDictionary.class]){reply(nil,@"无效来源");return;}
 NSDictionary *a=m.body;
 // 音量即时调节：target='bgm' 调 BGM 通道，否则调语音（两通道互不打断）
 if([a[@"op"] isEqual:@"volume"]){
  NSNumber *v=a[@"value"];
  if(![v isKindOfClass:NSNumber.class]){reply(nil,@"无效音量");return;}
  float level=v.floatValue;if(level<0)level=0;else if(level>1)level=1;
  if([a[@"target"] isEqual:@"bgm"])self.bgm.volume=level;else self.player.volume=level;
  reply(@"ok",nil);return;
 }
 // stop：target='bgm' 只停 BGM；否则停语音（与安卓一致，两通道独立）
 if([a[@"op"] isEqual:@"stop"]){
  if([a[@"target"] isEqual:@"bgm"]){[self finishBgm:@"stopped"];reply(@"stopped",nil);return;}
  [self finish:@"stopped"];
  if(self.asleep){reply(@"stopped",nil);return;}
  reply(@"stopped",nil);return;
 }
 [self finish:@"stopped"];
 if(self.asleep){reply(@"stopped",nil);return;}
 // BGM：声音包 12 的 sound_native/bgm/<file>_hca.hca，转码后整体循环
 // （与安卓安装浮层一致：整曲循环、尾部 padding 不播）
 if([a[@"op"] isEqual:@"bgm"]){
  NSString *file=a[@"file"];
  if(![file isKindOfClass:NSString.class]||file.length>96||![file hasPrefix:@"bgm"]||
     [file rangeOfCharacterFromSet:[[NSCharacterSet characterSetWithCharactersInString:@"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_"] invertedSet]].location!=NSNotFound){reply(nil,@"无效音乐编号");return;}
  [self finishBgm:@"stopped"];
  self.bgmAnswer=reply;NSUInteger token=self.token;
  dispatch_async(self.io,^{
   NSString *reason=@"notInstalled";NSURL *url=nil;
   if([NSFileManager.defaultManager fileExistsAtPath:[self source:@"12"].path]){
    NSDictionary *index=[self index:@"12"];
    if(!index)reason=@"invalidPack";
    else if(!index[file])reason=@"notFound";
    else{
     reason=[self convert:file key:@"12"];
     if([reason isEqual:@"ready"])url=[self clip:file key:@"12"];
    }
   }
   dispatch_async(dispatch_get_main_queue(),^{
    if(token!=self.token)return;
    if(!url){[self finish:reason];return;}
    self.bgm=[[AVAudioPlayer alloc] initWithContentsOfURL:url error:NULL];
    self.bgm.delegate=self;self.bgm.numberOfLoops=-1;
    self.bgm.volume=[a[@"volume"] isKindOfClass:NSNumber.class]?[a[@"volume"] floatValue]:1.0f;
    if(![self.bgm play])[self finishBgm:@"playerError"];
   });
  });
  return;
 }
 NSString *cue=a[@"cue"];
 if(![a[@"op"] isEqual:@"play"]||![cue isKindOfClass:NSString.class]||cue.length>128||
    ![a[@"volume"] isKindOfClass:NSNumber.class]){reply(nil,@"无效参数");return;}
 self.answer=reply;NSUInteger token=self.token;
 NSArray *order=[a[@"pack"] isEqual:@"13"]?@[@"13",@"12"]:@[@"12",@"13"];
 dispatch_async(self.io,^{
  NSString *reason=@"notInstalled";NSURL *url=nil;
  for(NSString *k in order){
   if(![NSFileManager.defaultManager fileExistsAtPath:[self source:k].path])continue;
   NSDictionary *index=[self index:k];
   if(!index){reason=@"invalidPack";continue;}
   if(!index[cue]){if([reason isEqual:@"notInstalled"])reason=@"notFound";continue;}
   reason=[self convert:cue key:k];
   if([reason isEqual:@"ready"])url=[self clip:cue key:k];
   break;
  }
  dispatch_async(dispatch_get_main_queue(),^{
   if(token!=self.token)return;
   if(!url){[self finish:reason];return;}
   self.player=[[AVAudioPlayer alloc] initWithContentsOfURL:url error:NULL];
   self.player.delegate=self;self.player.volume=[a[@"volume"] floatValue];
   if(![self.player play])[self finish:@"playerError"];
  });
 });
}
@end
