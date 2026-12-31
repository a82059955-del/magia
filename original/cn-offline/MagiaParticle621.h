#pragma once
#include "MagiaSPFX251.h"

// CN92 reads PrV1, even inside a valid container with all DDS entries.
// FourCCs here are in disk order. Only descend through known chunk parents.
static inline int mg621texture(MG251Span key){
    return mg251tag(key,"1oCT")||mg251tag(key,"2oCT")||mg251tag(key,"3oCT")||
           mg251tag(key,"1sDT")||mg251tag(key,"2sDT")||mg251tag(key,"tlPT")||
           mg251tag(key,"mrNT")||mg251tag(key,"feRT");
}

static inline int mg621table(MG261Buffer *b,MG251Span fields,int model){
    MG251Span value;
    while(fields.n){
        MG251Span key=fields;
        if(!mg251next(&fields,&value))return 0;
        if(!mg251tag(key,model?"tsiL":"lbT\0")){
            if(!mg261copy(b,key.p,key.n-fields.n))return 0;
            continue;
        }
        // Android texture Tbl and ModelParticle List store signed shorts.
        // CN reads signed bytes under the same List tag for both. Preserve
        // negative sentinels and the separate animated TxNo selector.
        size_t count=value.n/2,padded=(count+3)&~(size_t)3;
        if(value.n%2||count>255||!mg261head(b,"tsiL",(uint32_t)count))return 0;
        if(!count)continue;
        uint8_t *dst=mg261grow(b,padded);
        if(!dst)return 0;
        memset(dst,0,padded);
        for(size_t i=0;i<count;i++){
            int16_t index;
            memcpy(&index,value.p+2*i,2);
            if(index<INT8_MIN||index>INT8_MAX)return 0;
            dst[i]=(uint8_t)index;
        }
    }
    return 1;
}

// Pack/Mdl and BuiltInModel/DatP have different legacy names and index
// tags. Both use 48-byte vertices, with 6 UV pairs following position/normal.
static inline int mg621mesh(MG261Buffer *b,MG251Span fields,int model){
    MG251Span value,indices={0};
    size_t vertices=0;
    while(fields.n){
        MG251Span key=fields;
        if(!mg251next(&fields,&value))return 0;
        int left=mg251tag(key,"L2V\0");
        if(!left&&!mg251tag(key,"R2V\0")){
            if(mg251tag(key,model?"DxI\0":"xdI\0"))indices=value;
            if(!mg261copy(b,key.p,key.n-fields.n))return 0;
            continue;
        }
        if(!value.n||value.n%48||(vertices&&vertices!=value.n/48))return 0;
        vertices=value.n/48;
        const char *tag=model?(left?"LxV\0":"RxV\0"):(left?"LxtV":"RxtV");
        if(!mg261head(b,tag,(uint32_t)value.n)||!mg261copy(b,value.p,value.n))return 0;
        uint8_t *dest=b->p+b->n-value.n;
        for(size_t off=0;off<value.n;off+=48){
            for(size_t pos=off+24;pos<off+48;pos+=2){
                int16_t uv;
                memcpy(&uv,dest+pos,2);
                // CN shaders multiply by .001. Android uses 8192 for 1.0.
                uv=(int16_t)((uv*1000+(uv<0?-4096:4096))/8192);
                memcpy(dest+pos,&uv,2);
            }
        }
    }
    if(vertices){
        if(indices.n%2)return 0;
        for(size_t off=0;off<indices.n;off+=2){
            uint16_t index;
            memcpy(&index,indices.p+off,2);
            if(index>=vertices)return 0;
        }
    }
    return 1;
}

typedef struct {
    unsigned flipbook,fluid,unknown,variable;
} MG66ParticleAudit;

