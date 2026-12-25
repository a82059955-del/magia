#import <CommonCrypto/CommonDigest.h>
// server.c 提供：删除该包的已解压资源文件树（extracted/<包名> 与 .<包名>.size 标记）
int mgCleanResourceTree(const char *dir,const char *packFile);
@interface MagiaPacks : NSObject <WKScriptMessageHandlerWithReply>
@property(nonatomic) NSInteger port;
@property(nonatomic,strong) NSMutableDictionary *tasks,*errors;
// Only access on the main queue. The worker owns the staging file until completion.
@property(nonatomic,strong) NSMutableSet<NSString *> *checking;
@property(nonatomic,strong) NSURL *dir;
@property(nonatomic,strong) NSDictionary *spec;
@property(nonatomic,copy) void (^audioControl)(NSString*,NSString*);
@property(nonatomic,copy) NSDictionary* (^audioStatus)(NSString*);
@end
@implementation MagiaPacks
- (instancetype)init {
 if ((self=[super init])) {
  self.tasks=[NSMutableDictionary dictionary];self.errors=[NSMutableDictionary dictionary];
  self.checking=[NSMutableSet set];
  self.spec=@{
   @"6":@[@"cn_base_03.zip",@1422289288,@"3feca234ed824a26f27906d3108c9e83312015603f384dba23729cb73d923930"],
   @"9":@[@"cn_base_06.zip",@1135265479,@"06222b97088eed93f316ec8040280bbccef1015918d37e58d139133ae8c70bd2"],
   @"11":@[@"cn_scenario_img.zip",@517376952,@"a0ced9fbbaec00f496d745b05123c73b4d78648cb10b02151fcefa7f44c30eaa"],
   @"2":@[@"cn_base_02.zip",@957669887,@"310495d71bd90cda15a9891cacd7fc53ffa8e9f2c8c9e0471ee38aae263f8391"],
   @"4":@[@"cn_base_04.zip",@790972163,@"3f5b12cc976a526b55721d5c1ad70e43af003ca6f8b99e02c9c909380d50362b"],
   @"12":@[@"cn_voice_01.zip",@1985163011,@"c93d2926b9a9a5d24833173e896fd565f0d495aa984c467e649a993b8aa19980"],
   @"13":@[@"cn_voice_02_done.zip",@1801181697,@"b9ce4f858727a274c7124663975864089f5b72a5eb6285643172319d70d2fff0"],
   @"5":@[@"cn_base_05.zip",@915609476,@"2fa1305b92502b5ab86affb51d36f7f5e1063ebc6d9078151f92fec75125fd43"]
  };
  NSFileManager *fm=NSFileManager.defaultManager;
  self.dir=[[[fm URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask] firstObject] URLByAppendingPathComponent:@"MagiaPacks" isDirectory:YES];
  [fm createDirectoryAtURL:self.dir withIntermediateDirectories:YES attributes:nil error:nil];
  [self.dir setResourceValue:@YES forKey:NSURLIsExcludedFromBackupKey error:nil];
 }
 return self;
}
- (BOOL)verify:(NSURL *)url spec:(NSArray *)spec {
 NSInputStream *s=[NSInputStream inputStreamWithURL:url]; [s open];
 CC_SHA256_CTX ctx; CC_SHA256_Init(&ctx);
 uint8_t buffer[65536],digest[CC_SHA256_DIGEST_LENGTH];
 NSInteger n;unsigned long long total=0;
 while ((n=[s read:buffer maxLength:sizeof(buffer)])>0) {
  CC_SHA256_Update(&ctx,buffer,(CC_LONG)n);total+=n;
 }
 [s close]; if(n<0||total!=[spec[1] unsignedLongLongValue])return NO;
 CC_SHA256_Final(digest,&ctx);
 NSMutableString *hex=[NSMutableString string];
 for(int i=0;i<sizeof(digest);i++)[hex appendFormat:@"%02x",digest[i]];
 return [hex isEqualToString:spec[2]];
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)msg replyHandler:(void (^)(id,NSString *))reply {
 NSURL *src=msg.frameInfo.request.URL;
 BOOL game=[src.path isEqual:@"/magica/index.html"];
 BOOL trusted=self.port?([src.scheme isEqual:@"http"]&&[src.host isEqual:@"127.0.0.1"]&&src.port.integerValue==self.port&&(game||[src.path isEqual:@"/magica/collection.html"])):src.isFileURL;
 if(!msg.frameInfo.isMainFrame || !trusted || ![msg.body isKindOfClass:NSDictionary.class]){reply(nil,@"无效请求");return;}
 NSDictionary *args=msg.body;
 NSString *key=[args[@"key"] description], *op=args[@"op"];
 NSArray *spec=self.spec[key];
 if(![op isKindOfClass:NSString.class] || !spec || (self.port && ![@[@"2",@"4",@"5",@"6",@"9",@"11",@"12",@"13"] containsObject:key]) || (game && ![op isEqual:@"status"] && ![op isEqual:@"download"] && !(([key isEqual:@"2"] || [key isEqual:@"4"] || [key isEqual:@"11"] || [key isEqual:@"5"] || [key isEqual:@"6"] || [key isEqual:@"9"]) && [op isEqual:@"read"]))){reply(nil,@"未知资源包");return;}
 BOOL checking=[self.checking containsObject:key];
 if(checking && ![op isEqual:@"status"] && ![op isEqual:@"read"] &&
    ![op isEqual:@"aacPause"] && ![op isEqual:@"aacResume"]){
   reply(nil,@"资源包正在校验，请稍后重试");return;
 }
 NSURL *path=[self.dir URLByAppendingPathComponent:spec[0]];
 NSFileManager *fm=NSFileManager.defaultManager;
 NSURLSessionDownloadTask *task=self.tasks[key];
 BOOL ready=[fm fileExistsAtPath:path.path];
 NSURL *part=[path URLByAppendingPathExtension:@"import"];
 NSURL *resume=[path URLByAppendingPathExtension:@"resume"];
 if([op isEqual:@"import"]&&!ready&&!task){
   NSData *data=[[NSData alloc] initWithBase64EncodedString:args[@"data"]?:@"" options:0];
   NSUInteger at=[args[@"offset"] unsignedIntegerValue],limit=[spec[1] unsignedIntegerValue];
   if(!data.length||data.length>1048576||at>limit||data.length>limit-at){reply(nil,@"文件块长度错误");return;}
   if(!at){[fm removeItemAtURL:part error:nil];[fm createFileAtPath:part.path contents:nil attributes:nil];}
   NSFileHandle *f=[NSFileHandle fileHandleForWritingToURL:part error:nil];unsigned long long pos=0;
   BOOL ok=f&&[f seekToEndReturningOffset:&pos error:nil]&&pos==at&&[f writeData:data error:nil];
   [f closeAndReturnError:nil];
   if(!ok){reply(nil,@"写入失败，请检查剩余空间");return;}
   reply(@YES,nil);return;
 }
 if(([op isEqual:@"verify"]&&ready&&!task)||([op isEqual:@"finish"]&&!ready&&!task)){
   [self.checking addObject:key];
   dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY,0),^{
     BOOL ok=[self verify:ready?path:part spec:spec];
     if(!ready&&ok)ok=[fm moveItemAtURL:part toURL:path error:nil];
     if(!ready)[fm removeItemAtURL:part error:nil];
     if(ok)[fm removeItemAtURL:resume error:nil];
     dispatch_async(dispatch_get_main_queue(),^{
       [self.checking removeObject:key];
       if(ok){[self.errors removeObjectForKey:key];if(self.audioControl)self.audioControl(@"scan",key);}reply(@(ok),nil);});
   });return;
 }
 if([op isEqual:@"pause"]&&task){
   [task cancelByProducingResumeData:^(NSData *data){
     BOOL kept=data.length && [data writeToURL:resume atomically:YES];
     dispatch_async(dispatch_get_main_queue(),^{reply(@(kept),nil);});
   }];return;
 }
 if(([op isEqual:@"aacPause"]||[op isEqual:@"aacResume"])&&ready&&self.audioControl&&([key isEqual:@"12"]||[key isEqual:@"13"])){
  self.audioControl(op,key);reply(@YES,nil);return;
 }
 if([op isEqual:@"status"]){
  NSNumber *free=nil;
  [self.dir getResourceValue:&free forKey:NSURLVolumeAvailableCapacityForImportantUsageKey error:nil];
  reply(@{@"aac":self.audioStatus?self.audioStatus(key):@{},@"ready":@(ready),@"free":free?:@(-1),@"partial":@([fm fileExistsAtPath:part.path]),@"size":spec[1],@"file":spec[0],@"active":@(task!=nil),@"paused":@([fm fileExistsAtPath:resume.path]),@"bytes":@(task.countOfBytesReceived),@"error":self.errors[key]?:@""},nil);return;
 }
 if([op isEqual:@"cancel"]){[task cancel];reply(@YES,nil);return;}
 if([op isEqual:@"discardImport"]&&!task&&!ready){
  [fm removeItemAtURL:part error:nil];reply(@YES,nil);return;
 }
 if([op isEqual:@"remove"]&&!task){
  NSError *err=nil;
  [fm removeItemAtURL:part error:nil];[fm removeItemAtURL:resume error:nil];if(ready)[fm removeItemAtURL:path error:&err];
  // 同时清掉 server.c 已解压的文件树，避免残留旧资源继续被回退命中
  mgCleanResourceTree(self.dir.fileSystemRepresentation,[spec[0] UTF8String]);
  if(!err&&self.audioControl)self.audioControl(@"remove",key);
  [self.errors removeObjectForKey:key];reply(@YES,err.localizedDescription);return;
 }
 if([op isEqual:@"download"]&&!task&&!ready){
  if(self.tasks.count){reply(nil,@"请等当前资源包完成");return;}
  [self.errors removeObjectForKey:key];
  if(![fm fileExistsAtPath:resume.path]){
   NSNumber *free=nil;
   [self.dir getResourceValue:&free forKey:NSURLVolumeAvailableCapacityForImportantUsageKey error:nil];
   if(free && free.longLongValue<[spec[1] longLongValue]){reply(nil,@"可用空间不足，请清理空间后再下载");return;}
  }
  NSURL *url=[NSURL URLWithString:[@"https://github.com/HiiragiNemu/ProgettoMagius-1/releases/download/latest/" stringByAppendingString:spec[0]]];
  void (^done)(NSURL *,NSURLResponse *,NSError *)=^(NSURL *tmp,NSURLResponse *res,NSError *error){
   NSString *failure=error.localizedDescription;
   NSData *partial=error.userInfo[NSURLSessionDownloadTaskResumeData];
   if(error.code!=NSURLErrorCancelled && partial.length)[partial writeToURL:resume atomically:YES];
   if(!failure&&(([(NSHTTPURLResponse *)res statusCode]!=200&&[(NSHTTPURLResponse *)res statusCode]!=206)||!tmp||![self verify:tmp spec:spec]))failure=@"下载或校验失败，请重试";
   if(!failure){
    NSError *e=nil;
    if(![fm moveItemAtURL:tmp toURL:path error:&e])failure=e.localizedDescription?:@"空间不足";
    else {[fm removeItemAtURL:part error:nil];[fm removeItemAtURL:resume error:nil];}
   }
   dispatch_async(dispatch_get_main_queue(), ^{
    if(failure && error.code!=NSURLErrorCancelled)self.errors[key]=failure;
    else if(!failure&&self.audioControl)self.audioControl(@"scan",key);
    [self.tasks removeObjectForKey:key];
   });
  };
  NSData *saved=[NSData dataWithContentsOfURL:resume];[fm removeItemAtURL:resume error:nil];
  NSURLSessionDownloadTask *job=saved.length?[NSURLSession.sharedSession downloadTaskWithResumeData:saved completionHandler:done]:[NSURLSession.sharedSession downloadTaskWithURL:url completionHandler:done];
  self.tasks[key]=job;[job resume];reply(@YES,nil);return;
 }
 if([op isEqual:@"read"]&&ready){
  NSUInteger start=[args[@"offset"] unsignedIntegerValue],size=[args[@"size"] unsignedIntegerValue],len=[spec[1] unsignedIntegerValue];
  if(!size||size>1048576||start>len||size>len-start){reply(nil,@"读取范围无效");return;}
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),^{
   NSError *err=nil;
   NSFileHandle *file=[NSFileHandle fileHandleForReadingFromURL:path error:&err];
   NSData *data=nil;
   if([file seekToOffset:start error:&err])data=[file readDataUpToLength:size error:&err];
   [file closeAndReturnError:nil];
   NSString *v=data.length==size?[data base64EncodedStringWithOptions:0]:nil;
   dispatch_async(dispatch_get_main_queue(),^{reply(v,v?nil:@"无法读取资源包");});
  });
  return;
 }
 reply(nil,@"资源状态已改变，请刷新");
}
@end


