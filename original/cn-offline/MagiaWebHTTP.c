// Read-only loopback origin for WebKit. One bounded request per connection.
#include "MagiaWebHTTP.h"
#include <arpa/inet.h>
#include <errno.h>
#include <fcntl.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <unistd.h>

int magiaWebListen(void) {
    int fd=socket(AF_INET,SOCK_STREAM,0);
    if (fd<0) return -1;
    int yes=1;
    setsockopt(fd,SOL_SOCKET,SO_REUSEADDR,&yes,sizeof yes);
    struct sockaddr_in a={0};
#ifdef __APPLE__
    a.sin_len=sizeof a;
#endif
    a.sin_family=AF_INET;
    a.sin_port=htons(8982);
    a.sin_addr.s_addr=htonl(INADDR_LOOPBACK);
    if (bind(fd,(struct sockaddr *)&a,sizeof a)<0 || listen(fd,32)<0) {
        close(fd);
        return -1;
    }
    return fd;
}

static int sendAll(int fd,const char *p,size_t n) {
    while (n) {
        ssize_t sent=send(fd,p,n,
#ifdef MSG_NOSIGNAL
            MSG_NOSIGNAL
#else
            0
#endif
        );
        if (sent<0 && errno==EINTR) continue;
        if (sent<=0) return 0;
        p+=sent;
        n-=(size_t)sent;
    }
    return 1;
}

static int reject(int fd,int code) {
    char buf[160];
    int n=snprintf(buf,sizeof buf,"HTTP/1.1 %d Error\r\nContent-Length: 0\r\nConnection: close\r\nCache-Control: no-store\r\n\r\n",code);
    sendAll(fd,buf,(size_t)n);
    return code;
}

static const char *mime(const char *path) {
    const char *dot=strrchr(path,'.');
    static const char *const types[][2]={
        {".html","text/html; charset=utf-8"},{".js","application/javascript"},
        {".css","text/css"},{".json","application/json"},{".wasm","application/wasm"},
        {".png","image/png"},{".jpg","image/jpeg"},{".jpeg","image/jpeg"},
        {".svg","image/svg+xml"},{".webp","image/webp"},{".gif","image/gif"},
        {".mp3","audio/mpeg"},{".m4a","audio/mp4"},{".mp4","video/mp4"},
        {".woff","font/woff"},{".woff2","font/woff2"},{".ttf","font/ttf"}
    };
    for (size_t i=0;dot && i<sizeof types/sizeof *types;i++)
        if (!strcasecmp(dot,types[i][0])) return types[i][1];
    return "application/octet-stream";
}

// Decode exactly once. Never follow a symlink, including in parent directories.
static int openAsset(int root,char *path) {
    char *out=path;
    for (char *p=path;*p;p++) {
        unsigned char c=(unsigned char)*p;
        if (c=='%') {
            if (!p[1] || !p[2] || strspn(p+1,"0123456789abcdefABCDEF")<2) return -1;
            char hex[]={p[1],p[2],0};
            c=(unsigned char)strtoul(hex,NULL,16);
            if (c=='/') return -1;
            p+=2;
        }
        if (c<32 || c==127 || c=='\\') return -1;
        *out++=(char)c;
    }
    *out=0;
    int dir=dup(root);
    while (dir>=0) {
        char *slash=strchr(path,'/');
        if (slash) *slash=0;
        int next=-1;
        if (*path && path[0]!='.')
            next=openat(dir,path,O_RDONLY|O_NOFOLLOW|O_NONBLOCK|(slash ? O_DIRECTORY : 0));
        close(dir);
        if (!slash) return next;
        path=slash+1;
        dir=next;
    }
    return -1;
}

int magiaWebServe(int fd,int root,const char *ticket,const char **kind) {
    return magiaWebServeWithAssets(fd,root,ticket,kind,NULL);
}

int magiaWebServeWithAssets(int fd,int root,const char *ticket,const char **kind,MGAssetOpen resolve) {
    return magiaWebServeTracked(fd,root,ticket,kind,resolve,NULL);
}
int magiaWebServeTracked(int fd,int root,const char *ticket,const char **kind,MGAssetOpen resolve,MGImageMiss miss) {
    *kind="other";
    struct timeval timeout={8,0};
    setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof timeout);
    setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,sizeof timeout);
#ifdef SO_NOSIGPIPE
    int yes=1;
    setsockopt(fd,SOL_SOCKET,SO_NOSIGPIPE,&yes,sizeof yes);
