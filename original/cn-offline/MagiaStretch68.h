// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include "MagiaRamp68.h"

// CN92 has a camera-facing Mass/Laser renderer but no GPDt reader.
// Only adapt the single-cell, unaccelerated, L8 + palette Stretch profile.
// Keep the parent unit, frame events, draw priority, blending and all DDS
// bytes. CN's four colour keys and scale integration are approximations.
typedef struct {
    unsigned slots,rate,life,color,palette,frames[4];
    float angle,radius,vmin,vmax,lenMin,lenMax,width,rgba[4][4];
} MG68Stretch;

static inline uint32_t mg68bits(float x){
    uint32_t bits;
    memcpy(&bits,&x,4);
    return bits;
}

static inline int mg68texture(MG251Span pack,unsigned index,MG251Span *dds){
    while(pack.n){
        MG251Span key=pack,v;
        if(!mg251next(&pack,&v))return 0;
        if(mg251tag(key,"xeT\0")&&index--==0)
            return mg66field(v,"ataD",dds)&&mg251dds(*dds);
    }
    return 0;
}

static inline uint32_t mg68tag(const char name[5]){
    uint32_t tag=0;
    for(unsigned i=0;i<4&&name[i];i++)tag=(tag<<8)|(uint8_t)name[i];
    return tag;
}

static inline int mg68profile(MG251Span pack,MG251Span gpu,MG68Stretch *m){
    // Check the complete export profile. In particular don't silently drop
    // motion/normal maps, looping, random life, forces, UV animation or spin.
    static const char keys[][5]={
        "CmpT","MxCt","CrCt","CrIv","Lif","LifR","SCFr","CrST","CrDT","CrNd",
        "IjN1","IjN2","IjR1","IjR2","IjE1","IjE2","GmT","GmTT","GmLn","GmLx",
        "bAcL","GmSX","GmSY","TFDt","TFPw","bSsy",
        "SxB1","SxB2","SxE1","SxE2","SxCt","SxTv","SyB1","SyB2","SyE1","SyE2",
        "SyCt","SyCv","SzB1","SzB2","SzE1","SzE2","SzCt","SzCv",
        "RxB1","RxB2","RxE1","RxE2","RxCt","RxCv","RyB1","RyB2","RyE1","RyE2",
        "RyCt","RyCv","RzB1","RzB2","RzE1","RzE2","RzCt","RzCv",
        "GrX2","GrY2","GrZ2","RstX","RstY","RstZ","RfRt","bScC","LCRT","CTNo",
        "MVNo","NMNo","PRNo","PRTp","Swzl","bCL8","bPAC","bPAA","MVPw","NmPw",
        "TcDU","TcDV","TcAI","bTRU","bTRV","bTAK","bTAR","bSOD","bTPL","bIUS","TFTp","bMip"
    };
    enum { n=sizeof keys/sizeof keys[0] };
    uint32_t fields[n];
    for(unsigned i=0;i<n;i++){
        MG251Span v,key=gpu;
        if(!mg251next(&gpu,&v)||v.n!=4)return 0;
        if(mg251u(key.p)!=mg68tag(keys[i]))return 0;
        fields[i]=mg251u(v.p);
    }
    if(gpu.n)return 0;
    // All fields other than the mapped inputs below must retain the
    // supported values. Restrict lifetime, capacity and finite ranges.
    uint32_t expected[n]={
        1,fields[1],fields[2],1,fields[4],0,100,0,0,UINT32_MAX,
        0,fields[11],fields[12],fields[12],fields[14],fields[15],3,3,fields[18],fields[19],
        1,fields[21],mg68bits(.5f),mg68bits(.05f),0,1,
        0,0,mg68bits(.5f),mg68bits(.5f),mg68bits(.98f),mg68bits(.98f),
        mg68bits(1),mg68bits(1),mg68bits(1),mg68bits(1),0,0,
        mg68bits(1),mg68bits(1),mg68bits(1),mg68bits(1),
        [68]=mg68bits(.5f),0,fields[70],fields[71],UINT32_MAX,UINT32_MAX,fields[74],
        0,0,1,0,0,mg68bits(.01f),mg68bits(1),1,1,mg68bits(1),0,0,0,0,0,0,0,1,1
    };
    if(memcmp(fields,expected,sizeof fields))return 0;
    m->slots=fields[1];m->rate=fields[2];m->life=fields[4];
    m->color=fields[71];m->palette=fields[74];
    if(!m->rate||m->rate>16||m->life<12||m->life>120||m->life*m->rate!=m->slots||
       m->slots>256||m->color>127||m->palette>127)return 0;
    const unsigned source[]={11,12,14,15,18,19,21};
    float *dest[]={&m->angle,&m->radius,&m->vmin,&m->vmax,&m->lenMin,&m->lenMax,&m->width};
    for(size_t i=0;i<sizeof source/sizeof source[0];i++){
        memcpy(dest[i],fields+source[i],4);
        if(!(*dest[i]>0&&*dest[i]<=1))return 0;
    }
    MG251Span ramp,color,palette;
    return m->lenMin<=m->lenMax&&m->vmin<=m->vmax&&
        mg68texture(pack,fields[70],&ramp)&&mg68texture(pack,m->color,&color)&&
        mg68texture(pack,m->palette,&palette)&&
        color.n==21975&&mg251u(color.p+12)==256&&mg251u(color.p+16)==64&&
        mg251u(color.p+28)==9&&mg251u(color.p+76)==32&&mg251u(color.p+80)==0x20000&&
        !mg251u(color.p+84)&&mg251u(color.p+88)==8&&mg251u(color.p+92)==255&&
        palette.n==ramp.n&&!memcmp(palette.p,ramp.p,128)&&
        mg68ramp(ramp,m->life,m->frames,m->rgba);
}