static inline int mg621particle(MG261Buffer *b,MG251Span fields,MG66ParticleAudit *audit){
    // Projection, Model, Laser, Quad, Polygon, Ring, Polyline, Trail,
    // Flipbook, Fluid, Simple, Mass, BuiltInModel. Leave unknowns opaque.
    static const uint8_t typeMap[]={0,10,5,3,9,8,7,6,12,0,0,2,4,13};
    MG251Span check=fields,value,bill={0},data={0};
    uint32_t type=0;
    int legacy=0,modern=0;
    while(check.n){
        MG251Span key=check;
        if(!mg251next(&check,&value))return 0;
        if(mg251tag(key,"1VrP"))legacy=1;
        if(mg251tag(key,"2VrP")){
            if(value.n!=4||modern||data.p)return 0;
            modern=1;type=mg251u(value.p);
        }
        if(mg251tag(key,"lliB"))bill=value;
        if(mg251tag(key,"PtaD")){
            if(data.p)return 0;
            data=value;
        }
    }
    if(modern&&(legacy||type>=sizeof typeMap||!typeMap[type])){
        // Neither Flipbook nor Fluid has a CN92 data layout or shader.
        // Preserve it, and report exactly which asset needs that renderer.
        if(audit){
            if(!legacy&&type==9)audit->flipbook++;
            else if(!legacy&&type==10)audit->fluid++;
            else audit->unknown++;
        }
        return mg261copy(b,fields.p,fields.n);
    }
    if(!modern&&!legacy)return mg261copy(b,fields.p,fields.n);
    int moveBill=type==4&&bill.p&&data.p;
    if(moveBill){
        if(bill.n!=4)return 0;
        check=data;
        while(check.n){
            if(mg251tag(check,"lliB"))moveBill=0;
            if(!mg251next(&check,&value))return 0;
        }
    }
    while(fields.n){
        MG251Span key=fields;
        if(!mg251next(&fields,&value))return 0;
        size_t start=b->n;
        if(mg251tag(key,"2VrP")){
            if(!mg261head(b,"1VrP",4))return 0;
            uint8_t *p=mg261grow(b,4);
            if(!p)return 0;
            mg261put(p,typeMap[type]);
        }else if(mg621texture(key)||(type==2&&mg251tag(key,"PtaD"))){
            if(!mg261copy(b,key.p,8)||!mg621table(b,value,mg251tag(key,"PtaD")))return 0;
            mg261put(b->p+start+4,(uint32_t)(b->n-start-8));
        }else if(type==13&&mg251tag(key,"PtaD")){
            if(!mg261copy(b,key.p,8)||!mg621mesh(b,value,0))return 0;
        }else if(moveBill&&mg251tag(key,"PtaD")){
            if(!mg261copy(b,key.p,key.n-fields.n)||!mg261copy(b,bill.p-8,12))return 0;
            mg261put(b->p+start+4,(uint32_t)value.n+12);
        }else if(!(moveBill&&mg251tag(key,"lliB"))&&!mg261copy(b,key.p,key.n-fields.n))return 0;
    }
    return 1;
}

// A standalone CN file may contain unrelated Tbl and List data. Only
// consider a standalone for migration on an explicit Pack/Unit/Ptcl/PrV2.
static inline int mg66modern(MG251Span fields,unsigned depth){
    static const char *const path[]={"kcaP","tinU","lctP","2VrP"};
    if(depth>=4)return 0;
    while(fields.n){
        MG251Span key=fields,body;
        if(!mg251next(&fields,&body))return 0;
        if(mg251tag(key,path[depth])&&(depth==3||mg66modern(body,depth+1)))return 1;
    }
    return 0;
}

// Require a single, well-formed field, independently of serialization order.
static inline int mg66field(MG251Span fields,const char *tag,MG251Span *out){
    int found=0;
    while(fields.n){
        MG251Span key=fields,v;
        if(!mg251next(&fields,&v))return 0;
        if(mg251tag(key,tag)){
            if(found)return 0;
            found=1;*out=v;
        }
    }
    return found;
}

static inline int mg66float(MG251Span fields,const char *tag,float *number){
    MG251Span v;
    if(!mg66field(fields,tag,&v)||v.n!=4||(mg251u(v.p)&0x7f800000)==0x7f800000)return 0;
    memcpy(number,v.p,4);
    return 1;
}

// Android ValueParameter::GetValueInt uses FCVTAS. CN's GnCn is loaded
// as a signed halfword. Check bounds before casting, and avoid x+.5f
// rounding the float immediately below .5 up to one.
static inline int mg66round(float x,uint32_t *count){
    if(!(x>=0&&x<32767.5f))return 0;
    uint32_t whole=(uint32_t)x;
    *count=whole+(x-(float)whole>=0.5f);
    return 1;
}

