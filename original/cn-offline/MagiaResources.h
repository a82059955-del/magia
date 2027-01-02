#ifndef MAGIA_RESOURCES_H
#define MAGIA_RESOURCES_H
#include "MagiaPaths221.h"
#include <strings.h>
#include <stdio.h>

// CRI opens files directly. Resolve only quality variants of the same USM
// within one category. Never treat archive fragments as a playable movie.
static inline int mg34usm(int fd){
    struct stat st;
    char sig[4];
    return fd>=0&&!fstat(fd,&st)&&S_ISREG(st.st_mode)&&st.st_size>32&&
        pread(fd,sig,4,0)==4&&!memcmp(sig,"CRID",4);
}
// Flat USMs in the data volumes are replaced by rename on reimport. CRI
// opens high/low directly, so an old hard link would outlive the old movie.
// Run after invalidating the alias receipt, while the flat name still exists.
// The next mg34movies pass can rebuild links even after an interrupted import.
static inline int mg54dropMovieLinks(int dir,const char *name,const struct stat *old){
    if(old->st_nlink<2)return 1;
    const char *quality[]={"high","low"};
    for(int i=0;i<2;i++){
        int child=mg221child(dir,quality[i]);
        if(child<0){
            if(errno==ENOENT||errno==ENOTDIR||errno==ELOOP)continue;
            return 0;
        }
        struct stat st;
        int error=0;
        if(fstatat(child,name,&st,AT_SYMLINK_NOFOLLOW)){
            if(errno!=ENOENT)error=errno;
        }else if(S_ISREG(st.st_mode)&&st.st_dev==old->st_dev&&st.st_ino==old->st_ino){
            if(unlinkat(child,name,0)&&errno!=ENOENT)error=errno;
        }
        close(child);
        if(error){errno=error;return 0;}
    }
    return 1;
}
static inline void mg34movies(const char *base,const char *prefix,const char *bundle,
                              const char *group,MG221Stats *stats){
    char path[96];
    snprintf(path,sizeof path,"%sresource/movie/%s",prefix,group);
    int dirs[3]={mgOpen(base,path,1),-1,-1};
    if(dirs[0]<0)return;
    int orig[3]={mgOpen(bundle,path+strlen(prefix),1),-1,-1};
    const char *quality[]={"","high","low"};
    for(int i=1;i<3;i++){
        dirs[i]=mg221dir(dirs[0],quality[i]);
        orig[i]=mg221child(orig[0],quality[i]);
    }
    for(int i=0;i<3;i++){
        if(dirs[i]<0)continue;
        int copy=dup(dirs[i]);
        if(copy<0){stats->failed++;continue;}
        DIR *list=fdopendir(copy);
        if(!list){close(copy);stats->failed++;continue;}
        struct dirent *e;
        while((e=readdir(list))){
            const char *name=e->d_name;
            if(!mg221safe(name)||!mg221suffix(name,".usm"))continue;
            int fd=openat(dirs[i],name,O_RDONLY|O_NONBLOCK|O_NOFOLLOW);
            int valid=mg34usm(fd);
            if(fd>=0)close(fd);
            if(!valid){stats->rejected++;continue;}
            for(int j=0;j<3;j++){
                if(i==j||dirs[j]<0||mg221has(orig[j],name)||mg221has(dirs[j],name))continue;
                if(!linkat(dirs[i],name,dirs[j],name,0))stats->linked++;
                else if(errno!=EEXIST)stats->failed++;
            }
        }
        closedir(list);
    }
    for(int i=0;i<3;i++){
        if(dirs[i]>=0)close(dirs[i]);
        if(orig[i]>=0)close(orig[i]);
    }
}

