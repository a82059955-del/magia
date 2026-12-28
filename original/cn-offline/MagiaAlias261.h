#pragma once
#include <stdlib.h>
#include "MagiaPaths221.h"
typedef struct {
    char file[129];
    int missing;
    struct stat installed,original;
} MG261Change;
static inline int mg261alias(int dir,int src,const char *file,const void *data,size_t length,MG261Change *change){
    if(dir<0||src<0||!length||!mg221safe(file)||strlen(file)>128||strchr(file,'/'))return 0;
    struct stat a,b;
    if(fstatat(src,file,&a,AT_SYMLINK_NOFOLLOW)||!S_ISREG(a.st_mode))return 0;
    int missing=fstatat(dir,file,&b,AT_SYMLINK_NOFOLLOW)!=0;
    if(missing&&errno!=ENOENT)return 0;
    if(!missing&&(a.st_dev!=b.st_dev||a.st_ino!=b.st_ino))return 0;
    char tmp[64];snprintf(tmp,sizeof tmp,".mg251-%08x",arc4random());
    int fd=openat(dir,tmp,O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,0600);
    if(fd<0)return 0;
    int ok=write(fd,data,length)==(ssize_t)length;
    if(ok&&change){
        ok=fstat(fd,&change->installed)==0;
        change->original=a;
        change->missing=missing;
        strcpy(change->file,file);
    }
    if(close(fd))ok=0;
    if(ok&&missing)ok=linkat(dir,tmp,dir,file,0)==0;
    else if(ok)ok=!fstatat(dir,file,&b,AT_SYMLINK_NOFOLLOW)&&a.st_dev==b.st_dev&&a.st_ino==b.st_ino&&
        !renameat(dir,tmp,dir,file);
    unlinkat(dir,tmp,0);
    return ok;
}
static inline int mg261same(int dir,const char *file,const struct stat *original){
    struct stat st;
    return !fstatat(dir,file,&st,AT_SYMLINK_NOFOLLOW)&&S_ISREG(st.st_mode)&&
        st.st_dev==original->st_dev&&st.st_ino==original->st_ino;
}
// Roll back only aliases installed by this batch. Never rewrite the v2 inode.
static inline int mg261restore(int dir,int src,const MG261Change *c){
    if(!mg261same(dir,c->file,&c->installed))return 0;
    if(c->missing)return !unlinkat(dir,c->file,0);
    if(!mg261same(src,c->file,&c->original))return 0;
    char tmp[64];snprintf(tmp,sizeof tmp,".restore261-%08x",arc4random());
    if(linkat(src,c->file,dir,tmp,0))return 0;
    int ok=mg261same(dir,tmp,&c->original)&&mg261same(dir,c->file,&c->installed)&&
           !renameat(dir,tmp,dir,c->file);
    unlinkat(dir,tmp,0);
    return ok;
}
