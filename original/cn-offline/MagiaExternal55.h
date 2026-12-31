#ifndef MAGIA_EXTERNAL55_H
#define MAGIA_EXTERNAL55_H
#include <errno.h>
#include <fcntl.h>
#include <stdio.h>
#include <sys/stat.h>
#include <unistd.h>

// Serial import only. All parents have been checked by parents43. The cache,
// the private originals and madomagi are on the same Application Support volume.
// Never copy over (or truncate) any inode shared with another resource.
static inline int mg55regular(const char *path,struct stat *st){
    if(lstat(path,st))return errno==ENOENT?0:-1;
    return S_ISREG(st->st_mode)&&st->st_size>0?1:-1;
}
static inline int mg55same(const struct stat *a,const struct stat *b){
    return a->st_dev==b->st_dev&&a->st_ino==b->st_ino;
}
static inline int mg55link(const char *src,const char *dst,const char *tmp){
    struct stat from,to;
    int present=mg55regular(dst,&to);
    if(present<0||mg55regular(src,&from)!=1)return 0;
    if(present&&mg55same(&from,&to))return 1;
    if(unlink(tmp)&&errno!=ENOENT)return 0;
    if(link(src,tmp))return 0;
    struct stat linked;
    int ok=mg55regular(tmp,&linked)==1&&mg55same(&from,&linked)&&!rename(tmp,dst);
    if(!ok)unlink(tmp);
    return ok;
}

// Preserve a separately imported file at the same name: just like a file in
// front of the old IPA in the CN search order. Only an unchanged installation
// we still own can be refreshed. Keep the CN bytes for bundle-first readers.
static inline int mg55publish(const char *src,const char *dest,const char *original,
                              const char *tmp,int owned,const char *proof,int *managed){
    struct stat game,prior;
    int exists=mg55regular(dest,&game),saved=mg55regular(original,&prior);
    if(exists<0||saved<0)return 0;
    *managed=!exists||(owned&&saved&&mg55same(&game,&prior));
    if(!*managed&&proof){
        struct stat witness,source;
        *managed=mg55regular(proof,&witness)==1&&mg55same(&game,&witness)&&
                 mg55regular(src,&source)==1&&mg55same(&game,&source);
    }
    if(*managed&&!mg55link(src,dest,tmp))return 0;
    return mg55link(src,original,tmp);
}
static inline int mg55retire(const char *dest,const char *original,int owned){
    struct stat game,prior;
    int saved=mg55regular(original,&prior);
    if(saved<1)return saved==0;
    if(owned&&mg55regular(dest,&game)==1&&mg55same(&game,&prior)&&unlink(dest))return 0;
    return !unlink(original);
}
#endif
