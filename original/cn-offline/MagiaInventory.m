#include <sys/param.h>
#include <stdbool.h>
#include <stddef.h>
#include "MagiaDiagnostics56.h"
// V22.1. Prepare non-overwriting aliases after import, outside the UI thread.
#import <Foundation/Foundation.h>
#import "MagiaResources.h"
#import "MagiaNative22.h"
#import "MagiaVoice23.h"
#import "MagiaQuestEffects521.h"
#import "MagiaMovieFrames54.h"
#include <sqlite3.h>
#include <zlib.h>
#ifndef MAGIA_BUILD_ID
#define MAGIA_BUILD_ID "development"
#endif
extern void magiaStage(NSString *,NSString *,BOOL,NSString *);

static NSString *basePath(void) {
    return [NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory,NSUserDomainMask,YES).firstObject
        stringByAppendingPathComponent:@"madomagi"];
}
@interface MagiaIndexLock : NSObject
@end
@implementation MagiaIndexLock
@end
static NSDictionary *bgIndex;
// Only unique candidates are returned. The web reader checks the full SHA-256.
int magiaPictureOpen(long long size) {
    NSString *key=[NSString stringWithFormat:@"pic/%lld",size];
    NSString *path;
    @synchronized ([MagiaIndexLock class]) { path=bgIndex[key]; }
    if (![path isKindOfClass:NSString.class] || ![path hasPrefix:@"resource/scenario/img/"]) return -1;
    return mgResourceAt(basePath().fileSystemRepresentation,path.UTF8String);
}

static NSString *bgKey(NSString *relative) {
    if ([relative hasPrefix:@"magica/"]) relative=[relative substringFromIndex:7];
    if (![relative hasPrefix:@"resource/image_native/bg/"]) return nil;
    NSArray *parts=relative.pathComponents;
    if (parts.count<5 || ![@[@"web",@"story",@"quest_top",@"quest"] containsObject:parts[3]]) return nil;
    if (![@[@"jpg",@"png",@"jpeg"] containsObject:relative.pathExtension.lowercaseString]) return nil;
    return [[parts[3] stringByAppendingPathComponent:relative.lastPathComponent] lowercaseString];
}

static NSString *voiceName23(NSString *path,NSString *fallback) {
    NSString *section=path.stringByDeletingLastPathComponent.lastPathComponent;
    char alias[256];
    for(NSString *folder in @[@"resource/sound_native",@"magica/resource/sound_native"]){
        int sound=mgOpen(basePath().fileSystemRepresentation,folder.UTF8String,1);
        if(sound<0)continue;
        int ok=mg23voice(sound,section.UTF8String,path.lastPathComponent.UTF8String,alias);
        close(sound);
        if(ok)return [NSString stringWithUTF8String:alias];
    }
    return fallback;
}

NSString *magiaSceneVoice(NSString *cue) {
    if (![cue.lastPathComponent hasPrefix:@"vo_full_"]) return @"";
    NSString *prefix=@"resource/sound_native/";
    NSString *leaf=cue.lastPathComponent;
    NSString *number=[[leaf substringFromIndex:8] componentsSeparatedByCharactersInSet:NSCharacterSet.decimalDigitCharacterSet.invertedSet].firstObject;
    NSMutableOrderedSet *choices=[NSMutableOrderedSet orderedSetWithObject:cue];
    if (number.length>=6) {
        for (NSString *kind in @[@"section_",@"section_event_"]) {
            [choices addObject:[NSString stringWithFormat:@"fullvoice/%@%@/%@",kind,number,leaf]];
        }
    }
    for (NSString *choice in choices) {
        for (NSString *suffix in @[@"_hca.hca",@".hca"]) {
            NSString *path=[[prefix stringByAppendingString:choice] stringByAppendingString:suffix];
            int fd=magiaResourceOpen(path.UTF8String);
            if(fd<0)fd=mgOpen(NSBundle.mainBundle.resourcePath.fileSystemRepresentation,path.UTF8String,0);
            if(fd>=0){close(fd);return voiceName23(path,choice);}
        }
    }
    for (NSString *suffix in @[@"_hca.hca",@".hca"]) {
        NSString *path=[[prefix stringByAppendingString:cue] stringByAppendingString:suffix];
        int fd;
        NSString *candidate;
        NSString *key=[@"voice/" stringByAppendingString:path.lastPathComponent.stringByDeletingPathExtension];
        @synchronized ([MagiaIndexLock class]) { candidate=bgIndex[key]; }
        if (![candidate isKindOfClass:NSString.class] || ![candidate hasPrefix:@"resource/sound_native/fullvoice/section_"] ||
            ![candidate.lastPathComponent isEqual:path.lastPathComponent]) continue;
        fd=mgResourceAt(basePath().fileSystemRepresentation,candidate.UTF8String);
        if (fd<0) continue;
        close(fd);
        return voiceName23(candidate,[candidate substringWithRange:NSMakeRange(prefix.length,candidate.length-prefix.length-suffix.length)]);
    }
    return @"";
}

extern int magiaWebIndexOpen(const char *rel);
extern void magiaWebIndexBuild(void);

