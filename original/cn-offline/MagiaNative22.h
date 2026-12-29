#ifndef MAGIA_NATIVE22_H
#define MAGIA_NATIVE22_H
#include "MagiaPaths221.h"
#include <dirent.h>
#include <stdio.h>
#include <stdlib.h>
#include <zlib.h>

// Read timing metadata only. Native audio still owns playback.
static inline int mg22duration(const unsigned char *h) {
    const char *tag="HCA";
    for(int i=0;i<3;i++)if((h[i]&127)!=tag[i])return 0;
    if(h[3]||(h[8]&127)!='f'||(h[9]&127)!='m'||(h[10]&127)!='t'||h[11])return 0;
    int rate=h[13]*65536+h[14]*256+h[15];
    int64_t blocks=((int64_t)h[16]<<24)+(h[17]<<16)+(h[18]<<8)+h[19];
    int64_t samples=blocks*1024-h[20]*256-h[21]-h[22]*256-h[23];
    if(rate<8000||rate>192000||samples<=0||samples>180*rate)return 0;
    return (int)((samples*1000+rate-1)/rate);
}

// All destination paths are relative to open sandbox directories. Never replace
// a file, follow a symlink, change the DB or duplicate the entire mini catalog.
static inline int mg22dir(int parent,const char *name) {
    mkdirat(parent,name,0700);
    return openat(parent,name,O_RDONLY|O_DIRECTORY|O_NOFOLLOW);
}
static inline int mg22file(int dir,const char *name) {
    struct stat st;
    return !fstatat(dir,name,&st,AT_SYMLINK_NOFOLLOW)&&S_ISREG(st.st_mode)&&st.st_size>0;
}
static inline int mg22json(int dir,const char *name) {
    if(mg22file(dir,name))return 1;
    char gz[160],temp[64];
    snprintf(gz,sizeof gz,"%s.gz",name);
    if(!mg22file(dir,gz))return 0;
    int fd=openat(dir,gz,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    if(fd<0)return 0;
    gzFile in=gzdopen(fd,"rb");
    if(!in){close(fd);return 0;}
    snprintf(temp,sizeof temp,".mg22-%08x",arc4random());
    int out=openat(dir,temp,O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,0600);
    if(out<0){gzclose(in);return 0;}
    char buf[16384];int n,total=0;
    while((n=gzread(in,buf,sizeof buf))>0){
        int offset=0;
        if(!total){
            if(n>=3&&!memcmp(buf,"\xef\xbb\xbf",3))offset=3;
            while(offset<n&&strchr(" \r\t\n",buf[offset])&&buf[offset])offset++;
            if(offset==n||(buf[offset]!='{'&&buf[offset]!='['))break;
        }
        int length=n-offset;
        if((total+=length)>16777216||write(out,buf+offset,length)!=length)break;
    }
    int status=gzclose(in);
    if(!close(out)&&!n&&total&&status==Z_OK)linkat(dir,temp,dir,name,0);
    unlinkat(dir,temp,0);
    return mg22file(dir,name);
}
// Supply absent neighbours of an extracted skeleton without overwriting imports.
// Only publish a complete file. Do not link writable files to the signed bundle.
static inline int mg27sibling(int dst,int bundle,const char *file){
    if(dst<0||bundle<0||!mg221safe(file)||strchr(file,'/')||strncmp(file,"mini_",5))return 0;
    if(mg221has(dst,file))return 1;
    int in=openat(bundle,file,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    if(in<0)return 0;
    struct stat st;
    if(!mg221valid(in,file)||fstat(in,&st)||st.st_size>16777216){close(in);return 0;}
    char temp[64];snprintf(temp,sizeof temp,".mg27-%08x",arc4random());
    int out=openat(dst,temp,O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,0600);
    if(out<0){close(in);return 0;}
    char buf[16384];off_t total=0;
    while(total<st.st_size){
        ssize_t n=read(in,buf,sizeof buf);
        if(n<=0||write(out,buf,n)!=n)break;
        total+=n;
    }
    close(in);
    int ok=close(out)==0&&total==st.st_size&&linkat(dst,temp,dst,file,0)==0;
    unlinkat(dst,temp,0);
    return ok||mg221has(dst,file);
}
// Cocos resolves each battle atlas relative to its skeleton.
// Stage only the requested model, preserving all existing files.
static inline int mg32part(int dst,int src,int bundle,const char *name){
    if(!mg221has(dst,name)&&!mg27sibling(dst,bundle,name)&&src>=0){
        MG221Stats stats={0};
        mg221link(src,dst,-1,name,&stats,0);
    }
    int fd=openat(dst,name,O_RDONLY|O_NONBLOCK|O_NOFOLLOW);
    if(fd<0)return 0;
    int ok=mg221valid(fd,name);
    close(fd);
    return ok;
}
static inline int mg34battle(int parent,int bundle,const char *id6,int enemy,int variant){
    if(variant<0||variant>2)return 0;
    const char *tag=variant==1?"m_":variant==2?"d_":"";
    const char side=enemy?'l':'r';
    if(parent<0||!id6||strlen(id6)!=6||strspn(id6,"0123456789")!=6)return 0;
    int dst=mg221dir(parent,"anime");
    if(dst<0)return 0;
    int src=mg221child(parent,"anime_v2");
    char json[64],name[72];
    snprintf(json,sizeof json,"mini_%s_%s%c.ExportJson",id6,tag,side);
    snprintf(name,sizeof name,"%s.gz",json);
    if(variant&&!mg221has(dst,json)&&!mg221has(src,json)&&!mg221has(bundle,json)&&
       !mg221has(dst,name)&&!mg221has(src,name)&&!mg221has(bundle,name)){
        if(src>=0)close(src);
        close(dst);
        return -1; // Optional form does not exist for this side.
    }
    int ok=mg32part(dst,src,bundle,json);
    if(!ok){
        ok=mg32part(dst,src,bundle,name)&&mg22json(dst,json)&&mg32part(dst,src,bundle,json);
    }
    for(int i=0;ok&&i<32;i++){
        char atlas[64],png[64];
        snprintf(atlas,sizeof atlas,"mini_%s_%s%c%d.plist",id6,tag,side,i);
        snprintf(png,sizeof png,"mini_%s_%s%c%d.png",id6,tag,side,i);
        if(i&&!mg221has(dst,atlas)&&!mg221has(bundle,atlas)&&!mg221has(src,atlas))break;
        ok=mg32part(dst,src,bundle,atlas)&&mg32part(dst,src,bundle,png);
    }
    snprintf(name,sizeof name,"mini_%s_%s%c.vfxj",id6,tag,side);
    if(ok)mg32part(dst,src,bundle,name);
    if(src>=0)close(src);
    close(dst);
    return ok;
}
static inline int mg32battle(int parent,int bundle,const char *id6,int enemy){
    return mg34battle(parent,bundle,id6,enemy,0);
}
static inline void mg22links(int from,int to,int bundle,const char *prefix,int nested) {
    DIR *list=fdopendir(from);
    if(!list){close(from);return;}
    struct dirent *e;
    while((e=readdir(list))){
        const char *name=e->d_name;
        if(nested&&!strcmp(name,"down_png")){
            int src=openat(from,name,O_RDONLY|O_DIRECTORY|O_NOFOLLOW);
            if(src>=0){
                int dst=mg22dir(to,name);
                int orig=mg221child(bundle,name);
                if(dst>=0){mg22links(src,dst,orig,prefix,0);close(dst);}else close(src);
                if(orig>=0)close(orig);
            }
            continue;
        }
        if(name[0]=='.'||strncmp(name,prefix,strlen(prefix))||strlen(name)>128||
           strspn(name,"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_.-")!=strlen(name))continue;
        if(!mg221type(*prefix?2:0,name)||!mg22file(from,name))continue;
        MG221Stats stats={0};
        mg221link(from,to,bundle,name,&stats,0);
        if(*prefix&&mg221suffix(name,".ExportJson.gz")){
            char raw[132];size_t len=strlen(name)-3;memcpy(raw,name,len);raw[len]=0;
            if(!mg221has(bundle,raw))mg22json(to,raw);
        }
    }
    closedir(list);
}
static inline int mg22prepare(int parent,const char *id6,int bundle) {
    char prefix[32]="",json[64]="Gacha.ExportJson";
    if(id6){
        if(strlen(id6)!=6||strspn(id6,"0123456789")!=6)return 0;
        snprintf(prefix,sizeof prefix,"mini_%s_",id6);
        snprintf(json,sizeof json,"%sr.ExportJson",prefix);
    }
    const char *legacy=id6?"anime":"gacha";
    int src=openat(parent,id6?"anime_v2":"gacha_v2",O_RDONLY|O_DIRECTORY|O_NOFOLLOW);
    int dst=src<0?openat(parent,legacy,O_RDONLY|O_DIRECTORY|O_NOFOLLOW):mg22dir(parent,legacy);
    if(dst<0){if(src>=0)close(src);return 0;}
    if(id6&&src>=0&&(mg221has(bundle,json)||mg22file(dst,json))){
        char png[64],plist[64];
        snprintf(png,sizeof png,"%sr0.png",prefix);
        snprintf(plist,sizeof plist,"%sr0.plist",prefix);
        if((mg221has(bundle,png)||mg22file(dst,png))&&(mg221has(bundle,plist)||mg22file(dst,plist))){
            close(src);close(dst);return 1;
        }
    }
    if(src>=0)mg22links(src,dst,bundle,prefix,!id6);
    int ok=(id6&&mg221has(bundle,json))||mg22json(dst,json);
    if(id6){
        char name[64];
        snprintf(name,sizeof name,"%sr0.png",prefix);ok&=(mg22file(dst,name)||mg221has(bundle,name));
        snprintf(name,sizeof name,"%sr0.plist",prefix);ok&=(mg22file(dst,name)||mg221has(bundle,name));
    }else{
        unsigned char head[24];
        int file=openat(dst,"Txt_Back.png",O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
        ok=ok&&file>=0&&mg22file(dst,"Txt_Back.png")&&read(file,head,24)==24&&
           !memcmp(head,"\211PNG\r\n\032\n\0\0\0\rIHDR",16);
        if(file>=0)close(file);
        for(int i=0;i<6;i++){
            char name[32];
            snprintf(name,sizeof name,"Gacha%d.plist",i);ok&=(mg22file(dst,name)||mg221has(bundle,name));
            snprintf(name,sizeof name,"Gacha%d.png",i);ok&=(mg22file(dst,name)||mg221has(bundle,name));
        }
        ok&=mg22file(dst,"gacha_skip_b01.png")&&mg22file(dst,"gacha_skip_b02.png");
    }
    close(dst);return ok;
}
#endif
