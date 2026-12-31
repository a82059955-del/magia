#pragma once
#include "MagiaResources.h"
#include <stdlib.h>
#include <zlib.h>

// Inventory worker only. Read one matching export at a time. Inspect frame
// events for installed battle movies without dispatching an unrelated scene.
// This is evidence about exported actions, never a playback clock.
typedef struct {unsigned events,movies,other; int first,second;} MGFrameInfo54;
static inline int mg54movieStem(const char *name,char stem[11]){
    if(!name||strlen(name)!=20||strncmp(name,"movie_",6)||strcmp(name+16,".usm")||
       strspn(name+6,"0123456789")!=6||name[12]!='_'||!strchr("md",name[13])||
       name[14]!='_'||!strchr("lr",name[15]))return 0;
    memcpy(stem,name+6,10);stem[10]=0;
    return 1;
}
static inline const char *mg54value(const char *key){
    const char *p=key+strspn(key," \r\t\n");
    if(*p!=':')return NULL;
    p++;
    return p+strspn(p," \r\t\n");
}
static inline int mg54events(char *text,MGFrameInfo54 *info){
    const char *p=text;
    *info=(MGFrameInfo54){0,0,0,-1,-1};
    // ExportJson stores a flat frame object with an integer fi and a
    // comma-separated evt. Ignore names, labels and unrelated string values.
    while((p=strstr(p,"\"evt\""))){
        const char *begin=p;
        p=mg54value(p+5);
        if(!p||*p!='"')return 0;
        const char *end=strchr(++p,'"');
        if(!end)return 0;
        info->events++;
        while(p<end){
            p+=strspn(p," ,\t");
            size_t n=strcspn(p,"_,\" \t");
            if(n==9&&!memcmp(p,"playMovie",9)){
                int frame=-1;
                const char *start=begin;
                while(start>text&&*start!='{'&&*start!='}')--start;
                const char *fi=strstr(start,"\"fi\""),*close=strchr(end,'}');
                if(fi&&close&&fi<close){
                    const char *v=mg54value(fi+4);
                    if(v&&*v>='0'&&*v<='9'){
                        long value=strtol(v,NULL,10);
                        if(value>=0&&value<=1000000)frame=(int)value;
                    }
                }
                if(!info->movies)info->first=frame;
                else if(info->movies==1)info->second=frame;
                info->movies++;
            }else if((n==7&&(!memcmp(p,"attackS",7)||!memcmp(p,"attackB",7)))||
                     (n==8&&!memcmp(p,"changeBg",8))||
                     (n==10&&(!memcmp(p,"hidePlayer",10)||!memcmp(p,"showPlayer",10))))info->other++;
            p+=strcspn(p,",\"");
        }
        p=end+1;
    }
    return 1;
}
static inline int mg54scanFrames(int dir,const char *stem,MGFrameInfo54 *info){
    char name[64];
    snprintf(name,sizeof name,"mini_%s.ExportJson",stem);
    if(!mg221has(dir,name))strcat(name,".gz");
    int fd=openat(dir,name,O_RDONLY|O_NONBLOCK|O_NOFOLLOW);
    if(fd<0)return 0;
    struct stat st;
    gzFile gz=NULL;
    if(!fstat(fd,&st)&&S_ISREG(st.st_mode)&&st.st_size>0&&st.st_size<=4194304)gz=gzdopen(fd,"rb");
    if(!gz){close(fd);return 0;}
    size_t len=0,cap=32768;
    char *text=malloc(cap+1);
    int n=-1;
    while(text){
        n=gzread(gz,text+len,(unsigned)(cap-len));
        if(n<=0)break;
        len+=(size_t)n;
        if(len==cap){
            if(cap>=4194304)break;
            cap*=2;
            char *more=realloc(text,cap+1);
            if(!more)break;
            text=more;
        }
    }
    int ok=gzclose(gz)==Z_OK&&n==0;
    while(len&&(!text[len-1]||strchr(" \t\r\n",text[len-1])))len--;
    if(ok&&len&&text[len-1]=='}'&&!memchr(text,0,len)){
        text[len]=0;
        ok=mg54events(text,info);
    }else ok=0;
    free(text);
    return ok;
}
