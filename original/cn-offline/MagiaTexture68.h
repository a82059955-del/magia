// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include "MagiaSPFX251.h"

// Paired with cn_texture68.py. CN's texture getters sign-extend List bytes.
// Package::GetTexture consumes -1 (none), -2 and -3 (screen copies) itself.
// Their encodings cannot be used as real indices, even in a wide package.
enum { MG68_TEXTURE_LIMIT = 253 };

static inline int mg68textureCount(MG251Span pack,unsigned *count){
    MG251Span body;
    unsigned found=0,entries=0;
    *count=0;
    while(pack.n){
        MG251Span key=pack;
        if(!mg251next(&pack,&body))return 0;
        if(mg251tag(key,"CxeT")){
            if(found||body.n!=4)return 0;
            found=1;
            *count=mg251u(body.p);
            if(*count>MG68_TEXTURE_LIMIT)return 0;
        }else if(mg251tag(key,"xeT\0")){
            entries++;
        }
    }
    // Raw timeline fragments may have no TexC or Tex children. A package
    // declaring texture data must supply the actual slots, including labels.
    if(entries!=*count)return 0;
    if(!found)*count=UINT32_MAX; // standalone, pre-assembly parameter fragment
    return 1;
}

static inline int mg68index(int16_t index,int model,unsigned textureCount,uint8_t *encoded){
    if(index<INT8_MIN)return 0;
    if(textureCount!=UINT32_MAX&&textureCount>MG68_TEXTURE_LIMIT)return 0;
    if(model||textureCount==UINT32_MAX){
        if(index>INT8_MAX)return 0;
    }else if(index<0){
        // A negative source sentinel must not alias a real slot on readback.
        if((uint8_t)index<textureCount)return 0;
    }else if((unsigned)index>=textureCount){
        return 0;
    }
    *encoded=(uint8_t)index;
    return 1;
}