// Write field names in the order used in the documentation and reverse
// them here once for the little-endian FourCC format.
typedef struct {char tag[5];uint32_t bits;} MG68Field;
static inline int mg68write(MG261Buffer *out,const MG68Field *fields,size_t count){
    for(size_t i=0;i<count;i++){
        uint8_t *p=mg261grow(out,12);
        if(!p)return 0;
        mg261put(p,mg68tag(fields[i].tag));
        mg261put(p+4,4);
        mg261put(p+8,fields[i].bits);
    }
    return 1;
}

static inline int mg68channel(MG261Buffer *out,int palette,unsigned texture){
    const MG68Field color[]={{"bEbl",1},{"bScC",0},{"bMip",1},{"bPT",0},{"UvC",0},{"UvA",0},
        {"TCCT",0},{"TCAT",0},{"TFT",1},{"TBUT",0},{"TBVT",0},{"TCST",10},{"CScl",0},{"bL8",1}};
    const MG68Field pal[]={{"bEbl",1},{"bEbR",1},{"bEbG",1},{"bEbB",1},{"bEbA",1},
        {"bOER",1},{"bOEG",1},{"bOEB",1},{"bOEA",1},{"PATT",0},{"PLT",0},{"PPT",5},
        {"TFT",1},{"TBT",0},{"bL8",0}};
    const MG68Field zero[]={{"CoVl",0},{"CoRS",0},{"CoRG",0},{"CoRT",0}};
    size_t start=out->n;
    if(!mg261head(out,palette?"tlPT":"1oCT",0)||
       !(palette?mg68write(out,pal,sizeof pal/sizeof *pal):mg68write(out,color,sizeof color/sizeof *color))||
       !mg261head(out,"tsiL",1))return 0;
    uint8_t *slot=mg261grow(out,4);
    if(!slot)return 0;
    mg261put(slot,texture);
    for(int i=0;i<=palette;i++){
        if(!mg261head(out,i?"sffO":"oNxT",68)||!mg68write(out,(MG68Field[]){{"PrVT",0}},1)||
           !mg261head(out,"snoC",48)||!mg68write(out,zero,4))return 0;
    }
    mg261put(out->p+start+4,(uint32_t)(out->n-start-8));
    return 1;
}

