#include "../original/cn-offline/MagiaVoice23.h"
#include <assert.h>
int main(void){
    char path[]="/tmp/cn23-XXXXXX",out[256];
    assert(mkdtemp(path));
    int d=open(path,O_DIRECTORY|O_RDONLY),f=mg22dir(d,"fullvoice"),s=mg22dir(f,"section_000001");
    const char *file="vo_full_000001-1-1_hca.hca";
    unsigned char h[24]={'H','C','A',0,0,0,0,0,'f','m','t',0,1,0,125,0,0,0,0,125};
    int fd=openat(s,file,O_CREAT|O_WRONLY|O_EXCL,0600);
    assert(fd>=0&&write(fd,h,sizeof h)==sizeof h);close(fd);
    assert(!mg23voice(d,"section_../bad",file,out));
    assert(mg23voice(d,"section_000001",file,out));
    assert(!strcmp(out,"vo_mg23_000001_vo_full_000001-1-1"));
    assert(mg23voice(d,"section_000001",file,out));
    int v=mg221child(d,"voice");
    const char *dest="vo_mg23_000001_vo_full_000001-1-1_hca.hca";
    assert(!unlinkat(v,dest,0)&&!symlinkat("elsewhere",v,dest));
    assert(!mg23voice(d,"section_000001",file,out));
    assert(!unlinkat(v,dest,0)&&!unlinkat(s,file,0));
    close(v);close(s);close(f);close(d);
    puts("V23 voice alias, collision and symlink tests passed");
}
