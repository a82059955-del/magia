// Included by MagiaOffline.m. Work runs on the import queue, before the alias scan.
#import <CommonCrypto/CommonDigest.h>
#include <errno.h>
#include <stdio.h>
#include <sys/stat.h>

static dispatch_group_t updates43;
// Bound by V51 only after verifying every requested blob against the signed plan.
// Keep all of V43's merge rules and backup behavior for existing installations.
static NSDictionary<NSString *, NSString *> *mgSources51;

void magiaWaitForUpdates43(void) {
    if (updates43) dispatch_group_wait(updates43, DISPATCH_TIME_FOREVER);
}
static NSString *digest43(NSData *data) {
    if (!data || data.length>UINT32_MAX) return nil;
    unsigned char hash[CC_SHA256_DIGEST_LENGTH];
    CC_SHA256(data.bytes,(CC_LONG)data.length,hash);
    char hex[65];
    for(int i=0;i<32;i++)snprintf(hex+i*2,3,"%02x",hash[i]);
    return [NSString stringWithUTF8String:hex];
}

#include "MagiaVerify57.h"

// Refuse links, non-directories, and paths outside the packaged data families.
static BOOL parents43(NSString *base,NSString *rel) {
    if (!( [rel hasPrefix:@"resource/"] || [rel hasPrefix:@"magica/resource/"] ||
           [rel hasPrefix:@"package/"]) || !mg221safe(rel.UTF8String)) return NO;
    NSString *path=base;
    for(NSString *part in rel.stringByDeletingLastPathComponent.pathComponents) {
        path=[path stringByAppendingPathComponent:part];
        if(mkdir(path.fileSystemRepresentation,0755)!=0 && errno!=EEXIST)return NO;
        struct stat st;
        if(lstat(path.fileSystemRepresentation,&st)!=0 || !S_ISDIR(st.st_mode))return NO;
    }
    return YES;
}
static BOOL directory43(NSString *path) {
    struct stat st;
    return (mkdir(path.fileSystemRepresentation,0755)==0 || errno==EEXIST) &&
        lstat(path.fileSystemRepresentation,&st)==0 && S_ISDIR(st.st_mode);
}
static NSArray *targets43(NSString *key) {
    NSMutableArray *paths=[NSMutableArray arrayWithObject:key];
    if([key hasPrefix:@"resource/image_web/"]) {
        [paths insertObject:[@"magica/" stringByAppendingString:key] atIndex:0];
    }
    // Native readers open the old names directly. Replacing only one hard link
    // would leave the other directory pointing at the obsolete inode.
    char alt[512];
    if(mg221map(key.UTF8String,alt)>=0) {
        NSString *alias=[NSString stringWithUTF8String:alt];
        if(alias && ![alias isEqual:key])[paths addObject:alias];
    }
    return paths;
}

// Paired web paths can share the same verified bytes inside Application Support.
// Only replace names atomically. A missing hard-link capability falls back to
// the existing atomic NSData write. Never link the user-supplied archive.
static BOOL linkImage51(NSString *state,NSString *provider,NSString *dest) {
    NSString *tmp=[state stringByAppendingPathComponent:@".web-image51"];
    unlink(tmp.fileSystemRepresentation);
    if(link(provider.fileSystemRepresentation,tmp.fileSystemRepresentation))return NO;
    BOOL ok=rename(tmp.fileSystemRepresentation,dest.fileSystemRepresentation)==0;
    if(!ok)unlink(tmp.fileSystemRepresentation);
    return ok;
}