#endif
    char request[16384]={0};
    size_t used=0;
    char *end=NULL;
    while (!(end=strstr(request,"\r\n\r\n"))) {
        if (used==sizeof request-1) return reject(fd,431);
        ssize_t n=recv(fd,request+used,sizeof request-1-used,0);
        if (n<0 && errno==EINTR) continue;
        if (n<=0 || memchr(request+used,0,(size_t)n)) return reject(fd,400);
        used+=(size_t)n;
    }
    *end=0;
    char *save=NULL,*line=strtok_r(request,"\r\n",&save);
    if (!line) return reject(fd,400);
    int head=!strncmp(line,"HEAD ",5);
    if (!head && strncmp(line,"GET ",4)) return reject(fd,405);
    char *path=line+(head?5:4), *version=strchr(path,' ');
    if (!version || (strcmp(version," HTTP/1.1") && strcmp(version," HTTP/1.0"))) return reject(fd,400);
    *version=0;
    path[strcspn(path,"?")]=0;
    if (strncmp(path,"/magica/",8)) return reject(fd,404);
    int indexPage=!strcmp(path,"/magica/index.html");
    if (indexPage) *kind="index";
    else if (!strcmp(path,"/magica/master.bin")) *kind="master";
    else if (!strcmp(path,"/magica/engine.js")) *kind="engine";
    else if (!strcmp(path,"/magica/entry.js")) *kind="entry";
    else if (!strcmp(path,"/magica/js/system/replacement.js")) *kind="replacement";
    else if (!strcmp(path,"/magica/js/libs/jquery-3.7.1.min.js")) *kind="jquery";
    else if (!strcmp(path,"/magica/js/libs/require.js")) *kind="require";
    else if (!strcmp(path,"/magica/js/_common/baseConfig.js")) *kind="base_config";
    else if (!strcmp(path,"/magica/js/_common/base.js")) *kind="base";
    else if (!strcmp(path,"/magica/js/user/MyPage.js")) *kind="my_page";
    else if (!strcmp(path,"/magica/js/_common/router.js")) *kind="router";
    int host=0,entry=0,cookie=0;
    char expected[96];
    snprintf(expected,sizeof expected,"mg14=%s",ticket);
    while ((line=strtok_r(NULL,"\r\n",&save))) {
        char *value=strchr(line,':');
        if (!value) return reject(fd,400);
        *value++=0;
        value+=strspn(value," \t");
        if (!strcasecmp(line,"Host")) {
            if (host || strcmp(value,MAGIA_WEB_HOST)) return reject(fd,403);
            host=1;
        } else if (!strcasecmp(line,"X-Magia-Entry") && indexPage && !strcmp(value,ticket)) entry=1;
        else if (!strcasecmp(line,"Cookie")) {
            char *ctx=NULL;
            for (char *c=strtok_r(value,";",&ctx);c;c=strtok_r(NULL,";",&ctx))
                if (!strcmp(c+strspn(c," \t"),expected)) cookie=1;
        }
    }
    if (!host || (!cookie && !entry)) return reject(fd,403);
    const char *type=mime(path);
    int file=-1;
    if (!strncmp(path,"/magica/resource/",17)) {
        if (resolve) file=resolve(path+8);
        if (file>=0) *kind="imported";
        else if (!strncmp(path+8,"resource/image_native/bg/",25)) *kind="background";
        else *kind="resource";
    } else if (!strncmp(path,"/magica/api/",12)) *kind="api_unrouted";
    else if (!strncmp(path,"/magica/template/",17)) *kind="template";
    else if (!strncmp(path,"/magica/json/",13)) *kind="json";
    // openAsset tokenizes its argument in place. Preserve the query-free relative path.
    char art[301]={0};
    if (file<0 && miss && (!strcmp(*kind,"resource") || !strcmp(*kind,"background"))) {
        const char *rel=path+8,*dot=strrchr(rel,'.');
        if (dot && (!strcasecmp(dot,".png") || !strcasecmp(dot,".jpg") || !strcasecmp(dot,".jpeg")) &&
            (!strncmp(rel,"resource/image_web/",19) || !strncmp(rel,"resource/image_native/",22) ||
             !strncmp(rel,"resource/scenario/img/",22)) && strlen(rel)<sizeof art && !strstr(rel,"..") &&
            strspn(rel,"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_./-")==strlen(rel))
            strcpy(art,rel);
    }
    if (file<0) file=openAsset(root,path+1);
    if (file<0 && *art) miss(art);
    if (file<0) return reject(fd,404);
    struct stat st;
    if (fstat(file,&st) || !S_ISREG(st.st_mode)) {
        close(file);
        return reject(fd,404);
    }
    char set[192]={0},headers[512];
    if (entry) snprintf(set,sizeof set,"Set-Cookie: %s; Path=/magica/; HttpOnly; SameSite=Strict\r\n",expected);
    int len=snprintf(headers,sizeof headers,
        "HTTP/1.1 200 OK\r\nContent-Type: %s\r\nContent-Length: %lld\r\n"
        "Connection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nCross-Origin-Resource-Policy: same-origin\r\n%s\r\n",
        type,(long long)st.st_size,set);
    int ok=len>0 && (size_t)len<sizeof headers && sendAll(fd,headers,(size_t)len);
    char data[32768];
    off_t remaining=head ? 0 : st.st_size;
    while (ok && remaining>0) {
        ssize_t n=read(file,data,sizeof data);
        if (n<0 && errno==EINTR) continue;
        ok=n>0 && sendAll(fd,data,(size_t)n);
        if (ok) remaining-=n;
    }
    close(file);
    return ok ? 200 : 499;
}
