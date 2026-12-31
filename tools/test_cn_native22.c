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
static void effectFixture(int dir,const char *name){
    static const char bytes[]="diuG\4\0\0\0XFPSkcaP\14\0\0\0CxeT\4\0\0\0\0\0\0\0";
    int fd=openat(dir,name,O_CREAT|O_WRONLY|O_EXCL,0600);
    assert(fd>=0&&write(fd,bytes,sizeof bytes-1)==(ssize_t)sizeof bytes-1);
    assert(!close(fd));
}
static void testEffectSiblings(int dst,int bundle){
    const char *names[]={
        "ef_appearance_item0.vfxb","ef_dead_item0.vfxb","ef_dead_item1.vfxb",
        "ef_dead_item2.vfxb","ef_shadow_item0.vfxb","ef_shadow_item1.vfxb",
        "mini_121700_m_r_ef00.vfxb"
    };
    struct stat original,copy,after;
    for(size_t i=0;i<sizeof names/sizeof *names;i++){
        const char *name=names[i];
        effectFixture(bundle,name);
        assert(mg621effectSibling(-1,bundle,name));
        assert(mg621effectSibling(dst,bundle,name));
        assert(!fstatat(bundle,name,&original,AT_SYMLINK_NOFOLLOW));
        assert(!fstatat(dst,name,&copy,AT_SYMLINK_NOFOLLOW));
        assert(S_ISREG(copy.st_mode)&&copy.st_ino!=original.st_ino&&copy.st_size==original.st_size);
        assert(mg621effectSibling(dst,-1,name));
        assert(mg621effectSibling(dst,bundle,name));
        assert(!fstatat(dst,name,&after,AT_SYMLINK_NOFOLLOW)&&after.st_ino==copy.st_ino);
    }
    // A local config can depend on a custom effect, but cannot copy an
    // arbitrary bundle file. Never replace an independent local file.
    const char *custom="ef_dead_item3.vfxb";
    effectFixture(bundle,custom);
    assert(!mg621effectSibling(dst,bundle,custom)&&!mg221has(dst,custom));
    effectFixture(dst,custom);
    assert(mg621effectSibling(dst,-1,custom));
    assert(!unlinkat(dst,names[0],0));
    effectFixture(dst,names[0]);
    assert(!fstatat(dst,names[0],&copy,AT_SYMLINK_NOFOLLOW));
    assert(mg621effectSibling(dst,bundle,names[0]));
    assert(!fstatat(dst,names[0],&after,AT_SYMLINK_NOFOLLOW)&&after.st_ino==copy.st_ino);
    assert(!unlinkat(dst,names[1],0)&&!symlinkat(names[0],dst,names[1]));
    assert(!mg621effectSibling(dst,bundle,names[1]));
    assert(!fstatat(dst,names[1],&after,AT_SYMLINK_NOFOLLOW)&&S_ISLNK(after.st_mode));
    assert(!unlinkat(dst,names[2],0)&&!unlinkat(bundle,names[2],0));
    assert(!symlinkat(names[0],bundle,names[2]));
    assert(!mg621effectSibling(dst,bundle,names[2])&&!mg221has(dst,names[2]));
    assert(!unlinkat(dst,names[3],0)&&!unlinkat(bundle,names[3],0));
    fixture(bundle,names[3]); // Invalid VFXB header.
    assert(!mg621effectSibling(dst,bundle,names[3])&&!mg221has(dst,names[3]));
    assert(!mg621effectSibling(dst,bundle,"../anime/ef_appearance_item0.vfxb"));
    assert(!mg621effectSibling(dst,bundle,"mini_100100_r0.png"));
    assert(!mg621effectSibling(dst,bundle,NULL));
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
    testEffectSiblings(dst,src);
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
