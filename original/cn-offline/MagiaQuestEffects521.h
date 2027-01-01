#pragma once
// Portable part of the import worker. The game opens effect/quest/*.vfxb
// directly, without the mini/gacha preparation request.
#include "MagiaAlias261.h"
#include "MagiaEffectCache494.h"
#include "MagiaSPFX251.h"
#include "MagiaParticle621.h"

typedef struct {
    MG494Stamp source,side,output;
    uint64_t format;
} MG521Proof;
enum { MG621_FORMAT=680 };

static inline void mg66report(const char *file,MG66ParticleAudit audit){
#ifdef __OBJC__
    extern void magiaStage(NSString *,NSString *,BOOL,NSString *);
    if(audit.dynamic[0]||audit.dynamic[1]||audit.dynamic[2]||audit.dynamic[3]){
        magiaStage(@"resource",@"spfx_dynamic67",YES,[NSString stringWithFormat:
            @"file=%s constant=%u easing=%u curve=%u loop=%u distance=%u",
            file,audit.dynamic[0],audit.dynamic[1],audit.dynamic[2],audit.dynamic[3],audit.distance]);
    }
    if(audit.flipbook||audit.rendered68){
        magiaStage(@"resource",@"spfx_flip68",!audit.flipbook,[NSString stringWithFormat:
            @"file=%s pending=%u stretch=%u nativeMass=%u invalid=%u",
            file,audit.flipbook,audit.stretch68,audit.rendered68,audit.invalid68]);
    }
    if(audit.flipbook||audit.fluid||audit.unknown||audit.variable){
        magiaStage(@"resource",@"spfx_pending66",NO,[NSString stringWithFormat:
            @"file=%s flipbook=%u fluid=%u unknown=%u variable=%u lastType=%u lastBytes=%u",
            file,audit.flipbook,audit.fluid,audit.unknown,audit.variable,audit.unhandledType,audit.unhandledBytes]);
    }
#else
    (void)file;(void)audit;
#endif
}
// V54 receipts still identify our own file. They cannot establish that
// the particle records in it have already been converted.
static inline int mg621proofSize(size_t n){
    return n==sizeof(MG521Proof)||n==3*sizeof(MG494Stamp);
}
enum { MG521_SKIP, MG521_CACHED, MG521_WRITTEN, MG521_INVALID, MG521_IO };

static inline int mg521name(const char *name){
    return mg221safe(name)&&!strncmp(name,"ef_",3)&&!strchr(name,'/')&&
           strlen(name)<=128&&mg221suffix(name,".vfxb");
}

// Open once per publication, after the split installer has verified the plan.
// A full IPA can share a sandbox with a previous split install.
static inline int mg55questOpen(const char *bundle,const char *state){
    int plan=mgOpen(bundle,"offline-web/resources51.json",0);
    if(plan<0)return -1;
    struct stat st;
    int split=!fstat(plan,&st)&&S_ISREG(st.st_mode)&&st.st_size>0;
    close(plan);
    return split?mgOpen(state,"external55/" MG221_ROOT "effect/quest",1):-1;
}

