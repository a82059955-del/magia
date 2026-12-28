#ifndef MAGIA_VOICE23_H
#define MAGIA_VOICE23_H
#include <errno.h>
#include "MagiaNative22.h"

// Give the existing single-cue player a plain name under sound_native/voice.
// Link only the same validated loose file. Never replace an existing resource.
static inline int mg23voice(int sound,const char *section,const char *file,char out[256]){
    if(!section||!file||strncmp(section,"section_",8)||strncmp(file,"vo_full_",8)||
       !mg221safe(section)||!mg221safe(file)||strchr(section,'/')||strchr(file,'/')||
       strlen(section)>64||strlen(file)>154||!mg221suffix(file,".hca"))return 0;
    int full=mg221child(sound,"fullvoice"),src=mg221child(full,section);
    if(full>=0)close(full);
    if(src<0)return 0;
    int fd=openat(src,file,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    struct stat a,b;
    unsigned char h[24];
    int ok=fd>=0&&!fstat(fd,&a)&&S_ISREG(a.st_mode)&&read(fd,h,sizeof h)==sizeof h&&mg22duration(h)>0;
    if(fd>=0)close(fd);
    if(ok){
        size_t n=strlen(file)-(mg221suffix(file,"_hca.hca")?8:4);
        snprintf(out,256,"vo_mg23_%s_%.*s",section+8,(int)n,file);
        char dest[272];snprintf(dest,sizeof dest,"%s_hca.hca",out);
        int dst=mg22dir(sound,"voice");
        ok=dst>=0&&(!linkat(src,file,dst,dest,0)||errno==EEXIST)&&
            !fstatat(dst,dest,&b,AT_SYMLINK_NOFOLLOW)&&S_ISREG(b.st_mode)&&
            a.st_dev==b.st_dev&&a.st_ino==b.st_ino;
        if(dst>=0)close(dst);
    }
    close(src);return ok;
}
#endif
