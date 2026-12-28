#include "../original/cn-offline/MagiaNative22.h"
#include <assert.h>
static void fixture(int d,const char *name) {
    int fd=openat(d,name,O_CREAT|O_WRONLY|O_EXCL,0600);
    assert(fd>=0);
    if(strstr(name,".png"))assert(write(fd,"\211PNG\r\n\032\n\0\0\0\rIHDR\0\0\0\1\0\0\0\1",24)==24);
    else assert(write(fd,"bplist00",8)==8);
    close(fd);
}
#include "../original/cn-offline/MagiaAlias261.h"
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
    assert(!mg22prepare(dir,"../bad",-1));assert(mg22prepare(dir,"100100",-1));
    gz=gzdopen(openat(src,"scene.ExportJson.gz",O_CREAT|O_WRONLY,0600),"wb");
    assert(gz&&gzwrite(gz,"\xef\xbb\xbf \n{}",7)==7&&gzclose(gz)==Z_OK);
    assert(mg22json(src,"scene.ExportJson"));
    int scene=openat(src,"scene.ExportJson",O_RDONLY);
    char body[2];assert(scene>=0&&read(scene,body,2)==2&&!memcmp(body,"{}",2));close(scene);
    int dst=mg22dir(dir,"anime");
    assert(mg22file(dst,"mini_100100_r.ExportJson"));
    assert(!mg22file(dst,"mini_100200_r0.png"));
    assert(faccessat(dst,"mini_100100_bad.png",F_OK,0)<0);
    assert(mg22prepare(dir,"100100",-1));assert(!mg22prepare(dir,NULL,-1));
    fixture(src,"mini_100600_r0.png");
    assert(mg27sibling(dst,src,"mini_100600_r0.png"));
    assert(mg27sibling(dst,src,"mini_100600_r0.png"));
    struct stat a,b;
    assert(!fstatat(src,"mini_100600_r0.png",&a,0)&&!fstatat(dst,"mini_100600_r0.png",&b,0));
    assert(a.st_size==b.st_size&&a.st_ino!=b.st_ino);
    assert(!mg27sibling(dst,src,"mini_100100_bad.png"));
    assert(!mg27sibling(dst,src,"../mini_100600_r0.png"));
    MG261Change change;
    const char *name="mini_100100_r_ef00.vfxb";
    fixture(src,name);
    assert(linkat(src,name,dst,name,0)==0);
    assert(mg261alias(dst,src,name,"converted",9,&change));
    assert(mg261same(src,name,&change.original)&&mg261same(dst,name,&change.installed));
    assert(mg261restore(dst,src,&change)&&mg261same(dst,name,&change.original));
    assert(!unlinkat(dst,name,0));
    assert(mg261alias(dst,src,name,"converted",9,&change)&&mg261restore(dst,src,&change));
    assert(!mg22file(dst,name));fixture(dst,name);assert(!mg261alias(dst,src,name,"x",1,&change));
    close(src);close(dst);close(dir);
    printf("Native compatibility and voice timing passed (%s)\n",path);
}
