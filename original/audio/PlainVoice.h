#pragma once
#include <stdint.h>
#include <string.h>
// Accept only plain voice headers. Unknown chunk layouts are unsupported.
typedef struct { unsigned head, channels, rate, count, block, lead, tail; } VoiceInfo;
static unsigned beVoice(const uint8_t *p,int n){
 unsigned r=0;while(n--)r=(r<<8)|*p++;return r;
}
static int plainVoice(const uint8_t *p,size_t n,VoiceInfo *v){
 if(n<36||memcmp(p,"HCA\0",4)||memcmp(p+8,"fmt\0",4))return 0;
 v->head=beVoice(p+6,2);v->channels=p[12];v->rate=beVoice(p+13,3);
 v->count=beVoice(p+16,4);v->lead=beVoice(p+20,2);v->tail=beVoice(p+22,2);
 v->block=beVoice(p+28,2);
 if(v->head<36||v->head>n||!v->channels||v->channels>2||
    v->rate<8000||v->rate>48000||v->block<8||!v->count||
    v->count>v->rate*180/1024||v->count*1024<=v->lead+v->tail||
    (uint64_t)v->count*v->block>n-v->head)return 0;
 unsigned i=0,end=v->head-2;
 if(!memcmp(p+24,"comp",4))i=40;
 else if(!memcmp(p+24,"dec\0",4))i=36;
 else return 0;
 while(i+4<=end){
  const uint8_t *s=p+i;
  if(!memcmp(s,"ciph",4)){if(i+6>end||beVoice(s+4,2)!=0)return 0;i+=6;}
  else if(!memcmp(s,"ath\0",4))i+=6;
  else if(!memcmp(s,"loop",4))i+=16;
  else if(!memcmp(s,"rva\0",4))i+=8;
  else if(!memcmp(s,"vbr\0",4))i+=8;
  else if(!memcmp(s,"comm",4)&&i+5<=end)i+=5+s[4];
  else if(!memcmp(s,"pad\0",4))return 1;
  else break;
 }
 if(i>end)return 0;
 while(i<end)if(p[i++])return 0;
 return 1;
}
