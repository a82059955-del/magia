// V27: index image folders only. Publish immutable snapshots after scanning.
#import <Foundation/Foundation.h>
#import "MagiaResources.h"

extern void magiaStage(NSString *, NSString *, BOOL, NSString *);
@interface MGWebIndex27 : NSObject
@end
@implementation MGWebIndex27
@end
static NSDictionary<NSString *,NSNumber *> *snapshot27;

static NSArray<NSString *> *roots27(void) {
    static NSArray *paths;
    static dispatch_once_t once;
    dispatch_once(&once,^{
        NSMutableArray *roots=[NSMutableArray array];
        for(NSNumber *n in @[@(NSApplicationSupportDirectory),@(NSDocumentDirectory)]){
            NSString *root=NSSearchPathForDirectoriesInDomains(n.unsignedIntegerValue,NSUserDomainMask,YES).firstObject;
            if(root.length)[roots addObject:root];
        }
        paths=[roots copy];
    });
    return paths;
}

static void scan27(int fd,NSString *key,NSMutableDictionary *map,NSNumber *slot,int depth) {
    if(fd<0)return;
    DIR *dir=fdopendir(fd);
    if(!dir){close(fd);return;}
    struct dirent *entry;
    while((entry=readdir(dir)))@autoreleasepool {
        if(entry->d_name[0]=='.')continue;
        NSString *name=[NSString stringWithUTF8String:entry->d_name];
        if(!name)continue;
        NSString *path=[key stringByAppendingPathComponent:name];
        if(path.length>440)continue;
        struct stat st;
        if(fstatat(fd,entry->d_name,&st,AT_SYMLINK_NOFOLLOW))continue;
        if(S_ISDIR(st.st_mode)&&depth<24){
            scan27(openat(fd,entry->d_name,O_RDONLY|O_DIRECTORY|O_NOFOLLOW),path,map,slot,depth+1);
        }else if(S_ISREG(st.st_mode)&&st.st_size>0&&!map[path]&&mgWebImage27(path.UTF8String)){
            map[path]=slot;
        }
    }
    closedir(dir);
}

// Called on the serial inventory queue on startup and after imports.
void magiaWebIndexBuild(void) {
    NSMutableDictionary *next=[NSMutableDictionary dictionary];
    NSArray *roots=roots27();
    NSUInteger original=0;
    for(NSUInteger i=0;i<roots.count*MG_WEB_COUNT64;i++){
        unsigned slot=(unsigned)(i/roots.count);
        if(i==roots.count*MG_WEB_NORMAL64)original=next.count;
        NSString *root=roots[i%roots.count];
        for(NSString *key in @[@"resource/image_web",@"resource/image_native/bg"]){
            scan27(mgWebPath64(root.fileSystemRepresentation,slot,key.UTF8String,1),key,next,@(i),0);
        }
    }
    NSDictionary *ready=[next copy];
    @synchronized([MGWebIndex27 class]){snapshot27=ready;}
    magiaStage(@"web",@"index_built",YES,[NSString stringWithFormat:@"entries=%lu frontend17=%lu",
        (unsigned long)ready.count,(unsigned long)(ready.count-original)]);
}

int magiaWebIndexOpen(const char *path) {
    if(!mgWebImage27(path))return -1;
    NSString *key=[NSString stringWithUTF8String:path];
    if(!key)return -1;
    NSNumber *slot;
    @synchronized([MGWebIndex27 class]){slot=snapshot27[key];}
    NSArray<NSString *> *roots=roots27();
    NSUInteger n=roots.count;
    // An ordinary image imported after the scan still outranks a cached
    // frontend fallback. Without an index, use the same ordered lookup.
    NSUInteger cached=slot?slot.unsignedIntegerValue:NSNotFound;
    for(NSUInteger j=0;j<MG_WEB_COUNT64*n;j++){
        NSUInteger i=mgWebLookup64(j,n,cached);
        int fd=mgWebOpen27(roots[i%n].fileSystemRepresentation,i/n,path);
        if(fd>=0)return fd;
    }
    return -1;
}