int magiaResourceOpen(const char *path) {
    if (!mgResourceAllowed(path)) return -1;
    NSString *base=basePath();
    int fd=magiaWebIndexOpen(path);
    if(fd>=0)return fd;
    fd=mgResourceAt(base.fileSystemRepresentation,path);
    if(fd>=0)return fd;
    NSString *relative=[NSString stringWithUTF8String:path];
    NSString *key=bgKey(relative);
    if (key) {
        NSString *candidate;
        @synchronized ([MagiaIndexLock class]) { candidate=bgIndex[key]; }
        if ([candidate isKindOfClass:NSString.class] && candidate.length && [bgKey(candidate) isEqual:key]) {
            fd=mgResourceAt(base.fileSystemRepresentation,candidate.UTF8String);
            if (fd>=0) return fd;
        }
    }
    NSString *docs=[NSSearchPathForDirectoriesInDomains(NSDocumentDirectory,NSUserDomainMask,YES).firstObject
        stringByAppendingPathComponent:@"madomagi"];
    fd=mgResourceAt(docs.fileSystemRepresentation,path);
    if (fd>=0) return fd;
    // Original CN art such as card/frame lives outside offline-web/www.
    BOOL image=[@[@"png",@"jpg",@"jpeg"] containsObject:relative.pathExtension.lowercaseString];
    NSString *bundle=NSBundle.mainBundle.resourcePath;
    char mapped[512];
    int family=mg221map(path,mapped);
    if (image||family>=0||mg221suffix(path,".usm")) fd=mgResourceAt(bundle.fileSystemRepresentation,path);
    if (fd>=0) return fd;
    if (family>=0) {
        fd=mg221fallback(base.fileSystemRepresentation,path);
        if(fd<0)fd=mg221fallback(docs.fileSystemRepresentation,path);
        if(fd<0)fd=mg221fallback(bundle.fileSystemRepresentation,path);
        if(!MG_DIAGNOSTICS56 && fd>=0)return fd;
        static unsigned counts[MG221_COUNT][2];
        BOOL log;
        @synchronized ([MagiaIndexLock class]) {log=counts[family][fd>=0]++<12;}
        if(log)magiaStage(@"resource",@"path221_lookup",fd>=0,
            [NSString stringWithFormat:@"family=%s hit=%d file=%@",mg221Families[family].legacy,fd>=0,relative.lastPathComponent]);
        return fd;
    }
    if ([relative hasPrefix:@"resource/image_web/"]) {
        NSString *gallery=[bundle stringByAppendingPathComponent:@"resource/standalone_collection"];
        fd=mgResourceAt(gallery.fileSystemRepresentation,path);
        if(fd>=0)return fd;
        return mgGuideBundle7116(bundle.fileSystemRepresentation,path);
    }
    return -1;
}

// CriMovieLayer resolves the selected clip again through FileUtils. Give
// it the verified full path to the same file, including split installs.
bool magiaBattlePath63(const char *relative,char *path,size_t size){
    static const char prefix[]="resource/image_native/mini/movie/movie_";
    if(!relative||!path||size<MAXPATHLEN)return false;
    // Resolve the two supplemental Cocos files by exact name. In full
    // comparison builds they live at the same path in the application.
    if(!strcmp(relative,"resource/image_native/bg/quest/quest_diagonal67.plist")||
       !strcmp(relative,"resource/image_native/bg/quest/quest_diagonal67.png")){
        NSString *docs=[NSSearchPathForDirectoriesInDomains(NSDocumentDirectory,NSUserDomainMask,YES).firstObject
            stringByAppendingPathComponent:@"madomagi"];
        int fd=mgResourceAt(basePath().fileSystemRepresentation,relative);
        if(fd<0)fd=mgResourceAt(docs.fileSystemRepresentation,relative);
        if(fd<0)fd=mgResourceAt(NSBundle.mainBundle.resourcePath.fileSystemRepresentation,relative);
        if(fd<0)return false;
        bool ok=fcntl(fd,F_GETPATH,path)==0&&path[0]=='/';
        close(fd);
        return ok;
    }
    if(strncmp(relative,prefix,sizeof prefix-1)||
       strchr(relative+sizeof prefix-1,'/')||!mg221suffix(relative,".usm"))return false;
    int fd=magiaResourceOpen(relative);
    if(fd<0)return false;
    bool ok=mg34usm(fd)&&fcntl(fd,F_GETPATH,path)==0&&path[0]=='/';
    close(fd);
    return ok;
}

static NSString *textAt(sqlite3_stmt *s,int i) {
    const unsigned char *value=sqlite3_column_text(s,i);
    return value ? ([NSString stringWithUTF8String:(const char *)value] ?: @"") : @"";
}
static BOOL identifier(NSString *v) {
    return v.length && v.length<=64 && [v rangeOfString:@"[^A-Za-z0-9_]" options:NSRegularExpressionSearch].location==NSNotFound;
}
static NSDictionary *inspectDatabase(NSString *root) {
    NSString *file=[root stringByAppendingPathComponent:@"madomagi.db"];
    struct stat st;
    if (lstat(file.fileSystemRepresentation,&st) || !S_ISREG(st.st_mode)) return @{@"state":@"absent"};
    NSString *uri=[[[NSURL fileURLWithPath:file] absoluteString] stringByAppendingString:@"?immutable=1&mode=ro"];
    sqlite3 *db=NULL;
    int rc=sqlite3_open_v2(uri.UTF8String,&db,SQLITE_OPEN_READONLY|SQLITE_OPEN_URI,NULL);
    sqlite3_stmt *tables=NULL;
    if (!rc) rc=sqlite3_prepare_v2(db,"SELECT name FROM sqlite_master WHERE type='table' AND sql NOT LIKE 'CREATE VIRTUAL%' LIMIT 128",-1,&tables,NULL);
    NSMutableDictionary *schema=[NSMutableDictionary dictionary];
    int matched=0,sampled=0;
    NSMutableDictionary *counts=[NSMutableDictionary dictionary];
    while (!rc && (rc=sqlite3_step(tables))==SQLITE_ROW) {
        rc=0;
        NSString *name=textAt(tables,0);
        if (!identifier(name)) continue;
        sqlite3_stmt *cols=NULL;
        NSString *sql=[NSString stringWithFormat:@"PRAGMA table_info(\"%@\")",name];
        if (sqlite3_prepare_v2(db,sql.UTF8String,-1,&cols,NULL)) continue;
        NSMutableArray *list=[NSMutableArray array];
        while (sqlite3_step(cols)==SQLITE_ROW && list.count<128) {
            NSString *col=textAt(cols,1);
            if (!identifier(col)) continue;
            [list addObject:col];
            if (sampled>=128 || [col rangeOfString:@"path|file|url" options:NSRegularExpressionSearch|NSCaseInsensitiveSearch].location==NSNotFound) continue;
            // Never export rows. Only compare bounded resource path samples.
            NSString *query=[NSString stringWithFormat:
                @"SELECT v FROM (SELECT substr(\"%@\",1,512) AS v FROM \"%@\" LIMIT 4096) "
                 "WHERE instr(v,'/') OR instr(v,char(92)) OR instr(lower(v),'%%2f') LIMIT 128",col,name];
            int before=sampled,hits=matched;
            sqlite3_stmt *rows=NULL;
            if (!sqlite3_prepare_v2(db,query.UTF8String,-1,&rows,NULL)) {
                while (sampled<128 && sampled-before<32 && sqlite3_step(rows)==SQLITE_ROW) {
                    if (sqlite3_column_type(rows,0)!=SQLITE_TEXT) continue;
                    NSString *value=[[textAt(rows,0) componentsSeparatedByCharactersInSet:
                        [NSCharacterSet characterSetWithCharactersInString:@"?#"]] firstObject];
                    value=[(value.stringByRemovingPercentEncoding ?: value) stringByReplacingOccurrencesOfString:@"\\" withString:@"/"];
                    NSString *full=[@"/" stringByAppendingString:value ?: @""];
                    NSRange r=[full rangeOfString:@"/resource/"];
                    NSString *path=nil;
                    if (r.location!=NSNotFound) path=[full substringFromIndex:r.location+1];
                    else {
                        r=[full rangeOfString:@"/(image_native|image_web|scenario|sound_native|movie|live2d|image|model|effect|chara|sound)/"
                                     options:NSRegularExpressionSearch];
                        if (r.location!=NSNotFound) path=[@"resource/" stringByAppendingString:[full substringFromIndex:r.location+1]];
                    }
                    if (!path || !mgResourceAllowed(path.UTF8String)) continue;
                    sampled++;
                    int fd=mgResourceAt(root.fileSystemRepresentation,path.UTF8String);
                    if (fd>=0) { matched++; close(fd); }
                }
            }
            sqlite3_finalize(rows);
            counts[[NSString stringWithFormat:@"%@.%@",name,col]]=@{@"sampled":@(sampled-before),@"matched":@(matched-hits)};
        }
        sqlite3_finalize(cols);
        schema[name]=list;
    }
    sqlite3_finalize(tables);
    if (db) sqlite3_close(db);
    return @{@"state":rc==SQLITE_DONE?@"ok":@"unreadable",@"code":@(rc),@"tables":schema,
             @"columns":counts,@"sampled":@(sampled),@"matched":@(matched)};
}

