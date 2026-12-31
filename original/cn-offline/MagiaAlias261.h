#pragma once
#include <stdlib.h>
#include "MagiaPaths221.h"
#include "MagiaEffectCache494.h"
typedef struct {
    char file[129],backup[64];
    int missing;
    struct stat installed,original;
} MG261Change;
static inline int mg261same(int dir,const char *file,const struct stat *original){
    struct stat st;
    return !fstatat(dir,file,&st,AT_SYMLINK_NOFOLLOW)&&S_ISREG(st.st_mode)&&
        st.st_dev==original->st_dev&&st.st_ino==original->st_ino;
}
// Imports can copy a split stream instead of creating a hard link. Only
// replace the exact regular file that the assembler just consumed.
static inline int mg485matches(int dir,const char *file,const struct stat *st,const void *raw,size_t n){
    if(!raw||!n||!S_ISREG(st->st_mode)||st->st_size!=(off_t)n)return 0;
    int fd=openat(dir,file,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    if(fd<0)return 0;
    struct stat got;
    int ok=!fstat(fd,&got)&&got.st_dev==st->st_dev&&got.st_ino==st->st_ino&&got.st_size==st->st_size;
    unsigned char buf[8192];
    for(size_t off=0;ok&&off<n;){
        ssize_t k=read(fd,buf,n-off<sizeof buf?n-off:sizeof buf);
        if(k<0&&errno==EINTR)continue;
        if(k<=0||memcmp(buf,(const unsigned char *)raw+off,(size_t)k)){ok=0;break;}
        off+=(size_t)k;
    }
    close(fd);
    return ok;
}
static inline int mg54owned(int dir,const char *file,const MG494Stamp *previous){
    MG494Stamp current={0};
    return previous&&mg494stamp(dir,file,&current)==1&&mg494same(*previous,current);
}
// Converted files already have a verified identity. Check it on both sides
// of the temporary write instead of retaining another complete legacy DDS.
static inline int mg54install(int dir,int src,const char *file,const void *data,size_t length,
                              MG261Change *change,const void *legacy,size_t legacySize,
                              const MG494Stamp *previous){
    if(dir<0||!data||!length||!mg221safe(file)||strlen(file)>128||strchr(file,'/'))return 0;
    struct stat a={0},b={0};
    int source=src>=0&&!fstatat(src,file,&a,AT_SYMLINK_NOFOLLOW);
    if(source&&!S_ISREG(a.st_mode))return 0;
    if(!source&&src>=0&&errno!=ENOENT)return 0;
    int missing=fstatat(dir,file,&b,AT_SYMLINK_NOFOLLOW)!=0;
    if(missing&&(errno!=ENOENT||!source))return 0;
    int detached=!missing&&(!source||a.st_dev!=b.st_dev||a.st_ino!=b.st_ino);
    if(previous&&(!detached||!mg54owned(dir,file,previous)))return 0;
    if(detached&&(!change||(!previous&&!mg485matches(dir,file,&b,legacy,legacySize))))return 0;
    if(change)memset(change,0,sizeof *change);
    char tmp[64];snprintf(tmp,sizeof tmp,".mg251-%08x",arc4random());
    int fd=openat(dir,tmp,O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,0600);
    if(fd<0)return 0;
    int ok=1;
    for(size_t off=0;off<length;){
        ssize_t k=write(fd,(const unsigned char *)data+off,length-off);
        if(k<0&&errno==EINTR)continue;
        if(k<=0){ok=0;break;}
        off+=(size_t)k;
    }
    if(ok&&change){
        ok=fstat(fd,&change->installed)==0;
        change->original=missing?a:b;
        change->missing=missing;
        strcpy(change->file,file);
    }
    if(close(fd))ok=0;
    if(ok&&previous&&!mg54owned(dir,file,previous))ok=0;
    int saved=0;
    if(ok&&detached){
        snprintf(change->backup,sizeof change->backup,".mg485-%08x-%08x",arc4random(),arc4random());
        saved=!linkat(dir,file,dir,change->backup,0);
        ok=saved&&mg261same(dir,change->backup,&b);
    }
    if(ok&&missing)ok=linkat(dir,tmp,dir,file,0)==0;
    else if(ok)ok=mg261same(dir,file,&b)&&!renameat(dir,tmp,dir,file);
    if(!ok&&saved)unlinkat(dir,change->backup,0);
    unlinkat(dir,tmp,0);
    return ok;
}
static inline int mg485install(int dir,int src,const char *file,const void *data,size_t length,
                              MG261Change *change,const void *legacy,size_t legacySize){
    return mg54install(dir,src,file,data,length,change,legacy,legacySize,NULL);
}
static inline int mg261alias(int dir,int src,const char *file,const void *data,size_t length,MG261Change *change){
    return mg485install(dir,src,file,data,length,change,NULL,0);
}
static inline int mg485commit(int dir,const MG261Change *c){
    return !c->backup[0]||(mg261same(dir,c->backup,&c->original)&&!unlinkat(dir,c->backup,0));
}
// Roll back only aliases installed by this batch. Never rewrite the v2 inode.
static inline int mg261restore(int dir,int src,const MG261Change *c){
    if(!mg261same(dir,c->file,&c->installed))return 0;
    if(c->missing)return !unlinkat(dir,c->file,0);
    if(c->backup[0])return mg261same(dir,c->backup,&c->original)&&
        !renameat(dir,c->backup,dir,c->file);
    if(!mg261same(src,c->file,&c->original))return 0;
    char tmp[64];snprintf(tmp,sizeof tmp,".restore261-%08x",arc4random());
    if(linkat(src,c->file,dir,tmp,0))return 0;
    int ok=mg261same(dir,tmp,&c->original)&&mg261same(dir,c->file,&c->installed)&&
           !renameat(dir,tmp,dir,c->file);
    unlinkat(dir,tmp,0);
    return ok;
}
