// Compile as C11 with -Ioriginal/cn-offline and -lcompression on macOS.
// Pass pairs of original .vfxb and .mobile.vfxt paths. Work in a fresh directory.
#include <assert.h>
#include <stdio.h>
#include <unistd.h>
#include "MagiaSPFX251.h"
#include "MagiaEffectCache494.h"

static MG251Span input(const char *path){
    FILE *f=fopen(path,"rb");assert(f);
    assert(!fseek(f,0,SEEK_END));long n=ftell(f);assert(n>0);
    rewind(f);unsigned char *p=malloc(n);
    assert(p&&fread(p,1,n,f)==(size_t)n);fclose(f);
    return (MG251Span){p,n};
}
int main(int argc,char **argv){
    assert(argc>2 && argc%2==1);
    MG494Cache cache={0};
    int dir=open(".",O_RDONLY|O_DIRECTORY);
    assert(dir>=0);
    for(int i=1;i<argc;i+=2){
        MG251Span file=input(argv[i]),side=input(argv[i+1]);
        uint8_t *out=NULL,*again=NULL;size_t n=0,other=0;int embedded=-1;
        int status=mg494assemble(file,side,&out,&n,&embedded);
        if(status==1){
            assert(embedded && !out && !n);
            out=(uint8_t *)file.p;n=file.n;
        }else assert(status==2 && !embedded);
        MG251Span assembled={out,n};
        assert(mg494assemble(assembled,(MG251Span){0},&again,&other,&embedded)==1);
        assert(embedded && !again && !other && mg26container(assembled));
        assert(!mg494assemble((MG251Span){out,n-1},side,&again,&other,&embedded) && !embedded);
        const char *name="test.vfxb";
        int fd=openat(dir,name,O_WRONLY|O_CREAT|O_EXCL,0600);
        assert(fd>=0 && write(fd,out,n)==(ssize_t)n);
        MG494Stamp before,now;
        assert(mg494current(dir,-1,name,&before) && !mg494known(&cache,before));
        mg494remember(&cache,before,before);
        assert(mg494current(dir,-1,name,&now) && mg494known(&cache,now));
        assert(!ftruncate(fd,n-1) && !close(fd));
        assert(mg494current(dir,-1,name,&now) && !mg494known(&cache,now));
        mg494remember(&cache,before,now);assert(!mg494known(&cache,now));
        assert(!unlinkat(dir,name,0) && !mg494current(dir,-1,name,&now));
        assert(!symlinkat("missing",dir,name) && !mg494current(dir,-1,name,&now));
        assert(!unlinkat(dir,name,0));
        printf("%s %zu bytes verified\n",argv[i],n);
        free((void *)file.p);free((void *)side.p);if(status==2)free(out);
    }
    close(dir);
}