// Only non-executable game data may shadow a bundled asset. Never expose
// arbitrary Documents paths, databases, symlinks, scripts, HTML or saves.
static inline int mgResourceAllowed(const char *path) {
    if (!path || strncmp(path,"resource/",9) || strlen(path)>440 ||
        strstr(path,"/.") || strstr(path,"//") || strchr(path,'%') || strchr(path,'\\')) return 0;
    if (!strncmp(path+9,"image_web/",10)) {
        const char *ext=strrchr(path,'.');
        return ext && (!strcasecmp(ext,".jpg") || !strcasecmp(ext,".jpeg") || !strcasecmp(ext,".png"));
    }
    static const char *const groups[]={"image_native/","sound_native/","scenario/","movie/",
        "live2d/","image/","model/","effect/","chara/","sound/"};
    if(mg221suffix(path,".usm"))return mg221safe(path)&&
        (!strncmp(path,"resource/movie/char/",20)||!strncmp(path,"resource/movie/other/",21)||
         !strncmp(path,"resource/image_native/mini/movie/",33));
    int found=0;
    for (size_t i=0;i<sizeof groups/sizeof *groups;i++)
        if (!strncmp(path+9,groups[i],strlen(groups[i]))) found=1;
    if (!found) return 0;
    const char *dot=strrchr(path,'.');
    char mapped[512];
    if(mg221map(path,mapped)>=0&&!mg221suffix(path,".gz"))return 1;
    static const char *const ext[]={".png",".jpg",".jpeg",".webp",".json",".moc",".moc3",
        ".mp3",".mp4",".m4a",".ogg",".wav",".acb",".awb",".hca",".ExportJson",".plist",".atlas"};
    for (size_t i=0;dot && i<sizeof ext/sizeof *ext;i++)
        if (!strcasecmp(dot,ext[i])) return 1;
    return 0;
}
static const char *const mgWebPrefixes27[]={"madomagi/magica/","madomagi/","magica/"};
static const char *const mgFrontendParents64[]={"madomagi/magica","magica","cn_offline_update/magica"};
enum {
    MG_WEB_NORMAL64=sizeof mgWebPrefixes27/sizeof *mgWebPrefixes27,
    MG_WEB_COUNT64=MG_WEB_NORMAL64+sizeof mgFrontendParents64/sizeof *mgFrontendParents64
};
// Read only the matching scene config and its three sprite sheets from
// the user's imported base packs. Do not expose the rest of scene/quest.
static inline int mgGlassRules712(const char *path){
    return path&&!strcmp(path,"resource/image_native/scene/quest/chapter2_battle.json");
}
static inline int mgWebImage27(const char *path){
    if(!mgResourceAllowed(path))return 0;
    if(!strcmp(path,"resource/image_native/scene/event/evt_raid_anime0.png"))return 1;
    if(mgGlassRules712(path)||
       !strcmp(path,"resource/image_native/effect/story/bg_mirror_battle0.png")||
       !strcmp(path,"resource/image_native/effect/story/boss_mirror_battle0.png")||
       !strcmp(path,"resource/image_native/effect/story/marker_mirror_battle0.png"))return 1;
    if(!strncmp(path,"resource/image_web/",19))return 1;
    const char *ext=strrchr(path,'.');
    return !strncmp(path,"resource/image_native/bg/",25)&&ext&&
        (!strcasecmp(ext,".jpg")||!strcasecmp(ext,".jpeg")||!strcasecmp(ext,".png"));
}
// The one hidden component is a constant from the offline update layout.
// Resolve its parents and the entire frontend subtree one fd at a time.
static inline int mgWebPath64(const char *root,unsigned slot,const char *path,int directory){
    if(slot>=MG_WEB_COUNT64||!path)return -1;
    int frontend=slot>=MG_WEB_NORMAL64;
    if(directory){
        if(strcmp(path,"resource/image_web")&&(frontend||strcmp(path,"resource/image_native/bg")))return -1;
    }else if(!mgWebImage27(path)||(frontend&&strncmp(path,"resource/image_web/",19)))return -1;
    char rel[512];
    snprintf(rel,sizeof rel,"%s%s",frontend?"frontend/":mgWebPrefixes27[slot],path);
    int fd;
    if(!frontend)fd=mgOpen(root,rel,directory);
    else{
        int parent=mgOpen(root,mgFrontendParents64[slot-MG_WEB_NORMAL64],1);
        if(parent<0)return -1;
        int pack=mg221child(parent,".cn_offline_pack17");
        close(parent);
        fd=mgOpenOwnedDir(pack,rel,directory);
    }
    off_t size=0;
    if(fd>=0&&!directory&&mgGlassRules712(path)){
        struct stat st;
        char start;
        if(fstat(fd,&st)||!S_ISREG(st.st_mode)||st.st_size<2||st.st_size>16384||
           pread(fd,&start,1,0)!=1||start!='{'){close(fd);return -1;}
    }else if(fd>=0&&!directory&&!mgCheckFile(fd,NULL,&size)){close(fd);return -1;}
    return fd;
}
static inline int mgWebOpen27(const char *root,unsigned slot,const char *path){
    return mgWebPath64(root,slot,path,0);
}
// Move the indexed hit to the front of its own group without skipping other
// locations on failure. A newer ordinary image always wins over pack 17.
static inline size_t mgWebLookup64(size_t ordinal,size_t roots,size_t cached){
    if(cached>=MG_WEB_COUNT64*roots)return ordinal;
    size_t first=cached>=MG_WEB_NORMAL64*roots?MG_WEB_NORMAL64*roots:0;
    if(ordinal==first)return cached;
    return ordinal>first&&ordinal<=cached?ordinal-1:ordinal;
}
static inline int mgResourceAt(const char *base,const char *path) {
    if (!mgResourceAllowed(path)) return -1;
    for (int i=0;i<2;i++) {
        char relative[512];
        snprintf(relative,sizeof relative,"%s%s",i?"magica/":"",path);
        int fd=mgOpen(base,relative,0);
        if (fd<0) continue;
        struct stat st;
        const char *dot=strrchr(path,'.');
        int image=!strcasecmp(dot,".jpg") || !strcasecmp(dot,".jpeg") || !strcasecmp(dot,".png");
        off_t size=0;
        if (!fstat(fd,&st) && S_ISREG(st.st_mode) && st.st_size>0 &&
            (!mg221suffix(path,".usm")||mg34usm(fd)) &&
            (!image || mgCheckFile(fd,NULL,&size))) return fd;
        close(fd);
    }
    return -1;
}
// Called only after the original path missed across the normal roots.
static inline int mg221fallback(const char *base,const char *path){
    char mapped[512];
    int family=mg221map(path,mapped);
    if(family<0||!mgResourceAllowed(path))return -1;
    // Keep the exact model and sheet number across resolution variants.
    const char *scales[]={"1024","4096","512"};
    for(int pass=0;pass<=6;pass++){
        const char *source=pass&&!(pass&1)?path:mapped;
        char file[512];
        if(!pass)snprintf(file,sizeof file,"%s",source);
        else{
            const char *scale=strstr(source,"/model.2048/texture_");
            if(family!=3||!scale||!mg221suffix(source,".png"))break;
            snprintf(file,sizeof file,"%.*s%s%s",(int)(scale-source)+7,source,
                     scales[(pass-1)/2],scale+11);
        }
        int fd=mgResourceAt(base,file);
        if(fd>=0){
            if(mg221valid(fd,file))return fd;
            close(fd);
        }
    }
    return -1;
}
static const char mgGuidePrefix7116[]="resource/image_web/regularEvent/groupBattle/";
// Only the five guide pages, after the installed packs and gallery miss.
// Use this same fallback for the bridge probe and the subsequent HTTP GET.
static inline int mgGuideBundle7116(const char *bundle,const char *path){
    if(!path||strncmp(path,mgGuidePrefix7116,sizeof mgGuidePrefix7116-1))return -1;
    const char *tail=path+sizeof mgGuidePrefix7116-1;
    if(strspn(tail,"0123456789")!=4||strncmp(tail+4,"/navi_0",7)||
       tail[11]<'1'||tail[11]>'5'||strcmp(tail+12,".png"))return -1;
    const char *folders[]={"offline-web/updates43","offline-web/www/magica"};
    for(unsigned i=0;i<sizeof folders/sizeof *folders;i++){
        char relative[160];
        snprintf(relative,sizeof relative,"%s/%s",folders[i],path);
        int fd=mgOpen(bundle,relative,0);
        if(fd<0)continue;
        off_t size=0;
        if(mgCheckFile(fd,NULL,&size))return fd;
        close(fd);
    }
    return -1;
}
static inline int mgGuideMask7116(const char *ident,int (*resolve)(const char *)){
    if(!ident||strlen(ident)!=4||strspn(ident,"0123456789")!=4)return -1;
    unsigned mask=0;
    for(unsigned page=1;page<=5;page++){
        char path[128];
        snprintf(path,sizeof path,"%s%s/navi_%02u.png",mgGuidePrefix7116,ident,page);
        int fd=resolve(path);
        if(fd<0)continue;
        close(fd);
        mask|=1u<<(page-1);
    }
    return (int)mask;
}
int magiaResourceOpen(const char *relative);
void magiaInventoryStart(int changed);
#endif
