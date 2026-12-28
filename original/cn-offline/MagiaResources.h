#ifndef MAGIA_RESOURCES_H
#define MAGIA_RESOURCES_H
#include "MagiaPaths221.h"
#include <strings.h>
#include <stdio.h>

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
static inline int mgWebImage27(const char *path){
    if(!mgResourceAllowed(path))return 0;
    if(!strncmp(path,"resource/image_web/",19))return 1;
    const char *ext=strrchr(path,'.');
    return !strncmp(path,"resource/image_native/bg/",25)&&ext&&
        (!strcasecmp(ext,".jpg")||!strcasecmp(ext,".jpeg")||!strcasecmp(ext,".png"));
}
static inline int mgWebOpen27(const char *root,unsigned slot,const char *path){
    if(slot>=3||!mgWebImage27(path))return -1;
    char rel[512];
    snprintf(rel,sizeof rel,"%s%s",mgWebPrefixes27[slot],path);
    int fd=mgOpen(root,rel,0);
    off_t size=0;
    if(fd>=0&&!mgCheckFile(fd,NULL,&size)){close(fd);return -1;}
    return fd;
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
    for(int pass=0;pass<3;pass++){
        char file[512];
        snprintf(file,sizeof file,"%s",pass==2?path:mapped);
        if(pass){
            char *scale=strstr(file,"/model.2048/texture_");
            if(family!=3||!scale||!mg221suffix(file,".png"))continue;
            memcpy(scale+7,"1024",4);
        }
        int fd=mgResourceAt(base,file);
        if(fd>=0){
            if(mg221valid(fd,file))return fd;
            close(fd);
        }
    }
    return -1;
}
int magiaResourceOpen(const char *relative);
void magiaInventoryStart(int changed);
#endif
