#if __has_include(<UIKit/UIKit.h>)
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import "Packs.h"
#ifdef MAGIA_NATIVE_VOICE
#import "original/audio/NativeVoice.h"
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
- (void)openClient:(WKWebView *)web collection:(BOOL)collection {
    static int port;
    if (!port) port=startHost([[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"www"] UTF8String]);
    if (!port) {
        [web loadHTMLString:@"<meta charset=utf-8><h2>无法启动本地服务，请重启 Magia</h2>" baseURL:nil];
        return;
    }
    self.saves.port=port;self.packs.port=port;
    NSString *url=[NSString stringWithFormat:@"http://127.0.0.1:%d/magica/%@",port,collection?@"collection.html":@"index.html"];
    [web loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:url]]];
}
- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))reply {
    NSURL *url=action.request.URL;
    if (![self hasClient]) { reply(WKNavigationActionPolicyAllow); return; }
    if (([url.absoluteString isEqualToString:@"magia-start://open"] || [url.absoluteString isEqualToString:@"magia-start://collection"]) && action.sourceFrame.mainFrame && web.URL.isFileURL) {
        reply(WKNavigationActionPolicyCancel);
        [self openClient:web collection:[url.host isEqual:@"collection"]];
        return;
    }
    BOOL local=url.isFileURL || [url.scheme isEqualToString:@"about"] ||
        ([url.scheme isEqualToString:@"http"] && [url.host isEqualToString:@"127.0.0.1"] && [url.path hasPrefix:@"/magica/"]);
    reply(local ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}
- (void)webView:(WKWebView *)web didFailProvisionalNavigation:(WKNavigation *)nav withError:(NSError *)error {
    if (error.code==NSURLErrorCancelled || ![self hasClient] || web.URL.isFileURL) return;
    [self openBook:web];
}
#endif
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
    if (![self hasClient]) [cfg.userContentController addScriptMessageHandlerWithReply:[[MagiaPacks alloc] init] contentWorld:WKContentWorld.pageWorld name:@"magiaPacks"];
    else {
        self.saves=[MagiaSaves new];
        self.packs=[MagiaPacks new];
#ifdef MAGIA_NATIVE_VOICE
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
