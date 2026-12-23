#pragma once
#import <UIKit/UIKit.h>
@class WKNavigation;
@interface WKContentWorld:NSObject
+(instancetype)pageWorld;
@end
@interface WKFrameInfo:NSObject
@property(readonly,getter=isMainFrame)BOOL mainFrame;
-(NSURLRequest*)request;
@end
@interface WKScriptMessage:NSObject
-(WKFrameInfo*)frameInfo;-(id)body;
@end
@interface WKNavigationAction:NSObject
-(WKFrameInfo*)sourceFrame;-(NSURLRequest*)request;
@end
@interface WKUserContentController:NSObject
-(void)addScriptMessageHandlerWithReply:(id)h contentWorld:(WKContentWorld*)w name:(NSString*)s;
@end
@interface WKWebViewConfiguration:NSObject
-(WKUserContentController*)userContentController;
@end
@interface WKWebView:UIResponder
-(instancetype)initWithFrame:(CGRect)frame configuration:(WKWebViewConfiguration*)cfg;
-(NSURL*)URL;-(UIScrollView*)scrollView;
-(WKNavigation*)loadRequest:(NSURLRequest*)req;
-(WKNavigation*)loadHTMLString:(NSString*)html baseURL:(NSURL*)u;
-(WKNavigation*)loadFileURL:(NSURL*)u allowingReadAccessToURL:(NSURL*)v;
-(void)setNavigationDelegate:(id)d;
@end