// Mass emits one slot per CrI3 frames. Wrap the fixed pool after Life,
// with finite lifetime and the original parent emitter controlling stop.
// CrPT=0 + CrDT=7 retains the radial direction from a sphere surface.
// Laser uses the full width and a positive end cap. The constant .845 is
// the opacity-weighted mean of Android's nonlinear full width for this
// ramp (.843 at 49 frames, .846 at 25). CN has no equivalent width curve.
static inline int mg68mass(MG261Buffer *out,const MG68Stretch *m){
    float width=m->width*.845f,cap=m->width*.01f;
#define MG68F(key,value) {key,mg68bits(value)}
#define MG68C(prefix,c) MG68F(prefix "1",m->rgba[0][c]),MG68F(prefix "2",m->rgba[1][c]),\
                        MG68F(prefix "3",m->rgba[2][c]),MG68F(prefix "4",m->rgba[3][c])
    const MG68Field mp[]={
        {"DTyp",3},{"UVTp",0},MG68F("LMin",m->lenMin),MG68F("LMax",m->lenMax),
        {"CrCt",m->slots},MG68F("CrI3",1.f/m->rate),{"Life",m->life},{"LifR",0},{"bIfL",0},
        {"CrPT",0},{"CrDT",7},{"CrMd",UINT32_MAX},MG68F("CrA1",m->radius),MG68F("CrA2",m->radius),
        {"IjA1",0},MG68F("IjA2",m->angle),{"GoMd",UINT32_MAX},{"GoFO",0},{"GoFW",60},
        MG68F("GoTR",1),{"GoTT",0},{"GoIT",0},
        MG68F("GSSX",1),MG68F("GSSY",1),MG68F("GSSZ",1),MG68F("GGSX",1),MG68F("GGSY",1),MG68F("GGSZ",1),
        MG68F("MSP1",m->vmin),MG68F("MSP2",m->vmax),{"MvAX",0},{"MvAY",0},{"MvAZ",0},
        MG68F("MvRX",1),MG68F("MvRY",1),MG68F("MvRZ",1),
        {"RIX1",0},{"RIX2",0},{"RIY1",0},{"RIY2",0},{"RIZ1",0},{"RIZ2",0},
        {"RSX1",0},{"RSX2",0},{"RSY1",0},{"RSY2",0},{"RSZ1",0},{"RSZ2",0},
        MG68F("RRX",1),MG68F("RRY",1),MG68F("RRZ",1),{"OGAX",0},{"OGAY",0},{"OGAZ",0},
        {"bScL",0},MG68F("SIX1",width),MG68F("SIX2",width),MG68F("SIY1",cap),MG68F("SIY2",cap),
        MG68F("SIZ1",1),MG68F("SIZ2",1),{"SSX1",0},{"SSX2",0},{"SSY1",0},{"SSY2",0},{"SSZ1",0},{"SSZ2",0},
        MG68F("SRX",1),MG68F("SRY",1),MG68F("SRZ",1),
        {"BPCt",1},{"BAAX",0},{"BAAY",0},{"BAAZ",0},{"BPOX",0},{"BPOY",0},MG68F("BSZX",1),MG68F("BSZY",1),
        {"TCDU",1},{"TCDV",1},{"TCAI",1},{"bPAS",0},{"bTAO",0},
        {"bTRU",0},{"bTRU",0}, // duplicated tag in native MPDt
        {"bTAK",0},{"bTAR",0},{"bOPT",0},{"bORD",1},{"bOBD",0},{"bIPR",0},{"bIUR",0},{"bAUS",0},
        {"3903",0},{"4305",0},{"bFPL",0},{"bISV",0},{"bLSC",0},{"bPLS",0},
        {"CoF1",m->frames[0]},{"CoF2",m->frames[1]},{"CoF3",m->frames[2]},{"CoF4",m->frames[3]},
        MG68C("CoR",0),MG68C("CoG",1),MG68C("CoB",2),MG68C("CoA",3),
        {"POVB",0},MG68F("POBE",1),{"POTB",0},{"POTE",0},{"PObC",0},{"bLA",1},{"bVFR",1},
        MG68F("FInf",1),MG68F("FArX",20),MG68F("FArY",20),MG68F("FArZ",20),
        MG68F("FFrX",5),MG68F("FFrY",5),MG68F("FFrZ",5),{"FNS",12345},{"FTyp",0},{"DFNB",0},{"DFNE",0}
    };
#undef MG68C
#undef MG68F
    enum { count=sizeof mp/sizeof mp[0] };
    _Static_assert(count==137,"MPDt field count");
    return mg68channel(out,0,m->color)&&mg68channel(out,1,m->palette)&&
           mg261head(out,"PtaD",8+count*12)&&mg261head(out,"tDPM",count*12)&&mg68write(out,mp,count);
}

