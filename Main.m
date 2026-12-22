#if __has_include(<UIKit/UIKit.h>)
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import "Packs.h"
#else
#import "Interfaces.h"
#endif
@interface MagiaDelegate : UIResponder <UIApplicationDelegate,WKNavigationDelegate>
@property(nonatomic,strong) UIWindow *window;
@end
@implementation MagiaDelegate
- (void)openBook:(WKWebView *)web {
    NSURL *file = [[NSBundle mainBundle] URLForResource:@"index" withExtension:@"html"];
    if (file) {
        [web loadFileURL:file allowingReadAccessToURL:[file URLByDeletingLastPathComponent]];
    } else {
        [web loadHTMLString:@"<h1>缺少离线资源 index.html</h1>" baseURL:nil];
    }
}
- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)options {
    CGRect screen = [[UIScreen mainScreen] bounds];
    self.window = [[UIWindow alloc] initWithFrame:screen];
    UIViewController *controller = [[UIViewController alloc] init];
    WKWebViewConfiguration *cfg = [[WKWebViewConfiguration alloc] init];
#if __has_include(<UIKit/UIKit.h>)
    [cfg.userContentController addScriptMessageHandlerWithReply:[[MagiaPacks alloc] init] contentWorld:WKContentWorld.pageWorld name:@"magiaPacks"];
#endif
    WKWebView *web = [[WKWebView alloc] initWithFrame:screen configuration:cfg];
    [[web scrollView] setContentInsetAdjustmentBehavior:UIScrollViewContentInsetAdjustmentNever];
    [web setNavigationDelegate:self];
    [controller setView:web];
    [self.window setRootViewController:controller];
    [self.window setOverrideUserInterfaceStyle:UIUserInterfaceStyleLight];
    [self.window makeKeyAndVisible];
    [self openBook:web];
    return YES;
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web {
    [self openBook:web];
}
@end
int main(int argc, char **argv) {
    @autoreleasepool {
        return UIApplicationMain(argc,argv,nil,@"MagiaDelegate");
    }
}
