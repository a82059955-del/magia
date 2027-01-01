#ifndef MAGIA_SPFX251_H
#define MAGIA_SPFX251_H
#include <stdlib.h>
#include <stdint.h>
#include <string.h>

// LE, four-byte aligned SPFX chunks. Never identify a stream by scanning
// arbitrary compressed texture bytes for a marker.
typedef struct { const uint8_t *p; size_t n; } MG251Span;
static inline uint32_t mg251u(const uint8_t *p){
    uint32_t v;memcpy(&v,p,4);return v;
}
static inline int mg251next(MG251Span *s,MG251Span *part){
    if(s->n<8)return 0;
    size_t n=mg251u(s->p+4),step=8+((n+3)&~(size_t)3);
    if(n>67108864||step>s->n)return 0;
    part->p=s->p+8;part->n=n;
    s->p+=step;s->n-=step;return 1;
}
static inline int mg251tag(MG251Span s,const char *tag){
    return s.n>=8&&!memcmp(s.p,tag,4);
}
static inline int mg251dds(MG251Span data){
    return data.n>=128&&!memcmp(data.p,"DDS ",4)&&mg251u(data.p+4)==124&&
           mg251u(data.p+12)>0&&mg251u(data.p+12)<=8192&&
           mg251u(data.p+16)>0&&mg251u(data.p+16)<=8192;
}
// Let the CN probe decide whether a different, structurally complete Pack
// can be used unchanged. Reject partial headers and out-of-bounds chunks.
static inline int mg26container(MG251Span file){
    if(file.n<24||file.n>67108864||!mg251tag(file,"diuG")||
       mg251u(file.p+4)!=4||memcmp(file.p+8,"XFPS",4))return 0;
    MG251Span value,part;
    int packs=0;
    while(file.n){
        int pack=mg251tag(file,"kcaP");
        if(!mg251next(&file,&value))return 0;
        if(!pack)continue;
        if(!value.n||++packs>64)return 0;
        while(value.n)if(!mg251next(&value,&part))return 0;
    }
    return packs>0;
}
#include "MagiaSplit261.h"
// Return 1 for a self-contained file, 2 for an owned copy, 0 for unknown input.
// Only replace an absent/empty texture table. Keep native texture labels.
static inline int mg494assemble(MG251Span file,MG251Span side,uint8_t **out,size_t *length,int *embedded){
    if(embedded)*embedded=0;
    int split=0;
    *out=NULL;*length=0;
    MG251Span s=file,v,pack={0};
    if(file.n>67108864||file.n<24||!mg251tag(file,"diuG")||
       mg251u(file.p+4)!=4||memcmp(file.p+8,"XFPS",4))return 0;
    while(s.n){
        int found=mg251tag(s,"kcaP");
        if(mg251tag(s,"SPMC")){
            split=1;
            if(side.n&&side.n<=67108864)return mg261split(file,side,out,length);
        }
        if(!mg251next(&s,&v))return 0;
        if(found){if(pack.p)return 0;pack=v;}
    }
    if(!pack.p||pack.n%4)return 0;
    s=pack;
    while(s.n&&!mg251tag(s,"CxeT")&&!mg251tag(s,"CldM")){
        if(!mg251next(&s,&v))return 0;
    }
    const uint8_t *begin=s.p;
    uint32_t expected=0,entries=0,good=0;
    if(mg251tag(s,"CxeT")){
        if(!mg251next(&s,&v)||v.n!=4)return 0;
        expected=mg251u(v.p);
        if(expected>512)return 0;
        while(mg251tag(s,"xeT\0")){
            MG251Span tex,dds;
            if(!mg251next(&s,&tex)||++entries>expected)return 0;
            if(mg251tag(tex,"ataD")||mg251tag(tex,"ABGR")){
                if(!mg251next(&tex,&dds))return 0;
                if(dds.n){if(!mg251dds(dds))return 0;good++;}
            }else if(tex.n&&!mg251tag(tex,"lbL\0"))return 0;
        }
    }
    if(!mg251tag(s,"CldM"))return 0;
    const uint8_t *end=s.p;
    while(s.n)if(!mg251next(&s,&v))return 0;
    if(good){
        if(embedded && good==expected && !split)*embedded=1;
        return good==expected?1:0;
    }
    if(!side.n){
        if(expected||end==begin)return 0;
        if(embedded&&!split&&mg68schedule(pack))*embedded=1;
        return 1;
    }
    if(side.n>67108864||!mg251tag(side,"CxeT"))return 0;
    MG251Span t=side;
    if(!mg251next(&t,&v)||v.n!=4)return 0;
    uint32_t count=mg251u(v.p);
    // Some Android V2 exports (e.g. 105100) store the Pack verbatim
    // while the external textures still use Hash/ASTC/ETC. Use the
    // same CN envelope as compressed V2 only with both V2 markers.
    if(end==begin&&count&&mg251tag(t,"xeT\0")&&t.n>=16&&
       mg251tag((MG251Span){t.p+8,t.n-8},"hsaH"))
        return mg261split(file,side,out,length);
    if(!count||count>512||(expected&&expected!=count)||(entries&&entries!=count))return 0;
    size_t prefix=(size_t)(begin-file.p),tail=file.n-(size_t)(end-file.p);
    size_t size=prefix+side.n+tail;
    if(size>67108864)return 0;
    uint8_t *r=(uint8_t *)malloc(size);
    if(!r)return 0;
    memcpy(r,file.p,prefix);memcpy(r+prefix,side.p,side.n);memcpy(r+prefix+side.n,end,tail);
    uint32_t bytes=(uint32_t)(pack.n-(size_t)(end-begin)+side.n);
    memcpy(r+(pack.p-file.p)-4,&bytes,4);
    for(uint32_t i=0;i<count;i++){
        MG251Span tex,data,label;
        if(!mg251tag(t,"xeT\0")||!mg251next(&t,&tex))goto reject;
        if(!mg251tag(tex,"ABGR")&&!mg251tag(tex,"ataD"))goto reject;
        memcpy(r+prefix+(tex.p-side.p),"ataD",4);
        if(!mg251next(&tex,&data)||!mg251dds(data)||!mg251tag(tex,"lbL\0")||
           !mg251next(&tex,&label)||label.n>256||tex.n)goto reject;
    }
    if(t.n)goto reject;
    *out=r;*length=size;return 2;
reject:
    free(r);return 0;
}
static inline int mg251assemble(MG251Span file,MG251Span side,uint8_t **out,size_t *length){
    return mg494assemble(file,side,out,length,NULL);
}
#endif
