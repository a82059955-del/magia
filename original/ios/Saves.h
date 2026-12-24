#import <WebKit/WebKit.h>
@interface MagiaSaves : NSObject <WKScriptMessageHandlerWithReply>
@property(nonatomic) NSInteger port;
@end
@implementation MagiaSaves
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message replyHandler:(void (^)(id,NSString *))reply {
    NSURL *source=message.frameInfo.request.URL;
    if (!self.port || !message.frameInfo.mainFrame || ![source.scheme isEqual:@"http"] ||
        ![source.host isEqual:@"127.0.0.1"] || source.port.integerValue!=self.port ||
        ![@[@"/magica/index.html",@"/magica/collection.html"] containsObject:source.path] || ![message.body isKindOfClass:NSDictionary.class]) {
        reply(nil,@"存档来源无效");return;
    }
    NSDictionary *body=message.body;
    NSString *op=body[@"op"], *slot=body[@"slot"], *value=body[@"value"];
    BOOL gallery=[source.path isEqual:@"/magica/collection.html"];
    if (![slot isKindOfClass:NSString.class] || ![op isKindOfClass:NSString.class]) {
        reply(nil,@"无效的存档参数"); return;
    }
    BOOL exporting=!gallery && [slot isEqual:@"export"] && [op isEqual:@"write"];
    BOOL named=slot.length<=40 && [slot rangeOfString:@"^(auto|backup)-[0-9a-f]{32}\\z" options:NSRegularExpressionSearch].location!=NSNotFound;
    BOOL valid=gallery?[slot isEqual:@"collection"]:(named || exporting || [@[@"auto",@"backup",@"profiles"] containsObject:slot]);
    if (!valid || ![@[@"read",@"write"] containsObject:op]) {
        reply(nil,@"无效的存档操作");return;
    }
    NSFileManager *fm=NSFileManager.defaultManager;
    NSURL *base=[fm URLForDirectory:(exporting ? NSDocumentDirectory : NSApplicationSupportDirectory) inDomain:NSUserDomainMask appropriateForURL:nil create:YES error:nil];
    if(!base){reply(nil,@"无法打开存档目录");return;}
    NSURL *file=[base URLByAppendingPathComponent:[NSString stringWithFormat:@"Magia-%@-v1.json",slot]];
    if(exporting) file=[base URLByAppendingPathComponent:[NSString stringWithFormat:@"Magia-%@.json", NSUUID.UUID.UUIDString]];
    if([op isEqual:@"read"]){
        NSError *err=nil;
        NSString *raw=[NSString stringWithContentsOfURL:file encoding:NSUTF8StringEncoding error:&err];
        if(!raw && !(err.code==NSFileReadNoSuchFileError && [err.domain isEqual:NSCocoaErrorDomain])){
            reply(nil,@"存档读取失败，已停止写入");return;
        }
        reply(raw?:@"",nil);return;
    }
    if(![value isKindOfClass:NSString.class] || value.length<((gallery || [slot isEqual:@"profiles"])?2:100) || value.length>40*1024*1024){
        reply(nil,@"存档大小异常");return;
    }
    NSData *bytes=[value dataUsingEncoding:NSUTF8StringEncoding];
    if(![bytes writeToURL:file options:NSDataWritingAtomic|NSDataWritingFileProtectionCompleteUntilFirstUserAuthentication error:nil]){
        reply(nil,@"存档写入失败");return;
    }
    reply(exporting ? (id)file.lastPathComponent : (id)@YES,nil);
}
@end
