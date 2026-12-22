#if __has_include(<UIKit/UIKit.h>)
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import <Foundation/Foundation.h>
#else
#import "Interfaces.h"
#endif
#include "server.c"
@interface MagiaDelegate : UIResponder <UIApplicationDelegate,WKNavigationDelegate>
@property(nonatomic,strong) UIWindow *window;
@end
@implementation MagiaDelegate
- (void)openBook:(WKWebView *)web {
    static int port;
    if (!port) port=startHost([[[NSBundle mainBundle].resourcePath stringByAppendingPathComponent:@"www"] UTF8String]);
    if (!port) {
        [web loadHTMLString:@"<h2>本地服务启动失败，请重新打开应用</h2>" baseURL:nil];
        return;
    }
    NSString *address=[NSString stringWithFormat:@"http://127.0.0.1:%d/magica/index.html",port];
    [web loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:address]]];
}
- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)options {
    CGRect screen = [[UIScreen mainScreen] bounds];
    self.window = [[UIWindow alloc] initWithFrame:screen];
    UIViewController *controller = [[UIViewController alloc] init];
    WKWebViewConfiguration *cfg = [[WKWebViewConfiguration alloc] init];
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
