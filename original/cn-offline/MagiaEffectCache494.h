#pragma once
#include <errno.h>
#include <fcntl.h>
#include <string.h>
#include <time.h>
#include <sys/types.h>
#include <sys/stat.h>

// Process-local, used exclusively on magia.pack.read. Never hold a node,
// renderer pointer, open file or texture payload across a scene transition.
typedef struct {
    dev_t device;
    ino_t inode;
    off_t bytes;
    struct timespec modified,changed;
} MG494Stamp;
typedef struct {
    MG494Stamp valid[128];
    unsigned cursor;
} MG494Cache;

static inline int mg494stamp(int dir,const char *file,MG494Stamp *stamp){
    struct stat st;
    if(dir<0||fstatat(dir,file,&st,AT_SYMLINK_NOFOLLOW)!=0)
        return dir<0||errno==ENOENT?0:-1;
    // The only shorter input is a complete TexC=0 mobile table.
    // mg261split validates its contents and the matching schedule.
    if(!S_ISREG(st.st_mode)||st.st_size>67108864)return -1;
    if(st.st_size<24){
        size_t n=strlen(file);
        if(st.st_size!=12||n<12||strcmp(file+n-12,".mobile.vfxt"))return -1;
    }
    stamp->device=st.st_dev;
    stamp->inode=st.st_ino;
    stamp->bytes=st.st_size;
#ifdef __APPLE__
    stamp->modified=st.st_mtimespec;
    stamp->changed=st.st_ctimespec;
#else
    stamp->modified=st.st_mtim;
    stamp->changed=st.st_ctim;
#endif
    return 1;
}
static inline int mg494same(MG494Stamp a,MG494Stamp b){
    return a.bytes>0&&a.device==b.device&&a.inode==b.inode&&a.bytes==b.bytes&&
        a.modified.tv_sec==b.modified.tv_sec&&a.modified.tv_nsec==b.modified.tv_nsec&&
        a.changed.tv_sec==b.changed.tv_sec&&a.changed.tv_nsec==b.changed.tv_nsec;
}
// Never shortcut a missing alias, conflicting files or a pending conversion.
static inline int mg494current(int dir,int bundle,const char *file,MG494Stamp *out){
    MG494Stamp a={0},b={0};
    int legacy=mg494stamp(dir,file,&a),native=mg494stamp(bundle,file,&b);
    if(legacy<0||native<0||(!legacy&&!native))return 0;
    if(native&&legacy&&!mg494same(a,b))return 0;
    *out=native?b:a;
    return 1;
}
static inline int mg494known(const MG494Cache *cache,MG494Stamp key){
    for(unsigned i=0;i<128;i++)if(mg494same(cache->valid[i],key))return 1;
    return 0;
}
static inline void mg494remember(MG494Cache *cache,MG494Stamp before,MG494Stamp after){
    if(mg494same(before,after))cache->valid[cache->cursor++%128]=after;
}
