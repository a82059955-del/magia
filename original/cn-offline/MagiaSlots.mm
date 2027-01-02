#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#import <UIKit/UIKit.h>
#import <objc/runtime.h>
#import <WebKit/WebKit.h>
#import <CommonCrypto/CommonDigest.h>
#include <sqlite3.h>
#include "MagiaSlotZip.hpp"

typedef void (^SlotReply)(id, NSString *);
static dispatch_queue_t slotQueue(){
    static dispatch_queue_t q;
    static dispatch_once_t once;
    dispatch_once(&once,^{q=dispatch_queue_create("magia.slots",DISPATCH_QUEUE_SERIAL);});
    return q;
}
static NSString *legacyPath(){
    return [NSSearchPathForDirectoriesInDomains(NSDocumentDirectory,NSUserDomainMask,YES).firstObject
        stringByAppendingPathComponent:@"magia_offline_slots.plist"];
}
static bool validKey(NSString *k){
    return [k isKindOfClass:NSString.class]&&k.length<=64&&
        [k rangeOfString:@"^(index|(auto|backup|reset|edit)_[a-f0-9]{32})$" options:NSRegularExpressionSearch].location==0;
}
struct DB33 {
    sqlite3 *db=nullptr;
    ~DB33(){if(db)sqlite3_close(db);}
    bool sql(const char *s){return sqlite3_exec(db,s,nullptr,nullptr,nullptr)==SQLITE_OK;}
    bool open(){
        NSFileManager *fm=NSFileManager.defaultManager;
        NSURL *root=[fm URLForDirectory:NSApplicationSupportDirectory inDomain:NSUserDomainMask appropriateForURL:nil create:YES error:nil];
        if(!root)return false;
        NSURL *url=[root URLByAppendingPathComponent:@"magia-slots.sqlite"];
        return sqlite3_open(url.fileSystemRepresentation,&db)==SQLITE_OK&&sqlite3_busy_timeout(db,3000)==SQLITE_OK&&
          sql("PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS slots(k TEXT PRIMARY KEY,v TEXT NOT NULL)");
    }
    NSString *get(NSString *key,bool presenceOnly=false){
        sqlite3_stmt *q=nullptr;
        const char *sql=presenceOnly?"SELECT 1 FROM slots WHERE k=? AND length(CAST(v AS BLOB))>0":"SELECT v FROM slots WHERE k=?";
        if(sqlite3_prepare_v2(db,sql,-1,&q,nullptr)!=SQLITE_OK)return nil;
        NSString *value=nil;
        if(sqlite3_bind_text(q,1,key.UTF8String,-1,SQLITE_TRANSIENT)==SQLITE_OK){
            int rc=sqlite3_step(q);
            if(rc==SQLITE_DONE)value=@"";
            if(rc==SQLITE_ROW&&sqlite3_column_text(q,0))
                value=[NSString stringWithUTF8String:(const char*)sqlite3_column_text(q,0)];
        }
        sqlite3_finalize(q);
        return value;
    }
    bool put(NSString *key,NSString *value){
        if(![value isKindOfClass:NSString.class]||value.length>128*1024*1024)return false;
        sqlite3_stmt *q=nullptr;
        if(sqlite3_prepare_v2(db,"INSERT OR REPLACE INTO slots(k,v) VALUES(?,?)",-1,&q,nullptr)!=SQLITE_OK)return false;
        bool ok=sqlite3_bind_text(q,1,key.UTF8String,-1,SQLITE_TRANSIENT)==SQLITE_OK&&
          sqlite3_bind_text(q,2,value.UTF8String,-1,SQLITE_TRANSIENT)==SQLITE_OK&&sqlite3_step(q)==SQLITE_DONE;
        sqlite3_finalize(q);
        return ok;
    }
    bool erase(NSString *key){
        sqlite3_stmt *q=nullptr;
        if(sqlite3_prepare_v2(db,"DELETE FROM slots WHERE k=?",-1,&q,nullptr)!=SQLITE_OK)return false;
        bool ok=sqlite3_bind_text(q,1,key.UTF8String,-1,SQLITE_TRANSIENT)==SQLITE_OK&&sqlite3_step(q)==SQLITE_DONE;
        sqlite3_finalize(q);
        return ok;
    }
};
extern "C" NSMutableDictionary *magiaBootstrap33(void){
    DB33 db;
    if(db.open()){
        NSString *index=db.get(@"index");
        if(index.length){
            NSDictionary *meta=[NSJSONSerialization JSONObjectWithData:[index dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
            if([meta isKindOfClass:NSDictionary.class]){
                NSString *key=[@"auto_" stringByAppendingFormat:@"%@",meta[@"active"]];
                NSString *snapshot=validKey(key)?db.get(key):nil;
                if(snapshot.length)return [@{@"auto":snapshot} mutableCopy];
            }
        }
    }
    return [NSMutableDictionary dictionaryWithContentsOfFile:legacyPath()]?:[NSMutableDictionary dictionary];
}
static id store33(NSDictionary *b){
    DB33 db;
    if(!db.open())return nil;
    NSString *op=b[@"op"],*key=b[@"slot"];
    if([op isEqual:@"get"]&&validKey(key))return db.get(key,[b[@"presenceOnly"] isEqual:@YES]);
    if([op isEqual:@"legacy"]&&[db.get(@"index") isEqual:@""]){
        if(![NSFileManager.defaultManager fileExistsAtPath:legacyPath()])return @{};
        return [NSDictionary dictionaryWithContentsOfFile:legacyPath()];
    }
    if(![op isEqual:@"commit"]||![b[@"values"] isKindOfClass:NSDictionary.class]||!db.sql("BEGIN IMMEDIATE"))return nil;
    NSDictionary *changes=b[@"values"];
    bool ok=[db.get(@"rev") isEqual:b[@"rev"]]&&changes.count>0;
    NSString *next=NSUUID.UUID.UUIDString;
    // A removed slot and its backups must disappear in the same index CAS.
    // Only allow deleting all four records of the previously active slot.
    NSMutableSet *removed=[NSMutableSet set];
    for(NSString *name in changes){
        if(!ok||!validKey(name)){ok=false;break;}
        if([changes[name] isEqual:@""])[removed addObject:name];
    }
    if(ok&&removed.count){
        NSString *before=db.get(@"index"),*after=changes[@"index"];
        if(!before.length||![after isKindOfClass:NSString.class])ok=false;
        if(ok){
            NSDictionary *old=[NSJSONSerialization JSONObjectWithData:[before dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
            NSDictionary *updated=[NSJSONSerialization JSONObjectWithData:[after dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
            NSString *slot=[old isKindOfClass:NSDictionary.class]?old[@"active"]:nil;
            ok=[slot isKindOfClass:NSString.class]&&[updated isKindOfClass:NSDictionary.class]&&
               [updated[@"items"] isKindOfClass:NSArray.class]&&removed.count==4&&changes.count==5;
            for(NSString *prefix in @[@"auto_",@"backup_",@"reset_",@"edit_"]){
                if(!ok||![removed containsObject:[prefix stringByAppendingString:slot]]){ok=false;break;}
            }
            bool active=false;
            if(ok)for(NSDictionary *item in updated[@"items"]){
                if(![item isKindOfClass:NSDictionary.class]||[item[@"id"] isEqual:slot]){ok=false;break;}
                if([item[@"id"] isEqual:updated[@"active"]])active=true;
            }
            ok=ok&&active;
        }
    }
    if(ok)for(NSString *name in changes){
        if(!([removed containsObject:name]?db.erase(name):db.put(name,changes[name]))){ok=false;break;}
    }
    if(ok&&db.put(@"rev",next)&&db.sql("COMMIT"))return next;
    db.sql("ROLLBACK");
    return nil;
}
static NSString *digest33(const std::string &s){
    unsigned char digest[CC_SHA256_DIGEST_LENGTH];
    CC_SHA256(s.data(),(CC_LONG)s.size(),digest);
    NSMutableString *hex=[NSMutableString string];
    for(auto c:digest)[hex appendFormat:@"%02x",c];
    return hex;
}
static NSData *zip33(NSDictionary *spec){
    NSDictionary *records=spec[@"files"];
    if(![records isKindOfClass:NSDictionary.class]||records.count>255)return nil;
    slotzip::Files files;
    NSMutableArray *entries=[NSMutableArray array];
    for(NSString *path in records){
        NSString *raw=records[path];
        if(![raw isKindOfClass:NSString.class]||[path isEqual:@"manifest.json"])return nil;
        auto &v=files[path.UTF8String];
        v.assign(raw.UTF8String,[raw lengthOfBytesUsingEncoding:NSUTF8StringEncoding]);
        [entries addObject:@{@"path":path,@"bytes":@(v.size()),@"sha256":digest33(v)}];
    }
    NSDictionary *meta=@{@"schema":@"MagiaOfflineSlotArchive/v1",@"version":@1,@"template":spec[@"preset"]?:@"",
                         @"label":spec[@"label"]?:@"",@"entries":entries};
    NSData *manifest=[NSJSONSerialization dataWithJSONObject:meta options:0 error:nil];
    if(!manifest)return nil;
    files["manifest.json"].assign((const char*)manifest.bytes,manifest.length);
    auto data=slotzip::write(files);
    if(slotzip::read((const uint8_t*)data.data(),data.size())!=files)return nil;
    return [NSData dataWithBytes:data.data() length:data.size()];
}
static NSDictionary *unzip33(NSURL *url){
    NSNumber *size=nil;
    if(![url getResourceValue:&size forKey:NSURLFileSizeKey error:nil]||!size||size.unsignedLongLongValue>160*slotzip::MB)return nil;
    NSData *data=[NSData dataWithContentsOfURL:url options:NSDataReadingMappedIfSafe error:nil];
    if(!data.length)return nil;
    if([url.pathExtension.lowercaseString isEqual:@"json"]){
        NSString *raw=[[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
        return raw?@{@"raw":raw}:nil;
    }
    auto files=slotzip::read((const uint8_t*)data.bytes,data.length);
    auto &v=files.at("manifest.json");
    NSDictionary *m=[NSJSONSerialization JSONObjectWithData:[NSData dataWithBytes:v.data() length:v.size()] options:0 error:nil];
    if(![m isKindOfClass:NSDictionary.class]||![m[@"schema"] isEqual:@"MagiaOfflineSlotArchive/v1"]||
       ![m[@"version"] isEqual:@1]||![m[@"entries"] isKindOfClass:NSArray.class]||
       [m[@"entries"] count]+1!=files.size())return nil;
    NSMutableDictionary *contents=[NSMutableDictionary dictionary];
    NSMutableSet *seen=[NSMutableSet set];
    for(NSDictionary *item in m[@"entries"]){
        if(![item isKindOfClass:NSDictionary.class])return nil;
        NSString *key=item[@"path"];
        if(![key isKindOfClass:NSString.class]||[seen containsObject:key]||[key isEqual:@"manifest.json"])return nil;
        [seen addObject:key];
        const auto &raw=files.at(key.UTF8String);
        if(![item[@"bytes"] isEqual:@(raw.size())]||![item[@"sha256"] isEqual:digest33(raw)])return nil;
        if([key hasPrefix:@"native/"])continue; // never inject Android checkpoints into the CN engine
        NSString *str=[[NSString alloc] initWithBytes:raw.data() length:raw.size() encoding:NSUTF8StringEncoding];
        if(!str)return nil;
        contents[key]=str;
    }
    if(![m[@"label"] isKindOfClass:NSString.class]||![m[@"template"] isKindOfClass:NSString.class])return nil;
    return @{@"label":m[@"label"],@"preset":m[@"template"],@"files":contents};
}

@interface MagiaSlotPicker : NSObject<UIDocumentPickerDelegate>
@property(nonatomic,copy) SlotReply reply;
@property(nonatomic,strong) NSURL *temporary;
@property(nonatomic,assign) BOOL verifyExport69;
@end
static MagiaSlotPicker *picker33;
@implementation MagiaSlotPicker
- (void)finish:(id)value error:(NSString *)message {
    if(self!=picker33)return;
    if(self.temporary)[NSFileManager.defaultManager removeItemAtURL:self.temporary error:nil];
    SlotReply reply=self.reply;
    picker33=nil;
    reply(value,message);
}
- (void)documentPickerWasCancelled:(UIDocumentPickerViewController *)controller {
    [self finish:@0 error:nil];
}
- (void)documentPicker:(UIDocumentPickerViewController *)controller didPickDocumentsAtURLs:(NSArray<NSURL *> *)urls {
    if(self.temporary&&self.verifyExport69&&urls.count){
        // Verify the provider's copy against the temporary export before
        // clearing any history. Unreadable exports leave the source untouched.
        NSURL *url=urls.firstObject;
        dispatch_async(slotQueue(),^{
            BOOL scoped=[url startAccessingSecurityScopedResource];
            NSFileCoordinator *coordinator=[[NSFileCoordinator alloc] initWithFilePresenter:nil];
            __block BOOL verified=NO;
            NSError *error=nil;
            [coordinator coordinateReadingItemAtURL:url options:0 error:&error byAccessor:^(NSURL *copyURL){
                verified=[NSFileManager.defaultManager contentsEqualAtPath:self.temporary.path andPath:copyURL.path];
            }];
            if(scoped)[url stopAccessingSecurityScopedResource];
            BOOL ok=verified&&!error;
            dispatch_async(dispatch_get_main_queue(),^{
                [self finish:@(ok) error:ok?nil:@"无法校验导出的备份，未清理记录。请换用本机可读的文件夹。"];
            });
        });
        return;
    }
    if(self.temporary||!urls.count){[self finish:@(urls.count>0) error:nil];return;}
    NSURL *url=urls.firstObject;
    dispatch_async(slotQueue(),^{
        NSDictionary *value=nil;
        try {value=unzip33(url);}catch(...){}
        dispatch_async(dispatch_get_main_queue(),^{[self finish:value error:value?nil:@"存档格式或完整性校验失败"];});
    });
}
- (void)show:(WKWebView *)view {
    UIViewController *vc=view.window.rootViewController;
    while(vc.presentedViewController)vc=vc.presentedViewController;
    if(!vc||!vc.view.window||vc.isBeingDismissed){[self finish:nil error:@"文件窗口不可用"];return;}
    UIDocumentPickerViewController *picker;
    if(@available(iOS 14.0,*)){
        if(self.temporary)picker=[[UIDocumentPickerViewController alloc] initForExportingURLs:@[self.temporary] asCopy:YES];
        else picker=[[UIDocumentPickerViewController alloc] initForOpeningContentTypes:@[UTTypeZIP,UTTypeJSON] asCopy:YES];
    }else{[self finish:nil error:@"需要 iOS 14"];return;}
    picker.delegate=self;
    picker.modalPresentationStyle=UIModalPresentationFullScreen;
    [vc presentViewController:picker animated:YES completion:nil];
}
@end
static void menu33(WKWebView *view,NSDictionary *b,SlotReply reply,int retries){
    UIViewController *vc=view.window.rootViewController;
    while(vc.presentedViewController)vc=vc.presentedViewController;
    if(!vc||!vc.view.window||vc.isBeingDismissed||vc.isBeingPresented||[vc isKindOfClass:UIAlertController.class]){
        if(!retries){reply(@{@"index":@(-1)},nil);return;}
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW,100*NSEC_PER_MSEC),dispatch_get_main_queue(),^{
            menu33(view,b,reply,retries-1);
        });
        return;
    }
    NSArray *choices=b[@"choices"];
    if(![choices isKindOfClass:NSArray.class]||!choices.count||![b[@"title"] isKindOfClass:NSString.class]||
       ![b[@"message"] isKindOfClass:NSString.class]){reply(nil,@"无效菜单");return;}
    UIAlertController *alert=[UIAlertController alertControllerWithTitle:b[@"title"] message:b[@"message"]
        preferredStyle:UIAlertControllerStyleAlert];
    if([b[@"input"] isKindOfClass:NSString.class]){
        [alert addTextFieldWithConfigurationHandler:^(UITextField *field){
            field.text=b[@"input"];
            field.autocorrectionType=UITextAutocorrectionTypeNo;
            field.clearButtonMode=UITextFieldViewModeWhileEditing;
        }];
    }
    __weak UIAlertController *weakAlert=alert;
    for(NSUInteger i=0;i<choices.count;++i){
        if(![choices[i] isKindOfClass:NSString.class]){reply(nil,@"无效菜单");return;}
        [alert addAction:[UIAlertAction actionWithTitle:choices[i] style:UIAlertActionStyleDefault handler:^(UIAlertAction *action){
            NSString *text=weakAlert.textFields.firstObject.text?:@"";
            dispatch_after(dispatch_time(DISPATCH_TIME_NOW,350*NSEC_PER_MSEC),dispatch_get_main_queue(),^{
                reply(@{@"index":@(i),@"text":text},nil);
            });
        }]];
    }
    [vc presentViewController:alert animated:YES completion:nil];
}
extern "C" void magiaSlots33(WKWebView *view,NSDictionary *body,SlotReply reply){
    NSString *op=body[@"op"];
    if([op isEqual:@"editorView711"]||[op isEqual:@"titleView7119"]){
        // The local launcher's normal game surface can still be hidden during
        // the cold picker. Restore its exact visibility after the iframe closes.
        // The editor can be presented on top of the title. Keep two
        // snapshots so closing it cannot hide the still-active picker.
        static char editorVisibility,titleVisibility;
        const void *key7119=[op isEqual:@"titleView7119"]?&titleVisibility:&editorVisibility;
        NSNumber *hidden=objc_getAssociatedObject(view,key7119);
        if([body[@"open"] isEqual:@YES]){
            if(!hidden)objc_setAssociatedObject(view,key7119,@(view.hidden),OBJC_ASSOCIATION_RETAIN_NONATOMIC);
            view.hidden=NO;
        }else if(hidden){
            view.hidden=hidden.boolValue;
            objc_setAssociatedObject(view,key7119,nil,OBJC_ASSOCIATION_RETAIN_NONATOMIC);
        }
        reply(@YES,nil);return;
    }
    if([op isEqual:@"menu"]){menu33(view,body,reply,30);return;}
    if([op isEqual:@"import"]||[op isEqual:@"export"]){
        if(picker33){reply(nil,@"已有存档操作进行中");return;}
        MagiaSlotPicker *picker=[MagiaSlotPicker new];
        picker.reply=reply;
        picker.verifyExport69=[body[@"verify69"] isEqual:@YES];
        picker33=picker;
        if([op isEqual:@"import"]){[picker show:view];return;}
        dispatch_async(slotQueue(),^{
            NSString *raw=[body[@"raw"] isKindOfClass:NSString.class]?body[@"raw"]:nil;
            NSString *file=[NSString stringWithFormat:@"magia-save-%@.%@",NSUUID.UUID.UUIDString,raw?@"json":@"zip"];
            NSURL *url=[NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:file]];
            BOOL ok=NO;
            try {
                NSData *data=raw?[raw dataUsingEncoding:NSUTF8StringEncoding]:zip33(body);
                ok=[data writeToURL:url options:NSDataWritingAtomic error:nil];
            }catch(...){}
            dispatch_async(dispatch_get_main_queue(),^{
                if(!ok){[picker finish:nil error:@"未能生成存档包"];return;}
                picker.temporary=url;
                [picker show:view];
            });
        });
        return;
    }
    dispatch_async(slotQueue(),^{
        id result=nil;
        if([op isEqual:@"rev"]){DB33 db;if(db.open())result=db.get(@"rev");}
        else result=store33(body);
        dispatch_async(dispatch_get_main_queue(),^{reply(result,result?nil:@"读写存档失败，请检查空间或重新启动");});
    });
}