static inline int mg68match(MG251Span pack,MG251Span particle,MG68Stretch *m){
    MG251Span type,data,gpu,body;
    unsigned textures;
    if(!mg66field(particle,"2VrP",&type)||type.n!=4||mg251u(type.p)!=9||
       !mg66field(particle,"PtaD",&data)||!mg66field(data,"tDPG",&gpu)||gpu.n+8!=data.n)return 0;
    unsigned uv=0;
    while(particle.n){
        MG251Span key=particle;
        if(mg251tag(key,"1VrP")||mg621texture(key)||!mg251next(&particle,&body))return 0;
        if(mg251tag(key,"SvUT"))uv++;
    }
    return uv==6&&mg68textureCount(pack,&textures)&&mg68flipbook(data,textures)==1&&mg68profile(pack,gpu,m);
}

// The GPU profile stops spawning at SCFr=100. Do not let the Mass pool
// wrap beyond that point for an unknown or looping parent.
static inline int mg68finiteUnit(MG251Span fields){
    MG251Span life,start,end;
    return mg66field(fields,"efiL",&life)&&life.n==4&&mg251u(life.p)>0&&mg251u(life.p)<=100&&
           mg66field(fields,"tSpL",&start)&&start.n==4&&!mg251u(start.p)&&
           mg66field(fields,"dEpL",&end)&&end.n==4&&!mg251u(end.p);
}

static inline int mg68expand(MG261Buffer *out,MG251Span fields,MG251Span pack,unsigned depth,unsigned *done){
    static const char *const path[]={"kcaP","tinU","lctP"};
    MG68Stretch m;
    if((depth==2&&!mg68finiteUnit(fields))||(depth==3&&!mg68match(pack,fields,&m)))
        return mg261copy(out,fields.p,fields.n);
    while(fields.n){
        MG251Span key=fields,v;
        if(!mg251next(&fields,&v))return 0;
        size_t start=out->n;
        if(depth<3&&mg251tag(key,path[depth])){
            if(!mg261copy(out,key.p,8)||!mg68expand(out,v,depth?pack:v,depth+1,done))return 0;
            mg261put(out->p+start+4,(uint32_t)(out->n-start-8));
        }else if(depth==3&&mg251tag(key,"2VrP")){
            if(!mg68write(out,(MG68Field[]){{"PrV1",4}},1))return 0;
        }else if(depth==3&&mg251tag(key,"PtaD")){
            if(!mg68mass(out,&m))return 0;
            (*done)++;
        }else if(!mg261copy(out,key.p,key.n-fields.n))return 0;
    }
    return 1;
}

// The first pass compacts in place. Only copies owned by the assembler may
// grow, and only when the asset contains a candidate Stretch record.
static inline int mg68owned(uint8_t **bytes,size_t *length,MG66ParticleAudit *audit){
    MG66ParticleAudit local={0};
    if(!audit)audit=&local;
    unsigned previous=audit->stretch68;
    int status=mg66particles(*bytes,length,audit);
    unsigned candidates=audit->stretch68-previous;
    if(!status||!candidates)return status;
    // TCo1 and TPlt add 616 bytes, replacing GPDt with MPDt adds 516.
    if(candidates>(67108864-*length)/1132)return 0;
    size_t cap=*length+candidates*1132;
    MG261Buffer out={malloc(cap),0,cap};
    unsigned done=0;
    if(!out.p||!mg68expand(&out,(MG251Span){*bytes,*length},(MG251Span){0},0,&done)||
       done>candidates||out.n!=*length+1132*done){
        free(out.p);
        return 0;
    }
    if(!done){free(out.p);return status;}
    free(*bytes);*bytes=out.p;*length=out.n;
    audit->rendered68+=done;
    audit->flipbook-=done;
    return 2;
}
