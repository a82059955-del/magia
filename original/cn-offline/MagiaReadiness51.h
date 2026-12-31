#ifndef MAGIA_READINESS_51_H
#define MAGIA_READINESS_51_H
#include "MagiaPaths221.h"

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

// Consume src, borrow dst. Directory descriptors confine writes to
// madomagi; neither the slot database nor the signed bundle is a target.
static void mergeInto(int src,int dst,MGImport51 *r,unsigned depth){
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
            mergeInto(from,to,r,depth+1);
            close(to);
            // Remove only a directory left empty after successful renames.
            unlinkat(src,name,AT_REMOVEDIR);
            continue;
        }
        if(!S_ISREG(a.st_mode)){importError51(r,EINVAL);continue;}
        if(!fstatat(dst,name,&b,AT_SYMLINK_NOFOLLOW)){
            if(!S_ISREG(b.st_mode)||(!a.st_size&&b.st_size)){importError51(r,EINVAL);continue;}
            if(a.st_dev==b.st_dev&&a.st_ino==b.st_ino){r->skipped++;continue;}
        }else if(errno!=ENOENT){importError51(r,errno);continue;}
        if(!invalidate51(r))break;
        if(renameat(src,name,dst,name))importError51(r,errno);
        else r->moved++;
    }
    closedir(dir);
}
#endif
