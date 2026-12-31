// V51 is invoked on the serial bootstrap path after Files import, before apply43.
// The signed application is the only authority for paths, byte counts and hashes.
// Files supplied by the user contain data only, with no install commands or paths.
#ifndef MAGIA_SPLIT51_H
#define MAGIA_SPLIT51_H
#include "MagiaPack51.h"

static NSDictionary *pendingStamp51;
static NSString *statePath51(NSString *base) {
    return [base.stringByDeletingLastPathComponent stringByAppendingPathComponent:@"MagiaUpdates43"];
}
static NSString *docsPath51(void) {
    return NSSearchPathForDirectoriesInDomains(NSDocumentDirectory,NSUserDomainMask,YES).firstObject;
}
static NSString *hashFD51(int fd,off_t expected) {
    struct stat s;
    if(fd<0||fstat(fd,&s)||!S_ISREG(s.st_mode)||s.st_size<=0||
       (expected>=0&&s.st_size!=expected))return nil;
    CC_SHA256_CTX ctx;
    CC_SHA256_Init(&ctx);
    unsigned char buffer[32768],out[CC_SHA256_DIGEST_LENGTH];
    off_t pos=0;
    while(pos<s.st_size){
        size_t wanted=(size_t)MIN((off_t)sizeof buffer,s.st_size-pos);
        if(!mg51readat(fd,buffer,wanted,pos))return nil;
        CC_SHA256_Update(&ctx,buffer,(CC_LONG)wanted);
        pos+=(off_t)wanted;
    }
    CC_SHA256_Final(out,&ctx);
    char hex[65];
    for(int i=0;i<32;i++)snprintf(hex+2*i,3,"%02x",out[i]);
    return [NSString stringWithUTF8String:hex];
}
static BOOL matches51(NSString *root,NSString *name,NSDictionary *row) {
    int fd=mgOpen(root.fileSystemRepresentation,name.UTF8String,0);
    if(fd<0)return NO;
    BOOL ok=[hashFD51(fd,[row[@"bytes"] longLongValue]) isEqual:row[@"sha"]];
    close(fd);
    return ok;
}
static int fail51(NSString *reason) {
    NSString *file=[docsPath51() stringByAppendingPathComponent:@"MagiaMissing51.txt"];
    [reason writeToFile:file atomically:YES encoding:NSUTF8StringEncoding error:NULL];
    magiaStage(@"resource",@"resources51_incomplete",NO,
        [reason componentsSeparatedByString:@"\n"].firstObject);
    return -1;
}

// One pass on import or change of release. Check actual merged files, not CDN
// fragments or fabricated manifest counts. Reuse one descriptor per directory.
static BOOL checklist51(NSString *base,NSString *web,NSString *expected,NSMutableArray *missing) {
    NSData *data=[NSData dataWithContentsOfFile:[web stringByAppendingPathComponent:@"base51.txt"]
                                      options:NSDataReadingMappedIfSafe error:NULL];
    if(![digest43(data) isEqual:expected]||!data.length)return NO;
    const char *p=data.bytes,*end=p+data.length;
    int dir=-1;
    char last[512]="";
    BOOL good=YES;
    while(p<end){
        const char *nl=memchr(p,'\n',(size_t)(end-p));
        if(!nl||nl==p||nl-p>440){good=NO;break;}
        char path[512];
        memcpy(path,p,(size_t)(nl-p));path[nl-p]=0;
        if(!mg221safe(path)){good=NO;break;}
        char *slash=strrchr(path,'/');
        const char *leaf=slash?slash+1:path;
        if(slash)*slash=0;
        const char *parent=slash?path:"";
        if(strcmp(last,parent)||(!*last&&dir<0)){
            if(dir>=0)close(dir);
            dir=slash?mgOpen(base.fileSystemRepresentation,parent,1):
                      open(base.fileSystemRepresentation,O_RDONLY|O_DIRECTORY|O_NOFOLLOW);
            strcpy(last,parent);
        }
        if(!mg221has(dir,leaf)){
            if(slash)*slash='/';
            [missing addObject:[NSString stringWithUTF8String:path]];
            if(missing.count>=100)break;
        }
        p=nl+1;
    }
    if(dir>=0)close(dir);
    return good;
}

