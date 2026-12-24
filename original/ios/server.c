#include <sys/socket.h>
#include <netinet/in.h>
#include <arpa/inet.h>
#include <pthread.h>
#include <unistd.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <sys/time.h>
#include <sys/stat.h>
#include <zlib.h>
// 资源包回退：/magica/resource/... 在 www 里 404 时，从已安装的下载包
// （MagiaPacks 目录，2/4/5/6/9/11 等）按 madomagi/resource/... 条目读取并回传。
// 包索引按需构建并缓存；仅在 www 缺文件时查包，优先级不变。
typedef unsigned char U8;
static unsigned res_v16(const U8*p){return p[0]+256u*p[1];}
static unsigned res_v32(const U8*p){return res_v16(p)+(res_v16(p+2)<<16);}
static uint64_t res_v64(const U8*p){return res_v32(p)+((uint64_t)res_v32(p+4)<<32);}
static int res_vat(FILE*f,uint64_t pos,void*b,size_t n){
 return pos<2147483648ULL&&!fseek(f,(long)pos,SEEK_SET)&&fread(b,1,n,f)==n;
}
typedef struct {unsigned offset,compressed,length,crc,method;} res_VEntry;
typedef struct {char name[1024];res_VEntry e;} VRow;
typedef struct {VRow *rows;size_t count,cap;} VIndex;
static int vindex_res(FILE*f,VIndex *ix){
 if(fseek(f,0,SEEK_END))return 0;
 long end=ftell(f);if(end<22||end>2147483647)return 0;
 U8 buf[65557];long start=end>65557?end-65557:0;
 if(!res_vat(f,start,buf,end-start))return 0;
 long i=end-start-22;while(i>=0&&(res_v32(buf+i)!=0x06054b50||i+22+res_v16(buf+i+20)!=end-start))--i;
 if(i<0)return 0;
 uint64_t len=res_v32(buf+i+12),off=res_v32(buf+i+16);U8 h[56];
 if(start+i>=20&&res_vat(f,start+i-20,h,20)&&res_v32(h)==0x07064b50){
  if(!res_vat(f,res_v64(h+8),h,56)||res_v32(h)!=0x06064b50)return 0;
  len=res_v64(h+40);off=res_v64(h+48);
 }
 if(!len||len>48*1024*1024||off>(uint64_t)end||len>(uint64_t)end-off)return 0;
 U8*d=malloc(len);if(!d)return 0;
 int ok=0;
 if(res_vat(f,off,d,len)){
  size_t p=0;
  while(len-p>=46){
   U8*r=d+p;if(res_v32(r)!=0x02014b50)break;
   unsigned n=res_v16(r+28),step=46+n+res_v16(r+30)+res_v16(r+32);
   if(step>len-p)break;
   p+=step;
   if(!n||n>=512||(res_v16(r+8)&1))continue;
   char path[512];memcpy(path,r+46,n);path[n]=0;
   if(strlen(path)!=n||strncmp(path,"madomagi/resource/",18))continue;
   if(ix->count==ix->cap){ix->cap=ix->cap?ix->cap*2:16384;ix->rows=realloc(ix->rows,ix->cap*sizeof(VRow));if(!ix->rows)break;}
   VRow *row=&ix->rows[ix->count++];
   memcpy(row->name,path,n+1);
   row->e.offset=res_v32(r+42);row->e.compressed=res_v32(r+20);row->e.length=res_v32(r+24);row->e.crc=res_v32(r+16);row->e.method=res_v16(r+10);
  }
  ok=p==len;
 }
 free(d);return ok;
}
static int vread_res(FILE*f,res_VEntry e,U8*out){
 U8 h[30];
 if(!res_vat(f,e.offset,h,30)||res_v32(h)!=0x04034b50||(res_v16(h+6)&1)||res_v16(h+8)!=e.method)return 0;
 uint64_t at=(uint64_t)e.offset+30+res_v16(h+26)+res_v16(h+28);
 if(!e.method){if(e.length!=e.compressed||!res_vat(f,at,out,e.length))return 0;}
 else{
  U8*raw=malloc(e.compressed);if(!raw)return 0;int ok=0;
  z_stream s={0};s.next_in=raw;s.avail_in=e.compressed;s.next_out=out;s.avail_out=e.length;
  if(res_vat(f,at,raw,e.compressed)&&inflateInit2(&s,-15)==Z_OK){
   ok=inflate(&s,Z_FINISH)==Z_STREAM_END&&s.total_out==e.length;inflateEnd(&s);
  }
  free(raw);if(!ok)return 0;
 }
 return crc32(0,out,e.length)==e.crc;
}
typedef struct {char file[4096];VIndex ix;int built,ok;} PackRow;
static PackRow packs[8];
static int packCount=0;
static void initPacks(const char *dir){
 const char *names[]={"cn_base_02.zip","cn_base_04.zip","cn_base_05.zip","cn_base_06.zip","cn_base_03.zip","cn_scenario_img.zip",0};
 struct stat st;
 for(int i=0;names[i]&&packCount<8;i++){
  if(snprintf(packs[packCount].file,sizeof(packs[packCount].file),"%s/%s",dir,names[i])>=(int)sizeof(packs[packCount].file))continue;
  if(stat(packs[packCount].file,&st)||!S_ISREG(st.st_mode))continue;
  packs[packCount].ok=1;
  packCount++;
 }
}
// 返回 1 表示已发送（含 404），0 表示调用者继续
static int servePack(int fd,const char *url,U8 **out,size_t *outLen,long long *size){
 char rel[2048];
 if(strncmp(url,"/magica/resource/",17))return 0;
 if(snprintf(rel,sizeof(rel),"madomagi%s",url+7)>=(int)sizeof(rel))return 0;
 for(int i=0;i<packCount;i++){
  if(!packs[i].ok)continue;
  FILE *f=fopen(packs[i].file,"rb");
  if(!f)continue;
  if(!packs[i].built){
   packs[i].built=1;
   if(!vindex_res(f,&packs[i].ix)){packs[i].ok=0;fclose(f);continue;}
  }
  for(size_t r=0;r<packs[i].ix.count;r++){
   if(strcmp(packs[i].ix.rows[r].name,rel))continue;
   res_VEntry e=packs[i].ix.rows[r].e;
   if(!e.length||e.length>32*1024*1024){fclose(f);return 0;}
   U8 *data=malloc(e.length);
   if(!data||!vread_res(f,e,data)){free(data);fclose(f);return 0;}
   fclose(f);
   *out=data;*outLen=e.length;*size=e.length;
   return 1;
  }
  fclose(f);
 }
 return 0;
}
static char root[2048],packDir[2048],host[64];
static int listener;
static int push(int fd,const char *p,size_t n){
 while(n){
#ifdef __APPLE__
  ssize_t k=send(fd,p,n,0);
#else
  ssize_t k=send(fd,p,n,MSG_NOSIGNAL);
#endif
  if(k<=0)return 0;
  p+=k;n-=k;
 }
 return 1;
}
static const char *mime(char *p){
 const char *e=strrchr(p,'.');
 if(!e)return "application/octet-stream";
 if(!strcmp(e,".html"))return "text/html; charset=utf-8";
 if(!strcmp(e,".js"))return "application/javascript; charset=utf-8";
 if(!strcmp(e,".css"))return "text/css";
 if(!strcmp(e,".json"))return "application/json";
 if(!strcmp(e,".png"))return "image/png";
 if(!strcmp(e,".jpg"))return "image/jpeg";
 if(!strcmp(e,".svg"))return "image/svg+xml";
 if(!strcmp(e,".ttf"))return "font/ttf";
 return "application/octet-stream";
}
static void serve(int fd){
 char buf[16384],file[4096],url[2048],out[32768];size_t n=0;
 struct timeval timeout={10,0};
 setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof(timeout));
 setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,sizeof(timeout));
