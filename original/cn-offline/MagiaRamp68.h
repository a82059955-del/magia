// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include "MagiaSPFX251.h"

// Android Stretch samples LCRT at (age / lifetime, age / lifetime).
// Accept only the observed 128x4 BGRA8 ramp with eight DDS mip levels.
// All base rows must agree, so the diagonal lookup reduces to a 1D filter.
static inline int mg68ramp(MG251Span dds,unsigned life,unsigned frames[4],float rgba[4][4]){
    const uint8_t *p=dds.p;
    if(!p||!frames||!rgba||life<12||life>120||dds.n!=2940||!mg251dds(dds)||
       mg251u(p+8)!=0x21007||mg251u(p+12)!=4||mg251u(p+16)!=128||
       mg251u(p+20)||mg251u(p+24)||mg251u(p+28)!=8||mg251u(p+76)!=32||mg251u(p+80)!=0x41||
       mg251u(p+84)||mg251u(p+88)!=32||mg251u(p+92)!=0xff0000||
       mg251u(p+96)!=0xff00||mg251u(p+100)!=0xff||mg251u(p+104)!=0xff000000||
       (mg251u(p+108)&~2u)!=0x401008||mg251u(p+112))return 0;
    const uint8_t *row=p+128;
    for(unsigned y=1;y<4;y++)if(memcmp(row,row+y*512,512))return 0;
    // The exporter quantizes neutral white to (255,255,254). Keep each
    // channel intact and reject unrelated colour or opacity curves.
    if(row[0]<254||row[1]<254||row[2]<254)return 0;
    for(unsigned x=0;x<128;x++){
        unsigned a=x<=16?(255*x+8)/16:x<50?((50-x)*255+17)/34:0;
        if(memcmp(row,row+4*x,3)||row[4*x+3]!=a)return 0;
    }

    // Sample both integer ages straddling the peak at texel centre 16.5.
    // CN Mass::GetSourceColor holds key four, so snap the transparent
    // endpoint (texel centre 50.5) to the nearest frame and keep it zero.
    frames[0]=0;
    frames[1]=33*life/256;
    frames[2]=frames[1]+1;
    frames[3]=(101*life+128)/256;
    for(unsigned i=0;i<4;i++){
        for(unsigned c=0;c<3;c++)rgba[i][c]=row[2-c]/255.f;
        rgba[i][3]=0;
        if(i==1||i==2){
            // GL_LINEAR uses x = u * width - 0.5 at the base level.
            unsigned pos=256*frames[i]-life,step=2*life,x=pos/step,t=pos%step;
            rgba[i][3]=(row[4*x+3]*(step-t)+row[4*x+7]*t)/(255.f*step);
        }
    }
    return 1;
}