// CN has one GnCn for the entire timeline item. Fold only parameters
// whose output is fixed for every time and random input.
static inline int mg621count(MG251Span value,uint32_t *count){
    MG251Span v,body;
    if(!mg251tag(value,"TVrP")||!mg251next(&value,&v)||v.n!=4)return 0;
    MG251Span check=value;
    if(!mg251next(&check,&body)||(mg251u(v.p)==2&&!mg251next(&check,&body))||check.n)return 0;
    float n,end,a,b;
    switch(mg251u(v.p)){
    case 0: // Constant
        if(!mg66field(value,"snoC",&body)||body.n!=48||
           !mg66float(body,"lVoC",&n)||!mg66float(body,"SRoC",&a)||
           !mg66float(body,"GRoC",&b)||
           !mg66field(body,"TRoC",&v)||v.n!=4||mg251u(v.p)>1)return 0;
        if(!mg251u(v.p)){
            if(a!=0||b!=0)return 0;
        }else{
            // CoRT=1 samples a 20-bit integer. The affine expression
            // is monotone. Evaluate the two extremes with Android's
            // float constants and fold only if the rounded counts agree.
            uint32_t high;
            float start=n+a,step=(b-a)*0x1.00001p-20f;
#if defined(__aarch64__) || defined(__ARM_FEATURE_FMA)
            float finish=__builtin_fmaf(step,1048575.0f,start);
#else
            float finish=(float)((double)step*1048575.0+(double)start);
#endif
            return mg66round(start,count)&&mg66round(finish,&high)&&high==*count;
        }
        break;
    case 1: // Easing with equal endpoints and no random displacement
        if(!mg66field(value,"isaE",&body)||!mg66float(body,"SVaE",&n)||
           !mg66float(body,"EVaE",&end)||n!=end||
           !mg66float(body,"SRaE",&a)||!mg66float(body,"ERaE",&b)||a!=0||b!=0||
           !mg66float(body,"LTaE",&a)||a<=0)return 0;
        break;
    case 2: { // FCurve::LoadBinary, one 20-byte Key. Value is at +8.
        MG251Span key;
        if(!mg66field(value,"VuCF",&body)||!mg66field(body,"yeK\0",&key)||key.n!=20)return 0;
        memcpy(&n,key.p+8,4);
        if(!mg66field(value,"RuCF",&body)||!mg66field(body,"yeK\0",&key)||
           !(key.n==0||(key.n==20&&!mg251u(key.p+8))))return 0;
        break;
    }
    case 3: // Zero-width Loop is reset to its minimum at load time.
        if(!mg66field(value,"pooL",&body)||!mg66float(body,"niMV",&n)||
           !mg66float(body,"xaMV",&end)||n!=end)return 0;
        break;
    default:return 0;
    }
    return mg66round(n,count);
}

static inline int mg621emitter(MG261Buffer *b,MG251Span fields,int timeline,MG66ParticleAudit *audit){
    // A hybrid stream may already supply the CN count. Do not generate
    // a second copy or let a later parameter override it.
    if(timeline){
        MG251Span check=fields,value;
        int supplied=0,parameters=0;
        while(check.n){
            if(mg251tag(check,"nCnG"))supplied=1;
            if(mg251tag(check,"tnCG"))parameters++;
            if(!mg251next(&check,&value))return 0;
        }
        if(supplied||parameters!=1){
            if(!supplied&&parameters&&audit)audit->variable++;
            return mg261copy(b,fields.p,fields.n);
        }
    }
    while(fields.n){
        MG251Span key=fields,value;
        size_t start=b->n;
        uint32_t count;
        if(!mg251next(&fields,&value))return 0;
        if(!timeline&&mg251tag(key,"ITeG")){
            if(!mg261copy(b,key.p,8)||!mg621emitter(b,value,1,audit))return 0;
            mg261put(b->p+start+4,(uint32_t)(b->n-start-8));
        }else if(timeline&&mg251tag(key,"tnCG")&&mg621count(value,&count)){
            if(!mg261head(b,"nCnG",4))return 0;
            uint8_t *dest=mg261grow(b,4);
            if(!dest)return 0;
            mg261put(dest,count);
        }else{
            if(timeline&&mg251tag(key,"tnCG")&&audit)audit->variable++;
            if(!mg261copy(b,key.p,key.n-fields.n))return 0;
        }
    }
    return 1;
}

