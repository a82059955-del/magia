// Input: version 2 CMPS/PCPS or plain Pack and the matching mobile texture table.
// Output: CN envelope with embedded textures. Never change the inner revision
// or the animation, model, timeline and unit data. The CN probe is mandatory.
#pragma once
#include "MagiaETC261.h"
#ifdef __APPLE__
#include <compression.h>
#else
extern int LZ4_decompress_safe(const char *,char *,int,int);
#endif
typedef struct {uint8_t *p;size_t n,cap;} MG261Buffer;
static inline void mg261put(uint8_t *p,uint32_t n){memcpy(p,&n,4);}
static inline uint8_t *mg261grow(MG261Buffer *b,size_t n){
    if(n>67108864-b->n)return NULL;
    if(b->n+n>b->cap){
        size_t cap=(b->n+n)*2;
        if(cap>67108864)cap=67108864;
        uint8_t *tmp=realloc(b->p,cap);
        if(!tmp)return NULL;
        b->p=tmp;b->cap=cap;
    }
    uint8_t *r=b->p+b->n;b->n+=n;return r;
}
static inline int mg261copy(MG261Buffer *b,const uint8_t *p,size_t n){
    uint8_t *r=mg261grow(b,n);if(!r)return 0;
    memcpy(r,p,n);return 1;
}
static inline int mg261head(MG261Buffer *b,const char *tag,uint32_t n){
    uint8_t *r=mg261grow(b,8);if(!r)return 0;
    memcpy(r,tag,4);mg261put(r+4,n);return 1;
}
// KTX1 GL_COMPRESSED_RGBA8_ETC2_EAC. Decode all mip levels to BGRA8.
// Avoid touching the game's GL context or instantiating another renderer.
static inline int mg261dds(MG261Buffer *b,MG251Span k){
    if(k.n<68||memcmp(k.p,"\xabKTX 11\xbb\r\n\032\n",12)||mg251u(k.p+12)!=0x04030201||
       mg251u(k.p+16)||mg251u(k.p+20)!=1||mg251u(k.p+24)||mg251u(k.p+28)!=0x9278||
       mg251u(k.p+32)!=0x1908||mg251u(k.p+44)||mg251u(k.p+48)||mg251u(k.p+52)!=1)return 0;
    uint32_t w=mg251u(k.p+36),h=mg251u(k.p+40),levels=mg251u(k.p+56),meta=mg251u(k.p+60);
    if(!w||!h||w>4096||h>4096||!levels||levels>13||meta>k.n-64||meta%4)return 0;
    size_t pos=64+meta;
    uint8_t *header=mg261grow(b,128);if(!header)return 0;
    memset(header,0,128);memcpy(header,"DDS ",4);
    mg261put(header+4,124);mg261put(header+8,levels>1?0x21007:0x1007);
    mg261put(header+12,h);mg261put(header+16,w);mg261put(header+28,levels);
    mg261put(header+76,32);mg261put(header+80,0x41);mg261put(header+88,32);
    mg261put(header+92,0xff0000);mg261put(header+96,0xff00);mg261put(header+100,255);
    mg261put(header+104,0xff000000);mg261put(header+108,levels>1?0x401008:0x1000);
    for(uint32_t i=0;i<levels;i++){
        size_t bytes=((w+3)/4)*((h+3)/4)*16;
        if(k.n-pos<4+bytes||mg251u(k.p+pos)!=bytes)return 0;
        pos+=4;
        uint8_t *pixels=mg261grow(b,4*w*h);if(!pixels)return 0;
        for(unsigned y=0;y<h;y+=4)for(unsigned x=0;x<w;x+=4){
            uint32_t block[16];
            if(!detexDecompressBlockETC2_EAC(k.p+pos,31,0,(uint8_t *)block))return 0;
            pos+=16;
            for(unsigned j=0;j<4&&y+j<h;j++)
                memcpy(pixels+4*((y+j)*w+x),block+4*j,4*(w-x<4?w-x:4));
        }
        if(w==1&&h==1&&i+1<levels)return 0;
        if(w>1)w/=2;
        if(h>1)h/=2;
    }
    return pos==k.n;
}
// Android includes a 12-byte zero-count table for a schedule-only Pack.
// Require the actual model and unit records to agree before accepting this.
// The CN dummy effect is never substituted for a damaged table.
static inline int mg68schedule(MG251Span pack){
    MG251Span v;
    int models=0,expected=-1,units=0;
    if(!mg251tag(pack,".veR"))return 0;
    while(pack.n){
        MG251Span key=pack;
        if(!mg251next(&pack,&v))return 0;
        if(mg251tag(key,"CldM")){
            if(models++||v.n!=4||mg251u(v.p))return 0;
        }else if(mg251tag(key,"CinU")){
            if(expected!=-1||v.n!=4||mg251u(v.p)>1)return 0;
            expected=(int)mg251u(v.p);
        }else if(mg251tag(key,"tinU")){
            int life=0;
            if(++units>expected)return 0;
            while(v.n){
                MG251Span field=v,body;
                if(!mg251next(&v,&body)||mg251tag(field,"lctP")||mg251tag(field,"timE"))return 0;
                if(mg251tag(field,"efiL")&&(life++||body.n!=4))return 0;
            }
            if(!life)return 0;
        }else if(mg251tag(key,"ldM\0")||mg251tag(key,"xeT\0")||
                 mg251tag(key,"timE")||mg251tag(key,"lctP"))return 0;
    }
    return models==1&&units==expected;
}