// Collect offsets for requested hashes only. Invalid or partially copied files
// are ignored as a unit. Never trust an archive to select its own output path.
static int entry51(void *context,const char *hex,uint32_t bytes,uint32_t packed,off_t offset) {
    @autoreleasepool {
        NSArray *args=(__bridge NSArray *)context;
        NSDictionary *wanted=args[0];
        NSMutableDictionary *found=args[1];
        NSString *key=[NSString stringWithUTF8String:hex];
        if([wanted[key] unsignedIntValue]==bytes)found[key]=@[@(offset),@(packed),@(bytes)];
        return 1;
    }
}
static void extract51(NSString *cache,NSMutableDictionary *wanted) {
    NSString *docs=docsPath51();
    NSArray *files=[NSFileManager.defaultManager contentsOfDirectoryAtPath:docs error:NULL];
    for(NSString *file in files) @autoreleasepool {
        if(!wanted.count)break;
        if(![file.pathExtension.lowercaseString isEqual:@"mgpack"])continue;
        int pack=mgOpen(docs.fileSystemRepresentation,file.UTF8String,0);
        if(pack<0)continue;
        NSMutableDictionary *found=[NSMutableDictionary dictionary];
        NSArray *args=@[wanted,found];
        if(mg51walk(pack,(__bridge void *)args,entry51)){
            for(NSString *sha in found) @autoreleasepool {
                NSArray *r=found[sha];
                NSString *dest=[cache stringByAppendingPathComponent:sha];
                NSString *tmp=[cache stringByAppendingPathComponent:@".incoming51"];
                unlink(tmp.fileSystemRepresentation);
                int out=open(tmp.fileSystemRepresentation,O_RDWR|O_CREAT|O_EXCL|O_NOFOLLOW,0600);
                if(out<0)break;
                uint32_t n=[r[2] unsignedIntValue];
                BOOL ok=mg51inflate(pack,[r[0] longLongValue],[r[1] unsignedIntValue],n,out)
                     &&[hashFD51(out,n) isEqual:sha];
                if(close(out))ok=NO;
                if(ok&&!rename(tmp.fileSystemRepresentation,dest.fileSystemRepresentation))
                    [wanted removeObjectForKey:sha];
                else unlink(tmp.fileSystemRepresentation);
            }
        }
        close(pack);
    }
}

// Publish a verified missing legacy name. Preserve any conflicting old bytes
// privately before replacing that single name. Never write through a hard link.
static BOOL publishAlias51(NSString *base,NSString *key,NSDictionary *row) {
    NSString *provider=row[@"path"];
    if([key isEqual:provider]||matches51(base,key,row))return YES;
    char mapped[512];
    if(mg221map(key.UTF8String,mapped)<0||strcmp(mapped,provider.UTF8String)||!parents43(base,key))return NO;
    NSString *dest=[base stringByAppendingPathComponent:key];
    NSString *source=[base stringByAppendingPathComponent:provider];
    struct stat st;
    if(!lstat(dest.fileSystemRepresentation,&st)){
        if(!S_ISREG(st.st_mode))return NO;
        int old=mgOpen(base.fileSystemRepresentation,key.UTF8String,0);
        if(old<0)return NO;
        NSString *hash=hashFD51(old,-1);
        close(old);
        if(!hash)return NO;
        NSString *backup=[statePath51(base) stringByAppendingPathComponent:hash];
        if(link(dest.fileSystemRepresentation,backup.fileSystemRepresentation)){
            if(errno!=EEXIST||!matches51(statePath51(base),hash,@{@"bytes":@(st.st_size),@"sha":hash}))return NO;
        }
        NSString *record=[backup stringByAppendingString:@".plist"];
        NSMutableArray *names=[[NSArray arrayWithContentsOfFile:record] mutableCopy]?:[NSMutableArray array];
        if(![names containsObject:key])[names addObject:key];
        if(![names writeToFile:record atomically:YES])return NO;
    }else if(errno!=ENOENT)return NO;
    NSString *tmp=[statePath51(base) stringByAppendingPathComponent:@".legacy51"];
    unlink(tmp.fileSystemRepresentation);
    if(link(source.fileSystemRepresentation,tmp.fileSystemRepresentation))return NO;
    if(rename(tmp.fileSystemRepresentation,dest.fileSystemRepresentation)){
        unlink(tmp.fileSystemRepresentation);
        return NO;
    }
    return YES;
}

