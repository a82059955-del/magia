// SPDX-License-Identifier: GPL-3.0-only
#ifndef MAGIA_STORY_ATLAS718_H
#define MAGIA_STORY_ATLAS718_H
#include "MagiaNative22.h"
#ifdef __APPLE__
#include <CommonCrypto/CommonDigest.h>
#else
#include <openssl/sha.h>
#endif

// Limit compatibility edits to the two known base-06 files. Leave translated,
// re-authored, and future upstream versions in place, even at the same size.
static inline char *mg718read(int dir,const char *name,size_t bytes,const char *sha){
    int fd=openat(dir,name,O_RDONLY|O_NONBLOCK|O_NOFOLLOW);
    if(fd<0)return NULL;
    struct stat st;
    char *p=(!fstat(fd,&st)&&S_ISREG(st.st_mode)&&st.st_size==(off_t)bytes)?malloc(bytes+1):NULL;
    int ok=p&&pread(fd,p,bytes,0)==(ssize_t)bytes;
    close(fd);
    if(ok&&sha){
        unsigned char digest[32];
#ifdef __APPLE__
        CC_SHA256(p,(CC_LONG)bytes,digest);
#else
        SHA256((const unsigned char *)p,bytes,digest);
#endif
        char hex[65];
        for(unsigned i=0;i<32;i++)snprintf(hex+2*i,3,"%02x",digest[i]);
        ok=!strcmp(hex,sha);
    }
    if(!ok){free(p);return NULL;}
    p[bytes]=0;
    return p;
}
static inline int mg718known(int dir,const char *name,size_t bytes,const char *sha){
    char *p=mg718read(dir,name,bytes,sha);
    if(!p)return 0;
    free(p);
    return 1;
}

// Keep the original atlas metadata and coordinate system (format 0).
// The four non-overlapping rectangles belong to the 2048x2048 general
// sheet. The other 3008 in scenario/img uses an entirely different layout.
#define MG718_FRAME(ID,X,Y,W,H) \
    "<key>3008_captured_" ID ".png</key><dict>" \
    "<key>x</key><integer>" #X "</integer><key>y</key><integer>" #Y "</integer>" \
    "<key>width</key><integer>" #W "</integer><key>height</key><integer>" #H "</integer>" \
    "<key>originalWidth</key><integer>" #W "</integer><key>originalHeight</key><integer>" #H "</integer>" \
    "<key>offsetX</key><real>0</real><key>offsetY</key><real>0</real></dict>"
static inline int mg718frames(char *p){
    static const char frames[]="<key>frames</key><dict>"
        MG718_FRAME("bk",0,0,32,32)
        MG718_FRAME("texture00",0,794,1014,758)
        MG718_FRAME("texture01",1016,0,1014,758)
        MG718_FRAME("texture02",0,34,1014,758)
        "</dict>";
    char *start=strstr(p,"<key>frames</key>"),*meta=strstr(p,"<key>metadata</key>");
    if(!start||!meta||meta<start||sizeof frames-1>(size_t)(meta-start))return 0;
    memcpy(start,frames,sizeof frames-1);
    memmove(start+sizeof frames-1,meta,strlen(meta)+1);
    return 1;
}
#undef MG718_FRAME

