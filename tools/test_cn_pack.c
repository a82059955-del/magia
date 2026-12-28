#include "../original/cn-offline/MagiaResources.h"
#include <assert.h>
#include <stdlib.h>
#include <stdio.h>
#include <limits.h>

int main(void) {
    char root[]="/tmp/mgpack-XXXXXX";
    assert(mkdtemp(root));
    int base=open(root,O_DIRECTORY|O_RDONLY);
    assert(base>=0);
    const MGPack *p=mgPack("4");
    assert(p && !strcmp(p->file,"cn_base_04.zip") && !mgPack("../4"));
    assert(mgRange(p->size,0,1048576) && mgRange(p->size,p->size-1,1));
    assert(!mgRange(p->size,-1,1) && !mgRange(p->size,1,0));
    assert(!mgRange(p->size,0,1048577) && !mgRange(p->size,LLONG_MAX,1));
    assert(!mgRange(p->size,p->size-1,2));
    int fd=openat(base,"sample",O_CREAT|O_RDWR,0600);
    off_t length;
    assert(fd>=0 && write(fd,"PK\003\004test",8)==8);
    assert(!mgCheckFile(fd,p,&length));
    MGPack fixture={"fixture","sample",8};
    assert(mgCheckFile(fd,&fixture,&length) && length==8);
    assert(!mgCheckFile(fd,NULL,&length));
    assert(pwrite(fd,"\211PNG\r\n\032\n",8,0)==8);
    assert(!mgCheckFile(fd,&fixture,&length) && mgCheckFile(fd,NULL,&length));
    close(fd);
    fd=mgOpen(root,"sample",0);
    assert(fd>=0);
    close(fd);
    assert(!symlinkat("sample",base,"link"));
    assert(mgOpen(root,"link",0)<0 && mgOpen(root,"../sample",0)<0);
    assert(!symlinkat(".",base,"dir") && mgOpen(root,"dir/sample",0)<0);
    assert(!mgResourceAllowed("resource/scenario/../auto.json"));
    assert(!mgResourceAllowed("resource/image_native/unsafe.js"));
    assert(!mgResourceAllowed("resource/image_native/%2e%2e/test.png"));
    assert(!mgResourceAllowed("resource/scenario/madomagi.db"));
    assert(mgResourceAllowed("resource/sound_native/voice.acb"));
    assert(mgResourceAllowed("resource/image_web/item/set/pack.png"));
    assert(!mgResourceAllowed("resource/image_web/test.js"));
    assert(!mgResourceAllowed("resource/image_web/test.json"));
    assert(!mgResourceAllowed("resource/image_web/../test.png"));
    assert(!mkdirat(base,"resource",0700));
    assert(!mkdirat(base,"resource/image_native",0700));
    assert(!renameat(base,"sample",base,"resource/image_native/test.png"));
    fd=mgResourceAt(root,"resource/image_native/test.png");
    assert(fd>=0); close(fd);
    assert(!renameat(base,"resource/image_native/test.png",base,"sample"));
    assert(!unlinkat(base,"resource/image_native",AT_REMOVEDIR));
    assert(!unlinkat(base,"resource",AT_REMOVEDIR));
    unlinkat(base,"link",0); unlinkat(base,"dir",0); unlinkat(base,"sample",0);
    assert(mgWebImage27("resource/image_native/bg/story/bg_adv_21251.jpg"));
    assert(!mgWebImage27("resource/image_native/mini/anime/file.png"));
    assert(!mgWebImage27("resource/image_web/../../test.png"));
    assert(!mgWebImage27("resource/image_web/user.js"));
    assert(!mkdirat(base,"madomagi",0700));
    for(unsigned i=0;i<3;i++){
        char path[128];snprintf(path,sizeof path,"%sresource",mgWebPrefixes27[i]);
        if(i!=1)assert(!mkdirat(base,i==0?"madomagi/magica":"magica",0700));
        assert(!mkdirat(base,path,0700));
        int dir=openat(base,path,O_DIRECTORY|O_RDONLY);assert(dir>=0);
        assert(!mkdirat(dir,"image_web",0700));
        const char *key="resource/image_web/test.png";
        fd=openat(dir,"image_web/test.png",O_CREAT|O_WRONLY,0600);assert(fd>=0);
        assert(write(fd,"bad file",8)==8);
        assert(mgWebOpen27(root,i,key)<0);
        assert(pwrite(fd,"\211PNG\r\n\032\n",8,0)==8);close(fd);
        fd=mgWebOpen27(root,i,key);assert(fd>=0);close(fd);
        assert(!unlinkat(dir,"image_web/test.png",0));
        assert(!symlinkat(".",dir,"image_web/link"));
        assert(mgWebOpen27(root,i,"resource/image_web/link/test.png")<0);
        assert(!unlinkat(dir,"image_web/link",0));
        assert(!unlinkat(dir,"image_web",AT_REMOVEDIR));close(dir);
        assert(!unlinkat(base,path,AT_REMOVEDIR));
        if(i!=1)assert(!unlinkat(base,i==0?"madomagi/magica":"magica",AT_REMOVEDIR));
    }
    assert(!unlinkat(base,"madomagi",AT_REMOVEDIR));
    close(base);
    assert(!rmdir(root));
    puts("Pack identity, range, file type and path guards passed");
}