static void add(NSMutableDictionary *map,NSString *key,unsigned long long bytes) {
    NSArray *old=map[key];
    map[key]=@[@([old[0] unsignedLongLongValue]+1),@([old[1] unsignedLongLongValue]+bytes)];
}
// Sample only a few headers per type. Signatures are not a decoder test.
static void sample(NSString *root,NSString *rel,NSString *ext,NSMutableDictionary *formats) {
    if (![@[@"jpg",@"png",@"acb",@"awb",@"moc3",@"json",@"exportjson"] containsObject:ext]) return;
    NSArray *old=formats[ext];
    int n=[old[0] intValue];
    if (n>=12) return;
    unsigned char b[64]={0};
    int fd=mgOpen(root.fileSystemRepresentation,rel.fileSystemRepresentation,0);
    ssize_t len=fd<0 ? -1 : read(fd,b,sizeof b-1);
    if (fd>=0) close(fd);
    BOOL match=NO;
    if (len>=4) {
        if ([ext isEqual:@"jpg"]) match=!memcmp(b,"\xff\xd8\xff",3);
        else if ([ext isEqual:@"png"]) match=!memcmp(b,"\x89PNG",4);
        else if ([ext isEqual:@"acb"]) match=!memcmp(b,"@UTF",4);
        else if ([ext isEqual:@"awb"]) match=!memcmp(b,"AFS2",4);
        else if ([ext isEqual:@"moc3"]) match=!memcmp(b,"MOC3",4);
        else {
            size_t prefix=!memcmp(b,"\xef\xbb\xbf",3)?3:0;
            unsigned char first=b[prefix+strspn((const char *)b+prefix," \t\n\r")];
            match=first=='{' || first=='[';
        }
    }
    formats[ext]=@[@(n+1),@([old[1] intValue]+(match?1:0))];
}
static void report(NSDictionary *data,BOOL cached) {
    NSDictionary *db=data[@"database"];
    magiaStage(@"resource",@"inventory_done",[data[@"errors"] intValue]==0,[NSString stringWithFormat:
        @"cached=%d files=%@ bytes=%@ dirs=%@ hash_like=%@ bg_keys=%@ errors=%@ db=%@ tables=%lu sampled=%@ matched=%@",
        cached,data[@"files"],data[@"bytes"],data[@"directories"],data[@"hash_like"],data[@"background_keys"],
        data[@"errors"],db[@"state"],(unsigned long)[db[@"tables"] count],db[@"sampled"] ?: @0,db[@"matched"] ?: @0]);
    for (NSString *group in @[@"image_native",@"sound_native",@"scenario",@"movie",@"live2d",@"model",@"effect",@"other"]) {
        NSArray *v=data[@"groups"][group];
        if (v) magiaStage(@"resource",@"inventory_group",YES,[NSString stringWithFormat:@"group=%@ files=%@ bytes=%@",group,v[0],v[1]]);
    }
}
#if MG_RESOURCE_AUDIT24
#import "MagiaAuditRun24.h"
#endif
static void scan(BOOL changed,BOOL slim) {
    NSFileManager *fm=NSFileManager.defaultManager;
    NSString *root=basePath();
    struct stat st;
    if (lstat(root.fileSystemRepresentation,&st) || !S_ISDIR(st.st_mode)) {
        magiaStage(@"resource",@"inventory_done",NO,@"root_missing=1");
        return;
    }
    NSString *cache=[NSSearchPathForDirectoriesInDomains(NSCachesDirectory,NSUserDomainMask,YES).firstObject stringByAppendingPathComponent:@"magia-index-24.plist"];
    NSString *out=[NSSearchPathForDirectoriesInDomains(NSDocumentDirectory,NSUserDomainMask,YES).firstObject stringByAppendingPathComponent:@"magia_inventory_v24.json"];
    NSMutableArray *stamp=[NSMutableArray array];
    for (NSString *part in @[@"",@"resource",@"magica",@"resource/image_native",@"resource/image_native/bg",@"resource/scenario/img",@"resource/sound_native/fullvoice",@"madomagi.db"]) {
        NSDictionary *attrs=[fm attributesOfItemAtPath:[root stringByAppendingPathComponent:part] error:nil];
        [stamp addObject:@[@((long long)([attrs[NSFileModificationDate] timeIntervalSince1970]*1000000.0)),attrs[NSFileSize] ?: @0,attrs[NSFileSystemFileNumber] ?: @0]];
    }
#if MG_RESOURCE_AUDIT24
    NSString *docs=out.stringByDeletingLastPathComponent;
    NSString *db24=[docs stringByAppendingPathComponent:@"magia_audit_v24.tsv.gz"];
    NSString *summary24=[docs stringByAppendingPathComponent:@"magia_audit_v24.json"];
    BOOL auditNeeded=changed||![fm fileExistsAtPath:db24]||![fm fileExistsAtPath:summary24]||
        ![[NSUserDefaults.standardUserDefaults stringForKey:@"mg.audit24"] isEqual:@MAGIA_BUILD_ID];
    if(auditNeeded)changed=YES;
#endif
    NSDictionary *old=changed ? nil : [NSDictionary dictionaryWithContentsOfFile:cache];
    if ([old[@"stamp"] isEqual:stamp] && [old[@"date"] isKindOfClass:NSDate.class] &&
        (slim||[old[@"date"] timeIntervalSinceNow]>-86400) && [fm fileExistsAtPath:out]) {
        @synchronized ([MagiaIndexLock class]) { bgIndex=old[@"index"]; }
        report(old[@"summary"],YES);
        return;
    }
    NSString *reason=changed?@"import_or_audit":!old?@"missing":![old[@"stamp"] isEqual:stamp]?@"stamp":@"expired_or_missing_report";
    magiaStage(@"resource",@"inventory_miss497",YES,reason);
    [fm removeItemAtPath:cache error:nil];
    magiaStage(@"resource",@"inventory_start",YES,@"bounded_header_samples=1");
    NSMutableDictionary *groups=[NSMutableDictionary dictionary],*exts=[NSMutableDictionary dictionary];
    NSMutableDictionary *formats=[NSMutableDictionary dictionary];
    NSMutableDictionary *tree=[NSMutableDictionary dictionary],*index=[NSMutableDictionary dictionary];
    NSMutableSet *linkedFiles=[NSMutableSet set];
    unsigned long long files=0,bytes=0,dirs=0,hashes=0;
    __block unsigned errors=0;
    NSArray *keys=@[NSURLIsDirectoryKey,NSURLIsSymbolicLinkKey,NSURLIsRegularFileKey,NSURLFileSizeKey,NSURLLinkCountKey];
#if MG_RESOURCE_AUDIT24
    MG24 audit={0};
    NSString *temporary=[NSTemporaryDirectory() stringByAppendingPathComponent:NSUUID.UUID.UUIDString];
    if(auditNeeded){
        magiaStage(@"resource",@"audit24_start",YES,@"background=1");
        begin24(&audit,root,temporary);
    }
#endif
    NSDirectoryEnumerator *walk=[fm enumeratorAtURL:[NSURL fileURLWithPath:root isDirectory:YES]
        includingPropertiesForKeys:keys options:0 errorHandler:^BOOL(NSURL *url,NSError *error){errors++;return YES;}];
    NSCharacterSet *nonHex=[[NSCharacterSet characterSetWithCharactersInString:@"abcdefABCDEF0123456789"] invertedSet];
    if (!walk) errors++;
    for (NSURL *url in walk) @autoreleasepool {
        NSDictionary *a=[url resourceValuesForKeys:keys error:nil];
        if (!a) {errors++;continue;}
        if ([a[NSURLIsSymbolicLinkKey] boolValue]) continue;
        if ([a[NSURLIsDirectoryKey] boolValue]) {dirs++;continue;}
        if (![a[NSURLIsRegularFileKey] boolValue]) continue;
        // Use enumerator depth rather than a string prefix (/private/var vs /var).
        NSArray *parts=url.path.pathComponents;
        NSUInteger depth=walk.level;
        if (!depth || depth>parts.count) {errors++;continue;}
        NSArray *tail=[parts subarrayWithRange:NSMakeRange(parts.count-depth,depth)];
        NSString *rel=[NSString pathWithComponents:tail];
        NSString *group=@"other";
        NSUInteger r=[tail indexOfObject:@"resource"];
        if (r!=NSNotFound && r+2<depth && identifier(tail[r+1])) group=tail[r+1];
        NSString *ext=url.pathExtension.lowercaseString;
        unsigned long long n=[a[NSURLFileSizeKey] unsignedLongLongValue];
#if MG_RESOURCE_AUDIT24
        if(audit.db)record24(&audit,@"support",rel,url,n,[a[NSURLLinkCountKey] intValue]);
#endif
        // Keep path counts, but count the bytes of native hard links only once.
        if ([group isEqual:@"movie"] || [rel hasPrefix:@"resource/image_native/"] || [rel hasPrefix:@"magica/resource/image_native/"]) {
            struct stat info;
            if(!lstat(url.fileSystemRepresentation,&info)&&info.st_nlink>1){
                NSNumber *inode=@(info.st_ino);
                if([linkedFiles containsObject:inode])n=0;
                else [linkedFiles addObject:inode];
            }
        }
        files++;bytes+=n;
        sample(root,rel,ext,formats);
        add(groups,group,n);
        add(exts,identifier(ext)?ext:@"other",n);
        NSString *stem=url.lastPathComponent.stringByDeletingPathExtension;
        if (stem.length>=16 && [stem rangeOfCharacterFromSet:nonHex].location==NSNotFound) hashes++;
        NSString *folder=rel.stringByDeletingLastPathComponent;
        if (!folder.length) folder=@".";
        add(tree,folder,n);
        NSString *key=bgKey(rel);
        NSString *normalized=[rel hasPrefix:@"magica/"]?[rel substringFromIndex:7]:rel;
        if ([normalized hasPrefix:@"resource/scenario/img/"] && [@[@"jpg",@"jpeg",@"png"] containsObject:ext])
            key=[NSString stringWithFormat:@"pic/%llu",n];
        if (n && [normalized hasPrefix:@"resource/sound_native/fullvoice/section_"] &&
            [stem hasPrefix:@"vo_full_"] && [ext isEqual:@"hca"])
            key=[@"voice/" stringByAppendingString:stem];
        if (key) {
            NSString *candidate=[rel hasPrefix:@"magica/"]?[rel substringFromIndex:7]:rel;
            index[key]=index[key]?@"":candidate; // Never guess ambiguous basenames.
        }
        if (!(files%25000)) magiaStage(@"resource",@"inventory_progress",YES,[NSString stringWithFormat:@"files=%llu",files]);
    }
    NSDictionary *data=@{@"files":@(files),@"bytes":@(bytes),@"directories":@(dirs),@"hash_like":@(hashes),
        @"errors":@(errors),@"background_keys":@([[index keysOfEntriesPassingTest:^BOOL(id k,id v,BOOL *stop){return ![k hasPrefix:@"pic/"] && ![k hasPrefix:@"voice/"];} ] count]),@"database":inspectDatabase(root),
        @"header_samples":formats,@"groups":groups,@"extensions":exts,@"directory_direct_counts":tree};
    @synchronized ([MagiaIndexLock class]) { bgIndex=[index copy]; }
#if MG_RESOURCE_AUDIT24
    if(auditNeeded){
        unsigned failures=errors;
        NSString *bundle=NSBundle.mainBundle.resourcePath;
        extra24(&audit,@"bundle",[bundle stringByAppendingPathComponent:@"resource"],&failures);
        extra24(&audit,@"web",[bundle stringByAppendingPathComponent:@"offline-web/www/magica/resource"],&failures);
        extra24(&audit,@"documents",[docs stringByAppendingPathComponent:@"madomagi"],&failures);
        if(finish24(&audit,temporary,db24,docs,failures))
            [NSUserDefaults.standardUserDefaults setObject:@MAGIA_BUILD_ID forKey:@"mg.audit24"];
    }
#endif
    NSData *json=[NSJSONSerialization dataWithJSONObject:data options:0 error:nil];
    BOOL saved=[json writeToFile:out atomically:YES];
    if (!errors && saved) {
        NSDictionary *snapshot=@{@"index":index,@"summary":data,@"stamp":stamp,@"date":[NSDate date]};
        NSError *error=nil;
        NSData *binary=[NSPropertyListSerialization dataWithPropertyList:snapshot
            format:NSPropertyListBinaryFormat_v1_0 options:0 error:&error];
        BOOL stored=binary && [binary writeToFile:cache options:NSDataWritingAtomic error:&error];
        magiaStage(@"resource",@"inventory_cache497",stored,error.localizedDescription ?: @"binary");

    }
    magiaStage(@"resource",@"inventory_file",saved,@"magia_inventory_v24.json");
    report(data,NO);
}
// Quest effects are read directly by the renderer. Prepare them only on
// the import worker, after the normal aliases for both prefixes exist.
static BOOL publishQuest521(NSString *base,NSString *bundle,BOOL *retry){
    NSString *state=[base.stringByDeletingLastPathComponent stringByAppendingPathComponent:@"MagiaUpdates43"];
    NSString *path=[state stringByAppendingPathComponent:@"quest521.plist"];
    NSMutableDictionary *owners=[[NSDictionary dictionaryWithContentsOfFile:path] mutableCopy]
        ?: [NSMutableDictionary dictionary];
    unsigned made=0,cached=0,invalid=0,failed=0;
    int orig=mgOpen(bundle.fileSystemRepresentation,MG221_ROOT "effect/quest",1);
    int external=mg55questOpen(bundle.fileSystemRepresentation,state.fileSystemRepresentation);
    BOOL retired=NO;
    for(NSString *prefix in @[@"",@"magica/"]){
        NSString *parent=[prefix stringByAppendingString:@"resource/image_native/effect/"];
        int dir=mgOpen(base.fileSystemRepresentation,[parent stringByAppendingString:@"quest_v2"].UTF8String,1);
        if(dir<0)continue;
        DIR *entries=fdopendir(dir);
        if(!entries){close(dir);failed++;continue;}
        int dst=mgOpen(base.fileSystemRepresentation,[parent stringByAppendingString:@"quest"].UTF8String,1);
        if(dst<0){closedir(entries);failed++;continue;}
        struct dirent *entry;
        while((entry=readdir(entries))) @autoreleasepool {
            const char *file=entry->d_name;
            if(!mg521name(file))continue;
            NSString *key=[prefix stringByAppendingString:[NSString stringWithUTF8String:file]];
            NSData *prior=owners[key];
            if(mg55questOriginal(dst,external,file)){
                // A previously assembled output may now be a native original.
                // Stop checking its obsolete source/side stamps on warm starts.
                if(prior){[owners removeObjectForKey:key];retired=YES;}
                continue;
            }
            MG521Proof proof={0};
            if([prior isKindOfClass:NSData.class]&&mg621proofSize(prior.length))
                [prior getBytes:&proof length:prior.length];
            int result=mg521file(dst,dirfd(entries),orig,file,&proof);
            if(result==MG521_WRITTEN){
                owners[key]=[NSData dataWithBytes:&proof length:sizeof proof];
                made++;
            }else if(result==MG521_CACHED)cached++;
            else if(result==MG521_INVALID||result==MG521_IO){
                if(result==MG521_INVALID)invalid++;else failed++;
                if(invalid+failed<=16)magiaStage(@"resource",@"quest_effect521",NO,
                    [NSString stringWithFormat:@"file=%s reason=%s",file,result==MG521_INVALID?"format":"io"]);
            }
        }
        closedir(entries);
        close(dst);
    }
    if(orig>=0)close(orig);
    if(external>=0)close(external);
    if((made||retired)&&![owners writeToFile:path atomically:YES])failed++;
    magiaStage(@"resource",@"quest_effects521",!invalid&&!failed,[NSString stringWithFormat:
        @"assembled=%u cached=%u invalid=%u failed=%u",made,cached,invalid,failed]);
    if((invalid||failed)&&retry)*retry=YES;
    return made>0;
}
// An in-place update does not change the directory mtimes in aliases51.
// Check only previously converted quest pairs, without opening their payloads
// or rescanning the whole resource tree. Parent changes use normal publication.
static BOOL questChanged54(NSString *base,NSString *state){
    NSString *path=[state stringByAppendingPathComponent:@"quest521.plist"];
    NSDictionary *owners=[NSDictionary dictionaryWithContentsOfFile:path];
    if(!owners.count)return NO;
    for(NSString *prefix in @[@"",@"magica/"]){
        NSString *parent=[prefix stringByAppendingString:@"resource/image_native/effect/"];
        int src=mgOpen(base.fileSystemRepresentation,[parent stringByAppendingString:@"quest_v2"].UTF8String,1);
        if(src<0)continue;
        int dst=mgOpen(base.fileSystemRepresentation,[parent stringByAppendingString:@"quest"].UTF8String,1);
        BOOL changed=NO;
        for(NSString *key in owners){
            if(![key isKindOfClass:NSString.class]||![key hasPrefix:prefix])continue;
            const char *file=[key substringFromIndex:prefix.length].UTF8String;
            if(!mg521name(file))continue;
            NSData *data=owners[key];
            MG521Proof proof={0};
            if(![data isKindOfClass:NSData.class]||!mg621proofSize(data.length))continue;
            [data getBytes:&proof length:data.length];
            if(mg521unchanged(dst,file,proof.output)&&!mg54inputs(src,file,&proof)){
                changed=YES;
                break;
            }
        }
        if(dst>=0)close(dst);
        close(src);
        if(changed)return YES;
    }
    return NO;
}
// A mini or gacha request can materialize files in a legacy directory.
// Keep both sides of each mapping in the receipt so lost aliases still heal.
enum { MGMovies52=1u<<MG221_COUNT, MGStory717=MGMovies52<<1, MGAll52=(MGStory717<<1)-1 };
static const char *const storyDirs717[]={
    MG221_ROOT "effect/story", MG221_ROOT "effect/story/general",
    "magica/" MG221_ROOT "effect/story", "magica/" MG221_ROOT "effect/story/general"
};
enum { MGStoryDirCount717=sizeof storyDirs717/sizeof *storyDirs717 };
// Bump only when the rules for publishing aliases change. The verified51
// receipt already changes for modified plan/base/external/bundle inputs.
enum { MGAliasRules551=3 };
typedef uint64_t MGIdentity52[5];
typedef struct {
    uint64_t rules;
    MGIdentity52 common[3],source[MG221_COUNT][2],legacy[MG221_COUNT][2],movies[12];
    MGIdentity52 story[MGStoryDirCount717];
} MGAliases52;

