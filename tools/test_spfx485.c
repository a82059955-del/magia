// Compile with -Ioriginal/cn-offline and -lcompression (Apple) or -llz4 (Linux).
// Run from a temporary directory with a path to an extracted gacha_v2 folder.
#include <assert.h>
#include <stdio.h>
#include "MagiaSPFX251.h"
#include "MagiaAlias261.h"

static MG251Span load485(int dir,const char *path){
    int fd=openat(dir,path,O_RDONLY|O_NOFOLLOW);
    assert(fd>=0);
    off_t n=lseek(fd,0,SEEK_END);
    assert(n>0&&lseek(fd,0,SEEK_SET)==0);
    uint8_t *p=malloc(n);
    assert(p&&read(fd,p,n)==n);
    close(fd);
    return (MG251Span){p,(size_t)n};
}
static void save485(int d,const char *file,MG251Span raw){
    int fd=openat(d,file,O_WRONLY|O_CREAT|O_EXCL,0600);
    assert(fd>=0&&write(fd,raw.p,raw.n)==(ssize_t)raw.n);
    close(fd);
}
int main(int argc,char **argv){
    assert(argc==2);
    int input=open(argv[1],O_DIRECTORY|O_RDONLY);
    assert(input>=0&&!mkdir("current",0700)&&!mkdir("legacy",0700));
    int src=open("current",O_DIRECTORY|O_RDONLY),dir=open("legacy",O_DIRECTORY|O_RDONLY);
    for(int i=0;i<=10;i++){
        if(i==8||i==9)continue;
        char file[64],pair[64];
        snprintf(file,sizeof file,"Gacha_ef%02d.vfxb",i);
        snprintf(pair,sizeof pair,"Gacha_ef%02d.mobile.vfxt",i);
        MG251Span raw=load485(input,file),side=load485(input,pair);
        uint8_t *out=NULL,*again=NULL;size_t n=0,m=0;
        assert(mg251assemble(raw,side,&out,&n)==2);
        assert(mg251assemble((MG251Span){out,n},side,&again,&m)==1&&mg26container((MG251Span){out,n}));
        save485(src,file,raw);
        struct stat initial;
        assert(!fstatat(src,file,&initial,0));
        MG261Change c;
        for(int mode=0;mode<4;mode++){
            int from=mode==3?-1:src;
            if(mode==1)assert(!linkat(src,file,dir,file,0));
            if(mode>=2){
                save485(dir,file,raw);
                assert(!mg261alias(dir,from,file,out,n,&c));
                assert(!mg485install(dir,from,file,out,n,&c,side.p,side.n));
            }
            assert(mg485install(dir,from,file,out,n,&c,raw.p,raw.n));
            MG251Span converted=load485(dir,file);
            assert(converted.n==n&&!memcmp(out,converted.p,n));
            free((void *)converted.p);
            assert(mg261restore(dir,from,&c));
            assert(mg261same(src,file,&initial)&&mg485matches(src,file,&initial,raw.p,raw.n));
            if(mode){
                assert(mg485matches(dir,file,&c.original,raw.p,raw.n));
                assert(mg485install(dir,from,file,out,n,&c,raw.p,raw.n));
                assert(mg485commit(dir,&c));
                assert(!unlinkat(dir,file,0));
            }else assert(faccessat(dir,file,F_OK,0)<0);
        }
        assert(!symlinkat("missing",dir,file));
        assert(!mg485install(dir,src,file,out,n,&c,raw.p,raw.n));
        assert(!unlinkat(dir,file,0));
        printf("%s %zu bytes passed\n",file,n);
        free((void *)raw.p);free((void *)side.p);free(out);
    }
    close(dir);close(src);close(input);
    assert(!rmdir("legacy"));
}
