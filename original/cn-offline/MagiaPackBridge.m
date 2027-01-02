#import "MagiaResources.h"
#include "MagiaDiagnostics56.h"
#import <Foundation/Foundation.h>
#import <WebKit/WebKit.h>
#import "MagiaNative22.h"
extern int magiaMovieVisible22(void);
extern int magiaGachaState551(void);
extern int magiaGachaSkip7112(int *pending);
#import <math.h>
#include <dirent.h>
extern int magiaPictureOpen(long long);
extern void magiaStage(NSString *, NSString *, BOOL, NSString *);

static NSArray<NSString *> *roots(void) {
    static NSArray *paths;
    static dispatch_once_t once;
    dispatch_once(&once,^{
        NSString *support=NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory,NSUserDomainMask,YES).firstObject;
        NSString *docs=NSSearchPathForDirectoriesInDomains(NSDocumentDirectory,NSUserDomainMask,YES).firstObject;
        paths=@[support,docs];
    });
    return paths;
}

#if MG_DIAGNOSTICS56
static void inventory(void) {
    for (NSString *path in @[@"madomagi/resource/image_native/bg",@"madomagi/magica/resource/image_native/bg",
                             @"madomagi/resource/sound_native",@"madomagi/resource/scenario",@"madomagi/packs"]) {
        int fd=mgOpen(roots().firstObject.fileSystemRepresentation,path.UTF8String,1);
        magiaStage(@"web",@"pack_layout",YES,[NSString stringWithFormat:@"dir=%@ present=%d",path,fd>=0]);
        if (fd>=0) close(fd);
    }
}
#endif

static BOOL numberInRange(id n, long long limit) {
    return [n isKindOfClass:NSNumber.class] && CFGetTypeID((__bridge CFTypeRef)n)!=CFBooleanGetTypeID()
        && [n doubleValue]>=0 && [n doubleValue]<=limit && [n doubleValue]==[n longLongValue];
}