static void aliasStat52(struct stat st,MGIdentity52 id52){
    id52[0]=st.st_dev;id52[1]=st.st_ino;id52[2]=st.st_mtime;id52[3]=st.st_size;
#ifdef __APPLE__
    id52[4]=st.st_mtimespec.tv_nsec;
#else
    id52[4]=st.st_mtim.tv_nsec;
#endif
}

static int aliasIdentity52(const char *path,MGIdentity52 id52,int file,int required){
    struct stat st;
    if(lstat(path,&st))return !required&&errno==ENOENT;
    if(file?!S_ISREG(st.st_mode):!S_ISDIR(st.st_mode))return 0;
    aliasStat52(st,id52);
    return 1;
}

// Both prefixes belong to the same family. Missing optional roots are zeros.
static int aliasStamp52(const char *base,const char *state,MGAliases52 *out){
    char path[1024];
    memset(out,0,sizeof *out);
    out->rules=MGAliasRules551;
    if(strlen(base)>sizeof path-128||strlen(state)>sizeof path-128)return 0;
    if(!aliasIdentity52(base,out->common[0],0,1))return 0;
    const char *markers[]={"installed.plist","verified51.plist"};
    const char *prefix[]={"resource","magica/resource"};
    const char *movies[]={"char","char/low","char/high","other","other/low","other/high"};
    for(int p=0;p<2;p++){
        snprintf(path,sizeof path,"%s/%s",state,markers[p]);
        if(!aliasIdentity52(path,out->common[p+1],1,1))return 0;
        for(int i=0;i<(int)MG221_COUNT;i++){
            MG221Family f=mg221Families[i];
            snprintf(path,sizeof path,"%s/%s/image_native/%s%s",base,prefix[p],f.parent,f.current);
            if(!aliasIdentity52(path,out->source[i][p],0,0))return 0;
            snprintf(path,sizeof path,"%s/%s/image_native/%s%s",base,prefix[p],f.parent,f.legacy);
            if(!aliasIdentity52(path,out->legacy[i][p],0,0))return 0;
        }
        for(int i=0;i<6;i++){
            snprintf(path,sizeof path,"%s/%s/movie/%s",base,prefix[p],movies[i]);
            if(!aliasIdentity52(path,out->movies[6*p+i],0,0))return 0;
        }
    }
    // Open each component without following links. An inaccessible optional
    // story folder must not invalidate the other families' receipt.
    for(int i=0;i<MGStoryDirCount717;i++){
        int dir=mgOpen(base,storyDirs717[i],1);
        if(dir<0){
            if(errno!=ENOENT)out->story[i][0]=UINT64_MAX;
            continue;
        }
        struct stat st;
        if(fstat(dir,&st))out->story[i][0]=UINT64_MAX;
        else aliasStat52(st,out->story[i]);
        close(dir);
    }
    return 1;
}

