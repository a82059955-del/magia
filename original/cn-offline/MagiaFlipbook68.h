// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include "MagiaSPFX251.h"

// PrV2 9 does not use the regular TCo1/Tbl texture list. Its DatP/GPDt
// points directly at Pack/Tex. Keep the original record for CN's probe.
//   1 = single-cell Stretch with three valid texture references
//   0 = another profile (opaque)
//  -1 = malformed record or unresolved texture reference
// This classification is independent of particle rendering support.
static inline int mg68flipbook(MG251Span data, unsigned textureCount){
    enum {
        idxStyle, idxGeometry, idxCellsU, idxCellsV, idxLuminance, idxMaxCount, idxSpawn,
        idxInterval, idxLifetime, idxLifeColor, idxColor, idxPalette, idxMotion, idxNormal,
        idxWidth, idxCurveTime, idxCurveValue, idxCount
    };
    static const char tags[idxCount][5]={
        "TmG", "TTmG", "UDcT", "VDcT", "8LCb", "tCxM", "tCrC",
        "vIrC", "fiL", "TRCL", "oNTC", "oNRP", "oNVM", "oNMN",
        "XSmG", "tCxS", "vTxS"
    };
    uint32_t values[idxCount]={0}, seen=0;
    MG251Span gpu={NULL,0};
    if(!data.p||!data.n)return -1;
    while(data.n){
        MG251Span key=data, value;
        if(!mg251next(&data,&value))return -1;
        if(!mg251tag(key,"tDPG"))continue;
        if(gpu.p)return -1;
        gpu=value;
    }
    if(!gpu.p)return 0;
    while(gpu.n){
        MG251Span key=gpu, value;
        if(!mg251next(&gpu,&value))return -1;
        for(unsigned i=0;i<idxCount;i++){
            if(!mg251tag(key,tags[i]))continue;
            if(value.n!=4||(seen&(1u<<i)))return -1;
            seen|=1u<<i;
            values[i]=mg251u(value.p);
            break;
        }
    }
    if(!(seen&(1u<<idxStyle)))return -1;
    if(values[idxStyle]!=3)return 0;
    if(seen!=(1u<<idxCount)-1)return -1;
    for(unsigned i=idxWidth;i<=idxCurveValue;i++)
        if((values[i]&0x7f800000u)==0x7f800000u)return -1;
    for(unsigned i=idxMaxCount;i<=idxLifetime;i++)
        if(!values[i]||values[i]>INT32_MAX)return -1;
    if(values[idxSpawn]>values[idxMaxCount]||!values[idxCellsU]||!values[idxCellsV])return -1;
    for(unsigned i=idxLifeColor;i<=idxNormal;i++)
        if(values[i]!=UINT32_MAX&&values[i]>=textureCount)return -1;
    return values[idxGeometry]==3&&values[idxCellsU]==1&&values[idxCellsV]==1&&
           values[idxLuminance]==1&&values[idxLifeColor]!=UINT32_MAX&&
           values[idxColor]!=UINT32_MAX&&values[idxPalette]!=UINT32_MAX&&
           values[idxMotion]==UINT32_MAX&&values[idxNormal]==UINT32_MAX;
}