#import <CoreGraphics/CoreGraphics.h>
#import <ImageIO/ImageIO.h>
// The CN waiting scene dereferences the sprite immediately. A PNG signature
// alone does not prove ImageIO can decode the data.
static BOOL mg22backImage(int parent) {
    int dir=openat(parent,"gacha",O_RDONLY|O_DIRECTORY|O_NOFOLLOW);
    if (dir<0) return NO;
    int fd=openat(dir,"Txt_Back.png",O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    close(dir);
    if (fd<0) return NO;
    struct stat st;
    BOOL valid=!fstat(fd,&st)&&S_ISREG(st.st_mode)&&st.st_size>=33&&st.st_size<=2097152;
    NSMutableData *data=valid?[NSMutableData dataWithLength:(NSUInteger)st.st_size]:nil;
    if (valid) valid=read(fd,data.mutableBytes,data.length)==st.st_size;
    close(fd);
    if (!valid) return NO;
    const unsigned char *b=data.bytes;
    if (b[16]||b[17]||b[18]>=16||b[20]||b[21]||b[22]>=16) return NO;
    CGImageSourceRef source=CGImageSourceCreateWithData((__bridge CFDataRef)data,NULL);
    if (!source) return NO;
    NSDictionary *options=@{(__bridge NSString *)kCGImageSourceShouldCacheImmediately:@YES};
    CGImageRef image=CGImageSourceCreateImageAtIndex(source,0,(__bridge CFDictionaryRef)options);
    valid=image && CGImageSourceGetStatusAtIndex(source,0)==kCGImageStatusComplete;
    if (image) CGImageRelease(image);
    CFRelease(source);
    return valid;
}

#import "MagiaMedia24.h"
#import "MagiaEffects251.h"
// Cocos exports can reference several textures with unrelated suffixes.
static BOOL backgroundReady23(int dir,NSString *file) {
    int fd=openat(dir,file.UTF8String,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    struct stat st;
    if(fd<0)return NO;
    if(!mg221valid(fd,file.UTF8String)||fstat(fd,&st)||st.st_size>16777216){close(fd);return NO;}
    NSMutableData *data=[NSMutableData dataWithLength:(NSUInteger)st.st_size];
    ssize_t n=pread(fd,data.mutableBytes,data.length,0);
    close(fd);
    if(n!=st.st_size)return NO;
    const uint8_t *bytes=data.bytes;
    while(n>0&&!bytes[n-1])n--;
    if(n<=0)return NO;
    data.length=(NSUInteger)n;
    NSDictionary *json=[NSJSONSerialization JSONObjectWithData:data options:0 error:NULL];
    if(![json isKindOfClass:NSDictionary.class])return NO;
    id files=json[@"config_file_path"];
    NSArray *list=[files isKindOfClass:NSString.class]?@[files]:files;
    // Some Cocos exports omit the atlas list. Require the matching numbered pairs.
    if(!files||([list isKindOfClass:NSArray.class]&&!list.count)){
        NSMutableArray *numbered=[NSMutableArray array];
        for(int i=0;i<64;i++){
            NSString *part=[NSString stringWithFormat:@"%@%d.plist",file.stringByDeletingPathExtension,i];
            if(!mg221has(dir,part.UTF8String))break;
            [numbered addObject:part];
        }
        list=numbered;
    }
    if(![list isKindOfClass:NSArray.class]||!list.count||list.count>64)return NO;
    for(NSString *relative in list){
        if(![relative isKindOfClass:NSString.class]||relative.length>440)return NO;
        NSString *part=[relative hasPrefix:@"./"]?[relative substringFromIndex:2]:relative;
        if([part hasPrefix:@"resource/image_native/bg/"]&&
           [part.lastPathComponent hasPrefix:file.stringByDeletingPathExtension])part=part.lastPathComponent;
        if(part.length>180||
           [part rangeOfString:@"^[a-zA-Z0-9_-]+[.]plist$" options:NSRegularExpressionSearch].location==NSNotFound)return NO;
        if(!validAtlas24(dir,part)){
            magiaStage(@"resource",@"atlas24",NO,part);
            return NO;
        }
    }
    return YES;
}

extern NSString *magiaSceneVoice(NSString *cue);
// Aggregate only. Don't pass receipts, reward lists or save information
// to the bridge. Only first-time character cards can select a movie in CN.
static void gachaSummary551(NSDictionary *body) {
    NSArray *ids=body[@"newIds"];
    if(![ids isKindOfClass:NSArray.class]||ids.count>10)return;
    for(NSString *key in @[@"total",@"cards",@"first",@"second",@"third"])
        if(!numberInRange(body[key],100))return;
    for(NSString *key in @[@"newRows",@"firstKeep",@"invalid"])
        if(body[key]&&!numberInRange(body[key],100))return;
    for(NSString *key in @[@"costume",@"cue",@"pose"])
        if(body[key]&&!numberInRange(body[key],999999))return;
    unsigned movies=0;
    for(id ident in ids){
        if(!numberInRange(ident,999999)||![ident unsignedIntValue])return;
        NSString *path=[NSString stringWithFormat:@"resource/movie/char/movie_%u.usm",[ident unsignedIntValue]];
        int fd=magiaResourceOpen(path.UTF8String);
        if(fd>=0){if(mg34usm(fd))movies++;close(fd);}
    }
    magiaStage(@"scene",@"gacha_draw551",movies==ids.count,[NSString stringWithFormat:
        @"total=%u cards=%u new=%lu movieFiles=%u direction=%u,%u,%u costume=%u cue=%u pose=%u newRows=%u firstKeep=%u invalid=%u",
        [body[@"total"] unsignedIntValue],[body[@"cards"] unsignedIntValue],
        (unsigned long)ids.count,movies,[body[@"first"] unsignedIntValue],
        [body[@"second"] unsignedIntValue],[body[@"third"] unsignedIntValue],
        [body[@"costume"] unsignedIntValue],[body[@"cue"] unsignedIntValue],
        [body[@"pose"] unsignedIntValue],[body[@"newRows"] unsignedIntValue],
        [body[@"firstKeep"] unsignedIntValue],[body[@"invalid"] unsignedIntValue]]);
}

static id packRequest(NSDictionary *body) {
    NSString *key=body[@"key"], *op=body[@"op"];
    if (![key isKindOfClass:NSString.class] || ![op isKindOfClass:NSString.class]) return nil;
    if ([key isEqual:@"31"] && [op isEqual:@"story"])return story31(body[@"id"]) ? @1 : @0;
    if ([key isEqual:@"52"] && [op isEqual:@"groupGuide7116"]) {
        NSString *ident=body[@"id"];
        if (![ident isKindOfClass:NSString.class] || ident.length!=4) return nil;
        int mask=mgGuideMask7116(ident.UTF8String,magiaResourceOpen);
        return mask<0 ? nil : @(mask);
    }
    if ([key isEqual:@"52"] && [op isEqual:@"generalPresent"]) {
        // An outfit may use the base actor's dialogue. Check the same two
        // sources as the web host, including installed scenario updates.
        NSString *ident=body[@"id"];
        if (![ident isKindOfClass:NSString.class] || ident.length!=6 ||
            [ident rangeOfString:@"[^0-9]" options:NSRegularExpressionSearch].location!=NSNotFound) return nil;
        NSString *path=[NSString stringWithFormat:@"resource/scenario/json/general/%@.json",ident];
        int fd=magiaResourceOpen(path.UTF8String);
        if (fd<0) fd=mgOpen(NSBundle.mainBundle.resourcePath.fileSystemRepresentation,
                            [@"offline-web/www/magica/" stringByAppendingString:path].UTF8String,0);
        if (fd<0) return @(-1);
        close(fd);
        return @1;
    }
    if ([key isEqual:@"23"] && [op isEqual:@"background"]) {
        NSString *name=body[@"name"];
        if (![name isKindOfClass:NSString.class] || name.length>110 ||
            [name rangeOfString:@"^(web|quest_top|story|quest)/[a-zA-Z0-9_-]+[.]ExportJson$" options:NSRegularExpressionSearch].location==NSNotFound) return @0;
        NSString *folder=[@"resource/image_native/bg/" stringByAppendingString:name.stringByDeletingLastPathComponent];
        NSString *file=name.lastPathComponent;
        NSString *bundle=NSBundle.mainBundle.resourcePath;
        BOOL ready=NO;
        for (NSString *root in [roots() arrayByAddingObject:bundle]) {
            for (NSString *prefix in ([root isEqual:bundle]?@[@""]:@[@"madomagi/",@"madomagi/magica/"])) {
                int dir=mgOpen(root.fileSystemRepresentation,[prefix stringByAppendingString:folder].UTF8String,1);
                if(dir<0)continue;
                if (![root isEqual:bundle]) mg22json(dir,file.UTF8String);
                BOOL present=mg221has(dir,file.UTF8String);
                ready=backgroundReady23(dir,file);
                if(!ready&&present)magiaStage(@"resource",@"bg_export27",NO,file);
                close(dir);
                if(ready)break;
            }
            if(ready)break;
        }
        if(MG_DIAGNOSTICS56||!ready)
            magiaStage(@"resource",@"background23",ready,[NSString stringWithFormat:@"asset=%@",name]);
        return @(ready?1:0);
    }
    if ([key isEqual:@"22"] && [op isEqual:@"duration"]) {
        NSString *cue=body[@"cue"];
        if (![cue isKindOfClass:NSString.class] || cue.length>60 ||
            [cue rangeOfString:@"^vo_(char_[0-9]+_[0-9]+|game_[0-9]+)_[0-9]+$" options:NSRegularExpressionSearch].location==NSNotFound) return @0;
        NSString *path=[NSString stringWithFormat:@"resource/sound_native/voice/%@_hca.hca",cue];
        int fd=magiaResourceOpen(path.UTF8String);
        if(fd<0)fd=mgOpen(NSBundle.mainBundle.resourcePath.fileSystemRepresentation,path.UTF8String,0);
        unsigned char h[24];
        int ms=fd>=0 && read(fd,h,sizeof h)==sizeof h ? mg22duration(h) : 0;
        if(fd>=0)close(fd);
        return @(ms);
    }
    if ([key isEqual:@"22"] && ([op isEqual:@"gacha"] || [op isEqual:@"mini"] || [op isEqual:@"enemyMini"] || [op isEqual:@"playerMini"])) {
        BOOL enemy=[op isEqual:@"enemyMini"];
        BOOL battle=enemy||[op isEqual:@"playerMini"];
        BOOL mini=battle||[op isEqual:@"mini"];
        if(!mini)gachaSummary551(body);
        NSString *ident=mini?body[@"id"]:nil;
        if(mini&&(![ident isKindOfClass:NSString.class]||ident.length!=6||
           [ident rangeOfString:@"[^0-9]" options:NSRegularExpressionSearch].location!=NSNotFound))return @0;
        int bundle=mgOpen(NSBundle.mainBundle.resourcePath.fileSystemRepresentation,
            mini?"resource/image_native/mini/anime":"resource/image_native/scene/gacha",1);
        NSArray *paths=nil;
        unsigned requested=battle&&numberInRange(body[@"forms"],7)?[body[@"forms"] unsignedIntValue]:0;
        if(!requested)requested=1;
        MG54Forms forms={0};
        NSMutableOrderedSet *all=battle?[NSMutableOrderedSet orderedSet]:nil;
        for(int pass=0;pass<(battle?2:1);pass++){
            if(battle&&!mg54missing(forms,pass))break;
            for(NSString *root in roots()){
                for(NSString *prefix in @[@"madomagi/resource/image_native/",@"madomagi/magica/resource/image_native/"]){
                    NSString *path=[prefix stringByAppendingString:mini?@"mini":@"scene"];
                    int parent=mgOpen(root.fileSystemRepresentation,path.UTF8String,1);
                    if(parent<0)continue;
                    if(battle)prepareBattle54(parent,bundle,ident,enemy,pass,&forms,all);
                    else paths=prepareForm34(parent,bundle,ident,NO,NO,0,NULL);
                    close(parent);
                    if(paths||(battle&&!mg54missing(forms,pass)))break;
                }
                if(paths||(battle&&!mg54missing(forms,pass)))break;
            }
            if(!paths&&mini&&bundle>=0){
                if(battle)prepareBattle54(-1,bundle,ident,enemy,pass,&forms,all);
                else paths=prepareForm34(-1,bundle,ident,NO,NO,0,NULL);
            }
        }
        if(battle){
            if(mg54ready(forms,requested))paths=all.array;
            if(MG_DIAGNOSTICS56||!paths||forms.flipped)
                magiaStage(@"resource",@"battle_forms54",paths!=nil,[NSString stringWithFormat:
                    @"id=%@ enemy=%d requested=%u present=%u ready=%u flipped=%u",
                    ident,enemy,requested,forms.present,forms.ready,forms.flipped]);
        }
        if(bundle>=0)close(bundle);
        if(MG_DIAGNOSTICS56||!mini||!paths)
            magiaStage(@"resource",@"native_art22",paths!=nil,[NSString stringWithFormat:@"mini=%d id=%@ effects=%lu",mini,ident?:@"-",(unsigned long)paths.count]);
        return @(paths!=nil);
    }
    if ([key isEqual:@"21"] && [op isEqual:@"archiveMovie7113"]) {
        // A cleared chapter unlocks the button even if the optional USM
        // isn't installed. Only accept quality variants of this exact file.
        NSString *name=body[@"name"];
        NSArray *movies=@[@"op_movie.usm",@"102005_epilogue.usm",@"102005_epilogue_mn.usm",
                          @"op_movie2.usm",@"103305_epilogue.usm"];
        if (![name isKindOfClass:NSString.class] || ![movies containsObject:name]) return nil;
        for (NSString *quality in @[@"",@"high/",@"low/"]) {
            NSString *path=[NSString stringWithFormat:@"resource/movie/other/%@%@",quality,name];
            int fd=magiaResourceOpen(path.UTF8String);
            if (fd<0) continue;
            BOOL valid=mg34usm(fd);
            close(fd);
            if (valid) {
                if (MG_DIAGNOSTICS56) magiaStage(@"resource",@"archive_movie7113",YES,path);
                return path;
            }
        }
        magiaStage(@"resource",@"archive_movie7113",NO,name);
        return @"";
    }
    if ([key isEqual:@"21"] && [op isEqual:@"opening"]) {
        const char *file="resource/movie/other/op_movie3.usm";
        int fd=-1;
        for (NSString *root in roots()) {
            for (NSString *prefix in @[@"madomagi/",@"madomagi/magica/"]) {
                NSString *rel=[prefix stringByAppendingString:@"resource/movie/other/op_movie3.usm"];
                fd=mgOpen(root.fileSystemRepresentation,rel.UTF8String,0);
                if (fd>=0) break;
            }
            if (fd>=0) break;
        }
        if (fd<0) fd=mgOpen(NSBundle.mainBundle.resourcePath.fileSystemRepresentation,file,0);
        unsigned char sig[4]={0};
        struct stat st={0};
        BOOL valid=fd>=0 && !fstat(fd,&st) && S_ISREG(st.st_mode) && st.st_size>32 && read(fd,sig,4)==4 && !memcmp(sig,"CRID",4);
        if (fd>=0) close(fd);
        if(MG_DIAGNOSTICS56||!valid)
            magiaStage(@"resource",@"scene_opening",valid,[NSString stringWithFormat:@"present=%d bytes=%lld",fd>=0,(long long)st.st_size]);
        return @(valid ? 1 : fd>=0 ? -1 : 0);
    }
    if ([key isEqual:@"21"] && [op isEqual:@"voice"]) {
        NSString *cue=body[@"cue"];
        if (![cue isKindOfClass:NSString.class] || cue.length>140 ||
            [cue rangeOfString:@"^fullvoice/section_(event_)?[0-9]+/vo_full_[A-Za-z0-9_-]+$" options:NSRegularExpressionSearch].location==NSNotFound) return nil;
        NSString *result=magiaSceneVoice(cue);
        if(MG_DIAGNOSTICS56||!result.length)
            magiaStage(@"resource",@"scene_voice",result.length>0,[NSString stringWithFormat:@"single23=%d remap=%d",[result hasPrefix:@"vo_mg23_"],result.length && ![cue isEqual:result]]);
        return result;
    }
    const MGPack *pack=mgPack(key.UTF8String);
    if (!pack || ![key isEqualToString:[NSString stringWithUTF8String:pack->key]]) return nil;
    if ([key isEqual:@"5"] && [op isEqual:@"models"]) {
        NSMutableSet *ids=[NSMutableSet set];
        NSString *bundle38=NSBundle.mainBundle.resourcePath;
        for (NSString *root in [roots() arrayByAddingObject:bundle38])
        for (NSString *prefix in ([root isEqual:bundle38] ? @[@"",@"magica/"] : @[@"madomagi/",@"madomagi/magica/"])) {
            for (NSString *folder in @[@"live2d_v4",@"live2d"]) {
                NSString *path=[prefix stringByAppendingFormat:@"resource/image_native/%@",folder];
                int fd=mgOpen(root.fileSystemRepresentation,path.UTF8String,1);
                if (fd<0) continue;
                DIR *dir=fdopendir(fd);
                if (!dir) {close(fd);continue;}
                struct dirent *item;
                while ((item=readdir(dir)) && ids.count<4096) {
                    if (strlen(item->d_name)!=6 || strspn(item->d_name,"0123456789")!=6) continue;
                    NSString *model=[NSString stringWithUTF8String:item->d_name];
                    NSString *file=[NSString stringWithFormat:@"%@/%@/model.moc3",path,model];
                    int f=mgOpen(root.fileSystemRepresentation,file.UTF8String,0);
                    if (f>=0) {if(mg221valid(f,"model.moc3"))[ids addObject:model];close(f);}
                }
                closedir(dir);
            }
        }
        return ids.allObjects;
    }
    if ([key isEqual:@"11"] && [op isEqual:@"picture"]) {
        if (!numberInRange(body[@"size"],8388608)) return nil;
        long long size=[body[@"size"] longLongValue];
        int fd=magiaPictureOpen(size);
        if (fd<0) return @"";
        off_t length=0;
        BOOL ok=mgCheckFile(fd,NULL,&length) && length==size;
        NSMutableData *data=ok?[NSMutableData dataWithLength:(NSUInteger)size]:nil;
        if (ok) ok=pread(fd,data.mutableBytes,(size_t)size,0)==size;
        close(fd);
        return ok?[data base64EncodedStringWithOptions:0]:@"";
    }
    BOOL status=[op isEqualToString:@"status"];
    BOOL loose=[op isEqualToString:@"background"] && [key isEqualToString:@"4"];
    if (!status && !loose && ![op isEqualToString:@"read"]) return nil;
    NSString *name=[NSString stringWithUTF8String:pack->file];
    NSArray *prefixes=@[@"madomagi/",@"madomagi/packs/",@"packs/",@"",@"madomagi/magica/"];
    if (loose) {
        name=body[@"name"];
        if (![name isKindOfClass:NSString.class] || name.length>150 ||
            [name rangeOfString:@"^(web|story|quest_top|quest)/[A-Za-z0-9_-]+[.](jpg|png)\\z"
                         options:NSRegularExpressionSearch].location==NSNotFound) return nil;
        prefixes=@[];
    }
    int fd=-1;
    off_t length=0;
    int source=0, invalid=0;
    if (loose) {
        NSString *relative=[@"resource/image_native/bg/" stringByAppendingString:name];
        fd=magiaResourceOpen(relative.UTF8String);
        if (fd>=0 && !mgCheckFile(fd,NULL,&length)) { close(fd); fd=-1; invalid++; }
        if (fd>=0) source=1;
    }
    for (NSString *root in roots()) {
        for (NSString *prefix in prefixes) {
            source++;
            NSString *relative=[prefix stringByAppendingString:name];
            fd=mgOpen(root.fileSystemRepresentation,relative.UTF8String,0);
            if (fd<0) continue;
            if (mgCheckFile(fd,loose?NULL:pack,&length)) break;
            invalid++;
            close(fd);
            fd=-1;
        }
        if (fd>=0) break;
    }
    if ((status || loose) && (MG_DIAGNOSTICS56 || invalid)) {
        static unsigned logged;
        if (invalid || logged++<48) magiaStage(@"web",@"pack_lookup",fd>=0||!invalid,[NSString stringWithFormat:
            @"key=%@ loose=%d found=%d source=%d invalid=%d",key,loose,fd>=0,fd<0?0:source,invalid]);
    }
    if (status) {
        if (fd>=0) close(fd);
        return @{@"ready":@(fd>=0),@"file":name,@"size":@(fd<0?0:length)};
    }
    if (fd<0) return loose ? @"" : nil;
    long long start=0,count=length;
    if (!loose) {
        id pos=body[@"offset"], n=body[@"size"];
        if (!numberInRange(pos,length) || !numberInRange(n,1048576) ||
            !mgRange(length,[pos longLongValue],[n longLongValue])) { close(fd); return nil; }
        start=[pos longLongValue];
        count=[n longLongValue];
    }
    NSMutableData *data=[NSMutableData dataWithLength:(NSUInteger)count];
    ssize_t got=pread(fd,data.mutableBytes,(size_t)count,start);
    close(fd);
    return got==count ? [data base64EncodedStringWithOptions:0] : nil;
}

API_AVAILABLE(ios(14.0))
@interface MagiaPackBridge : NSObject <WKScriptMessageHandlerWithReply>
@end
@implementation MagiaPackBridge
- (void)userContentController:(WKUserContentController *)controller
      didReceiveScriptMessage:(WKScriptMessage *)message
                 replyHandler:(void (^)(id,NSString *))reply {
    WKSecurityOrigin *origin=message.frameInfo.securityOrigin;
    NSURL *url=message.webView.URL;
    if (!message.frameInfo.mainFrame || ![origin.protocol isEqualToString:@"http"] ||
        ![origin.host isEqualToString:@"127.0.0.1"] || origin.port!=8982 ||
        ![url.scheme isEqualToString:@"http"] || ![url.host isEqualToString:@"127.0.0.1"] ||
        url.port.integerValue!=8982 || ![@[@"/magica/index.html",@"/magica/collection.html"] containsObject:url.path ?: @""] ||
        ![message.body isKindOfClass:NSDictionary.class]) {
        reply(nil,@"not_local");
        return;
    }
    NSDictionary *body=message.body;
    if ([body[@"key"] isEqual:@"60"] && [url.path isEqual:@"/magica/index.html"]) {
        extern id magiaReplayRequest60(WKWebView *,NSDictionary *);
        reply(magiaReplayRequest60(message.webView,body) ?: @0,nil);
        return;
    }
    if ([body[@"key"] isEqual:@"532"] && [url.path isEqual:@"/magica/index.html"]) {
        extern id magiaCheckpoint532(WKWebView *,NSDictionary *);
        reply(magiaCheckpoint532(message.webView,body) ?: @0,nil);
        return;
    }
    if ([body[@"key"] isEqual:@"33"] && [url.path isEqual:@"/magica/index.html"]) {
        extern void magiaSlots33(WKWebView *,NSDictionary *,void (^)(id,NSString *));
        magiaSlots33(message.webView,body,reply);
        return;
    }
    if ([@"24" isEqual:body[@"key"]] && [@"layers" isEqual:body[@"op"]]){
        extern void magiaLayers24(void);
        magiaLayers24();reply(@1,nil);return;
    }
    if ([@"22" isEqual:body[@"key"]] && [@"gachaState551" isEqual:body[@"op"]]) {
        if(!numberInRange(body[@"phase"],7)){reply(nil,@"invalid_phase");return;}
        int layer=magiaGachaState551(),phase=[body[@"phase"] intValue];
        int pending=-1,mode=layer>0?magiaGachaSkip7112(&pending):-1;
        magiaStage(@"scene",@"gacha_scene551",phase<=2||phase==4,
            [NSString stringWithFormat:@"phase=%d layer=%d skipMode=%d pending=%d",phase,layer,mode,pending]);
        reply(@(layer),nil);
        return;
    }
    if ([@"22" isEqual:body[@"key"]] && [@"movie" isEqual:body[@"op"]]) {
        int visible=magiaMovieVisible22();
        if(MG_DIAGNOSTICS56||visible!=1)
            magiaStage(@"scene",@"movie22",visible==1,[NSString stringWithFormat:@"visible=%d",visible]);
        reply(@(visible),nil);
        return;
    }
    static dispatch_queue_t queue;
    static dispatch_once_t once;
    dispatch_once(&once,^{
        queue=dispatch_queue_create("magia.pack.read",DISPATCH_QUEUE_SERIAL);
#if MG_DIAGNOSTICS56
        dispatch_async(queue,^{ inventory(); });
#endif
    });
    dispatch_async(queue,^{
        @autoreleasepool {
            id result=packRequest(body);
            dispatch_async(dispatch_get_main_queue(),^{
                reply(result,result ? nil : @"unsupported_or_unavailable");
            });
        }
    });
}
@end

void magiaInstallPacks(WKUserContentController *controller) {
    if (@available(iOS 14.0,*)) {
        @try {
            [controller addScriptMessageHandlerWithReply:[MagiaPackBridge new]
                                           contentWorld:WKContentWorld.pageWorld name:@"magiaPacks"];
            magiaStage(@"web",@"pack_bridge",YES,@"mode=local22");
        } @catch (NSException *e) {
            magiaStage(@"web",@"pack_bridge",NO,@"registration_failed");
        }
    } else magiaStage(@"web",@"pack_bridge",NO,@"requires_ios14");
}
