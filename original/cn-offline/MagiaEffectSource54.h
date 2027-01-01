#pragma once
#include "MagiaQuestEffects521.h"
#include <sys/xattr.h>

// Only attach metadata to our own new output. A rollback via rename restores
// both the previous bytes and their proof. No DB, texture or descriptor cache.
#define MG54_PROOF "user.com.magiacn.spfx54"
static inline int mg54proof(int dst,const char *file,MG521Proof *proof,int writeProof){
    int fd=openat(dst,file,O_RDONLY|O_NONBLOCK|O_NOFOLLOW);
    if(fd<0)return 0;
    struct stat st;
    int ok=!fstat(fd,&st)&&S_ISREG(st.st_mode);
    if(ok&&writeProof){
        ok=st.st_dev==proof->output.device&&st.st_ino==proof->output.inode&&st.st_size==proof->output.bytes;
#ifdef __APPLE__
        if(ok)ok=fsetxattr(fd,MG54_PROOF,proof,sizeof *proof,0,0)==0;
#else
        if(ok)ok=fsetxattr(fd,MG54_PROOF,proof,sizeof *proof,0)==0;
#endif
    }else if(ok){
        proof->format=0;
#ifdef __APPLE__
        ssize_t n=fgetxattr(fd,MG54_PROOF,proof,sizeof *proof,0,0);
#else
        ssize_t n=fgetxattr(fd,MG54_PROOF,proof,sizeof *proof);
#endif
        ok=n>0&&mg621proofSize((size_t)n);
    }
    close(fd);
    return ok;
}

// The nine CN gacha programs are Android SPFX pairs too. Limit this to the
// names in Gacha_ef*.vfxj. In particular, do not admit arbitrary web VFX.
static inline int mg7111gachaEffect(const char *file){
    return file&&strlen(file)==15&&!strncmp(file,"Gacha_ef",8)&&!strcmp(file+10,".vfxb")&&
        ((file[8]=='0'&&file[9]>='0'&&file[9]<='7')||(file[8]=='1'&&file[9]=='0'));
}

// Pre-V54 outputs have no receipt. Rebuild with the retained legacy side and
// require byte identity before adopting one. Never replace a local override
// just because its name, mtime or length looks like a staged effect.
static inline int mg54previous(int dst,int src,const char *file,const char *side,
                               MG494Stamp current,MG494Stamp source){
    MG494Stamp legacy={0};
    struct stat st;
    if(mg494stamp(dst,side,&legacy)!=1||fstatat(dst,file,&st,AT_SYMLINK_NOFOLLOW)||
       st.st_dev!=current.device||st.st_ino!=current.inode||st.st_nlink!=1)return 0;
    uint8_t *raw=mg521read(src,file,source),*tex=mg521read(dst,side,legacy),*built=NULL;
    // targets43 writes two independent files on a fresh delta install.
    // Accept that copy only if both halves match the still-current provider.
    if(raw&&tex&&mg7111gachaEffect(file)&&current.bytes==source.bytes&&
       mg485matches(dst,file,&st,raw,(size_t)source.bytes)){
        struct stat sideStat;
        int copied=!fstatat(src,side,&sideStat,AT_SYMLINK_NOFOLLOW)&&
            mg485matches(src,side,&sideStat,tex,(size_t)legacy.bytes)&&
            mg521unchanged(dst,file,current)&&mg521unchanged(src,file,source)&&
            mg521unchanged(dst,side,legacy);
        free(raw);free(tex);
        return copied;
    }
    size_t n=0;
    MG251Span model={raw,(size_t)source.bytes};
    int result=raw&&tex?mg251assemble(model,(MG251Span){tex,(size_t)legacy.bytes},&built,&n):0;
    int match=result==2&&mg485matches(dst,file,&st,built,n);
    if(result==1&&mg521embedded(model)){
        built=raw;raw=NULL;n=model.n;
    }
    if(!match&&built&&mg68owned(&built,&n,NULL)==2)match=mg485matches(dst,file,&st,built,n);
    int ok=match&&mg521unchanged(dst,file,current)&&
        mg521unchanged(src,file,source)&&mg521unchanged(dst,side,legacy);
    free(raw);free(tex);free(built);
    return ok;
}

// Called on the serial preparation queue, before the old output-only cache.
// Mini forms and a complete gacha draw both stage a group with rollback.
// mg54previous recognizes pre-71.11 gacha output by its actual joined bytes.
// MG521_SKIP delegates bundle, standalone and independent legacy files to CN.
static inline int mg54mini(int dst,int src,int bundle,const char *file,MG261Change *pending,int *recorded){
    *recorded=0;
    char side[144];
    if(dst<0||src<0||!pending||!mg54side(file,side)||
       (strncmp(file,"mini_",5)&&!mg7111gachaEffect(file))||
       mg221has(bundle,file))return MG521_SKIP;
    MG494Stamp current={0},source={0};
    int present=mg494stamp(dst,file,&current);
    if(present<0)return MG521_INVALID;
    MG521Proof proof={0};
    int known=present&&mg54proof(dst,file,&proof,0);
    // An xattr update, hard link or rollback changes ctime only.
    proof.output.changed=current.changed;
    known=known&&mg494same(current,proof.output);
    if(!known){
        MG494Stamp texture={0};
        if(mg494stamp(src,file,&source)!=1||mg494stamp(src,side,&texture)<0)return MG521_SKIP;
        memset(&proof,0,sizeof proof);
        if(present&&!mg494same(source,current)){
            // A retained legacy texture cannot prove ownership of an
            // independent standalone override after the source lost its side.
            if(!texture.bytes||!mg54previous(dst,src,file,side,current,source))return MG521_SKIP;
            proof.output=current;
        }
    }
    int result=mg54paired(dst,src,file,&proof,pending);
    if(result==MG521_WRITTEN)*recorded=mg54proof(dst,file,&proof,1);
    return result;
}