static unsigned aliasMask52(const MGAliases52 *old,const MGAliases52 *now){
    if(!old||memcmp(old->common,now->common,sizeof old->common))return MGAll52;
    // V71.6 stored the same prefix through movies. Reuse the verified
    // families on upgrade while always visiting the new story directories.
    int upgrade=(old->rules==1||old->rules==2)&&now->rules==3;
    if(!upgrade&&old->rules!=now->rules)return MGAll52;
    unsigned mask=memcmp(old->movies,now->movies,sizeof old->movies)?MGMovies52:0;
    if(upgrade||memcmp(old->story,now->story,sizeof old->story))mask|=MGStory717;
    for(int i=0;i<(int)MG221_COUNT;i++)
        if(memcmp(old->source[i],now->source[i],sizeof old->source[i])||
           memcmp(old->legacy[i],now->legacy[i],sizeof old->legacy[i]))mask|=1u<<i;
    return mask;
}

// Linking can add directory entries. It cannot replace a directory.
static int aliasDirsStable52(const MGIdentity52 *a,const MGIdentity52 *b,int count){
    for(int i=0;i<count;i++)
        if(a[i][1]&&(a[i][0]!=b[i][0]||a[i][1]!=b[i][1]))return 0;
    return 1;
}

// Never certify a changed input or an unvisited directory during a repair.
static int aliasStable52(const MGAliases52 *before,const MGAliases52 *after,unsigned writes){
    for(int i=0;i<(int)MG221_COUNT;i++)
        if(!aliasDirsStable52(before->legacy[i],after->legacy[i],2))return 0;
    return before->rules==after->rules&&
           !memcmp(before->common,after->common,sizeof before->common)&&
           !memcmp(before->source,after->source,sizeof before->source)&&
           aliasDirsStable52(before->movies,after->movies,12)&&
           aliasDirsStable52(before->story,after->story,MGStoryDirCount717)&&
           !(aliasMask52(before,after)&~writes);
}

