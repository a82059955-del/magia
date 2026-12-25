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
#include <dirent.h>
#include <zlib.h>
// 资源回退：/magica/resource/... 在 www 里 404 时，按安卓离线版的「解压成文件树」模型
// 从已安装的下载包（MagiaPacks 目录，2/4/5/6/9/11 等）读取 madomagi/resource/... 条目。
// 首次命中时解压到 <packsDir>/extracted/<包名>/，之后按普通文件直接读（与安卓一致），
// 不再每次线性扫描 ZIP。包索引按需构建、按名字排序后二分查找。www 优先不变。
typedef unsigned char U8;
static int push(int fd,const char *p,size_t n);
static const char *mime(char *p);
static unsigned res_v16(const U8*p){return p[0]+256u*p[1];}
static unsigned res_v32(const U8*p){return res_v16(p)+(res_v16(p+2)<<16);}
static uint64_t res_v64(const U8*p){return res_v32(p)+((uint64_t)res_v32(p+4)<<32);}
static int res_vat(FILE*f,uint64_t pos,void*b,size_t n){
 return pos<2147483648ULL&&!fseek(f,(long)pos,SEEK_SET)&&fread(b,1,n,f)==n;
}
typedef struct {unsigned offset,compressed,length,crc,method;} res_VEntry;
typedef struct {char name[1024];res_VEntry e;} VRow;
typedef struct {VRow *rows;size_t count,cap;int sorted;} VIndex;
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
static int vrow_cmp(const void*a,const void*b){
 return strcmp(((const VRow*)a)->name,((const VRow*)b)->name);
}
static VRow *vfind(VIndex *ix,const char *name){
 VRow key;memset(&key,0,sizeof(key));
 strncpy(key.name,name,sizeof(key.name)-1);
 return (VRow*)bsearch(&key,ix->rows,ix->count,sizeof(VRow),vrow_cmp);
}
static void wipe(const char *path){
 struct stat st;
 if(lstat(path,&st))return;
 if(S_ISDIR(st.st_mode)){
  DIR *d=opendir(path);
  if(d){
   struct dirent *e;
   while((e=readdir(d))){
    if(!strcmp(e->d_name,".")||!strcmp(e->d_name,".."))continue;
    char p[4096];
    if(snprintf(p,sizeof(p),"%s/%s",path,e->d_name)>=(int)sizeof(p))continue;
    wipe(p);
   }
   closedir(d);
  }
  rmdir(path);
 }else unlink(path);
}
static void mkdirp(char *path){
 for(char *p=path+1;*p;p++){
  if(*p=='/'){*p=0;mkdir(path,0755);*p='/';}
 }
 mkdir(path,0755);
}
typedef struct {char file[4096],tree[4096],marker[4096];uint64_t size;VIndex ix;int built,ok;} PackRow;
static PackRow packs[8];
static int packCount=0;
static pthread_mutex_t resLock=PTHREAD_MUTEX_INITIALIZER;
static void initPacks(const char *dir){
 const char *names[]={"cn_base_02.zip","cn_base_04.zip","cn_base_05.zip","cn_base_06.zip","cn_base_03.zip","cn_scenario_img.zip",0};
 struct stat st;
 for(int i=0;names[i]&&packCount<8;i++){
  if(snprintf(packs[packCount].file,sizeof(packs[packCount].file),"%s/%s",dir,names[i])>=(int)sizeof(packs[packCount].file))continue;
  if(stat(packs[packCount].file,&st)||!S_ISREG(st.st_mode))continue;
  packs[packCount].size=(uint64_t)st.st_size;
  snprintf(packs[packCount].tree,sizeof(packs[packCount].tree),"%s/extracted/%s",dir,names[i]);
  snprintf(packs[packCount].marker,sizeof(packs[packCount].marker),"%s/extracted/.%s.size",dir,names[i]);
  // 包文件大小变化（重下/升级）时清掉旧文件树；缺失标记等同失效
  char buf[64];uint64_t marked=0;
  FILE *m=fopen(packs[packCount].marker,"r");
  if(m){if(fgets(buf,sizeof(buf),m))marked=strtoull(buf,NULL,10);fclose(m);}
  if(marked!=packs[packCount].size){wipe(packs[packCount].tree);unlink(packs[packCount].marker);}
  packs[packCount].ok=1;
  packCount++;
 }
}
// 在包 i 中找 rel，解压写入文件树（幂等；仅未命中时调用，持锁）
static int extractOne(int i,const char *rel){
 if(!packs[i].ok)return 0;
 if(!packs[i].built){
  FILE *f=fopen(packs[i].file,"rb");
  if(!f)return 0;
  if(!vindex_res(f,&packs[i].ix)){packs[i].ok=0;fclose(f);return 0;}
  qsort(packs[i].ix.rows,packs[i].ix.count,sizeof(VRow),vrow_cmp);
  packs[i].ix.sorted=1;
  packs[i].built=1;
  fclose(f);
 }
 VRow *row=vfind(&packs[i].ix,rel);
 if(!row)return 0;
 res_VEntry e=row->e;
 if(!e.length||e.length>32*1024*1024)return 0;
 U8 *data=malloc(e.length);
 if(!data)return 0;
 int ok=0;
 FILE *f=fopen(packs[i].file,"rb");
 if(f){ok=vread_res(f,e,data);fclose(f);}
 if(!ok){free(data);return 0;}
 char path[4096];
 if(snprintf(path,sizeof(path),"%s/%s",packs[i].tree,rel)>=(int)sizeof(path)){free(data);return 0;}
 char tmp[4096];
 if(snprintf(tmp,sizeof(tmp),"%s/@tmp-%lu-%u",packs[i].tree,(unsigned long)pthread_self(),(unsigned)getpid())>=(int)sizeof(tmp)){free(data);return 0;}
 char parent[4096];
 snprintf(parent,sizeof(parent),"%s",packs[i].tree);
 char *slash=strrchr(rel,'/');
 if(slash){
  if(snprintf(parent,sizeof(parent),"%s/%.*s",packs[i].tree,(int)(slash-rel),rel)>=(int)sizeof(parent)){free(data);return 0;}
  mkdirp(parent);
 }else mkdir(parent,0755);
 FILE *out=fopen(tmp,"wb");
 if(out){ok=fwrite(data,1,e.length,out)==e.length;fclose(out);}
 free(data);
 if(!ok){unlink(tmp);return 0;}
 if(rename(tmp,path)){unlink(tmp);return 0;}
 // 首次解压后写标记（包大小），避免后续启动重复清树
 FILE *m=fopen(packs[i].marker,"r");
 if(!m){
  char p[4096];
  snprintf(p,sizeof(p),"%s",packs[i].marker);
  char *slash=strrchr(p,'/');
  if(slash){*slash=0;mkdirp(p);}
  m=fopen(packs[i].marker,"w");
  if(m){fprintf(m,"%llu",(unsigned long long)packs[i].size);fclose(m);}
 }else fclose(m);
 return 1;
}
static void sendFile(int fd,const char *path,const char *mimeType){
 FILE *f=fopen(path,"rb");struct stat st;
 if(!f||fstat(fileno(f),&st)||!S_ISREG(st.st_mode)){if(f)fclose(f);return;}
 char buf[16384];
 int hl=snprintf(buf,sizeof(buf),"HTTP/1.1 200 OK\r\nContent-Length: %lld\r\nContent-Type: %s\r\nContent-Security-Policy: default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' blob:; frame-ancestors 'none'\r\nConnection: close\r\n\r\n",(long long)st.st_size,mimeType);
 char out[32768];
 if(push(fd,buf,hl)){size_t n;while((n=fread(out,1,sizeof(out),f))>0)if(!push(fd,out,n))break;}
 fclose(f);
}
// 返回 1 表示已发送（含 404），0 表示调用者继续（www 已有文件）
static int serveResource(int fd,const char *url){
 char rel[2048];
 if(strncmp(url,"/magica/resource/",17))return 0;
 if(snprintf(rel,sizeof(rel),"madomagi%s",url+7)>=(int)sizeof(rel))return 0;
 // 快路径：已解压的文件树（与安卓离线版一致，按普通文件读）
 for(int i=0;i<packCount;i++){
  if(!packs[i].ok)continue;
  char path[4096];
  if(snprintf(path,sizeof(path),"%s/%s",packs[i].tree,rel)>=(int)sizeof(path))continue;
  struct stat st;
  if(!stat(path,&st)&&S_ISREG(st.st_mode)){sendFile(fd,path,mime((char*)url));return 1;}
 }
 // 未命中：按序在包中查找并解压（只发生一次，之后走快路径）
 pthread_mutex_lock(&resLock);
 for(int i=0;i<packCount;i++){
  if(extractOne(i,rel)){
   pthread_mutex_unlock(&resLock);
   char path[4096];
   snprintf(path,sizeof(path),"%s/%s",packs[i].tree,rel);
   sendFile(fd,path,mime((char*)url));
   return 1;
  }
 }
 pthread_mutex_unlock(&resLock);
 return 0;
}
// Packs.h 的 remove op 调用：删除该包的已解压文件树与标记
int mgCleanResourceTree(const char *dir,const char *packFile){
 char tree[4096],marker[4096];
 if(snprintf(tree,sizeof(tree),"%s/extracted/%s",dir,packFile)>=(int)sizeof(tree))return 0;
 if(snprintf(marker,sizeof(marker),"%s/extracted/.%s.size",dir,packFile)>=(int)sizeof(marker))return 0;
 wipe(tree);unlink(marker);
 return 1;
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
  // 资源回退：www 缺文件时从已解压文件树/下载包读取
  if(serveResource(fd,url))return;
  const char *msg="HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
  push(fd,msg,strlen(msg));return;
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
