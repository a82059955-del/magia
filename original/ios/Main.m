#if __has_include(<UIKit/UIKit.h>)
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import "Packs.h"
#import "Movies.h"
#if defined(MAGIA_SDK_PLAYER)
#import "../audio/SDKPlayer.h"
#endif
#import "Saves.h"
#include "server.c"
#else
#import "Interfaces.h"
#endif
@interface MagiaDelegate : UIResponder <UIApplicationDelegate,WKNavigationDelegate>
@property(nonatomic,strong) UIWindow *window;
@property(nonatomic,strong) MagiaPacks *packs;
@property(nonatomic,strong) MagiaSaves *saves;
@end
@implementation MagiaDelegate
#if __has_include(<UIKit/UIKit.h>)
- (BOOL)hasClient {
    return [[NSFileManager defaultManager] fileExistsAtPath:
        [NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"www/magica/index.html"]];
}
- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))reply {
    NSURL *url=action.request.URL;
    BOOL local=self.packs.port>0 && [url.scheme isEqual:@"http"] &&
        [url.host isEqual:@"127.0.0.1"] && url.port.integerValue==self.packs.port &&
        [url.path hasPrefix:@"/magica/"];
    reply((local || [url.scheme isEqual:@"about"] || (!self.packs.port && url.isFileURL))
          ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}
- (void)webView:(WKWebView *)web didFailProvisionalNavigation:(WKNavigation *)nav withError:(NSError *)error {
    if (error.code==NSURLErrorCancelled || !self.packs.port) return;
    [web loadHTMLString:@"<meta charset=utf-8><h2>本地页面加载失败，请重新启动 Magia。</h2>" baseURL:nil];
}
#endif
- (void)openBook:(WKWebView *)web {
#if __has_include(<UIKit/UIKit.h>)
    if (self.packs) {
        static int port;
        if (!port) {
            NSString *dir=[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"www"];
            port=startHost(dir.UTF8String);
        }
        if (!port) {
            [web loadHTMLString:@"<meta charset=utf-8><h2>本地服务启动失败，请重新启动 Magia。</h2>" baseURL:nil];
            return;
        }
        self.saves.port=port;
        self.packs.port=port;
        NSString *launcher=[NSString stringWithFormat:@"http://127.0.0.1:%d/magica/launcher.html",port];
        [web loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:launcher]]];
        return;
    }
#endif
    NSURL *file=[NSBundle.mainBundle URLForResource:@"index" withExtension:@"html"];
    if(file)[web loadFileURL:file allowingReadAccessToURL:[file URLByDeletingLastPathComponent]];
}
- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)options {
    CGRect screen = [[UIScreen mainScreen] bounds];
    self.window = [[UIWindow alloc] initWithFrame:screen];
    UIViewController *controller = [[UIViewController alloc] init];
    WKWebViewConfiguration *cfg = [[WKWebViewConfiguration alloc] init];
#if __has_include(<UIKit/UIKit.h>)
    if (![self hasClient]) [cfg.userContentController addScriptMessageHandlerWithReply:[[MagiaPacks alloc] init] contentWorld:WKContentWorld.pageWorld name:@"magiaPacks"];
    else {
        self.saves=[MagiaSaves new];
        self.packs=[MagiaPacks new];
        MagiaMovies *movies=[MagiaMovies new];movies.packs=self.packs;movies.host=controller;
        [cfg.userContentController addScriptMessageHandlerWithReply:movies contentWorld:WKContentWorld.pageWorld name:@"magiaMovies"];
        cfg.allowsInlineMediaPlayback=YES;
#if defined(MAGIA_SDK_PLAYER)
        MagiaVoice *voice=[MagiaVoice new];voice.packs=self.packs;
        [cfg.userContentController addScriptMessageHandlerWithReply:voice contentWorld:WKContentWorld.pageWorld name:@"magiaVoice"];
#endif
        [cfg.userContentController addScriptMessageHandlerWithReply:self.packs contentWorld:WKContentWorld.pageWorld name:@"magiaPacks"];
        [cfg.userContentController addScriptMessageHandlerWithReply:self.saves contentWorld:WKContentWorld.pageWorld name:@"magiaSaves"];
    }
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