// The story player requests a literal .ExportJson next to its atlas.
// Only expand the two animation directories, never arbitrary pack entries.
#include "MagiaStoryAtlas718.h"
typedef struct { unsigned made,kept,failed,atlas; char first[160]; } MGStoryStats717;
static void storyFailure717(MGStoryStats717 *s,const char *name){
    if(!s->failed++)snprintf(s->first,sizeof s->first,"%s",name);
}
static void storyExports717(const char *base,const char *bundle,MGStoryStats717 *s){
    for(int i=0;i<MGStoryDirCount717;i++){
        int dir=mgOpen(base,storyDirs717[i],1);
        if(dir<0){if(errno!=ENOENT)storyFailure717(s,storyDirs717[i]);continue;}
        DIR *entries=fdopendir(dir);
        if(!entries){close(dir);storyFailure717(s,storyDirs717[i]);continue;}
        int orig=mgOpen(bundle,storyDirs717[i%2],1);
        int peer=mgOpen(base,storyDirs717[i^2],1);
        for(;;){
            errno=0;
            struct dirent *entry=readdir(entries);
            if(!entry){if(errno)storyFailure717(s,storyDirs717[i]);break;}
            const char *gz=entry->d_name;
            if(!mg221suffix(gz,".ExportJson.gz"))continue;
            char name[160];
            size_t n=strlen(gz);
            if(!mg221safe(gz)||n>=sizeof name){storyFailure717(s,"invalid_name");continue;}
            memcpy(name,gz,n-3);
            name[n-3]=0;
            struct stat st;
            if(!fstatat(dir,name,&st,AT_SYMLINK_NOFOLLOW)){
                if(S_ISREG(st.st_mode)&&st.st_size>0)s->kept++;
                else storyFailure717(s,name);
                continue;
            }
            if(errno!=ENOENT){storyFailure717(s,name);continue;}
            if(mg221has(orig,name)||mg221has(peer,name)){s->kept++;continue;}
            if(mgPublishExport717(dir,name,1))s->made++;
            else storyFailure717(s,gz);
        }
        int atlas=mgStoryAtlas718(dir,peer,orig,i%2);
        if(atlas<0)storyFailure717(s,i%2?"3008_captured0.plist":"adv_eve_1164.ExportJson");
        if(atlas>0)s->atlas++;
        if(peer>=0)close(peer);
        if(orig>=0)close(orig);
        closedir(entries);
    }
}

