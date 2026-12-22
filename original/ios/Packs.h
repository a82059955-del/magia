#import <CommonCrypto/CommonDigest.h>
@interface MagiaPacks : NSObject <WKScriptMessageHandlerWithReply>
@property(nonatomic,strong) NSMutableDictionary *tasks,*errors;
@property(nonatomic,strong) NSURL *dir;
@property(nonatomic,strong) NSDictionary *spec;
@end
@implementation MagiaPacks
- (instancetype)init {
 if ((self=[super init])) {
  self.tasks=[NSMutableDictionary dictionary];self.errors=[NSMutableDictionary dictionary];
  self.spec=@{
   @"2":@[@"cn_base_02.zip",@957669887,@"310495d71bd90cda15a9891cacd7fc53ffa8e9f2c8c9e0471ee38aae263f8391"],
   @"4":@[@"cn_base_04.zip",@790972163,@"3f5b12cc976a526b55721d5c1ad70e43af003ca6f8b99e02c9c909380d50362b"],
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
 if(!msg.frameInfo.isMainFrame || !msg.frameInfo.request.URL.isFileURL || ![msg.body isKindOfClass:NSDictionary.class]){reply(nil,@"无效请求");return;}
 NSDictionary *args=msg.body;
 NSString *key=[args[@"key"] description], *op=args[@"op"];
 NSArray *spec=self.spec[key];
 if(!spec){reply(nil,@"未知资源包");return;}
 NSURL *path=[self.dir URLByAppendingPathComponent:spec[0]];
 NSFileManager *fm=NSFileManager.defaultManager;
 NSURLSessionDownloadTask *task=self.tasks[key];
 BOOL ready=[fm fileExistsAtPath:path.path];
 if([op isEqual:@"status"]){
  reply(@{@"ready":@(ready),@"active":@(task!=nil),@"bytes":@(task.countOfBytesReceived),@"error":self.errors[key]?:@""},nil);return;
 }
 if([op isEqual:@"cancel"]){[task cancel];reply(@YES,nil);return;}
 if([op isEqual:@"remove"]&&!task){
  NSError *err=nil;
  if(ready)[fm removeItemAtURL:path error:&err];
  [self.errors removeObjectForKey:key];reply(@YES,err.localizedDescription);return;
 }
 if([op isEqual:@"download"]&&!task&&!ready){
  if(self.tasks.count){reply(nil,@"请等当前资源包完成");return;}
  [self.errors removeObjectForKey:key];
  NSURL *url=[NSURL URLWithString:[@"https://github.com/HiiragiNemu/ProgettoMagius-1/releases/download/latest/" stringByAppendingString:spec[0]]];
  NSURLSessionDownloadTask *job=[NSURLSession.sharedSession downloadTaskWithURL:url completionHandler:^(NSURL *tmp,NSURLResponse *res,NSError *error){
   NSString *failure=error.localizedDescription;
   if(!failure&&([(NSHTTPURLResponse *)res statusCode]!=200||!tmp||![self verify:tmp spec:spec]))failure=@"下载或校验失败，请重试";
   if(!failure){
    NSError *e=nil;
    if(![fm moveItemAtURL:tmp toURL:path error:&e])failure=e.localizedDescription?:@"空间不足";
   }
   dispatch_async(dispatch_get_main_queue(), ^{
    if(failure && error.code!=NSURLErrorCancelled)self.errors[key]=failure;
    [self.tasks removeObjectForKey:key];
   });
  }];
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
   dispatch_async(dispatch_get_main_queue(),^{reply(v,v?nil:@"无法读取图片包");});
  });
  return;
 }
 reply(nil,@"资源状态已改变，请刷新");
}
@end
