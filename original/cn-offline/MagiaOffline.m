#include "MagiaDiagnostics56.h"
#import "MagiaResources.h"
// MagiaOffline 注入 dylib（离线引擎与网络接管）。
// 加载顺序：constructor → NSURLSessionConfiguration swizzle +
// NSURLProtocol 注册 + 若包内存在 engine.js/master.bin 则按需启动 JSC 引擎。
#import <UIKit/UIKit.h>
#import <Foundation/Foundation.h>
extern void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail);
extern void magiaEngineSetReady(BOOL ready);
#import "MagiaUpdates43.h"
#import "MagiaSplit51.h"
#include "MagiaReadiness51.h"
extern BOOL magiaPublish51(BOOL changed);
extern BOOL magiaEngineIsReady(void);

@interface MagiaEngine : NSObject
- (instancetype)initWithEnginePath:(NSString *)enginePath masterPath:(NSString *)masterPath
                           storage:(NSString *(^)(NSString *, NSString *, NSString *))storage
                           onEvent:(void (^)(NSString *))onEvent;
- (void)prepare:(void (^)(BOOL, NSString *))done;
- (NSString *)dispatch:(NSString *)method path:(NSString *)path body:(NSString *)body;
@end

@interface MagiaInterceptor : NSObject
+ (void)install;
@end

@interface MagiaURLProtocol : NSURLProtocol
+ (void)setEngine:(id)engine;
+ (void)setWebRoot:(NSString *)webRoot;
@end

@interface MagiaH2Server : NSObject
+ (instancetype)shared;
- (BOOL)startOnPort:(uint16_t)port engine:(MagiaEngine *)engine;
@end

extern void magiaFileLog(NSString *fmt, ...);
#define magiaLog magiaFileLog

static MagiaEngine *gEngine;

// Only split packages need the extra gate. The worker finishes before
// routes are published. No UIKit or WebKit call waits on a dispatch group.
static BOOL slim51;
static dispatch_group_t routes51;
static NSString *failure51;
static UIWindow *panel51; // main queue only
static BOOL finished51;
static NSString *message51;

