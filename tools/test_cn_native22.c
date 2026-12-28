#include "../original/cn-offline/MagiaNative22.h"
#include <assert.h>
static void fixture(int d,const char *name) {
    int fd=openat(d,name,O_CREAT|O_WRONLY|O_EXCL,0600);
    assert(fd>=0&&write(fd,"{}",2)==2);close(fd);
}
int main(void){
    unsigned char h[24]={'H','C','A',0,0,0,0,0,'f','m','t',0,1,0,125,0,0,0,0,125};
    assert(mg22duration(h)==4000);
    h[0]|=128;assert(mg22duration(h)==4000);
    h[14]=0;assert(!mg22duration(h));
    char path[]="/tmp/native22-XXXXXX";assert(mkdtemp(path));
    int dir=open(path,O_DIRECTORY|O_RDONLY),src=mg22dir(dir,"anime_v2");
    assert(src>=0);
    fixture(src,"mini_100100_r0.png");fixture(src,"mini_100100_r0.plist");
    fixture(src,"mini_100200_r0.png");
    assert(!symlinkat("mini_100100_r0.png",src,"mini_100100_bad.png"));
    const char *archive="mini_100100_r.ExportJson.gz";
    gzFile gz=gzdopen(openat(src,archive,O_CREAT|O_WRONLY,0600),"wb");
    assert(gz&&gzwrite(gz,"{}",2)==2&&gzclose(gz)==Z_OK);
    assert(!mg22prepare(dir,"../bad"));assert(mg22prepare(dir,"100100"));
    int dst=mg22dir(dir,"anime");
    assert(mg22file(dst,"mini_100100_r.ExportJson"));
    assert(!mg22file(dst,"mini_100200_r0.png"));
    assert(faccessat(dst,"mini_100100_bad.png",F_OK,0)<0);
    assert(mg22prepare(dir,"100100"));assert(!mg22prepare(dir,NULL));
    close(src);close(dst);close(dir);
    printf("Native compatibility and voice timing passed (%s)\n",path);
}
