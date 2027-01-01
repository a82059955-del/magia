// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include "MagiaEffectCache494.h"

// SPFXArmature::parseConfigFile tests each resolved path. CN92 (0x15a01c)
// and Android 1.8.9 (0xb8db64) both choose their own ef_dummy for a missing
// entry. Defer only absent mini references. Never alias another actor, write
// a dummy, or reinterpret invalid files, symlinks or an I/O error as ENOENT.
static inline int mg68reference(const char *file){
    if(!file||strncmp(file,"mini_",5))return 0;
    if(!strcmp(file,"mini_610400_l_l_ef03.vfxb"))return 1;
    const char *p=file+5;
    if(strspn(p,"0123456789")!=6)return 0;
    p+=6;
    if(!strncmp(p,"_m",2)||!strncmp(p,"_d",2))p+=2;
    return (!strncmp(p,"_l_ef",5)||!strncmp(p,"_r_ef",5))&&
           strspn(p+5,"0123456789")==2&&!strcmp(p+7,".vfxb");
}

static inline int mg68defer(int dst,int src,int bundle,int original,const char *file){
    if(dst<0||!mg68reference(file))return 0;
    MG494Stamp stamp;
    return mg494stamp(dst,file,&stamp)==0&&mg494stamp(src,file,&stamp)==0&&
           mg494stamp(bundle,file,&stamp)==0&&mg494stamp(original,file,&stamp)==0;
}