// An original can itself be shared with quest_v2. Never assemble its alias
// with an Android sidecar. A stale marker must not hide a replacement.
static inline int mg55questOriginal(int dst,int originals,const char *file){
    struct stat st;
    return originals>=0&&dst>=0&&mg521name(file)&&
           !fstatat(originals,file,&st,AT_SYMLINK_NOFOLLOW)&&
           S_ISREG(st.st_mode)&&st.st_size>0&&mg261same(dst,file,&st);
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

static inline int mg54side(const char *file,char side[144]){
    if(!mg221safe(file)||strchr(file,'/')||!mg221suffix(file,".vfxb"))return 0;
    size_t n=strlen(file);
    if(n>128)return 0;
    memcpy(side,file,n-5);
    memcpy(side+n-5,".mobile.vfxt",sizeof ".mobile.vfxt");
    return 1;
}

static inline int mg54inputs(int src,const char *file,const MG521Proof *proof){
    char side[144];
    if(!proof||proof->format!=MG621_FORMAT||!mg54side(file,side)||!mg521unchanged(src,file,proof->source))return 0;
    MG494Stamp now={0};
    int has=mg494stamp(src,side,&now);
    return has==1?mg494same(now,proof->side):has==0&&!proof->side.bytes;
}

// Mini effects share the same assembler. Their caller owns the rollback
// boundary for all siblings in a form, unlike an individual quest effect.
static inline int mg54paired(int dst,int src,const char *file,MG521Proof *proof,MG261Change *pending){
    char side[144];
    if(!proof||!mg54side(file,side))return MG521_SKIP;
    MG521Proof next={0};
    MG494Stamp current={0};
    int present=mg494stamp(dst,file,&current);
    if(present!=1&&!(pending&&present==0))return MG521_SKIP;
    if(mg494stamp(src,file,&next.source)!=1)return MG521_INVALID;
    int managed=mg494same(current,proof->output);
    if(present&&!managed&&!mg494same(current,next.source))return MG521_SKIP;
    int hasSide=mg494stamp(src,side,&next.side);
    if(hasSide<0)return MG521_INVALID;
    if(managed&&proof->format==MG621_FORMAT&&mg494same(next.source,proof->source)&&
       ((hasSide==1&&mg494same(next.side,proof->side))||
        (hasSide==0&&!proof->side.bytes)))return MG521_CACHED;

    uint8_t *raw=mg521read(src,file,next.source),*tex=NULL,*joined=NULL;
    size_t length=0;
    MG251Span model={raw,(size_t)next.source.bytes};
    MG261Change change;
    MG494Stamp sourceAfter={0},sideNow={0};
    MG66ParticleAudit audit={0};
    int status=MG521_IO;
    if(!raw)goto done;
    if(mg521embedded(model)){
        // Some Android pairs already have DDS data but still use Tbl.
        // Keep independent standalone files and unchanged aliases intact.
        length=model.n;
        int convert=hasSide==1||(hasSide==0&&mg66modern(model,0));
        int converted=convert?mg68owned(&raw,&length,&audit):1;
        mg66report(file,audit);
        if(!converted){status=MG521_INVALID;goto done;}
        if(!managed&&converted==1){status=MG521_SKIP;goto done;}
        joined=raw;raw=NULL;
    }else{
        if(hasSide!=1){status=pending&&!managed&&hasSide==0?MG521_SKIP:MG521_INVALID;goto done;}
        tex=mg521read(src,side,next.side);
        if(!tex)goto done;
        int assembled=mg66assemble(model,(MG251Span){tex,(size_t)next.side.bytes},&joined,&length,&audit);
        mg66report(file,audit);
        if(assembled!=2||
           !mg521embedded((MG251Span){joined,length})){
            status=MG521_INVALID;goto done;
        }
    }
    free(tex);tex=NULL;
    free(raw);raw=NULL;
    if(!mg521unchanged(src,file,next.source)||(present?!mg521unchanged(dst,file,current):mg221has(dst,file))||
       (hasSide==1&&!mg521unchanged(src,side,next.side)))goto done;
    if(!hasSide&&mg494stamp(src,side,&sideNow)!=0)goto done;
    // mg54install writes a temporary file and swaps the name, never the
    // contents of a shared inode. Restore the previous name on failure.
    if(!mg54install(dst,src,file,joined,length,&change,NULL,0,managed?&current:NULL))goto done;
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
       (!hasSide&&mg494stamp(src,side,&sideNow)!=0)||
       (!pending&&!mg485commit(dst,&change))){
        mg261restore(dst,src,&change);
        goto done;
    }
    if(pending)*pending=change;
    next.source=sourceAfter;
    next.format=MG621_FORMAT;
    *proof=next;
    status=MG521_WRITTEN;
done:
    free(raw);free(tex);free(joined);
    return status;
}

// Only replace the raw alias or the exact output from a prior pass.
static inline int mg521file(int dst,int src,int bundle,const char *file,MG521Proof *proof){
    if(!proof||!mg521name(file)||mg221has(bundle,file))return MG521_SKIP;
    return mg54paired(dst,src,file,proof,NULL);
}