static inline int mg621unit(MG261Buffer *b,MG251Span fields,MG66ParticleAudit *audit){
    while(fields.n){
        MG251Span key=fields,value;
        size_t start=b->n;
        if(!mg251next(&fields,&value))return 0;
        int particle=mg251tag(key,"lctP");
        if(particle||mg251tag(key,"timE")){
            if(!mg261copy(b,key.p,8)||
               !(particle?mg621particle(b,value,audit):mg621emitter(b,value,0,audit)))return 0;
            mg261put(b->p+start+4,(uint32_t)(b->n-start-8));
        }else if(!mg261copy(b,key.p,key.n-fields.n))return 0;
    }
    return 1;
}

// Operate only on a disposable RAM copy. No transformation can grow a
// Unit or Mdl, so compact in place and reuse one scratch buffer. Texture
// bodies, timeline, revision and all unrecognized chunks remain opaque.
// 0 = reject, 1 = identical, 2 = converted. On rejection discard the copy.
static inline int mg66particles(uint8_t *bytes,size_t *length,MG66ParticleAudit *audit){
    if(!bytes||!*length||*length>67108864)return 0;
    MG251Span file={bytes,*length},pack;
    MG261Buffer scratch={0};
    size_t written=0;
    int status=1;
    while(file.n){
        MG251Span top=file;
        if(!mg251next(&file,&pack))goto reject;
        if(!mg251tag(top,"kcaP")){
            memmove(bytes+written,top.p,top.n-file.n);
            written+=top.n-file.n;
            continue;
        }
        size_t start=written;
        memmove(bytes+written,top.p,8);
        written+=8;
        while(pack.n){
            MG251Span key=pack,body;
            if(!mg251next(&pack,&body))goto reject;
            int unit=mg251tag(key,"tinU");
            if(!unit&&!mg251tag(key,"ldM\0")){
                memmove(bytes+written,key.p,key.n-pack.n);
                written+=key.n-pack.n;
                continue;
            }
            scratch.n=0;
            if(!mg261copy(&scratch,key.p,8)||
               !(unit?mg621unit(&scratch,body,audit):mg621mesh(&scratch,body,1))||
               scratch.n>key.n-pack.n)goto reject;
            mg261put(scratch.p+4,(uint32_t)(scratch.n-8));
            if(scratch.n!=key.n-pack.n||memcmp(scratch.p,key.p,scratch.n))status=2;
            memcpy(bytes+written,scratch.p,scratch.n);
            written+=scratch.n;
        }
        mg261put(bytes+start+4,(uint32_t)(written-start-8));
    }
    *length=written;
    free(scratch.p);
    return status;
reject:
    free(scratch.p);
    return 0;
}

static inline int mg621particles(uint8_t *bytes,size_t *length){
    return mg66particles(bytes,length,NULL);
}

// Keep the legacy assembler available for byte-exact ownership checks,
// and for non-battle callers such as Gacha.
static inline int mg66assemble(MG251Span file,MG251Span side,uint8_t **out,size_t *length,MG66ParticleAudit *audit){
    int embedded=0;
    int assembled=mg494assemble(file,side,out,length,&embedded);
    if(!assembled)return 0;
    if(assembled==1){
        if(!side.n&&(!embedded||!mg66modern(file,0)))return 1;
        *out=(uint8_t *)malloc(file.n);
        if(!*out)return 0;
        memcpy(*out,file.p,file.n);
        *length=file.n;
    }
    int converted=mg66particles(*out,length,audit);
    if(converted==2||(converted==1&&assembled==2))return 2;
    free(*out);*out=NULL;*length=0;
    return converted;
}

static inline int mg621assemble(MG251Span file,MG251Span side,uint8_t **out,size_t *length){
    return mg66assemble(file,side,out,length,NULL);
}
