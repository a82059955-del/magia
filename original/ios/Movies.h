#import <AVKit/AVKit.h>
#import <AVFoundation/AVFoundation.h>

// The loopback game can request a named clip, never an arbitrary URL.
@interface MagiaClipController : UIViewController
@property(nonatomic,strong) AVPlayerViewController *screen;
@property(nonatomic,copy) void (^done)(id,NSString *);
@end
@implementation MagiaClipController
- (void)viewDidLoad {
 [super viewDidLoad];
 self.view.backgroundColor=UIColor.blackColor;
 [self addChildViewController:self.screen];
 self.screen.view.frame=self.view.bounds;
 self.screen.view.autoresizingMask=UIViewAutoresizingFlexibleWidth|UIViewAutoresizingFlexibleHeight;
 [self.view addSubview:self.screen.view];
 [self.screen didMoveToParentViewController:self];
 UIButton *close=[UIButton buttonWithType:UIButtonTypeSystem];
 close.translatesAutoresizingMaskIntoConstraints=NO;
 [close setTitle:@"  返回  " forState:UIControlStateNormal];
 [close setTitleColor:UIColor.whiteColor forState:UIControlStateNormal];
 close.backgroundColor=[UIColor colorWithWhite:0 alpha:0.7];
 [close addTarget:self action:@selector(stopClip) forControlEvents:UIControlEventTouchUpInside];
 [self.view addSubview:close];
 UILayoutGuide *safe=self.view.safeAreaLayoutGuide;
 [NSLayoutConstraint activateConstraints:@[
  [close.topAnchor constraintEqualToAnchor:safe.topAnchor constant:8],
  [close.trailingAnchor constraintEqualToAnchor:safe.trailingAnchor constant:-12],
  [close.heightAnchor constraintEqualToConstant:44],
  [close.widthAnchor constraintEqualToConstant:72]]];
 NSNotificationCenter *n=NSNotificationCenter.defaultCenter;
 [n addObserver:self selector:@selector(ended:) name:AVPlayerItemDidPlayToEndTimeNotification object:self.screen.player.currentItem];
 [n addObserver:self selector:@selector(failed:) name:AVPlayerItemFailedToPlayToEndTimeNotification object:self.screen.player.currentItem];
}
- (void)finish:(NSString *)status {
 if(!NSThread.isMainThread){dispatch_async(dispatch_get_main_queue(),^{[self finish:status];});return;}
 if(!self.done)return;
 void (^callback)(id,NSString *)=self.done;
 self.done=nil;
 [NSNotificationCenter.defaultCenter removeObserver:self];
 [self.screen.player pause];
 [self dismissViewControllerAnimated:YES completion:^{callback(status,nil);}];
}
- (void)stopClip {[self finish:@"closed"];}
- (void)ended:(NSNotification *)note {[self finish:@"ended"];}
- (void)failed:(NSNotification *)note {[self finish:@"failed"];}
@end

@interface MagiaMovies : NSObject <WKScriptMessageHandlerWithReply>
@property(nonatomic,weak) UIViewController *host;
@property(nonatomic,strong) MagiaPacks *packs;
@property(nonatomic,strong) NSURL *folder;
@end
@implementation MagiaMovies
- (instancetype)init {
 if((self=[super init])){
  NSFileManager *fm=NSFileManager.defaultManager;
  NSURL *docs=[fm URLsForDirectory:NSDocumentDirectory inDomains:NSUserDomainMask].firstObject;
  self.folder=[docs URLByAppendingPathComponent:@"Movies" isDirectory:YES];
  [fm createDirectoryAtURL:self.folder withIntermediateDirectories:YES attributes:nil error:nil];
 }
 return self;
}
- (void)userContentController:(WKUserContentController *)ctl didReceiveScriptMessage:(WKScriptMessage *)msg replyHandler:(void (^)(id,NSString *))reply {
 NSURL *u=msg.frameInfo.request.URL;
 if(!msg.frameInfo.mainFrame||!self.packs.port||![u.scheme isEqual:@"http"]||![u.host isEqual:@"127.0.0.1"]||u.port.integerValue!=self.packs.port||![u.path isEqual:@"/magica/index.html"]){reply(nil,@"无效来源");return;}
 NSString *stem=msg.body;
 NSCharacterSet *bad=[[NSCharacterSet characterSetWithCharactersInString:@"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-"] invertedSet];
 if(![stem isKindOfClass:NSString.class]||!stem.length||stem.length>100||[stem rangeOfCharacterFromSet:bad].location!=NSNotFound){reply(nil,@"无效影片名");return;}
 if(!self.host.view.window||self.host.presentedViewController){reply(@"busy",nil);return;}
 NSURL *clip=nil;
 for(NSString *ext in @[@"mp4",@"mov",@"m4v"]){
  NSURL *file=[[self.folder URLByAppendingPathComponent:stem] URLByAppendingPathExtension:ext];
  NSNumber *regular=nil,*link=nil;
  if([file getResourceValue:&regular forKey:NSURLIsRegularFileKey error:nil]&&regular.boolValue&&[file getResourceValue:&link forKey:NSURLIsSymbolicLinkKey error:nil]&&!link.boolValue){clip=file;break;}
 }
 if(!clip){reply(@"missing",nil);return;}
 MagiaClipController *vc=[MagiaClipController new];
 vc.modalPresentationStyle=UIModalPresentationFullScreen;
 vc.screen=[AVPlayerViewController new];
 vc.screen.allowsPictureInPicturePlayback=NO;
 vc.screen.player=[AVPlayer playerWithURL:clip];
 vc.done=reply;
 [self.host presentViewController:vc animated:YES completion:^{[vc.screen.player play];}];
}
@end