// Run the path publication pass on the import worker for split installs.
// Inventory, DB inspection and the optional image index stay off that path.
static BOOL publishStory717(unsigned *writes){
    MGStoryStats717 stats={0};
    storyExports717(basePath().fileSystemRepresentation,NSBundle.mainBundle.resourcePath.fileSystemRepresentation,&stats);
    if(stats.made||stats.atlas)*writes|=MGStory717;
    magiaStage(@"resource",@"story_exports717",!stats.failed,[NSString stringWithFormat:
        @"made=%u kept=%u failed=%u first=%s atlas718=%u",stats.made,stats.kept,stats.failed,stats.failed?stats.first:"none",stats.atlas]);
    return stats.failed!=0;
}

static BOOL publishPaths51(unsigned *writes,unsigned mask,BOOL *retryQuest) {
    NSString *base=basePath();
    NSString *bundle=NSBundle.mainBundle.resourcePath;
    BOOL ok=YES;
    // v1.8.8 reference counts are diagnostic only. Local editions can differ.
    const unsigned reference[MG221_COUNT]={64,252,9078,23645};
    for(int i=0;i<(int)MG221_COUNT;i++){
        if(!(mask&(1u<<i)))continue;
        MG221Stats stats={0};
        int roots=mg221install(base.fileSystemRepresentation,"",bundle.fileSystemRepresentation,i,&stats);
        roots+=mg221install(base.fileSystemRepresentation,"magica/",bundle.fileSystemRepresentation,i,&stats);
        if(stats.linked)*writes|=1u<<i;
        if(i==1&&roots>0&&publishQuest521(base,bundle,retryQuest))*writes|=1u<<i;
        if(stats.failed)ok=NO;
        unsigned gap=stats.seen<reference[i]?reference[i]-stats.seen:0;
        magiaStage(@"resource",@"path221_install",roots>0&&stats.seen>0&&!stats.failed&&!stats.rejected,
            [NSString stringWithFormat:@"family=%s roots=%d seen=%u count_gap=%u linked=%u kept=%u bundle=%u invalid=%u failed=%u texture=%u",
             mg221Families[i].legacy,roots,stats.seen,gap,stats.linked,stats.existing,stats.bundled,stats.rejected,stats.failed,stats.texture]);
    }
    if(!(mask&MGMovies52))return ok;
    MG221Stats movies={0};
    for(NSString *prefix in @[@"",@"magica/"])
        for(NSString *group in @[@"char",@"other"])
            mg34movies(base.fileSystemRepresentation,prefix.UTF8String,bundle.fileSystemRepresentation,
                       group.UTF8String,&movies);
    magiaStage(@"resource",@"usm34",!movies.failed&&!movies.rejected,
        [NSString stringWithFormat:@"linked=%u invalid=%u failed=%u",movies.linked,movies.rejected,movies.failed]);
    if(movies.linked)*writes|=MGMovies52;
    return ok&&!movies.failed;
}

