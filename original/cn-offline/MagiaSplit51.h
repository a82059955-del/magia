// V51 is invoked on the serial bootstrap path after Files import, before apply43.
// The signed application is the only authority for paths, byte counts and hashes.
// Files supplied by the user contain data only, with no install commands or paths.
#ifndef MAGIA_SPLIT51_H
#define MAGIA_SPLIT51_H
#include "MagiaPack51.h"
#include "MagiaExternal55.h"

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
    int fd=mg57open(&readDirs57,root.fileSystemRepresentation,name.UTF8String);
    if(fd<0)return NO;
    struct stat before,after;
    MGProof57 proof,checked;
    off_t bytes=[row[@"bytes"] longLongValue];
    NSString *sha=row[@"sha"];
    BOOL ok=!fstat(fd,&before)&&mg57proof(&proof,&before,bytes,sha.UTF8String);
    if(ok&&!reuseProof57(&proof)){
        reads57++;
        ok=[hashFD51(fd,bytes) isEqual:sha]&&!fstat(fd,&after)&&
           mg57proof(&checked,&after,bytes,sha.UTF8String)&&!mg57compare(&proof,&checked);
        if(ok)[newProofs57 appendBytes:&proof length:sizeof proof];
    }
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
// The old Android pack17 folder is outside the 15-pack checklist. Only
// recover an image when its complete content matches the signed web row.
// Use the regular inbox and publication path so that later removal of the
// user-supplied directory cannot invalidate an installation receipt.
extern int magiaWebIndexOpen(const char *path);
static void frontend64(NSString *cache, NSDictionary *web, NSMutableDictionary *wanted) {
    if(!wanted.count)return;
    unsigned recovered=0;
    for(NSString *key in web) @autoreleasepool {
        NSDictionary *row=web[key];
        NSString *sha=row[@"sha"];
        if(!wanted[sha]||![row[@"source"] isEqual:@"delta"])continue;
        int fd=magiaWebIndexOpen(key.UTF8String);
        if(fd<0)continue;
        struct stat st;
        off_t size=[row[@"bytes"] longLongValue];
        NSMutableData *data=nil;
        if(size>0&&size<=(16<<20)&&!fstat(fd,&st)&&st.st_size==size){
            data=[NSMutableData dataWithLength:(NSUInteger)size];
            if(!data||!mg51readat(fd,data.mutableBytes,(size_t)size,0))data=nil;
        }
        close(fd);
        if(data&&[digest43(data) isEqual:sha]&&
           [data writeToFile:[cache stringByAppendingPathComponent:sha] options:NSDataWritingAtomic error:NULL]){
            [wanted removeObjectForKey:sha];
            recovered++;
        }
        if(!wanted.count)break;
    }
    if(recovered)magiaStage(@"resource",@"frontend64",YES,[NSString stringWithFormat:@"reused=%u",recovered]);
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

// The private name is also the logical bundle for readers that explicitly
// prefer the iOS original over a mobile split stream. No second data copy.
static BOOL installExternal55(NSString *base,NSString *original,NSDictionary *info,
                              NSDictionary *providers){
    NSString *state=statePath51(base);
    NSString *index=[state stringByAppendingPathComponent:@"external55.plist"];
    NSString *tmp=[state stringByAppendingPathComponent:@".publish55"];
    NSString *inbox=[state stringByAppendingPathComponent:@"inbox51"];
    NSDictionary *prior=[NSDictionary dictionaryWithContentsOfFile:index];
    NSMutableDictionary *next=[NSMutableDictionary dictionary];
    for(NSString *kind in @[@"native",@"web"]){
        NSDictionary *group=info[kind];
        for(NSString *key in [group.allKeys sortedArrayUsingSelector:@selector(compare:)]) @autoreleasepool {
            NSDictionary *row=group[key];
            NSString *path=[kind isEqual:@"web"]?row[@"path"]:key;
            NSString *source=providers[path];
            if(!source)continue; // Same-path base data needs no publication.
            if(!parents43(base,path)||!parents43(original,path))return NO;
            NSString *dest=[base stringByAppendingPathComponent:path];
            NSString *saved=[original stringByAppendingPathComponent:path];
            NSDictionary *old=prior[path];
            BOOL owned=[old[@"managed"] boolValue]&&
                (([saved isEqual:source]&&[old[@"sha"] isEqual:row[@"sha"]])||matches51(original,path,old));
            // If the process stopped between linking the destination and
            // saving this receipt, the still-private cache inode is proof.
            NSString *proof=[row[@"source"] isEqual:@"delta"]?
                [inbox stringByAppendingPathComponent:row[@"sha"]]:([source isEqual:dest]?nil:source);
            int managed=0;
            if(!mg55publish(source.fileSystemRepresentation,dest.fileSystemRepresentation,
                            saved.fileSystemRepresentation,tmp.fileSystemRepresentation,owned,
                            proof.fileSystemRepresentation,&managed))return NO;
            next[path]=@{@"sha":row[@"sha"],@"bytes":row[@"bytes"],@"managed":@(managed)};
        }
    }
    for(NSString *path in prior) @autoreleasepool {
        if(next[path])continue;
        // A new same-name base provider now owns this file. Drop the private
        // name only. Never retire a separate import or an edited file.
        BOOL replaced=info[@"native"][path]!=nil||
            ([path hasPrefix:@"magica/"]&&info[@"web"][[path substringFromIndex:7]]!=nil);
        if(!parents43(base,path)||!parents43(original,path))return NO;
        NSDictionary *old=prior[path];
        BOOL owned=!replaced&&[old[@"managed"] boolValue]&&matches51(original,path,old);
        NSString *dest=[base stringByAppendingPathComponent:path];
        NSString *saved=[original stringByAppendingPathComponent:path];
        if(!mg55retire(dest.fileSystemRepresentation,saved.fileSystemRepresentation,owned))return NO;
    }
    return [next writeToFile:index atomically:YES];
}

static int magiaPrepare51(NSString *base,BOOL imported) {
    NSString *web=[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web"];
    NSString *file=[web stringByAppendingPathComponent:@"resources51.json"];
    NSFileManager *fm=NSFileManager.defaultManager;
    if(![fm fileExistsAtPath:file])return 0;
    NSString *state=statePath51(base),*cache=[state stringByAppendingPathComponent:@"inbox51"];
    NSString *original=[state stringByAppendingPathComponent:@"external55"];
    if(!directory43(base)||!directory43(state)||!directory43(cache)||!directory43(original))
        return fail51(@"无法准备应用内的资源目录，请检查剩余空间。");
    NSData *raw=[NSData dataWithContentsOfFile:file];
    NSString *revision=digest43(raw);
    NSNumber *root=[fm attributesOfItemAtPath:base error:NULL][NSFileSystemFileNumber];
    if(!revision||!root)return fail51(@"无法读取 IPA 资源清单。");
    NSString *receipt=[state stringByAppendingPathComponent:@"verified51.plist"];
    NSDictionary *previous=[NSDictionary dictionaryWithContentsOfFile:receipt];
    NSString *installed=[state stringByAppendingPathComponent:@"installed.plist"];
    NSDictionary *prior=[NSDictionary dictionaryWithContentsOfFile:installed];
    NSNumber *external=[fm attributesOfItemAtPath:original error:NULL][NSFileSystemFileNumber];
    if(!external)return fail51(@"无法打开外置资源目录。");
    struct stat stamp55;
    NSString *ledger=[state stringByAppendingPathComponent:@"external55.plist"];
    BOOL installed51=!imported&&mg55regular(ledger.fileSystemRepresentation,&stamp55)==1&&
       [previous[@"external"] isEqual:external]&&[previous[@"root"] isEqual:root]&&
       [prior[@"root"] isEqual:root]&&[previous[@"plan"] isEqual:prior[@"revision"]];
    if(installed51&&[previous[@"revision"] isEqual:revision]){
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
    // A manifest-only change need not probe the 15 volumes again when the
    // signed list and both installation receipts still agree. Any Files import
    // invalidates these receipts before the first rename, even on interruption.
    BOOL baseHit=installed51&&[previous[@"checklist"] isEqual:info[@"checklist"]];
    if(!baseHit&&!checklist51(base,web,info[@"checklist"],missing))
        return fail51(@"IPA 基础资源索引损坏。");
    if(missing.count)
        return fail51([@"请补入 madomagi 中缺失或空的文件（最多列出 100 个）\n"
            stringByAppendingString:[missing componentsJoinedByString:@"\n"]]);
    magiaStage(@"resource",@"base57_ready",YES,baseHit?@"cached=1":@"cached=0");
    beginProofs57(state,root,external);
    for(NSString *kind in @[@"native",@"web",@"updates"])
        if(![info[kind] isKindOfClass:NSDictionary.class])return fail51(@"IPA 资源清单不完整。");
    NSDictionary *plan=[NSJSONSerialization JSONObjectWithData:planData options:0 error:NULL];
    NSMutableDictionary *providers=[NSMutableDictionary dictionary];
    NSMutableDictionary *sources=[NSMutableDictionary dictionary],*wanted=[NSMutableDictionary dictionary];
    for(NSString *kind in @[@"native",@"web",@"updates"]){
        NSDictionary *group=info[kind];
        for(NSString *key in [group.allKeys sortedArrayUsingSelector:@selector(compare:)]) @autoreleasepool {
            NSDictionary *row=group[key];
            NSString *at=row[@"path"],*sha=row[@"sha"];
            BOOL update=[kind isEqual:@"updates"];
            if(!mg221safe(key.UTF8String)||!mg221safe(at.UTF8String)||sha.length!=64||
               !mg221safe(sha.UTF8String)||[sha containsString:@"/"]||
               (update&&(![plan[key][@"sha"] isEqual:sha]||![plan[key][@"bytes"] isEqual:row[@"bytes"]])))
                return fail51(@"IPA 更新条目不合法。");
            NSString *donor=row[@"reuse"]?:at;
            if(row[@"reuse"]&&(![row[@"source"] isEqual:@"base"]||!mg221safe(donor.UTF8String)||
               !([donor hasPrefix:@"resource/"]||[donor hasPrefix:@"magica/resource/image_web/"])))
                return fail51(@"IPA 复用资源路径不合法。");
            if(!update){
                BOOL native=[kind isEqual:@"native"],delta=[row[@"source"] isEqual:@"delta"];
                NSString *path=native?key:[@"magica/" stringByAppendingString:key];
                BOOL alias=![path isEqual:at];
                char mapped[512];
                if((!delta&&![row[@"source"] isEqual:@"base"])||
                   (native?![key hasPrefix:@"resource/"]:![key hasPrefix:@"resource/image_web/"])||
                   (alias&&(!native||delta||row[@"reuse"]||mg221map(key.UTF8String,mapped)<0||strcmp(mapped,at.UTF8String))))
                    return fail51(@"IPA 外置资源路径不合法。");
                if(delta&&matches51(original,path,row)){
                    providers[path]=[original stringByAppendingPathComponent:path];
                }else if(matches51(base,donor,row)){
                    if(delta||alias||row[@"reuse"]||[key hasSuffix:@".vfxb"]||[key hasSuffix:@".vfxj"])
                        providers[path]=[base stringByAppendingPathComponent:donor];
                }else if(delta){
                    providers[path]=[cache stringByAppendingPathComponent:sha];
                    if(!matches51(cache,sha,row))wanted[sha]=row[@"bytes"];
                }else if(missing.count<100)[missing addObject:donor];
                continue;
            }
            if(matches51(base,donor,row)){
                sources[key]=[base stringByAppendingPathComponent:donor];
                continue;
            }
            for(NSString *alt in targets43(key)){
                if(![alt isEqual:donor]&&matches51(base,alt,row)){
                    sources[key]=[base stringByAppendingPathComponent:alt];break;
                }
            }
            if(sources[key])continue;
            if([row[@"source"] isEqual:@"delta"]){
                sources[key]=[cache stringByAppendingPathComponent:sha];
                if(!matches51(cache,sha,row))wanted[sha]=row[@"bytes"];
                continue;
            }
            if(missing.count<100)[missing addObject:donor];
        }
    }
    mg57close(&readDirs57);
    if(missing.count)return fail51([@"请从原 15 包恢复以下路径，文件内容与打包基准不同\n"
        stringByAppendingString:[missing componentsJoinedByString:@"\n"]]);
    if(wanted.count)frontend64(cache,info[@"web"],wanted);
    if(wanted.count)extract51(cache,wanted);
    if(wanted.count){
        for(NSString *kind in @[@"native",@"web",@"updates"]){
            for(NSString *key in info[kind]){
                if(missing.count>=100)break;
                if(wanted[info[kind][key][@"sha"]])[missing addObject:key];
            }
        }
        return fail51([[NSString stringWithFormat:@"缺少或损坏 %lu 项更新。请补入配套的完整 .mgpack，并检查剩余空间。\n",
                         (unsigned long)wanted.count] stringByAppendingString:[missing componentsJoinedByString:@"\n"]]);
    }
    if(!installExternal55(base,original,info,providers))
        return fail51(@"无法安装外置资源。请检查空间、文件类型和目录权限后重试。");
    mg57close(&readDirs57);
    pendingStamp51=@{@"checklist":info[@"checklist"],@"revision":revision,@"root":root,@"plan":info[@"plan"],@"external":external};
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
    saveProofs57(state,pendingStamp51);
    pendingStamp51=nil;
    unlink([docsPath51() stringByAppendingPathComponent:@"MagiaMissing51.txt"].fileSystemRepresentation);
    return YES;
}
#endif
