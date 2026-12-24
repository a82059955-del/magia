#pragma once
#include <sys/qos.h>
#include <stdint.h>
#include <stdbool.h>
typedef bool BOOL;
#define YES __objc_yes
#define NO __objc_no
#define nil ((void*)0)
typedef long NSInteger;
typedef unsigned long NSUInteger;
typedef struct CGRect {struct {double x,y;} origin;struct {double width,height;} size;} CGRect;
typedef long WKNavigationActionPolicy;
enum {NSApplicationSupportDirectory=14,NSUserDomainMask=1,NSUTF8StringEncoding=4,NSFileReadNoSuchFileError=260,NSURLErrorCancelled=-999,NSDataWritingAtomic=1,NSDataWritingFileProtectionCompleteUntilFirstUserAuthentication=0x30000000,UIScrollViewContentInsetAdjustmentNever=2,UIUserInterfaceStyleLight=1,WKNavigationActionPolicyAllow=1,WKNavigationActionPolicyCancel=0};
extern void *_dispatch_main_q;
#define dispatch_get_main_queue() ((void*)&_dispatch_main_q)
extern void *dispatch_get_global_queue(long,unsigned long);
extern void dispatch_async(void*,void(^)(void));
@class NSString,NSArray,NSData,NSURL,NSError,NSDictionary,NSNumber,WKWebView,UIViewController,NSURLResponse;
extern NSString *const NSCocoaErrorDomain,*const NSURLIsExcludedFromBackupKey,*const NSURLVolumeAvailableCapacityForImportantUsageKey,*const NSURLSessionDownloadTaskResumeData;
@protocol UIApplicationDelegate @end
@protocol WKNavigationDelegate @end
@protocol WKScriptMessageHandlerWithReply @end
// The first word is reserved for the Objective-C runtime on arm64.
@interface NSObject { @private Class isa; }
+(instancetype)alloc;+(instancetype)new;+(Class)class;-(instancetype)init;
-(BOOL)isKindOfClass:(Class)c;-(BOOL)isEqual:(id)o;-(NSString*)description;
@end
@interface NSString:NSObject
+(instancetype)stringWithFormat:(NSString*)fmt,...;
+(instancetype)stringWithContentsOfURL:(NSURL*)url encoding:(NSUInteger)e error:(NSError**)err;
-(BOOL)isEqualToString:(NSString*)v;-(BOOL)hasPrefix:(NSString*)v;
-(NSString*)stringByAppendingPathComponent:(NSString*)v;-(NSString*)stringByAppendingString:(NSString*)v;
-(NSData*)dataUsingEncoding:(NSUInteger)e;
@property(readonly)const char *UTF8String;
@property(readonly)NSUInteger length;
@end
@interface NSMutableString:NSString
+(instancetype)string;-(void)appendFormat:(NSString*)s,...;
@end
@interface NSNumber:NSObject
+(instancetype)numberWithBool:(BOOL)b;+(instancetype)numberWithInt:(int)n;+(instancetype)numberWithLongLong:(long long)n;
@property(readonly)NSInteger integerValue;
@property(readonly)long long longLongValue;
@property(readonly)unsigned long long unsignedLongLongValue;
@property(readonly)NSUInteger unsignedIntegerValue;
@end
@interface NSArray:NSObject
+(instancetype)arrayWithObjects:(const id[])o count:(NSUInteger)c;
-(id)objectAtIndexedSubscript:(NSUInteger)i;-(BOOL)containsObject:(id)o;-(id)firstObject;
@end
@interface NSDictionary:NSObject
+(instancetype)dictionaryWithObjects:(const id[])o forKeys:(const id[])k count:(NSUInteger)n;
-(id)objectForKeyedSubscript:(id)k;
@property(readonly)NSUInteger count;
@end
@interface NSMutableDictionary:NSDictionary
+(instancetype)dictionary;-(void)setObject:(id)v forKeyedSubscript:(id)k;-(void)removeObjectForKey:(id)k;
@end
@interface NSURL:NSObject
+(instancetype)URLWithString:(NSString*)s;
@property(readonly)NSString *scheme,*host,*path,*absoluteString;
@property(readonly)NSNumber *port;
@property(readonly)BOOL isFileURL;
-(instancetype)URLByAppendingPathComponent:(NSString*)s;
-(instancetype)URLByAppendingPathComponent:(NSString*)s isDirectory:(BOOL)d;
-(instancetype)URLByAppendingPathExtension:(NSString*)s;-(instancetype)URLByDeletingLastPathComponent;
-(BOOL)getResourceValue:(id*)v forKey:(NSString*)k error:(NSError**)err;
-(BOOL)setResourceValue:(id)v forKey:(NSString*)k error:(NSError**)err;
@end
@interface NSBundle:NSObject
+(instancetype)mainBundle;-(NSString*)resourcePath;-(NSURL*)URLForResource:(NSString*)r withExtension:(NSString*)x;
@end
@interface NSError:NSObject
@property(readonly)NSInteger code;
@property(readonly)NSString *domain,*localizedDescription;
@property(readonly)NSDictionary *userInfo;
@end
@interface NSData:NSObject
@property(readonly)NSUInteger length;
+(instancetype)dataWithContentsOfURL:(NSURL*)u;
-(instancetype)initWithBase64EncodedString:(NSString*)s options:(NSUInteger)o;
-(NSString*)base64EncodedStringWithOptions:(NSUInteger)o;
-(BOOL)writeToURL:(NSURL*)u atomically:(BOOL)a;
-(BOOL)writeToURL:(NSURL*)u options:(NSUInteger)o error:(NSError**)e;
@end
@interface NSFileManager:NSObject
+(instancetype)defaultManager;
-(NSArray*)URLsForDirectory:(NSUInteger)d inDomains:(NSUInteger)m;
-(NSURL*)URLForDirectory:(NSUInteger)d inDomain:(NSUInteger)m appropriateForURL:(NSURL*)u create:(BOOL)c error:(NSError**)e;
-(BOOL)createDirectoryAtURL:(NSURL*)u withIntermediateDirectories:(BOOL)a attributes:(NSDictionary*)d error:(NSError**)e;
-(BOOL)fileExistsAtPath:(NSString*)s;
-(BOOL)removeItemAtURL:(NSURL*)u error:(NSError**)e;
-(BOOL)moveItemAtURL:(NSURL*)u toURL:(NSURL*)v error:(NSError**)e;
-(BOOL)createFileAtPath:(NSString*)s contents:(NSData*)d attributes:(NSDictionary*)a;
@end
@interface NSFileHandle:NSObject
+(instancetype)fileHandleForWritingToURL:(NSURL*)u error:(NSError**)e;
+(instancetype)fileHandleForReadingFromURL:(NSURL*)u error:(NSError**)e;
-(BOOL)seekToEndReturningOffset:(unsigned long long*)n error:(NSError**)e;
-(BOOL)seekToOffset:(unsigned long long)n error:(NSError**)e;
-(BOOL)closeAndReturnError:(NSError**)e;
-(BOOL)writeData:(NSData*)d error:(NSError**)e;
-(NSData*)readDataUpToLength:(NSUInteger)n error:(NSError**)e;
@end
@interface NSInputStream:NSObject
+(instancetype)inputStreamWithURL:(NSURL*)u;-(void)open;-(void)close;-(NSInteger)read:(uint8_t*)b maxLength:(NSUInteger)n;
@end
@interface NSURLRequest:NSObject
+(instancetype)requestWithURL:(NSURL*)u;-(NSURL*)URL;
@end
@interface NSURLResponse:NSObject @end
@interface NSHTTPURLResponse:NSURLResponse
-(NSInteger)statusCode;
@end
@interface NSURLSessionDownloadTask:NSObject
-(long long)countOfBytesReceived;-(void)resume;-(void)cancel;-(void)cancelByProducingResumeData:(void(^)(NSData*))completion;
@end
typedef void (^Done)(NSURL*,NSURLResponse*,NSError*);
@interface NSURLSession:NSObject
+(instancetype)sharedSession;
-(NSURLSessionDownloadTask*)downloadTaskWithResumeData:(NSData*)d completionHandler:(Done)block;
-(NSURLSessionDownloadTask*)downloadTaskWithURL:(NSURL*)u completionHandler:(Done)block;
@end
@interface UIResponder:NSObject @end
@interface UIApplication:UIResponder @end
@interface UIScreen:NSObject
+(instancetype)mainScreen;-(CGRect)bounds;
@end
@interface UIWindow:UIResponder
-(instancetype)initWithFrame:(CGRect)frame;-(void)setRootViewController:(UIViewController*)vc;
-(void)setOverrideUserInterfaceStyle:(NSInteger)s;-(void)makeKeyAndVisible;
@end
@interface UIViewController:UIResponder
-(void)setView:(id)v;
@end
@interface UIScrollView:UIResponder
-(void)setContentInsetAdjustmentBehavior:(NSInteger)b;
@end
extern int UIApplicationMain(int,char**,NSString*,NSString*);
