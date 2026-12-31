#ifndef MAGIA_VERIFY57_H
#define MAGIA_VERIFY57_H
#include "MagiaPackIO.h"
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>

// Private, disposable proofs. A name is never sufficient for a hit. Include
// ctime so a same-size edit with a restored mtime still invalidates the proof.
// A hard link that changes ctime simply costs another read on the next update.
typedef struct {
    uint64_t id[7];
    char sha[64];
} MGProof57;

static inline int mg57proof(MGProof57 *out,const struct stat *s,int64_t bytes,const char *sha){
    if(!S_ISREG(s->st_mode)||bytes<=0||s->st_size!=bytes||!sha||strlen(sha)!=64)return 0;
#ifdef __APPLE__
    struct timespec m=s->st_mtimespec,c=s->st_ctimespec;
#else
    struct timespec m=s->st_mtim,c=s->st_ctim;
#endif
    out->id[0]=s->st_dev;out->id[1]=s->st_ino;out->id[2]=bytes;
    out->id[3]=m.tv_sec;out->id[4]=m.tv_nsec;
    out->id[5]=c.tv_sec;out->id[6]=c.tv_nsec;
    memcpy(out->sha,sha,sizeof out->sha);
    return 1;
}
static inline int mg57compare(const void *a,const void *b){
    return memcmp(a,b,sizeof(MGProof57));
}
static inline int mg57contains(const void *rows,size_t length,const MGProof57 *p){
    return rows&&length&&length%sizeof(*p)==0&&
        bsearch(p,rows,length/sizeof(*p),sizeof(*p),mg57compare)!=NULL;
}

// The manifest is read before any extraction or publication. Reuse a few
// already checked directory descriptors within that read-only phase only.
// All intermediate components still pass through mgOpen, the leaf is never
// followed, and a missing or unsupported parent never becomes a cache hit.
typedef struct {
    char root[1024],parent[512];
    int fd;
} MGParent57;
typedef struct {
    MGParent57 items[6];
    unsigned next;
} MGDirs57;
static inline void mg57close(MGDirs57 *dirs){
    for(size_t i=0;i<sizeof dirs->items/sizeof *dirs->items;i++){
        MGParent57 *entry=&dirs->items[i];
        if(entry->root[0])close(entry->fd);
        entry->root[0]=0;
    }
    dirs->next=0;
}
static inline int mg57open(MGDirs57 *dirs,const char *root,const char *name){
    if(!root||!*root||!name||strlen(name)>=512)return -1;
    const char *slash=strrchr(name,'/');
    if(!slash||strlen(root)>=sizeof dirs->items[0].root)return mgOpen(root,name,0);
    const char *leaf=slash+1;
    if(!*leaf||*leaf=='.'||strchr(leaf,'\\'))return -1;
    char parent[512];
    size_t n=(size_t)(slash-name);
    memcpy(parent,name,n);
    parent[n]=0;
    const unsigned capacity=sizeof dirs->items/sizeof *dirs->items;
    for(unsigned i=0;i<capacity;i++){
        MGParent57 *item=&dirs->items[i];
        if(!strcmp(item->root,root)&&!strcmp(item->parent,parent))
            return openat(item->fd,leaf,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    }
    int fd=mgOpen(root,parent,1);
    if(fd<0)return -1;
    MGParent57 *item=&dirs->items[dirs->next++%capacity];
    if(item->root[0])close(item->fd);
    item->fd=fd;
    strcpy(item->root,root);
    strcpy(item->parent,parent);
    return openat(fd,leaf,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
}

#ifdef __OBJC__
// Only the serial import worker owns this state. No cache read, allocation or
// write on the existing fully verified fast path. Never read a proof from Files.
static MGDirs57 readDirs57;
static NSData *oldProofs57;
static NSMutableData *newProofs57;
static NSUInteger hits57,reads57;
static NSString *proofFile57(NSString *state){
    return [state stringByAppendingPathComponent:@"verifiedFiles57.plist"];
}
static void beginProofs57(NSString *state,NSNumber *root,NSNumber *external){
    NSDictionary *prior=[NSDictionary dictionaryWithContentsOfFile:proofFile57(state)];
    NSData *rows=prior[@"rows"];
    if([prior[@"format"] isEqual:@1]&&[prior[@"root"] isEqual:root]&&
       [prior[@"external"] isEqual:external]&&[rows isKindOfClass:NSData.class]&&
       rows.length%sizeof(MGProof57)==0&&[digest43(rows) isEqual:prior[@"digest"]])oldProofs57=rows;
    newProofs57=[NSMutableData data];
    hits57=reads57=0;
}
static BOOL reuseProof57(const MGProof57 *proof){
    if(!mg57contains(oldProofs57.bytes,oldProofs57.length,proof))return NO;
    [newProofs57 appendBytes:proof length:sizeof *proof];
    hits57++;
    return YES;
}
static void endProofs57(void){
    mg57close(&readDirs57);
    oldProofs57=nil;
    newProofs57=nil;
}
static void saveProofs57(NSString *state,NSDictionary *stamp){
    oldProofs57=nil;
    NSUInteger count=newProofs57.length/sizeof(MGProof57);
    if(!count)return;
    qsort(newProofs57.mutableBytes,count,sizeof(MGProof57),mg57compare);
    NSString *digest=digest43(newProofs57);
    NSDictionary *proofs=@{@"format":@1,@"root":stamp[@"root"],@"external":stamp[@"external"],
        @"rows":newProofs57,@"digest":digest?:@""};
    NSData *data=[NSPropertyListSerialization dataWithPropertyList:proofs
        format:NSPropertyListBinaryFormat_v1_0 options:0 error:NULL];
    BOOL saved=digest&&[data writeToFile:proofFile57(state) options:NSDataWritingAtomic error:NULL];
    magiaStage(@"resource",@"resource_proofs57",saved,[NSString stringWithFormat:
        @"reused=%lu hashed=%lu entries=%lu",(unsigned long)hits57,(unsigned long)reads57,(unsigned long)count]);
}
#endif
#endif
