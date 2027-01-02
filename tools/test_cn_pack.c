#include "../original/cn-offline/MagiaResources.h"
#include <assert.h>
#include <stdlib.h>
#include <stdio.h>
#include <limits.h>

static void frontend64(const char *root,int base){
    const char *key="resource/image_web/event/arenaMission/1006/btn_stage.png";
    const char *dirs[]={".cn_offline_pack17","frontend","resource","image_web","event","arenaMission","1006"};
    assert(!mkdirat(base,"cn_offline_update",0700));
    for(unsigned slot=MG_WEB_NORMAL64;slot<MG_WEB_COUNT64;slot++){
        const char *prefix=mgFrontendParents64[slot-MG_WEB_NORMAL64];
        assert(!mkdirat(base,prefix,0700));
        int path[8]={mgOpen(root,prefix,1)};
        assert(path[0]>=0);
        for(unsigned j=0;j<7;j++){
            assert(!mkdirat(path[j],dirs[j],0700));
            path[j+1]=mg221child(path[j],dirs[j]);assert(path[j+1]>=0);
        }
        // The scanner starts at the very same image_web as the cold reader.
        int dir=mgWebPath64(root,slot,"resource/image_web",1);
        struct stat a,b;
        assert(dir>=0&&!fstat(dir,&a)&&!fstat(path[4],&b)&&a.st_ino==b.st_ino);
        close(dir);
        assert(!mkdirat(path[3],"image_native",0700));
        assert(!mkdirat(path[3],"image_native/bg",0700));
        assert(mgWebPath64(root,slot,"resource/image_native/bg",1)<0);
        assert(mgWebPath64(root,slot,"resource/image_web/event",1)<0);
        int fd=openat(path[7],"btn_stage.png",O_CREAT|O_RDWR,0600);
        assert(fd>=0&&write(fd,"bad file",8)==8);
        assert(mgWebOpen27(root,slot,key)<0);
        assert(pwrite(fd,"\211PNG\r\n\032\n",8,0)==8);close(fd);
        fd=mgWebOpen27(root,slot,key);assert(fd>=0);close(fd);
        assert(mgWebOpen27(root,MG_WEB_COUNT64,key)<0);
        assert(!linkat(path[7],"btn_stage.png",path[3],"image_native/bg/bg.png",0));
        assert(mgWebOpen27(root,slot,"resource/image_native/bg/bg.png")<0);
        assert(!unlinkat(path[3],"image_native/bg/bg.png",0));
        assert(!unlinkat(path[3],"image_native/bg",AT_REMOVEDIR));
        assert(!unlinkat(path[3],"image_native",AT_REMOVEDIR));
        assert(!linkat(path[7],"btn_stage.png",path[4],"index.js",0));
        assert(mgWebOpen27(root,slot,"resource/image_web/index.js")<0);
        assert(!unlinkat(path[4],"index.js",0));
        fd=openat(path[4],"icon.jpg",O_CREAT|O_WRONLY,0600);
        assert(fd>=0&&write(fd,"\377\330\377image",8)==8);close(fd);
        assert(!linkat(path[4],"icon.jpg",path[4],"photo.JPEG",0));
        fd=mgWebOpen27(root,slot,"resource/image_web/icon.jpg");assert(fd>=0);close(fd);
        fd=mgWebOpen27(root,slot,"resource/image_web/photo.JPEG");assert(fd>=0);close(fd);
        assert(!symlinkat("icon.jpg",path[4],"link.png"));
        assert(mgWebOpen27(root,slot,"resource/image_web/link.png")<0);
        assert(mgWebOpen27(root,slot,"resource/image_web/event/../icon.jpg")<0);
        assert(mgWebOpen27(root,slot,"resource/image_web/.hidden/icon.jpg")<0);
        assert(!unlinkat(path[4],"link.png",0));
        assert(!unlinkat(path[4],"photo.JPEG",0));
        assert(!unlinkat(path[4],"icon.jpg",0));
        char hidden[160];
        snprintf(hidden,sizeof hidden,"%s/.cn_offline_pack17/frontend/%s",prefix,key);
        assert(mgOpen(root,hidden,0)<0);
        // A symlink to the original valid directory must fail at every level.
        for(unsigned j=0;j<7;j++){
            assert(!renameat(path[j],dirs[j],path[j],"saved"));
            assert(!symlinkat("saved",path[j],dirs[j]));
            assert(mgWebOpen27(root,slot,key)<0);
            if(j<4)assert(mgWebPath64(root,slot,"resource/image_web",1)<0);
            assert(!unlinkat(path[j],dirs[j],0));
            assert(!renameat(path[j],"saved",path[j],dirs[j]));
        }
        assert(!unlinkat(path[7],"btn_stage.png",0));
        for(unsigned j=7;j;j--){
            close(path[j]);
            assert(!unlinkat(path[j-1],dirs[j-1],AT_REMOVEDIR));
        }
        close(path[0]);assert(!unlinkat(base,prefix,AT_REMOVEDIR));
    }
    assert(!unlinkat(base,"cn_offline_update",AT_REMOVEDIR));
    for(size_t cached=0;cached<=MG_WEB_COUNT64*2;cached++){
        int seen[MG_WEB_COUNT64*2]={0};
        for(size_t i=0;i<MG_WEB_COUNT64*2;i++){
            size_t slot=mgWebLookup64(i,2,cached);
            assert(slot<MG_WEB_COUNT64*2&&!seen[slot]++);
            assert((slot<MG_WEB_NORMAL64*2)==(i<MG_WEB_NORMAL64*2));
            if(cached==MG_WEB_COUNT64*2)assert(slot==i);
        }
    }
}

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
    assert(mgWebImage27("resource/image_native/scene/event/evt_raid_anime0.png"));
    assert(!mgWebImage27("resource/image_native/scene/event/evt_raid_anime1.png"));
    assert(!mgWebImage27("resource/image_native/scene/event/evt_raid_anime0.plist"));
    assert(!mgWebImage27("resource/image_native/mini/anime/file.png"));
    assert(!mgWebImage27("resource/image_web/../../test.png"));
    assert(!mgWebImage27("resource/image_web/user.js"));
    assert(!mkdirat(base,"madomagi",0700));
    for(unsigned i=0;i<MG_WEB_NORMAL64;i++){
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
    frontend64(root,base);
    assert(!unlinkat(base,"madomagi",AT_REMOVEDIR));
    close(base);
    assert(!rmdir(root));
    puts("Pack identity, range, file type and path guards passed");
}