static int magiaPrepare51(NSString *base,BOOL imported) {
    NSString *web=[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web"];
    NSString *file=[web stringByAppendingPathComponent:@"resources51.json"];
    NSFileManager *fm=NSFileManager.defaultManager;
    if(![fm fileExistsAtPath:file])return 0;
    NSString *state=statePath51(base),*cache=[state stringByAppendingPathComponent:@"inbox51"];
    if(!directory43(base)||!directory43(state)||!directory43(cache))
        return fail51(@"无法准备应用内的资源目录，请检查剩余空间。");
    NSData *raw=[NSData dataWithContentsOfFile:file];
    NSString *revision=digest43(raw);
    NSNumber *root=[fm attributesOfItemAtPath:base error:NULL][NSFileSystemFileNumber];
    if(!revision||!root)return fail51(@"无法读取 IPA 资源清单。");
    NSString *receipt=[state stringByAppendingPathComponent:@"verified51.plist"];
    NSDictionary *previous=[NSDictionary dictionaryWithContentsOfFile:receipt];
    NSString *installed=[state stringByAppendingPathComponent:@"installed.plist"];
    NSDictionary *prior=[NSDictionary dictionaryWithContentsOfFile:installed];
    if(!imported&&[previous[@"revision"] isEqual:revision]&&[previous[@"root"] isEqual:root]
       &&[prior[@"root"] isEqual:root]&&[previous[@"plan"] isEqual:prior[@"revision"]]){
        magiaStage(@"resource",@"resources51_cached",YES,revision);
        return 1;
    }
    NSDictionary *info=[NSJSONSerialization JSONObjectWithData:raw options:0 error:NULL];
    NSString *planPath=[web stringByAppendingPathComponent:@"updates43/plan.json"];
    NSData *planData=[NSData dataWithContentsOfFile:planPath];
    if(![info isKindOfClass:NSDictionary.class]||![info[@"schema"] isEqual:@51]||
       ![digest43(planData) isEqual:info[@"plan"]])
        return fail51(@"IPA 资源清单与更新版本不符。");
    if(unlink(receipt.fileSystemRepresentation)&&errno!=ENOENT)
        return fail51(@"无法刷新资源版本，请检查剩余空间。");
    NSMutableArray *missing=[NSMutableArray array];
    if(!checklist51(base,web,info[@"checklist"],missing))
        return fail51(@"IPA 基础资源索引损坏。");
    if(missing.count)
        return fail51([@"请补入 madomagi 中缺失或空的文件（最多列出 100 个）\n"
            stringByAppendingString:[missing componentsJoinedByString:@"\n"]]);
    for(NSString *kind in @[@"native",@"web",@"updates"])
        if(![info[kind] isKindOfClass:NSDictionary.class])return fail51(@"IPA 资源清单不完整。");
    NSDictionary *plan=[NSJSONSerialization JSONObjectWithData:planData options:0 error:NULL];
    NSMutableDictionary *sources=[NSMutableDictionary dictionary],*wanted=[NSMutableDictionary dictionary];
    for(NSString *kind in @[@"native",@"web",@"updates"]){
        NSDictionary *group=info[kind];
        for(NSString *key in group) @autoreleasepool {
            NSDictionary *row=group[key];
            NSString *at=row[@"path"],*sha=row[@"sha"];
            BOOL update=[kind isEqual:@"updates"];
            if(!mg221safe(key.UTF8String)||!mg221safe(at.UTF8String)||sha.length!=64||
               !mg221safe(sha.UTF8String)||[sha containsString:@"/"]||
               (update&&(![plan[key][@"sha"] isEqual:sha]||![plan[key][@"bytes"] isEqual:row[@"bytes"]])))
                return fail51(@"IPA 更新条目不合法。");
            if(matches51(base,at,row)){
                if(update)sources[key]=[base stringByAppendingPathComponent:at];
                continue;
            }
            if(update){
                for(NSString *alt in targets43(key)){
                    if(![alt isEqual:at]&&matches51(base,alt,row)){
                        sources[key]=[base stringByAppendingPathComponent:alt];break;
                    }
                }
                if(sources[key])continue;
                if([row[@"source"] isEqual:@"delta"]){
                    sources[key]=[cache stringByAppendingPathComponent:sha];
                    if(!matches51(cache,sha,row))wanted[sha]=row[@"bytes"];
                    continue;
                }
            }
            if(missing.count<100)[missing addObject:at];
        }
    }
    if(missing.count)return fail51([@"请从原 15 包恢复以下路径，文件内容与打包基准不同\n"
        stringByAppendingString:[missing componentsJoinedByString:@"\n"]]);
    if(wanted.count)extract51(cache,wanted);
    if(wanted.count){
        for(NSString *key in info[@"updates"]){
            if(wanted[info[@"updates"][key][@"sha"]])[missing addObject:key];
            if(missing.count>=100)break;
        }
        return fail51([[NSString stringWithFormat:@"缺少或损坏 %lu 项更新。请补入配套的完整 .mgpack，并检查剩余空间。\n",
                         (unsigned long)wanted.count] stringByAppendingString:[missing componentsJoinedByString:@"\n"]]);
    }
    for(NSString *key in info[@"native"]) @autoreleasepool {
        if(!publishAlias51(base,key,info[@"native"][key]))
            return fail51([@"无法建立原生读取路径\n" stringByAppendingString:key]);
    }
    pendingStamp51=@{@"revision":revision,@"root":root,@"plan":info[@"plan"]};
    mgSources51=sources;
    magiaStage(@"resource",@"resources51_verified",YES,revision);
    return 2;
}

static BOOL magiaFinish51(NSString *base) {
    if(!pendingStamp51)return YES;
    NSString *state=statePath51(base),*cache=[state stringByAppendingPathComponent:@"inbox51"];
    NSDictionary *receipt=[NSDictionary dictionaryWithContentsOfFile:[state stringByAppendingPathComponent:@"installed.plist"]];
    if(![pendingStamp51[@"plan"] isEqual:receipt[@"revision"]]||
       ![receipt[@"root"] isEqual:pendingStamp51[@"root"]])return NO;
    // Once apply43 has published the bytes, keep only unresolved private blobs
    // for locally customized installations. Never delete the user's .mgpack.
    NSMutableSet *keep=[NSMutableSet set];
    for(NSString *key in mgSources51) @autoreleasepool {
        NSString *path=mgSources51[key],*hash=path.lastPathComponent;
        if(![path.stringByDeletingLastPathComponent isEqual:cache])continue;
        BOOL installed=NO;
        for(NSString *name in targets43(key)){
            int fd=mgOpen(base.fileSystemRepresentation,name.UTF8String,0);
            if(fd<0)continue;
            installed=[hashFD51(fd,-1) isEqual:hash];close(fd);
            if(installed)break;
        }
        if(!installed)[keep addObject:hash];
    }
    for(NSString *item in [NSFileManager.defaultManager contentsOfDirectoryAtPath:cache error:NULL]){
        if(item.length==64&&![keep containsObject:item])
            unlink([cache stringByAppendingPathComponent:item].fileSystemRepresentation);
    }
    mgSources51=nil;
    if(![pendingStamp51 writeToFile:[state stringByAppendingPathComponent:@"verified51.plist"] atomically:YES])return NO;
    pendingStamp51=nil;
    unlink([docsPath51() stringByAppendingPathComponent:@"MagiaMissing51.txt"].fileSystemRepresentation);
    return YES;
}
#endif