static void showBoot51(void) {
    if(finished51&&!message51){
        panel51.hidden=YES;
        panel51=nil;
        return;
    }
    if(!panel51){
        UIApplication *app=UIApplication.sharedApplication;
        BOOL hasScenes=NO;
        if(@available(iOS 13.0,*)){
            hasScenes=app.connectedScenes.count>0;
            for(UIScene *scene in app.connectedScenes){
                if([scene isKindOfClass:UIWindowScene.class]&&scene.activationState==UISceneActivationStateForegroundActive){
                    panel51=[[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
                    break;
                }
            }
        }
        // Original iOS 12 app delegates may never create a UIWindowScene.
        if(!panel51&&!hasScenes&&app&&app.applicationState==UIApplicationStateActive)
            panel51=[[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
        if(!panel51){
            dispatch_after(dispatch_time(DISPATCH_TIME_NOW,500*NSEC_PER_MSEC),dispatch_get_main_queue(),^{showBoot51();});
            return;
        }
        panel51.windowLevel=UIWindowLevelAlert+1;
        UIViewController *vc=[UIViewController new];
        UILabel *label=[UILabel new];
        label.backgroundColor=[UIColor colorWithRed:0.11 green:0.10 blue:0.18 alpha:1];
        label.textColor=UIColor.whiteColor;
        label.numberOfLines=0;
        label.textAlignment=NSTextAlignmentCenter;
        label.font=[UIFont systemFontOfSize:17];
        label.adjustsFontSizeToFitWidth=YES;
        label.minimumScaleFactor=0.7;
        vc.view=label;
        panel51.rootViewController=vc;
    }
    UILabel *label=(UILabel *)panel51.rootViewController.view;
    label.text=message51?:@"正在导入并检查游戏资源…\n首次准备可能需要几分钟，请保持游戏在前台。";
    panel51.hidden=NO;
}
void magiaBootIssue51(NSString *reason) {
    if(!slim51)return;
    dispatch_async(dispatch_get_main_queue(),^{
        finished51=YES;
        message51=reason;
        showBoot51();
    });
}
BOOL magiaDeferBoot51(dispatch_block_t resume){
    if(!slim51||magiaEngineIsReady())return NO;
    dispatch_group_notify(routes51,dispatch_get_main_queue(),^{
        if(magiaEngineIsReady())resume();
    });
    return YES;
}

static void finishRoutes51(NSString *problem) {
    if(!slim51)return;
    if(problem){
        magiaStage(@"host",@"resources51_blocked",NO,problem);
        magiaBootIssue51(problem);
    }else dispatch_async(dispatch_get_main_queue(),^{finished51=YES;showBoot51();});
    dispatch_group_leave(routes51);
}

static void bootEngine(void) {
    // 网页打包阶段（Phase 2）会把 engine.js/master.bin 放进包内资源
    NSString *res = NSBundle.mainBundle.resourcePath;
    NSString *enginePath = [res stringByAppendingPathComponent:@"offline-web/www/magica/engine.js"];
    NSString *masterPath = [res stringByAppendingPathComponent:@"offline-web/www/magica/master.bin"];
    if (![[NSFileManager defaultManager] fileExistsAtPath:enginePath] ||
        ![[NSFileManager defaultManager] fileExistsAtPath:masterPath]) {
        magiaLog(@"包内无 engine.js/master.bin（网页打包阶段未到），引擎不启动");
        finishRoutes51(@"游戏安装包缺少启动文件。请重新安装完整的 IPA，保留现有文稿与存档。");
        return;
    }
    // Private fallback only. Take a snapshot on the engine queue at
    // first use, never write it back over the live WebKit session.
    extern NSMutableDictionary *magiaBootstrap33(void);
    __block NSMutableDictionary *slots=nil;
    NSString *(^storage)(NSString *, NSString *, NSString *) =
        ^NSString *(NSString *op, NSString *slot, NSString *value) {
            if (!slots) slots=magiaBootstrap33();
            if ([op isEqualToString:@"read"]) return slots[slot] ?: @"";
            slots[slot] = value ?: @"";
            return @"";
        };
    gEngine = [[MagiaEngine alloc] initWithEnginePath:enginePath masterPath:masterPath
                                              storage:storage
                                              onEvent:^(NSString *kind) { magiaLog(@"event: %@", kind); }];
    // Readiness denotes routes + completed import. Both fallback
    // dispatch methods initialize the private VM on the same serial queue.
    dispatch_group_notify(updates43,dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),^{
        if(slim51&&failure51){finishRoutes51(failure51);return;}
        [MagiaURLProtocol setEngine:gEngine];
        [MagiaURLProtocol setWebRoot:[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web/www"]];
        magiaEngineSetReady(YES);
        magiaStage(@"host", @"routes_ready", YES, @"fallback=lazy497");
        finishRoutes51(nil);
    });
    BOOL submitted=[MagiaH2Server.shared startOnPort:8980 engine:gEngine];
    magiaStage(@"service",@"listener_submitted",submitted,@"backend=network");
}

static MGImport51 importFiles51(NSURL *docs,NSURL *support) {
    MGImport51 r={0};
    int documents=open(docs.path.fileSystemRepresentation,O_DIRECTORY|O_NOFOLLOW|O_RDONLY);
    if(documents<0){importError51(&r,errno);return r;}
    int src=mg221child(documents,"madomagi");
    int error=errno;
    close(documents);
    if(src<0){
        if(error!=ENOENT)importError51(&r,error);
        return r;
    }
    int root=open(support.path.fileSystemRepresentation,O_DIRECTORY|O_NOFOLLOW|O_RDONLY);
    if(root<0){importError51(&r,errno);close(src);return r;}
    int dst=mg221dir(root,"madomagi");
    if(dst<0){importError51(&r,errno);close(src);close(root);return r;}
    r.markers=mg221dir(root,"MagiaUpdates43");
    if(r.markers<0){importError51(&r,errno);close(src);}
    else{mergeInto(src,dst,&r,0);close(r.markers);}
    close(dst);
    close(root);
    return r;
}

static void installImport43(NSURL *dst,MGImport51 r) {
    BOOL imported=r.moved||r.failed;
    int prepared;
    // Release the expanded native manifest before applying updates and
    // indexing the 15 volumes. The verified providers are retained separately.
    @autoreleasepool {prepared=r.failed&&slim51?-1:magiaPrepare51(dst.path,imported);}
    if(slim51&&(prepared<1||r.failed)){
        NSString *why=r.failed?@"部分资源未能导入，请检查剩余空间和文件是否完整。":
            @"资源尚未就绪。请查看游戏文稿中的 MagiaMissing51.txt。";
        failure51=[why stringByAppendingString:@"\n\n请在「文件」App 的「我的 iPhone」或「我的 iPad」中打开游戏文件夹。"
            @"\n首次安装时将 madomagi 文件夹和配套的 .mgpack 文件放在同一级。"
            @"\n覆盖升级只需补齐缺失项。.mgpack 不用解压。请完全关闭游戏后重新打开。"];
        return;
    }
    BOOL refreshed=NO;
    if(!apply43(dst.path,imported||prepared==2,&refreshed)){
        magiaStage(@"resource",@"updates43_retry",NO,@"incomplete; retry next launch");
        if(slim51){
            failure51=@"无法安装内置资源。请检查设备存储空间和 IPA 版本，完全关闭游戏后重新打开。";
            return;
        }
    }
    if(!slim51)magiaInventoryStart(imported||refreshed);
    else if(!magiaFinish51(dst.path))
        failure51=@"无法确认资源版本。请检查存储空间和配套的 .mgpack 文件，完全关闭游戏后重新打开。";
    else if(!magiaPublish51(imported||refreshed||prepared==2))
        failure51=@"原生资源路径未准备完成。请检查设备存储空间和 madomagi 文件夹，完全关闭游戏后重新打开。";
}
static void finishImport43(NSURL *dst,MGImport51 r) {
    installImport43(dst,r);
    // Also drop incomplete working sets on a missing pack or failed update.
    endProofs57();
}
static void importResources(void) {
    dispatch_group_async(updates43,dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),^{ @autoreleasepool {
        NSFileManager *fm=NSFileManager.defaultManager;
        NSURL *docs=[fm URLsForDirectory:NSDocumentDirectory inDomains:NSUserDomainMask].firstObject;
        NSURL *support=[fm URLForDirectory:NSApplicationSupportDirectory inDomain:NSUserDomainMask
            appropriateForURL:nil create:YES error:NULL];
        if(!docs||!support){
            failure51=@"无法访问游戏文稿，请检查存储空间与设备状态，完全关闭游戏后重新打开。";
            magiaStage(@"host",@"import_done",NO,@"folder_unavailable");
            return;
        }
        NSURL *dst=[support URLByAppendingPathComponent:@"madomagi"];
        MGImport51 r=importFiles51(docs,support);
        magiaStage(@"host",@"import_done",r.failed==0,[NSString stringWithFormat:
            @"moved=%u fail=%u skip=%u errno=%d",r.moved,r.failed,r.skipped,r.firstError]);
        finishImport43(dst,r);
        if(r.moved||r.failed){
            NSMutableString *check=[NSMutableString string];
            for(NSString *key in @[@"asset_main.json",@"asset_config.json",@"magica/asset_main.json",
                                      @"magica/asset_config.json",@"magica/cn_base_done.flag",@"madomagi.db"]){
                int fd=mgOpen(dst.path.fileSystemRepresentation,key.UTF8String,0);
                struct stat st;
                BOOL exists=fd>=0&&!fstat(fd,&st)&&S_ISREG(st.st_mode);
                [check appendFormat:@" %@=%d/%lld",key,exists,exists?(long long)st.st_size:0LL];
                if(fd>=0)close(fd);
            }
            magiaStage(@"host",@"keyfiles",YES,check);
        }
    }});
}

extern void magiaAudioInstall64(void);
__attribute__((constructor))
static void magiaOfflineInit(void) {
    magiaStage(@"host", @"dylib_loaded", YES, [NSString stringWithFormat:@"pid=%d", getpid()]);
    magiaStage(@"battle",@"monitor56",YES,MG_DIAGNOSTICS56 ? @"mode=diagnostic" : @"mode=standard");
    magiaAudioInstall64();
    updates43=dispatch_group_create();
    slim51=[NSFileManager.defaultManager fileExistsAtPath:
        [NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web/resources51.json"]];
    if(slim51){
        routes51=dispatch_group_create();
        dispatch_group_enter(routes51);
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW,1200*NSEC_PER_MSEC),dispatch_get_main_queue(),^{
            if(!finished51)showBoot51();
        });
    }
    importResources();
    [MagiaInterceptor install];
    [NSURLProtocol registerClass:[MagiaURLProtocol class]];
    bootEngine();
}
