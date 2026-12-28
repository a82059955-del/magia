#ifndef MAGIA_RESOURCES_H
#define MAGIA_RESOURCES_H
#include "MagiaPackIO.h"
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
    static const char *const ext[]={".png",".jpg",".jpeg",".webp",".json",".moc",".moc3",
        ".mp3",".mp4",".m4a",".ogg",".wav",".acb",".awb",".hca",".ExportJson",".plist",".atlas"};
    for (size_t i=0;dot && i<sizeof ext/sizeof *ext;i++)
        if (!strcasecmp(dot,ext[i])) return 1;
    return 0;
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
int magiaResourceOpen(const char *relative);
void magiaInventoryStart(int changed);
#endif