// Check only the installed mini/movie set on a cold import. Do not add a
// directory walk, JSON parse or movie probe to the combat/render thread.
static void movieFrames54(NSString *base){
    const char *root=base.fileSystemRepresentation;
    const char *bundle=NSBundle.mainBundle.resourcePath.fileSystemRepresentation;
    MGFrameRoot551 roots[]={
        {mgOpen(root,MG221_ROOT "mini/anime",1),"anime"},
        {mgOpen(bundle,MG221_ROOT "mini/anime",1),"bundle"},
        {mgOpen(root,MG221_ROOT "mini/anime_v2",1),"anime_v2"},
        {mgOpen(root,"magica/" MG221_ROOT "mini/anime",1),"magica/anime"},
        {mgOpen(root,"magica/" MG221_ROOT "mini/anime_v2",1),"magica/anime_v2"}
    };
    size_t count=sizeof roots/sizeof *roots;
    for(NSString *prefix in @[@"",@"magica/"]){
        NSString *path=[prefix stringByAppendingString:@"resource/image_native/mini/movie"];
        int fd=mgOpen(root,path.UTF8String,1);
        DIR *movies=fd>=0?fdopendir(fd):NULL;
        if(!movies&&fd>=0)close(fd);
        struct dirent *entry;
        unsigned checked=0;
        while(movies&&checked<128&&(entry=readdir(movies))) @autoreleasepool {
            char stem[11];
            if(!mg54movieStem(entry->d_name,stem))continue;
            checked++;
            int movie=openat(fd,entry->d_name,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
            int valid=mg34usm(movie);
            if(movie>=0)close(movie);
            MGFrameInfo54 info;
            MGFrameOrigin551 origin;
            int parsed=mg551movieFrames(roots,count,stem,&info,&origin);
            magiaStage(@"resource",@"movie_frames54",parsed&&valid,[NSString stringWithFormat:
                @"form=%s crid=%d parsed=%d events=%u movie=%u first=%d second=%d other=%u actionSide=%c source=%s gzip=%d mirrored=%d",
                stem,valid,parsed,info.events,info.movies,info.first,info.second,info.other,
                origin.side,origin.source,origin.gzip,parsed&&origin.side!=stem[9]]);
        }
        if(movies)closedir(movies);
    }
    for(size_t i=0;i<count;i++)if(roots[i].dir>=0)close(roots[i].dir);
}
static void scheduleInventory51(BOOL changed,BOOL slim,BOOL indexed) {
    static dispatch_queue_t queue;
    static dispatch_once_t once;
    dispatch_once(&once,^{queue=dispatch_queue_create("magia.resource.compat",DISPATCH_QUEUE_SERIAL);});
    dispatch_async(queue,^{ @autoreleasepool {
        unsigned writes=0;
        if(!slim){
            // A full build can publish a different set of bundle aliases.
            // Invalidate the split-only receipt before the first such write.
            NSString *state=[basePath().stringByDeletingLastPathComponent stringByAppendingPathComponent:@"MagiaUpdates43"];
            NSString *receipt=[state stringByAppendingPathComponent:@"aliases51.plist"];
            if(unlink(receipt.fileSystemRepresentation)&&errno!=ENOENT)
                magiaStage(@"resource",@"aliases52_invalidate",NO,@"full");
            publishPaths51(&writes,MGAll52,NULL);
            publishStory717(&writes);
        }
        // On a warm split launch the image reader already walks the same
        // safe locations on demand. No reason to enumerate the entire tree.
        if(!indexed)magiaWebIndexBuild();
        // Timeline diagnostics parse metadata only. Keep alias publication,
        // movie validation and the functional lookup index in both builds.
#if MG_DIAGNOSTICS56 || MG_RESOURCE_AUDIT24
        if(!indexed)movieFrames54(basePath());
#endif
        scan(changed||writes,slim);
    }});
}
void magiaInventoryStart(int changed) {
    scheduleInventory51(changed!=0,NO,NO);
}
BOOL magiaPublish51(BOOL changed) {
    NSString *base=basePath();
    NSString *state=[base.stringByDeletingLastPathComponent stringByAppendingPathComponent:@"MagiaUpdates43"];
    NSString *path=[state stringByAppendingPathComponent:@"aliases51.plist"];
    NSDictionary *receipt=changed?nil:[NSDictionary dictionaryWithContentsOfFile:path];
    MGAliases52 before,old,after;
    BOOL valid=aliasStamp52(base.fileSystemRepresentation,state.fileSystemRepresentation,&before);
    NSData *data=receipt[@"ids52"];
    unsigned mask=MGAll52;
    if(valid&&[data isKindOfClass:NSData.class]){
        BOOL current=data.length==sizeof old&&[receipt[@"crc"] isEqual:@(crc32(0,data.bytes,sizeof old))];
        BOOL prior=data.length==offsetof(MGAliases52,story)&&
            [receipt[@"crc"] isEqual:@(crc32(0,data.bytes,(uInt)data.length))];
        if(current||prior){
            memset(&old,0,sizeof old);
            [data getBytes:&old length:data.length];
            if(!prior||old.rules==1)mask=aliasMask52(&old,&before);
        }
        // Retry transient publication failures without rescanning unrelated
        // families or preventing the user from opening the game.
        // Previously skipped standalone effects have no quest521 proof.
        if(![receipt[@"particleFormat"] isEqual:@(MG621_FORMAT)])mask|=1u<<1;
        if([receipt[@"retryQuest521"] isEqual:@YES])mask|=1u<<1;
        if([receipt[@"retryStory717"] isEqual:@YES])mask|=MGStory717;
        if(!(mask&(1u<<1))&&questChanged54(base,state))mask|=1u<<1;
    }
    BOOL cached=!mask;
    if(!cached){
        // The receipt only speeds up the next launch. A cache write error
        // must not block a usable installation or skip actual publication.
        if(unlink(path.fileSystemRepresentation)&&errno!=ENOENT)
            magiaStage(@"resource",@"aliases52_invalidate",NO,@"receipt");
        unsigned writes=0;
        BOOL retryQuest=NO;
        if(!publishPaths51(&writes,mask,&retryQuest))return NO;
        BOOL retryStory=(mask&MGStory717)&&publishStory717(&writes);
        if(writes)changed=YES;
        BOOL saved=NO;
        if(valid&&aliasStamp52(base.fileSystemRepresentation,state.fileSystemRepresentation,&after)&&
           aliasStable52(&before,&after,writes|(retryStory?MGStory717:0))){
            NSData *ids=[NSData dataWithBytes:&after length:sizeof after];
            NSDictionary *next=@{@"ids52":ids,@"retryQuest521":@(retryQuest),@"retryStory717":@(retryStory),
                                 @"particleFormat":@(MG621_FORMAT),@"crc":@(crc32(0,ids.bytes,sizeof after))};
            saved=[next writeToFile:path atomically:YES];
        }
        magiaStage(@"resource",@"aliases51_saved",saved,[NSString stringWithFormat:@"mask=%u",mask]);
    }
    magiaStage(@"resource",@"aliases51_ready",YES,cached?@"cached=1":@"cached=0");
    // Gacha/mini materialization can dirty an alias directory without any
    // imported files or alias writes. The web image roots are unrelated.
    scheduleInventory51(changed,YES,cached||mask==MGStory717||(!changed&&mask!=MGAll52));
    return YES;
}
