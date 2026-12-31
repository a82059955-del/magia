#ifndef MAGIA_PACK_IO_H
#define MAGIA_PACK_IO_H
#include <fcntl.h>
#include <stdint.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

// The archive range tables are specific to the sizes in collection.js.
typedef struct { const char *key, *file; off_t size; } MGPack;
static const MGPack mgCatalog[]={
    {"2","cn_base_02.zip",957669887},{"4","cn_base_04.zip",790972163},
    {"5","cn_base_05.zip",915609476},{"6","cn_base_03.zip",1422289288},
    {"9","cn_base_06.zip",1135265479},{"11","cn_scenario_img.zip",517376952},
    {"12","cn_voice_01.zip",1985163011},{"13","cn_voice_02_done.zip",1801181697}
};

static inline const MGPack *mgPack(const char *key) {
    for (size_t i=0;key && i<sizeof mgCatalog/sizeof *mgCatalog;i++)
        if (!strcmp(key,mgCatalog[i].key)) return mgCatalog+i;
    return NULL;
}

static inline int mgRange(off_t total,int64_t start,int64_t count) {
    return start>=0 && start<total && count>0 && count<=1048576 && count<=total-start;
}

// Consumes fd, including on failure. All relative components, including
// intermediate directories, must be real and non-hidden.
static inline int mgOpenOwnedDir(int fd,const char *rel,int directory) {
    if (fd<0) return -1;
    char buf[512];
    if (!rel || strlen(rel)>=sizeof buf) { close(fd); return -1; }
    strcpy(buf,rel);
    char *p=buf;
    while (fd>=0) {
        char *slash=strchr(p,'/');
        if (slash) *slash=0;
        int next=-1;
        if (p[0] && p[0]!='.' && !strchr(p,'\\'))
            next=openat(fd,p,O_RDONLY|O_NOFOLLOW|O_NONBLOCK|((slash||directory)?O_DIRECTORY:0));
        close(fd);
        fd=next;
        if (!slash) break;
        p=slash+1;
    }
    return fd;
}

static inline int mgOpen(const char *root,const char *rel,int directory) {
    if (!root || !rel || strlen(rel)>=512) return -1;
    return mgOpenOwnedDir(open(root,O_RDONLY|O_DIRECTORY|O_NOFOLLOW),rel,directory);
}

static inline int mgCheckFile(int fd,const MGPack *pack,off_t *length) {
    struct stat st;
    unsigned char head[8];
    if (fd<0 || fstat(fd,&st) || !S_ISREG(st.st_mode) ||
        pread(fd,head,sizeof head,0)!=(ssize_t)sizeof head) return 0;
    *length=st.st_size;
    if (pack) return st.st_size==pack->size && !memcmp(head,"PK\003\004",4);
    if (st.st_size>16777216) return 0;
    return !memcmp(head,"\211PNG\r\n\032\n",8) || !memcmp(head,"\377\330\377",3);
}
#endif
