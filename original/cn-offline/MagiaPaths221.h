#ifndef MAGIA_PATHS221_H
#define MAGIA_PATHS221_H
#include "MagiaPackIO.h"
#include <stdio.h>
#include <dirent.h>
#include <errno.h>
#include <strings.h>

#define MG221_ROOT "resource/image_native/"
typedef struct {const char *parent,*legacy,*current;} MG221Family;
static const MG221Family mg221Families[]={
    {"scene/","gacha","gacha_v2"},{"effect/","quest","quest_v2"},
    {"mini/","anime","anime_v2"},{"","live2d","live2d_v4"}
};
enum {MG221_COUNT=sizeof mg221Families/sizeof *mg221Families};
typedef struct {unsigned seen,linked,bundled,existing,rejected,failed,texture;} MG221Stats;

static inline int mg221safe(const char *s){
    return s&&*s&&*s!='.'&&*s!='/'&&!strstr(s,"//")&&!strstr(s,"/.")&&strlen(s)<=440&&
        strspn(s,"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-./")==strlen(s);
}
static inline int mg221suffix(const char *s,const char *suffix){
    size_t n=strlen(s),m=strlen(suffix);
    return n>m&&!strcmp(s+n-m,suffix);
}
static inline int mg221type(int family,const char *name){
    const char *e=strrchr(name,'.');
    if(!e)return 0;
    if(family==3)return !strcmp(e,".png")||!strcmp(e,".json")||!strcmp(e,".moc3")||!strcmp(e,".mtn");
    if(!strcmp(e,".vfxb")||!strcmp(e,".vfxt"))return 1;
    return family!=1&&(!strcmp(e,".png")||!strcmp(e,".plist")||!strcmp(e,".json")||
        !strcmp(e,".vfxj")||!strcmp(e,".ExportJson")||mg221suffix(name,".ExportJson.gz"));
}
// Exact component and suffix matches only. Never turn a Cubism 3 binary into
// a Cubism 2 model by renaming it, or cross character IDs.
static inline int mg221map(const char *path,char out[512]){
    if(!path||strncmp(path,MG221_ROOT,sizeof(MG221_ROOT)-1)||!mg221safe(path))return -1;
    for(int i=0;i<(int)MG221_COUNT;i++){
        MG221Family f=mg221Families[i];
        for(int reverse=0;reverse<=1;reverse++){
            char prefix[96];
            int n=snprintf(prefix,sizeof prefix,MG221_ROOT "%s%s/",f.parent,reverse?f.current:f.legacy);
            if(strncmp(path,prefix,n))continue;
            const char *tail=path+n;
            if(!mg221type(i,tail))return -1;
            if(i==3&&(strspn(tail,"0123456789")!=6||tail[6]!='/'))return -1;
            snprintf(out,512,MG221_ROOT "%s%s/%s",f.parent,reverse?f.legacy:f.current,tail);
            return i;
        }
    }
    return -1;
}
static inline int mg221valid(int fd,const char *name){
    struct stat st;
    unsigned char h[64];
    if(fd<0||fstat(fd,&st)||!S_ISREG(st.st_mode)||st.st_size<=0||st.st_size>134217728)return 0;
    ssize_t n=pread(fd,h,sizeof h,0);
    if(n<1)return 0;
    if(mg221suffix(name,".png"))return n>=24&&!memcmp(h,"\211PNG\r\n\032\n\0\0\0\rIHDR",16);
    if(mg221suffix(name,".moc3"))return n>=8&&!memcmp(h,"MOC3",4);
    if(mg221suffix(name,".ExportJson.gz"))return n>=10&&h[0]==31&&h[1]==139&&h[2]==8;
    if(mg221suffix(name,".vfxj")||mg221suffix(name,".json")||mg221suffix(name,".ExportJson")){
        int at=n>=3&&!memcmp(h,"\xef\xbb\xbf",3)?3:0;
        while(at<n&&(h[at]==' '||h[at]=='\r'||h[at]=='\t'||h[at]=='\n'))at++;
        return at<n&&(h[at]=='{'||h[at]=='[');
    }
    if(mg221suffix(name,".plist"))return n>=8&&(!memcmp(h,"bplist00",8)||h[0]=='<'||!memcmp(h,"\xef\xbb\xbf<",4));
    if(mg221suffix(name,".vfxb"))return n>=12&&!memcmp(h,"diuG",4)&&!memcmp(h+8,"XFPS",4);
    return n>=4; // Opaque effect data still requires validation by the CN renderer.
}
static inline int mg221dir(int dir,const char *name){
    int fd=openat(dir,name,O_DIRECTORY|O_NOFOLLOW|O_RDONLY);
    if(fd<0&&errno==ENOENT){
        if(mkdirat(dir,name,0700)&&errno!=EEXIST)return -1;
        fd=openat(dir,name,O_DIRECTORY|O_NOFOLLOW|O_RDONLY);
    }
    return fd;
}
static inline int mg221child(int dir,const char *name){
    return dir<0?-1:openat(dir,name,O_DIRECTORY|O_RDONLY|O_NOFOLLOW);
}
static inline int mg221has(int dir,const char *name){
    struct stat st;
    return dir>=0&&!fstatat(dir,name,&st,AT_SYMLINK_NOFOLLOW)&&S_ISREG(st.st_mode)&&st.st_size>0;
}
static inline void mg221link(int src,int dst,int bundle,const char *name,MG221Stats *r,int texture){
    struct stat st;
    if(!texture)r->seen++;
    if(!fstatat(dst,name,&st,AT_SYMLINK_NOFOLLOW)){
        if(S_ISREG(st.st_mode)&&st.st_size>0)r->existing++;
        else r->rejected++;
        return;
    }
    if(errno!=ENOENT){r->failed++;return;}
    if(mg221has(bundle,name)){r->bundled++;return;}
    int fd=openat(src,name,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    if(!mg221valid(fd,name)){if(fd>=0)close(fd);r->rejected++;return;}
    close(fd);
    if(linkat(src,name,dst,name,0)==0){r->linked++;if(texture)r->texture++;}
    else if(errno==EEXIST)r->existing++;
    else r->failed++;
}
// Consume src, borrow dst. Native FileUtils can resolve old names without a
// binary hook. Existing files are never removed, rewritten or replaced.
static inline void mg221walk(int src,int dst,int bundle,int family,int depth,int texture,MG221Stats *r){
    DIR *d=fdopendir(src);
    if(!d){close(src);r->failed++;return;}
    struct dirent *entry;
    while((entry=readdir(d))){
        const char *name=entry->d_name;
        if(!mg221safe(name)||strlen(name)>128)continue;
#ifdef DT_REG
        // The flat anime directory can be touched once per battle. When
        // readdir reports a regular source, skip its redundant metadata read.
        // mg221link still checks the destination, and opens/validates the
        // source with O_NOFOLLOW before repairing any missing alias.
        if(family==2&&entry->d_type==DT_REG){
            if(mg221type(family,name))mg221link(src,dst,bundle,name,r,texture);
            continue;
        }
#endif
        struct stat st;
        if(fstatat(src,name,&st,AT_SYMLINK_NOFOLLOW)){r->failed++;continue;}
        if(S_ISDIR(st.st_mode)){
            if(texture||depth>=3)continue;
            if(family==3&&!depth&&(strlen(name)!=6||strspn(name,"0123456789")!=6))continue;
            if(family!=3&&(family!=0||depth||(strcmp(name,"debug")&&strcmp(name,"down_png"))))continue;
            int a=openat(src,name,O_DIRECTORY|O_NOFOLLOW|O_RDONLY),b=mg221dir(dst,name);
            int orig=mg221child(bundle,name);
            if(a>=0&&b>=0)mg221walk(a,b,orig,family,depth+1,0,r);
            else {if(a>=0)close(a);r->failed++;}
            if(orig>=0)close(orig);
            if(b>=0)close(b);
            if(family==3&&depth==1&&!strcmp(name,"model.1024")&&
               fstatat(src,"model.2048",&st,AT_SYMLINK_NOFOLLOW)&&errno==ENOENT){
                a=openat(src,name,O_DIRECTORY|O_NOFOLLOW|O_RDONLY);b=mg221dir(dst,"model.2048");
                orig=mg221child(bundle,"model.2048");
                if(a>=0&&b>=0)mg221walk(a,b,orig,family,depth+1,1,r);
                else {if(a>=0)close(a);r->failed++;}
                if(orig>=0)close(orig);
                if(b>=0)close(b);
            }
        }else if(S_ISREG(st.st_mode)&&(family!=3||depth>0)&&mg221type(family,name)&&(!texture||
                 (!strncmp(name,"texture_",8)&&mg221suffix(name,".png")))){
            mg221link(src,dst,bundle,name,r,texture);
        }else if(S_ISLNK(st.st_mode))r->rejected++;
    }
    closedir(d);
}
static inline int mg221install(const char *root,const char *prefix,const char *bundle,int family,MG221Stats *r){
    if(family<0||family>=(int)MG221_COUNT)return 0;
    MG221Family f=mg221Families[family];
    char dir[100];
    snprintf(dir,sizeof dir,"%s" MG221_ROOT "%s",prefix,f.parent);
    dir[strlen(dir)-1]=0;
    int parent=mgOpen(root,dir,1);
    if(parent<0)return 0;
    int src=openat(parent,f.current,O_RDONLY|O_DIRECTORY|O_NOFOLLOW);
    if(src<0){close(parent);return 0;}
    int dst=mg221dir(parent,f.legacy);
    close(parent);
    if(dst<0){r->failed++;close(src);return 0;}
    snprintf(dir,sizeof dir,MG221_ROOT "%s%s",f.parent,f.legacy);
    int orig=mgOpen(bundle,dir,1);
    mg221walk(src,dst,orig,family,0,0,r);
    if(orig>=0)close(orig);
    close(dst);
    return 1;
}
#endif