static BOOL apply43(NSString *base,BOOL imported,BOOL *refreshed) {
    NSFileManager *fm=NSFileManager.defaultManager;
    NSString *root=[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web/updates43"];
    NSData *raw=[NSData dataWithContentsOfFile:[root stringByAppendingPathComponent:@"plan.json"]];
    NSString *revision=digest43(raw);
    NSString *state=[base.stringByDeletingLastPathComponent stringByAppendingPathComponent:@"MagiaUpdates43"];
    if(!revision || !directory43(base) || !directory43(state))return NO;
    NSString *receipt=[state stringByAppendingPathComponent:@"installed.plist"];
    NSDictionary *previous=[NSDictionary dictionaryWithContentsOfFile:receipt];
    if(!imported && [previous[@"revision"] isEqual:revision] &&
       [previous[@"root"] isEqual:[fm attributesOfItemAtPath:base error:NULL][NSFileSystemFileNumber]]) {
        magiaStage(@"resource",@"updates43_cached",YES,revision);
        return YES;
    }
    NSDictionary *plan=[NSJSONSerialization JSONObjectWithData:raw options:0 error:NULL];
    if(![plan isKindOfClass:NSDictionary.class] || plan.count!=2851)return NO;
    [fm removeItemAtPath:receipt error:NULL];
    NSUInteger applied=0,kept=0,errors=0,conflicts=0;
    NSString *bundle=NSBundle.mainBundle.resourcePath;
    NSMutableArray *preserved=[NSMutableArray array];
    NSString *history=[state stringByAppendingPathComponent:@"published51.plist"];
    NSDictionary *published=mgSources51?[NSDictionary dictionaryWithContentsOfFile:history]:nil;
    NSMutableDictionary *release=[NSMutableDictionary dictionary];
    for(NSString *key in [plan.allKeys sortedArrayUsingSelector:@selector(compare:)]) @autoreleasepool {
        NSDictionary *row=plan[key];
        NSString *policy=row[@"policy"],*wanted=row[@"sha"];
        BOOL tracked=mgSources51[key]&&[policy isEqual:@"known"];
        if(tracked)release[key]=wanted;
        NSData *data=nil;
        NSMutableArray *paths=[targets43(key) mutableCopy];
        if(![key hasPrefix:@"resource/image_web/"]) {
            for(NSString *name in [paths copy]){
                NSString *extra=[@"magica/" stringByAppendingString:name];
                int fd=mgOpen(base.fileSystemRepresentation,extra.UTF8String,0);
                if(fd>=0){close(fd);[paths addObject:extra];}
            }
        }
        for(NSString *rel in paths) {
            if(!parents43(base,rel)){errors++;continue;}
            NSString *dest=[base stringByAppendingPathComponent:rel];
            struct stat st;
            BOOL exists=lstat(dest.fileSystemRepresentation,&st)==0;
            if((!exists && errno!=ENOENT)||(exists && !S_ISREG(st.st_mode))){errors++;continue;}
            NSString *source=exists?dest:[bundle stringByAppendingPathComponent:rel];
            BOOL bundled=!exists&&[fm fileExistsAtPath:source];
            if([policy isEqual:@"missing"]&&(exists||bundled)){kept++;continue;}
            if([policy isEqual:@"exact"]&&!exists&&!bundled){kept++;continue;}
            MGProof57 proof;
            BOOL record=newProofs57&&exists&&mg57proof(&proof,&st,[row[@"bytes"] longLongValue],wanted.UTF8String);
            if(record&&reuseProof57(&proof)){kept++;continue;}
            if(exists || bundled){
                NSData *old=[NSData dataWithContentsOfFile:source options:NSDataReadingMappedIfSafe error:NULL];
                NSString *prior=digest43(old);
                if(!prior){errors++;continue;}
                if(record)reads57++;
                if([prior isEqual:wanted] && exists){
                    if(record){
                        struct stat after;
                        MGProof57 checked;
                        if(lstat(dest.fileSystemRepresentation,&after)||
                           !mg57proof(&checked,&after,st.st_size,wanted.UTF8String)||mg57compare(&proof,&checked)){
                            errors++;continue;
                        }
                        [newProofs57 appendBytes:&proof length:sizeof proof];
                    }
                    kept++;continue;
                }
                BOOL known=[row[@"prior"] containsObject:prior]||[prior isEqual:wanted]||
                    (tracked&&exists&&[prior isEqual:published[key]]);
                if([policy isEqual:@"motion"] && [rel hasSuffix:@"model.model3.json"]){
                    // Android adds only the numeric alias. Verify the exact old
                    // definition before accepting an existing configuration.
                    NSString *model=[NSString stringWithContentsOfFile:[root stringByAppendingPathComponent:key]
                        encoding:NSUTF8StringEncoding error:NULL];
                    NSString *before=[model stringByReplacingOccurrencesOfString:
                        @",{\"File\":\"mtn/motion_000.motion3.json\",\"Name\":\"motion_000_native\"}" withString:@""];
                    known=known||[prior isEqual:digest43([before dataUsingEncoding:NSUTF8StringEncoding])];
                }
                if(!known && ![policy isEqual:@"delta"]){
                    if([policy isEqual:@"motion"] && ![rel hasSuffix:@"model.model3.json"]){kept++;continue;}
                    [preserved addObject:rel];conflicts++;continue;
                }
                if(!known && exists){
                    // Full JS delta owns its exact paths. Retain an unrecognized
                    // prior revision separately before installing that update.
                    NSString *backup=[state stringByAppendingPathComponent:prior];
                    if(![fm fileExistsAtPath:backup] && ![old writeToFile:backup options:NSDataWritingAtomic error:NULL]){
                        errors++;continue;
                    }
                    if(![digest43([NSData dataWithContentsOfFile:backup]) isEqual:prior]){errors++;continue;}
                    NSString *record=[state stringByAppendingPathComponent:[prior stringByAppendingString:@".plist"]];
                    NSMutableArray *names=[[NSArray arrayWithContentsOfFile:record] mutableCopy]?:[NSMutableArray array];
                    if(![names containsObject:rel])[names addObject:rel];
                    if(![names writeToFile:record atomically:YES]){errors++;continue;}
                }
            }
            NSString *provider=mgSources51[key]?:[root stringByAppendingPathComponent:key];
            if(!data)data=[NSData dataWithContentsOfFile:provider
                              options:NSDataReadingMappedIfSafe error:NULL];
            if(![digest43(data) isEqual:wanted]){errors++;continue;}
            BOOL shared=mgSources51[key]&&[key hasPrefix:@"resource/image_web/"]&&
                        linkImage51(state,provider,dest);
            if(!shared&&![data writeToFile:dest options:NSDataWritingAtomic error:NULL]){
                errors++;continue;
            }
            *refreshed=YES;
            applied++;
        }
    }
    if(!errors&&mgSources51&&![release writeToFile:history atomically:YES])errors++;
    if(!errors){
        NSDictionary *info=@{@"revision":revision,@"preserved":preserved,@"root":
            [fm attributesOfItemAtPath:base error:NULL][NSFileSystemFileNumber]?:@0};
        if(![info writeToFile:receipt atomically:YES])errors++;
    }
    magiaStage(@"resource",@"updates43",!errors,[NSString stringWithFormat:
        @"applied=%lu kept=%lu preserved=%lu errors=%lu",(unsigned long)applied,
        (unsigned long)kept,(unsigned long)conflicts,(unsigned long)errors]);
    return !errors;
}