static inline int mg261table(MG261Buffer *b,MG251Span side){
    MG251Span v;
    if(!mg251tag(side,"CxeT")||!mg251next(&side,&v)||v.n!=4)return 0;
    uint32_t count=mg251u(v.p);
    if(!count||count>512||!mg261copy(b,v.p-8,12))return 0;
    for(unsigned i=0;i<count;i++){
        MG251Span t,label;
        if(!mg251tag(side,"xeT\0")||!mg251next(&side,&t)||
           !mg251tag(t,"hsaH")||!mg251next(&t,&v)||v.n!=8)return 0;
        size_t start=b->n;
        if(!mg261head(b,"xeT\0",0)||!mg261head(b,"ataD",0))return 0;
        if(mg251tag(t,"ABGR")){
            if(!mg251next(&t,&v)||!mg251dds(v)||!mg261copy(b,v.p,v.n))return 0;
        }else{
            if(mg251tag(t,"CTSA")&&!mg251next(&t,&v))return 0;
            if(!mg251tag(t,"CTE\0")||!mg251next(&t,&v)||!mg261dds(b,v))return 0;
        }
        mg261put(b->p+start+12,(uint32_t)(b->n-start-16));
        if(b->n%4&&!mg261copy(b,(const uint8_t *)"\0\0\0",4-b->n%4))return 0;
        if(!mg251tag(t,"lbL\0")||!mg251next(&t,&label)||t.n||label.n>256||
           !mg261copy(b,label.p-8,8+((label.n+3)&~(size_t)3)))return 0;
        mg261put(b->p+start+4,(uint32_t)(b->n-start-8));
    }
    return !side.n;
}
static inline int mg261split(MG251Span file,MG251Span side,uint8_t **out,size_t *length){
    MG261Buffer b={0};
    MG251Span s=file,v,cm={0},plain={0};
    uint8_t *raw=NULL;
    int ok=0,major=0,external=0;
    while(s.n){
        MG251Span key=s;
        if(!mg251next(&s,&v))goto done;
        if(mg251tag(key,"SPMC")){if(s.n)goto done;cm=v;break;}
        if(mg251tag(key,"kcaP")){if(s.n||!v.n)goto done;plain=v;break;}
        if(mg251tag(key,"rjaM")){if(v.n!=4||mg251u(v.p)!=2)goto done;major=1;continue;}
        if(mg251tag(key,"RxeT")){if(v.n!=4||mg251u(v.p)!=1)goto done;external=1;continue;}
        if(mg251tag(key,"rniM")||mg251tag(key,"rVaP")||mg251tag(key,"HtiG"))continue;
        if(mg251tag(key,"CxfV")||!mg261copy(&b,key.p,key.n-s.n))goto done;
    }
    if(!major||!external)goto done;
    if(plain.p){
        if(plain.n>16777216||plain.n%4)goto done;
        s=plain;
    }else{
        if(cm.n<17||memcmp(cm.p,"PCPS",4)||mg251u(cm.p+4)!=1||
           mg251u(cm.p+12)!=cm.n-16)goto done;
        size_t n=mg251u(cm.p+8);
        if(n<24||n>16777216||n%4)goto done;
        raw=malloc(n+1);if(!raw)goto done;
#ifdef __APPLE__
        if(compression_decode_buffer(raw,n+1,cm.p+16,cm.n-16,NULL,COMPRESSION_LZ4_RAW)!=n)goto done;
#else
        if(LZ4_decompress_safe((const char *)cm.p+16,(char *)raw,(int)cm.n-16,(int)n+1)!=(int)n)goto done;
#endif
        s=(MG251Span){raw,n};
    }
    MG251Span body=s;
    if(!mg251tag(s,".veR")||!mg261head(&b,"CxfV",4)||!mg261copy(&b,(const uint8_t *)"\0\0\0",4)||
       !mg261head(&b,"kcaP",0))goto done;
    size_t pack=b.n;
    int inserted=0;
    while(s.n){
        MG251Span key=s;
        if(!mg251next(&s,&v)||mg251tag(key,"CxeT")||mg251tag(key,"xeT\0"))goto done;
        if(mg251tag(key,"CldM")){
            if(inserted||v.n!=4)goto done;
            if(side.n==12&&mg251tag(side,"CxeT")&&mg251u(side.p+4)==4&&!mg251u(side.p+8)){
                if(!mg68schedule(body)||!mg261copy(&b,side.p,side.n))goto done;
            }else if(!mg261table(&b,side))goto done;
            inserted=1;
        }
        if(!mg261copy(&b,key.p,key.n-s.n))goto done;
    }
    if(!inserted)goto done;
    mg261put(b.p+pack-4,(uint32_t)(b.n-pack));
    *out=b.p;*length=b.n;ok=2;
done:
    free(raw);if(!ok)free(b.p);return ok;
}
