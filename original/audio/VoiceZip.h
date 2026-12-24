// Read only a named voice in one of the two verified, sub-2GB game packs.
// Counts may exceed 65535. Both the standard and ZIP64 directories are supported.
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <zlib.h>
typedef unsigned char U8;
static unsigned v16(const U8*p){return p[0]+256u*p[1];}
static unsigned v32(const U8*p){return v16(p)+(v16(p+2)<<16);}
static uint64_t v64(const U8*p){return v32(p)+((uint64_t)v32(p+4)<<32);}
static int vat(FILE*f,uint64_t pos,void*b,size_t n){
 return pos<2147483648ULL&&!fseek(f,(long)pos,SEEK_SET)&&fread(b,1,n,f)==n;
}
typedef struct {unsigned offset,compressed,length,crc,method;} VEntry;
typedef void (*VInsert)(void*,const char*,VEntry);
static int vindex(FILE*f,VInsert insert,void*ctx){
 if(fseek(f,0,SEEK_END))return 0;
 long end=ftell(f);if(end<22||end>2147483647)return 0;
 U8 buf[65557];long start=end>65557?end-65557:0;
 if(!vat(f,start,buf,end-start))return 0;
 long i=end-start-22;while(i>=0&&(v32(buf+i)!=0x06054b50||i+22+v16(buf+i+20)!=end-start))--i;
 if(i<0)return 0;
 uint64_t len=v32(buf+i+12),off=v32(buf+i+16);U8 h[56];
 if(start+i>=20&&vat(f,start+i-20,h,20)&&v32(h)==0x07064b50){
  if(!vat(f,v64(h+8),h,56)||v32(h)!=0x06064b50)return 0;
  len=v64(h+40);off=v64(h+48);
 }
 if(!len||len>48*1024*1024||off>(uint64_t)end||len>(uint64_t)end-off)return 0;
 U8*d=malloc(len);if(!d)return 0;
 int ok=0;
 if(vat(f,off,d,len)){
  size_t p=0;
  while(len-p>=46){
   U8*r=d+p;if(v32(r)!=0x02014b50)break;
   unsigned n=v16(r+28),step=46+n+v16(r+30)+v16(r+32);
   if(step>len-p)break;
   p+=step;
   if(!n||n>=512||(v16(r+8)&1))continue;
   char path[512];memcpy(path,r+46,n);path[n]=0;
   if(strlen(path)!=n||!strstr(path,"/sound_native/"))continue;
   char*name=strrchr(path,'/')+1;size_t l=strlen(name);
   // 语音 vo_* 与音乐 bgm*（同为 _hca.hca）；BGM 供主页/剧情配乐走同一条原生 HCA 通路
   if(l<=11||(!(strncmp(name,"vo_",3)==0||strncmp(name,"bgm",3)==0))||strcmp(name+l-8,"_hca.hca"))continue;
   name[l-8]=0;
   VEntry e={v32(r+42),v32(r+20),v32(r+24),v32(r+16),v16(r+10)};
   if(e.length&&e.length<=16777216&&e.compressed&&e.compressed<=16777216&&
      (e.method==0||e.method==8)&&(uint64_t)e.offset+30+e.compressed<=off)insert(ctx,name,e);
  }
  ok=p==len;
 }
 free(d);return ok;
}
static int vread(FILE*f,VEntry e,U8*out){
 U8 h[30];
 if(!vat(f,e.offset,h,30)||v32(h)!=0x04034b50||(v16(h+6)&1)||v16(h+8)!=e.method)return 0;
 uint64_t at=(uint64_t)e.offset+30+v16(h+26)+v16(h+28);
 if(!e.method){if(e.length!=e.compressed||!vat(f,at,out,e.length))return 0;}
 else{
  U8*raw=malloc(e.compressed);if(!raw)return 0;int ok=0;
  z_stream s={0};s.next_in=raw;s.avail_in=e.compressed;s.next_out=out;s.avail_out=e.length;
  if(vat(f,at,raw,e.compressed)&&inflateInit2(&s,-15)==Z_OK){
   ok=inflate(&s,Z_FINISH)==Z_STREAM_END&&s.total_out==e.length;inflateEnd(&s);
  }
  free(raw);if(!ok)return 0;
 }
 return crc32(0,out,e.length)==e.crc;
}
