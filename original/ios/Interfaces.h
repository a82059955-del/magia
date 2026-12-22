// Only used by the Linux cross-build. The Apple build imports the SDK headers.
typedef _Bool BOOL;
typedef struct {double x,y;} CGPoint;
typedef struct {double width,height;} CGSize;
typedef struct {CGPoint origin; CGSize size;} CGRect;
__attribute__((objc_root_class))
@interface NSObject
+ (instancetype)alloc;
- (instancetype)init;
@end
@class NSString, NSDictionary;
@interface NSURL : NSObject
- (NSURL *)URLByDeletingLastPathComponent;
@end
@interface NSBundle : NSObject
+ (instancetype)mainBundle;
- (NSURL *)URLForResource:(NSString *)name withExtension:(NSString *)ext;
@end
@interface UIResponder : NSObject @end
@interface UIApplication : UIResponder @end
@interface UIScreen : NSObject
+ (instancetype)mainScreen;
- (CGRect)bounds;
@end
@interface UIView : UIResponder
- (instancetype)initWithFrame:(CGRect)frame;
- (void)setOverrideUserInterfaceStyle:(long)style;
@end
@interface UIViewController : UIResponder
- (void)setView:(UIView *)view;
@end
@interface UIWindow : UIView
- (void)setRootViewController:(UIViewController *)controller;
- (void)makeKeyAndVisible;
@end
@interface UIScrollView : UIView
- (void)setContentInsetAdjustmentBehavior:(long)value;
@end
@interface WKWebViewConfiguration : NSObject @end
@interface WKWebView : UIView
- (instancetype)initWithFrame:(CGRect)frame configuration:(WKWebViewConfiguration *)configuration;
- (UIScrollView *)scrollView;
- (void)setNavigationDelegate:(id)obj;
- (id)loadFileURL:(NSURL *)file allowingReadAccessToURL:(NSURL *)dir;
- (id)loadHTMLString:(NSString *)html baseURL:(NSURL *)url;
@end
@protocol UIApplicationDelegate @end
@protocol WKNavigationDelegate @end
extern int UIApplicationMain(int,char **,NSString *,NSString *);
#define UIUserInterfaceStyleLight 1
#define UIScrollViewContentInsetAdjustmentNever 2
#define YES ((_Bool)1)
#define nil ((id)0)
@interface NSString : NSObject
+ (instancetype)stringWithFormat:(NSString *)format,...;
- (const char *)UTF8String;
- (NSString *)stringByAppendingPathComponent:(NSString *)value;
@end
@interface NSBundle (Host)
- (NSString *)resourcePath;
@end
@interface NSURL (Host)
+ (NSURL *)URLWithString:(NSString *)s;
@end
@interface NSURLRequest : NSObject
+ (instancetype)requestWithURL:(NSURL *)url;
@end
@interface WKWebView (Host)
- (id)loadRequest:(NSURLRequest *)req;
@end
