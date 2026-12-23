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
static char root[2048],host[64];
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
  const char *msg="HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
  push(fd,msg,strlen(msg));if(f)fclose(f);return;
 }
 int len=snprintf(buf,sizeof(buf),"HTTP/1.1 200 OK\r\nContent-Length: %lld\r\nContent-Type: %s\r\nContent-Security-Policy: default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' blob:; frame-ancestors 'none'\r\nConnection: close\r\n\r\n",(long long)st.st_size,mime(url));
 if(push(fd,buf,len))while((n=fread(out,1,sizeof(out),f))>0)if(!push(fd,out,n))break;
 fclose(f);
}
static void *worker(void *arg){
 for(;;){int fd=accept(listener,NULL,NULL);if(fd<0){usleep(10000);continue;}serve(fd);close(fd);}
 return NULL;
}
static int startHost(const char *path){
 if(!path||strlen(path)>=sizeof(root))return 0;
 strcpy(root,path);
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
int main(int argc,char **argv){printf("http://127.0.0.1:%d\n",startHost(argv[1]));fflush(stdout);pause();}
#endif