#ifdef __APPLE__
 int yes=1;setsockopt(fd,SOL_SOCKET,SO_NOSIGPIPE,&yes,sizeof(yes));
#endif
 do{
  ssize_t k=recv(fd,buf+n,sizeof(buf)-1-n,0);
  if(k<=0)return;
  n+=k;buf[n]=0;
 }while(!strstr(buf,"\r\n\r\n"));
 if(!strcasestr(buf,host)||sscanf(buf,"GET %2047s",url)!=1)return;
 url[strcspn(url,"?#")]=0;
 if(strncmp(url,"/magica/",8)||strstr(url,"..")||strchr(url,'%')||strchr(url,'\\'))return;
 if(snprintf(file,sizeof(file),"%s%s",root,url)>=(int)sizeof(file))return;
 FILE *f=fopen(file,"rb");struct stat st;
 if(!f||fstat(fileno(f),&st)||!S_ISREG(st.st_mode)){
  if(f)fclose(f);
  // 资源包回退：www 缺文件时从下载包读取
  U8 *data=NULL;size_t len=0;long long size=0;
  if(!servePack(fd,url,&data,&len,&size)){
   const char *msg="HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
   push(fd,msg,strlen(msg));return;
  }
  int hl=snprintf(buf,sizeof(buf),"HTTP/1.1 200 OK\r\nContent-Length: %lld\r\nContent-Type: %s\r\nContent-Security-Policy: default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' blob:; frame-ancestors 'none'\r\nConnection: close\r\n\r\n",size,mime(url));
  push(fd,buf,hl);push(fd,(char*)data,len);free(data);
  return;
 }
 int len=snprintf(buf,sizeof(buf),"HTTP/1.1 200 OK\r\nContent-Length: %lld\r\nContent-Type: %s\r\nContent-Security-Policy: default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' blob:; frame-ancestors 'none'\r\nConnection: close\r\n\r\n",(long long)st.st_size,mime(url));
 if(push(fd,buf,len))while((n=fread(out,1,sizeof(out),f))>0)if(!push(fd,out,n))break;
 fclose(f);
}
static void *worker(void *arg){
 for(;;){int fd=accept(listener,NULL,NULL);if(fd<0){usleep(10000);continue;}serve(fd);close(fd);}
 return NULL;
}
static int startHost(const char *path,const char *packsPath){
 if(!path||strlen(path)>=sizeof(root))return 0;
 strcpy(root,path);
 if(packsPath&&strlen(packsPath)<sizeof(packDir)){strcpy(packDir,packsPath);initPacks(packDir);}
 listener=socket(AF_INET,SOCK_STREAM,0);
 struct sockaddr_in addr={0};
 addr.sin_family=AF_INET;addr.sin_addr.s_addr=htonl(INADDR_LOOPBACK);
#ifdef __APPLE__
 addr.sin_len=sizeof(addr);
#endif
 socklen_t len=sizeof(addr);
 if(listener<0||bind(listener,(void*)&addr,len)||getsockname(listener,(void*)&addr,&len)||listen(listener,48))return 0;
 int port=ntohs(addr.sin_port);
 snprintf(host,sizeof(host),"\r\nHost: 127.0.0.1:%d\r\n",port);
 for(int i=0;i<3;i++){pthread_t t;if(pthread_create(&t,NULL,worker,NULL))return 0;pthread_detach(t);}
 return port;
}
#ifdef HOST_TEST
int main(int argc,char **argv){
 printf("http://127.0.0.1:%d\n",startHost(argv[1],argc>2?argv[2]:NULL));fflush(stdout);pause();
}
#endif