// Only the last entry in each parallel list is unused. Keep every animation,
// both particle emitters and all numeric data byte-for-byte.
static inline int mg718trim(char *p){
    const char *extra[]={",\n    \"adv_eve_11642.plist\"",",\n    \"adv_eve_11642.png\""};
    for(int i=0;i<2;i++){
        char *tail=strstr(p,extra[i]);
        if(!tail)return 0;
        char *end=tail+strlen(extra[i]);
        memmove(tail,end,strlen(end)+1);
    }
    return 1;
}
static inline int mg718absent(int dir,const char *name){
    struct stat st;
    return dir<0||(fstatat(dir,name,&st,AT_SYMLINK_NOFOLLOW)&&errno==ENOENT);
}
static inline int mg718applies(int dir,int peer,int bundle,int general){
    if(general)return mg718known(dir,"3008_captured.ExportJson",14798,
        "2c860609285bb465d0d80b7baa61ed1edfa31cf2bcc753d3c9c883be37885d54")&&
        mg718known(dir,"3008_captured0.png",765740,
        "bd67ca2bd9ed377c6f616f47af8e2354cf600c2a03c13d957cc7ba8bf720c636");
    const char *extra[]={"adv_eve_11642.plist","adv_eve_11642.png"};
    for(int i=0;i<2;i++)
        if(!mg718absent(dir,extra[i])||!mg718absent(peer,extra[i])||!mg718absent(bundle,extra[i]))return 0;
    return mg718known(dir,"adv_eve_1164.ExportJson.gz",2942,
            "ccc42a7b11e1a308da8600f59ad7f4d0323937dd6cfabee90a49371b63ce0059")&&
        mg718known(dir,"adv_eve_11640.plist",6993,
            "db86c425279b76e6ce1dbedebaa99ac4ccdc5680322ec064ab0d499ce9ed08fb")&&
        mg718known(dir,"adv_eve_11641.plist",2902,
            "0c510a6c0ed36e921d6f28c8d46c08b45fb9bc2cd507a0c7b6ff61ac85090548")&&
        mg22file(dir,"adv_eve_11640.png")&&mg22file(dir,"adv_eve_11641.png");
}

// Serial import worker only. Publish by rename so existing readers and other
// links keep their original bytes. Never replace an unrelated backup or a
// custom destination. Roll back our own copy if a later pack changes its peers.
static inline int mg718publish(int dir,const char *name,const char *backup,
                               const char *old,const char *next,int restore){
    if(!restore&&linkat(dir,name,dir,backup,0)&&errno!=EEXIST)return -1;
    char *saved=mg718read(dir,backup,strlen(restore?next:old),NULL);
    int valid=saved&&!memcmp(saved,restore?next:old,strlen(restore?next:old));
    free(saved);
    if(!valid)return -1;
    char temp[64];
    snprintf(temp,sizeof temp,".mg718-%08x-%08x",arc4random(),arc4random());
    int fd=openat(dir,temp,O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,0600);
    if(fd<0)return -1;
    size_t n=strlen(next);
    int ok=write(fd,next,n)==(ssize_t)n;
    if(close(fd))ok=0;
    char *live=mg718read(dir,name,strlen(old),NULL);
    if(!live||memcmp(live,old,strlen(old)))ok=0;
    free(live);
    if(ok&&!renameat(dir,temp,dir,name))return 1;
    unlinkat(dir,temp,0);
    return -1;
}
static inline int mgStoryAtlas718(int dir,int peer,int bundle,int general){
    const char *name=general?"3008_captured0.plist":"adv_eve_1164.ExportJson";
    const char *backup=general?".mg718-3008.original":".mg718-1164.original";
    const char *sha=general?"bd3aa62983a989f8246a057dbabef58cd6d9fbefa3c095aacb25fb972bd85a87":
                            "b95599377e1423ea7505c0ace17990edecba36f84896e18013b67bde36420bff";
    size_t bytes=general?2417:52704;
    char *src=mg718read(dir,name,bytes,sha);
    int restore=!src;
    if(restore)src=mg718read(dir,backup,bytes,sha);
    if(!src)return 0;
    int result=0;
    if(mg718applies(dir,peer,bundle,general)!=restore){
        char *edited=strdup(src);
        if(!edited||!(general?mg718frames(edited):mg718trim(edited)))result=-1;
        else if(!restore)result=mg718publish(dir,name,backup,src,edited,0);
        else{
            char *live=mg718read(dir,name,strlen(edited),NULL);
            if(live&&!memcmp(live,edited,strlen(edited)))result=mg718publish(dir,name,backup,edited,src,1);
            free(live);
        }
        free(edited);
    }
    free(src);
    return result;
}
#endif
