#pragma once
// Portable part of the import worker. The game opens effect/quest/*.vfxb
// directly, without the mini/gacha preparation request.
#include "MagiaAlias261.h"
#include "MagiaEffectCache494.h"
#include "MagiaSPFX251.h"

typedef struct {
    MG494Stamp source,side,output;
} MG521Proof;
enum { MG521_SKIP, MG521_CACHED, MG521_WRITTEN, MG521_INVALID, MG521_IO };

static inline int mg521name(const char *name){
    return mg221safe(name)&&!strncmp(name,"ef_",3)&&!strchr(name,'/')&&
           strlen(name)<=128&&mg221suffix(name,".vfxb");
}

static inline int mg521unchanged(int dir,const char *name,MG494Stamp stamp){
    MG494Stamp now={0};
    return mg494stamp(dir,name,&now)==1&&mg494same(now,stamp);
}

// The stamps bound size and reject links, directories and non-regular files.
// Consume one effect at a time and never retain its bytes between requests.
static inline uint8_t *mg521read(int dir,const char *name,MG494Stamp stamp){
    int fd=openat(dir,name,O_RDONLY|O_NONBLOCK|O_NOFOLLOW);
    if(fd<0)return NULL;
    struct stat st;
    uint8_t *buf=NULL;
    if(!fstat(fd,&st)&&S_ISREG(st.st_mode)&&st.st_dev==stamp.device&&st.st_ino==stamp.inode&&
       st.st_size==stamp.bytes&&st.st_size>0&&st.st_size<=67108864){
        size_t size=(size_t)st.st_size;
        buf=malloc(size);
        for(size_t off=0;buf&&off<size;){
            ssize_t n=read(fd,buf+off,size-off);
            if(n<0&&errno==EINTR)continue;
            if(n<=0){free(buf);buf=NULL;break;}
            off+=(size_t)n;
        }
    }
    close(fd);
    return buf;
}

static inline int mg521embedded(MG251Span file){
    uint8_t *extra=NULL;
    size_t length=0;
    int embedded=0;
    int status=mg494assemble(file,(MG251Span){0},&extra,&length,&embedded);
    free(extra);
    return status==1&&embedded;
}

// Only replace the hard link published from quest_v2, or the exact output
// from an earlier pass. A detached override is never a conversion input.
static inline int mg521file(int dst,int src,int bundle,const char *file,MG521Proof *proof){
    if(!proof||!mg521name(file)||mg221has(bundle,file))return MG521_SKIP;
    MG521Proof next={0};
    MG494Stamp current={0};
    if(mg494stamp(dst,file,&current)!=1)return MG521_SKIP;
    if(mg494stamp(src,file,&next.source)!=1)return MG521_INVALID;
    int managed=mg494same(current,proof->output);
    if(!managed&&!mg494same(current,next.source))return MG521_SKIP;
    char side[144];
    snprintf(side,sizeof side,"%.*s.mobile.vfxt",(int)strlen(file)-5,file);
    int hasSide=mg494stamp(src,side,&next.side);
    if(managed&&mg494same(next.source,proof->source)&&
       ((hasSide==1&&mg494same(next.side,proof->side))||
        (hasSide==0&&!proof->side.bytes)))return MG521_CACHED;

    uint8_t *raw=mg521read(src,file,next.source),*tex=NULL,*joined=NULL,*prior=NULL;
    size_t length=0;
    MG251Span model={raw,(size_t)next.source.bytes};
    MG261Change change;
    MG494Stamp sourceAfter={0};
    int status=MG521_IO;
    if(!raw)goto done;
    if(mg521embedded(model)){
        if(!managed){status=MG521_SKIP;goto done;}
        // A newer pack replaced a split source with a standalone file.
        joined=raw;raw=NULL;length=model.n;
    }else{
        if(hasSide!=1){status=MG521_INVALID;goto done;}
        tex=mg521read(src,side,next.side);
        if(!tex)goto done;
        if(mg251assemble(model,(MG251Span){tex,(size_t)next.side.bytes},&joined,&length)!=2||
           !mg521embedded((MG251Span){joined,length})){
            status=MG521_INVALID;goto done;
        }
    }
    free(tex);tex=NULL;
    if(managed){
        prior=mg521read(dst,file,current);
        if(!prior)goto done;
    }
    if(!mg521unchanged(src,file,next.source)||!mg521unchanged(dst,file,current)||
       (hasSide==1&&!mg521unchanged(src,side,next.side)))goto done;
    // mg485install writes a temporary file and swaps the name, never the
    // contents of a shared inode. Restore the previous name on failure.
    if(!mg485install(dst,src,file,joined,length,&change,prior,managed?(size_t)current.bytes:0))goto done;
    // Detaching a hard link changes the source's ctime, not its identity,
    // size or modification time.
    if(!mg261same(dst,file,&change.installed)||
       !mg485matches(dst,file,&change.installed,joined,length)||
       mg494stamp(dst,file,&next.output)!=1||mg494stamp(src,file,&sourceAfter)!=1||
       sourceAfter.device!=next.source.device||sourceAfter.inode!=next.source.inode||
       sourceAfter.bytes!=next.source.bytes||
       sourceAfter.modified.tv_sec!=next.source.modified.tv_sec||
       sourceAfter.modified.tv_nsec!=next.source.modified.tv_nsec||
       (hasSide==1&&!mg521unchanged(src,side,next.side))||
       !mg485commit(dst,&change)){
        mg261restore(dst,src,&change);
        goto done;
    }
    next.source=sourceAfter;
    *proof=next;
    status=MG521_WRITTEN;
done:
    free(raw);free(tex);free(joined);free(prior);
    return status;
}
