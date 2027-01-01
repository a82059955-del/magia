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

// All destination paths are relative to open sandbox directories. Preserve
// independent imports, avoid symlinks and stage only the requested assets.
static inline int mg22dir(int parent,const char *name) {
    mkdirat(parent,name,0700);
    return openat(parent,name,O_RDONLY|O_DIRECTORY|O_NOFOLLOW);
}
static inline int mg22file(int dir,const char *name) {
    struct stat st;
    return !fstatat(dir,name,&st,AT_SYMLINK_NOFOLLOW)&&S_ISREG(st.st_mode)&&st.st_size>0;
}
// Use precisely the same BOM, whitespace and length rules for a new export
// and for proving that a previous export was generated from a gzip file.
static inline int mg22stream(int dir,const char *gz,int out,int compare,int requireGzip) {
    int fd=openat(dir,gz,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    if(fd<0)return 0;
    struct stat st={0};
    if((requireGzip&&!mg221valid(fd,gz))||
       (compare&&(fstat(out,&st)||!S_ISREG(st.st_mode)))){close(fd);return 0;}
    gzFile in=gzdopen(fd,"rb");
    if(!in){close(fd);return 0;}
    char buf[8192],prior[8192];int n,total=0;
    while((n=gzread(in,buf,sizeof buf))>0){
        int offset=0;
        if(!total){
            if(n>=3&&!memcmp(buf,"\xef\xbb\xbf",3))offset=3;
            while(offset<n&&strchr(" \r\t\n",buf[offset])&&buf[offset])offset++;
            if(offset==n||(buf[offset]!='{'&&buf[offset]!='['))break;
        }
        int length=n-offset;
        if(total+length>16777216)break;
        if(compare){
            if(pread(out,prior,length,total)!=length||memcmp(buf+offset,prior,length))break;
        }else if(write(out,buf+offset,length)!=length)break;
        total+=length;
    }
    int status=gzclose(in);
    return !n&&total&&status==Z_OK&&(!compare||st.st_size==total);
}
static inline int mgPublishExport717(int dir,const char *name,int story) {
    if(mg22file(dir,name))return 1;
    char gz[160],temp[64];
    snprintf(gz,sizeof gz,"%s.gz",name);
    if(!mg22file(dir,gz))return 0;
    snprintf(temp,sizeof temp,".mg22-%08x",arc4random());
    int out=openat(dir,temp,(story?O_RDWR:O_WRONLY)|O_CREAT|O_EXCL|O_NOFOLLOW,0600);
    if(out<0)return 0;
    int ok=mg22stream(dir,gz,out,0,story);
    // All 294 story exports in CN base 06 include a C-string terminator
    // inside gzip. The separate plain JSON copies omit it. Preserve every
    // frame and remove just that byte before publishing the new file.
    if(ok&&story){
        off_t size=lseek(out,0,SEEK_END);
        char last;
        ok=size>1&&pread(out,&last,1,size-1)==1;
        if(ok&&!last)ok=!ftruncate(out,size-1);
    }
    if(!close(out)&&ok)linkat(dir,temp,dir,name,0);
    unlinkat(dir,temp,0);
    return mg22file(dir,name);
}
static inline int mg22json(int dir,const char *name) {
    return mgPublishExport717(dir,name,0);
}

// Native builds use the system digest. Portable C harnesses can opt into the
// same check without adding a dependency to unrelated voice and mini tests.
#ifdef __APPLE__
#include <CommonCrypto/CommonDigest.h>
#define MG7111_SHA256(data,size,out) CC_SHA256(data,(CC_LONG)(size),out)
#endif
#ifdef MG7111_SHA256
static inline int mg7111known(int dir,const char *name,size_t size,const char *sha){
    int fd=openat(dir,name,O_RDONLY|O_NONBLOCK|O_NOFOLLOW);
    if(fd<0)return 0;
    struct stat st;
    unsigned char *data=!fstat(fd,&st)&&S_ISREG(st.st_mode)&&st.st_size==(off_t)size?malloc(size):NULL;
    unsigned char digest[32];
    int ok=data&&pread(fd,data,size,0)==(ssize_t)size&&MG7111_SHA256(data,size,digest);
    close(fd);
    free(data);
    if(!ok)return 0;
    char hex[65];
    for(size_t i=0;i<32;i++)snprintf(hex+2*i,3,"%02x",digest[i]);
    return !strcmp(hex,sha);
}

// CN base 02 ships a plain five-page export. The JS delta replaces the
// compressed export and repacks bg0000.png from page 4 onto page 5 only.
// mg22json keeps existing plain files, so Cocos never learns about page 5.
// Migrate that exact combination only, on the serial pack queue.
static inline void mg7111gachaExport(int dir){
    const char *json="Gacha.ExportJson",*gz="Gacha.ExportJson.gz";
    const char *old="2b9388e3666886cd8447c5cfaa012d38acec847087143c2f113212c67e0bcc9f";
    if(!mg7111known(dir,json,1089509,old)||
       !mg7111known(dir,gz,8926,"ce6828d36dc2c4ad3abc930aaba37fd2f7033ed5eea3afb1c4daabab0526d737")||
       !mg7111known(dir,"Gacha4.plist",1569,"60878602aee4a36d3537c6eaa4cbc821a0cf83a506ef3cab367ef59054572b69")||
       !mg7111known(dir,"Gacha5.plist",1064,"22a21615a645cc1fcc803c1fa5a6e41dcc84eef425eef177f08abbd2ff4c1d10")||
       !mg7111known(dir,"Gacha5.png",342954,"6cf0882cea1c603df7f752b40644045896b62676de04b0a846a1c637cb88a4bf"))return;
    char tmp[64];
    snprintf(tmp,sizeof tmp,".mg7111-%08x-%08x",arc4random(),arc4random());
    int out=openat(dir,tmp,O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,0600);
    if(out<0)return;
    int ok=mg22stream(dir,gz,out,0,1);
    if(!close(out)&&ok&&
       mg7111known(dir,tmp,350114,"92572d736a3fd81677b6234aa24c0a51d25eeb416301b1edf2d9c19fd087b025")&&
       mg7111known(dir,json,1089509,old)&&!renameat(dir,tmp,dir,json))return;
    unlinkat(dir,tmp,0);
}
#endif
// Base animations also reference these shared effects by bare filename.
static inline int mg621siblingName(const char *file){
    return !strncmp(file,"mini_",5)||
        !strcmp(file,"ef_appearance_item0.vfxb")||
        !strcmp(file,"ef_dead_item0.vfxb")||
        !strcmp(file,"ef_dead_item1.vfxb")||
        !strcmp(file,"ef_dead_item2.vfxb")||
        !strcmp(file,"ef_shadow_item0.vfxb")||
        !strcmp(file,"ef_shadow_item1.vfxb");
}
// Supply absent neighbours of an extracted skeleton without overwriting imports.
// Only publish a complete file. Do not link writable files to the signed bundle.
static inline int mg27sibling(int dst,int bundle,const char *file){
    if(dst<0||bundle<0||!mg221safe(file)||strchr(file,'/')||!mg621siblingName(file))return 0;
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
    if(dst>=0&&!mg221has(dst,name)&&!mg27sibling(dst,bundle,name)&&src>=0){
        MG221Stats stats={0};
        mg221link(src,dst,-1,name,&stats,0);
    }
    int dir=dst>=0?dst:bundle;
    if(dir<0)return 0;
    int fd=openat(dir,name,O_RDONLY|O_NONBLOCK|O_NOFOLLOW);
    if(fd<0)return 0;
    int ok=mg221valid(fd,name);
    close(fd);
    return ok;
}
// SPFXDataManager resolves ef_list names relative to the loaded .vfxj.
// A bundle-only model is not a sibling of a configuration in anime/.
// Publish only the already self-contained CN file, never a raw v2 stream.
static inline int mg621effectSibling(int dir,int bundle,const char *file){
    if(!mg221safe(file)||strchr(file,'/')||!mg221suffix(file,".vfxb"))return 0;
    // effect251 has already checked the local configuration's dependencies.
    // Only restrict which missing files can be supplied from the bundle.
    if(mg221has(dir,file))return 1;
    if(dir<0)return mg621siblingName(file)&&mg221has(bundle,file);
    return mg27sibling(dir,bundle,file);
}
// Cocos Studio writes its two lists after texture_data. Compare to generated
// names, never open paths supplied by a skeleton. A missing page can be absent
// from every directory, so probing consecutive filenames alone is insufficient.
static inline int mg54pageList(const char *tail,const char *key,const char *stem,const char *extension){
    const char *p=strstr(tail,key);
    if(!p)return -1; // Older exports may have no list.
    p+=strlen(key);
    p+=strspn(p," \r\n\t");
    if(*p!=':')return -2;
    p++;
    p+=strspn(p," \r\n\t");
    if(*p!='[')return -2;
    p++;
    p+=strspn(p," \r\n\t");
    if(*p==']')return 0;
    for(int i=0;i<32;i++){
        char expected[64];
        int length=snprintf(expected,sizeof expected,"\"%s%d.%s\"",stem,i,extension);
        if(length<=0||length>=(int)sizeof expected||strncmp(p,expected,(size_t)length))return -2;
        p+=length;
        p+=strspn(p," \r\n\t");
        if(*p==']')return i+1;
        if(*p!=',')return -2;
        p++;
        p+=strspn(p," \r\n\t");
    }
    return -2;
}
static inline int mg54pages(int dir,const char *json,const char *stem){
    int fd=openat(dir,json,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    if(fd<0)return -2;
    struct stat st;
    char tail[4097];
    ssize_t n=-1;
    if(!fstat(fd,&st)&&S_ISREG(st.st_mode)&&st.st_size>0){
        size_t len=st.st_size>4096?4096:(size_t)st.st_size;
        if(pread(fd,tail,len,st.st_size-(off_t)len)==(ssize_t)len)n=(ssize_t)len;
    }
    close(fd);
    if(n<1)return -2;
    while(n&&(!tail[n-1]||strchr(" \r\n\t",tail[n-1])))n--;
    if(!n||tail[n-1]!='}')return -2;
    tail[n]=0;
    int pl=mg54pageList(tail,"\"config_file_path\"",stem,"plist");
    int png=mg54pageList(tail,"\"config_png_path\"",stem,"png");
    if(pl<-1||png<-1||(pl>=0&&png>=0&&pl!=png))return -2;
    if(!pl||!png)return !pl&&!png&&!strcmp(stem,"mini_699999_l")?0:-2;
    return pl>=0?pl:png;
}
static inline int mg54present(int dir,const char *file){
    struct stat st;
    return dir>=0&&(!fstatat(dir,file,&st,AT_SYMLINK_NOFOLLOW)||errno!=ENOENT);
}
static inline int mg54atlases(int dst,int src,int bundle,const char *json,const char *stem){
    int pages=mg54pages(dst>=0?dst:bundle,json,stem);
    if(pages<-1)return 0;
    for(int i=0;i<(pages<0?32:pages);i++){
        char atlas[64],png[64];
        snprintf(atlas,sizeof atlas,"%s%d.plist",stem,i);
        snprintf(png,sizeof png,"%s%d.png",stem,i);
        if(pages<0&&i&&!mg221has(dst,atlas)&&!mg221has(bundle,atlas)&&!mg221has(src,atlas)&&
           !mg221has(dst,png)&&!mg221has(bundle,png)&&!mg221has(src,png))break;
        if(!mg32part(dst,src,bundle,atlas)||!mg32part(dst,src,bundle,png))return 0;
    }
    return 1;
}
// A Documents import replaces the v2 gzip inode. The previous hard link in
// anime is the only reliable witness for a locally inflated raw file. Leave
// independent exports, signed resources and paired V43/V44 updates alone.
static inline int mg54export(int dst,int src,int bundle,const char *json,const char *gz,const char *stem){
    struct stat old,current;
    if(dst<0||src<0||fstatat(dst,gz,&old,AT_SYMLINK_NOFOLLOW)||!S_ISREG(old.st_mode)||
       fstatat(src,gz,&current,AT_SYMLINK_NOFOLLOW)||!S_ISREG(current.st_mode)||
       (old.st_dev==current.st_dev&&old.st_ino==current.st_ino)||
       mg54present(src,json)||mg54present(bundle,json)||mg54present(bundle,gz))
        return mg54atlases(dst,src,bundle,json,stem);
    int raw=openat(dst,json,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    if(raw<0)return 0;
    int derived=mg22stream(dst,gz,raw,1,1);
    close(raw);
    if(!derived)return mg54atlases(dst,src,bundle,json,stem);

    // The pack queue serializes writers. Pin the new compressed source and
    // validate its pages before publishing either name. Keep an undo link
    // until both renames have succeeded.
    char packed[64],next[64],undo[64];
    unsigned nonce=arc4random();
    snprintf(packed,sizeof packed,".mg54-%08x.ExportJson.gz",nonce);
    snprintf(next,sizeof next,".mg54-%08x.ExportJson",nonce);
    snprintf(undo,sizeof undo,".mg54-%08x.old",nonce);
    if(linkat(src,gz,dst,packed,0))return 0;
    int out=openat(dst,next,O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,0600);
    int ok=0;
    if(out>=0){
        int decoded=mg22stream(dst,packed,out,0,1);
        // A truncated update must not downgrade a declared page list to
        // legacy filename probing. Older listless exports still work in pairs.
        int valid=!close(out)&&decoded&&(mg54pages(dst,next,stem)>=0||mg54pages(dst,json,stem)==-1);
        if(valid&&mg54atlases(dst,src,bundle,next,stem)&&!linkat(dst,json,dst,undo,0)){
            if(renameat(dst,next,dst,json))unlinkat(dst,undo,0);
            else if(renameat(dst,packed,dst,gz))renameat(dst,undo,dst,json);
            else{unlinkat(dst,undo,0);ok=1;}
        }
        unlinkat(dst,next,0);
    }
    unlinkat(dst,packed,0);
    return ok;
}
// -1 means this orientation is absent. A broken export or incomplete set
// returns 0 and must not be mistaken for a request to flip the opposite side.
static inline int mg54form(int parent,int bundle,const char *id6,int enemy,int variant){
    if(variant<0||variant>2)return 0;
    const char *tag=variant==1?"m_":variant==2?"d_":"";
    const char side=enemy?'l':'r';
    if(!id6||strlen(id6)!=6||strspn(id6,"0123456789")!=6)return 0;
    int dst=parent>=0?mg221dir(parent,"anime"):-1;
    if(parent>=0&&dst<0)return 0;
    int src=mg221child(parent,"anime_v2");
    char stem[32],json[64],name[72];
    snprintf(stem,sizeof stem,"mini_%s_%s%c",id6,tag,side);
    snprintf(json,sizeof json,"%s.ExportJson",stem);
    snprintf(name,sizeof name,"%s.gz",json);
    if(!mg54present(dst,json)&&!mg54present(src,json)&&!mg54present(bundle,json)&&
       !mg54present(dst,name)&&!mg54present(src,name)&&!mg54present(bundle,name)){
        if(src>=0)close(src);
        if(dst>=0)close(dst);
        return -1;
    }
    int ok=mg32part(dst,src,bundle,json);
    if(!ok&&dst>=0){
        ok=mg32part(dst,src,bundle,name)&&mg22json(dst,json)&&mg32part(dst,src,bundle,json);
    }
    if(ok)ok=mg54export(dst,src,bundle,json,name,stem);
    snprintf(name,sizeof name,"%s.vfxj",stem);
    if(ok)mg32part(dst,src,bundle,name);
    if(src>=0)close(src);
    if(dst>=0)close(dst);
    return ok;
}
static inline int mg34battle(int parent,int bundle,const char *id6,int enemy,int variant){
    int ready=mg54form(parent,bundle,id6,enemy,variant);
    return !variant&&ready<0?0:ready;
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
#ifdef MG7111_SHA256
        if(ok)mg7111gachaExport(dst);
#endif
    }
    close(dst);return ok;
}
#endif
