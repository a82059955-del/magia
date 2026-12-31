#ifndef MAGIA_READINESS_51_H
#define MAGIA_READINESS_51_H
#include "MagiaResources.h"

// Documents and Application Support live in the same app container. A
// per-file rename leaves both names intact if the import fails. Never
// recursively move a directory whose children have not been checked.
typedef struct {
    unsigned moved,failed,skipped;
    int markers,invalidated;
    int firstError;
} MGImport51;

static void importError51(MGImport51 *r,int error){
    if(!r->failed)r->firstError=error;
    r->failed++;
}

static int invalidate51(MGImport51 *r){
    if(r->invalidated)return 1;
    const char *names[]={"installed.plist","verified51.plist","aliases51.plist"};
    for(unsigned i=0;i<sizeof names/sizeof *names;i++){
        if(unlinkat(r->markers,names[i],0)&&errno!=ENOENT){
            importError51(r,errno);
            return 0;
        }
    }
    r->invalidated=1;
    return 1;
}

// Only [magica/]resource/movie/{char,other} owns flat USM quality aliases.
enum MGPath54 {MGRoot54,MGMagica54,MGResource54,MGMovie54,MGMovieGroup54,MGOther54};
static enum MGPath54 childPath54(enum MGPath54 parent,const char *name){
    if(parent==MGRoot54&&!strcmp(name,"magica"))return MGMagica54;
    if((parent==MGRoot54||parent==MGMagica54)&&!strcmp(name,"resource"))return MGResource54;
    if(parent==MGResource54&&!strcmp(name,"movie"))return MGMovie54;
    if(parent==MGMovie54&&(!strcmp(name,"char")||!strcmp(name,"other")))return MGMovieGroup54;
    return MGOther54;
}

// Consume src, borrow dst. Directory descriptors confine writes to
// madomagi; neither the slot database nor the signed bundle is a target.
static void mergePath51(int src,int dst,MGImport51 *r,unsigned depth,enum MGPath54 path){
    DIR *dir=fdopendir(src);
    if(!dir){importError51(r,errno);close(src);return;}
    src=dirfd(dir);
    for(;;){
        errno=0;
        struct dirent *e=readdir(dir);
        if(!e){if(errno)importError51(r,errno);break;}
        const char *name=e->d_name;
        if(!strcmp(name,".")||!strcmp(name,".."))continue;
        // Treat the literal names as bytes. The base sets include spaces,
        // non-ASCII artwork, asset_*.json, madomagi.db and even ".png".
        if(!strcmp(name,".DS_Store")||!strcmp(name,"__MACOSX")||!strncmp(name,"._",2)||
           !strcmp(name,".partial")||strchr(name,'\\')||(!depth&&mg221suffix(name,".mgpack"))){
            r->skipped++;
            continue;
        }
        struct stat a,b;
        if(fstatat(src,name,&a,AT_SYMLINK_NOFOLLOW)){importError51(r,errno);continue;}
        if(S_ISDIR(a.st_mode)){
            if(name[0]=='.'){r->skipped++;continue;}
            if(depth>=32){importError51(r,ELOOP);continue;}
            int from=mg221child(src,name);
            if(from<0){importError51(r,errno);continue;}
            int to=mg221dir(dst,name);
            if(to<0){importError51(r,errno);close(from);continue;}
            mergePath51(from,to,r,depth+1,childPath54(path,name));
            close(to);
            // Remove only a directory left empty after successful renames.
            unlinkat(src,name,AT_REMOVEDIR);
            continue;
        }
        if(!S_ISREG(a.st_mode)){importError51(r,EINVAL);continue;}
        int exists=!fstatat(dst,name,&b,AT_SYMLINK_NOFOLLOW);
        if(exists){
            if(!S_ISREG(b.st_mode)||(!a.st_size&&b.st_size)){importError51(r,EINVAL);continue;}
            if(a.st_dev==b.st_dev&&a.st_ino==b.st_ino){r->skipped++;continue;}
        }else if(errno!=ENOENT){importError51(r,errno);continue;}
        int movie=path==MGMovieGroup54&&exists&&mg221suffix(name,".usm")&&mg221safe(name);
        if(movie){
            int fd=openat(src,name,O_RDONLY|O_NONBLOCK|O_NOFOLLOW);
            if(fd<0){importError51(r,errno);continue;}
            int valid=mg34usm(fd);
            close(fd);
            if(!valid){importError51(r,EINVAL);continue;}
        }
        if(!invalidate51(r))break;
        if(movie&&!mg54dropMovieLinks(dst,name,&b)){importError51(r,errno);continue;}
        if(renameat(src,name,dst,name))importError51(r,errno);
        else r->moved++;
    }
    closedir(dir);
}
static void mergeInto(int src,int dst,MGImport51 *r,unsigned depth){
    mergePath51(src,dst,r,depth,MGRoot54);
}
#endif
