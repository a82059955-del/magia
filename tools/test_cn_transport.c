// cc -Wall -Wextra -Werror -pthread tools/test_cn_transport.c -o /tmp/test_cn_transport
#include "../original/cn-offline/MagiaTransport.h"
#include <assert.h>
#include <pthread.h>
#include <string.h>
#include <stdio.h>
#include <signal.h>

static unsigned char payload[1024*1024];
static void *reader(void *arg) {
    int fd=*(int *)arg;
    unsigned char chunk[997];
    size_t offset=0;
    usleep(10000);
    while (offset<sizeof(payload)) {
        ssize_t n=recv(fd,chunk,sizeof(chunk),0);
        assert(n>0 && (size_t)n<=sizeof(payload)-offset);
        assert(!memcmp(chunk,payload+offset,(size_t)n));
        offset+=(size_t)n;
    }
    return NULL;
}

int main(void) {
    signal(SIGPIPE,SIG_IGN);
    int pair[2],limit=4096;
    assert(socketpair(AF_UNIX,SOCK_STREAM,0,pair)==0);
    assert(setsockopt(pair[0],SOL_SOCKET,SO_SNDBUF,&limit,sizeof(limit))==0);
    MagiaSocket io={pair[0],magiaIOTime()+5000,0};
    for (size_t i=0;i<sizeof(payload);i++) payload[i]=i%251;
    pthread_t worker;
    assert(pthread_create(&worker,NULL,reader,&pair[1])==0);
    size_t len=sizeof(payload);
    assert(magiaExact(&io,NULL,payload,&len)==1 && len==sizeof(payload));
    assert(pthread_join(worker,NULL)==0);
    char buf[8]={0};
    io.deadline=magiaIOTime()+25;
    assert(send(pair[1],"abc",3,0)==3);
    assert(magiaTransfer(&io,buf,NULL,1,MSG_PEEK)==1 && buf[0]=='a');
    len=5;
    assert(magiaExact(&io,buf,NULL,&len)==-1 && len==3 && io.error==ETIMEDOUT);
    assert(!memcmp(buf,"abc",3));
    io.deadline=magiaIOTime()+1000;
    io.error=0;
    assert(send(pair[1],"xy",2,0)==2);
    close(pair[1]);
    len=5;
    assert(magiaExact(&io,buf,NULL,&len)==0 && len==2 && !memcmp(buf,"xy",2));
    len=1;
    assert(magiaExact(&io,NULL,"x",&len)<0 && len==0);
    close(pair[0]);
    puts("Transport checks passed");
}
