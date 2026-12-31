// Host model for the CN92 scene states. The companion Python test checks
// each mock's field, selector and callback against the actual executable.
#include "../original/cn-offline/MagiaWin61.hpp"
#include <cassert>
#include <cstdio>
#include <vector>

using namespace mgwin61;
template<class T> static void set(Obj dst,size_t at,T v){
    std::memcpy(static_cast<uint8_t*>(dst)+at,&v,sizeof v);
}
struct Fixture {
    uint8_t scene[144]{},view[1040]{},layer[408]{},arm[848]{},other[840]{},
            anim[416]{},target[24]{},director[112]{};
    Obj children[2]={other,arm};
    unsigned finishes=0,voices=0,touches=0;
    Image image;
    explicit Fixture(Image p):image(p){
        set(scene,32,director);set(scene,40,view);set(view,776,layer);
        set(layer,376,children);set(layer,384,children+2);
        set(arm,0,p+0xfc81e8);set(arm,816,anim);
        set(anim,0,p+0xfd5140);set(anim,112,arm);set(anim,400,target);
        set(target,0,p+0xfa3e70);set(target,8,scene);set(target,16,anim);
    }
    void enableTouch(Obj v){assert(v==view);++touches;}
    bool tap(Obj s){return Native{image}.tap(s);}
    void finishEntrance(Obj a,Obj node){assert(a==anim&&node==arm);++finishes;}
    void cancelVoice(Obj v){assert(v==view);++voices;}
    void hold(){
        set(scene,112,2);set(scene,116,29);set(scene,128,3.f);
        set(anim,400,Obj{});
    }
};
static bool enterMock(Obj s){set(s,112,1);return false;}
static bool sleepMock(Obj s){assert(field<int>(s,112)==1);return false;}
static bool waitMock(Obj s){
    assert(field<int>(s,112)==2);
    if(field<float>(s,128)<=0)set(s,112,field<int>(s,116));
    return false;
}
int main(){
    std::vector<uint8_t> data(0x1167100);
    auto base=data.data();
    const uint8_t uuid[]={0x57,0xbf,0x2f,0x10,0x9d,0x72,0x3b,0xf1,0x84,0xc0,0xff,0x87,0x75,0xdf,0x45,0x1d};
    assert(!configure(base));
    std::memcpy(base+0xc50,uuid,sizeof uuid);
    for(auto b:bindings)set(slot(base,b.index),0,base+b.offset);
    set(slot(base,28),8,uintptr_t(1));
    assert(!configure(base)&&field<Image>(slot(base,1),0)==base+0x27ec58);
    set(slot(base,28),8,uintptr_t(0));
    assert(configure(base));
    for(auto b:bindings)assert(field<Step>(slot(base,b.index),0)==b.handler);
    for(int mode=0;mode<6;++mode){
        Fixture f(base);
        set(f.director,88,uint8_t(1));
        win.sleep(f.scene,[](Obj){return true;},f);
        assert(!f.finishes);
        win.entrance(f.scene,enterMock,f);
        if(mode==0||mode==2)set(f.director,88,uint8_t(0));
        if(mode==3)set(f.target,8,f.other); // some other scene
        if(mode==4)set(f.target,16,f.other); // stale animation
        if(mode==5)set(f.layer,384,f.children); // armature already removed
        win.sleep(f.scene,sleepMock,f);
        win.sleep(f.scene,sleepMock,f);
        assert(f.touches==1&&f.finishes==(mode==1)&&!f.voices);
        f.hold(); // only the original movement callback may enter this wait
        set(f.director,88,uint8_t(mode==2));
        win.wait(f.scene,waitMock,f);
        if(mode==0){
            assert(field<int>(f.scene,112)==2&&field<float>(f.scene,128)==3.f);
            set(f.scene,128,0.f);
            win.wait(f.scene,waitMock,f);
        }
        assert(field<int>(f.scene,112)==29&&f.voices==(mode!=0));
        assert(!win.active&&!win.requested);
    }
    Fixture f(base);
    win.entrance(f.scene,enterMock,f);
    set(f.director,88,uint8_t(1));
    win.sleep(f.scene,sleepMock,f);
    f.hold();set(f.scene,116,5);
    win.wait(f.scene,waitMock,f);
    assert(!win.active&&field<float>(f.scene,128)==3.f&&!f.voices);
    win.entrance(f.scene,enterMock,f);
    assert(configure(nullptr)&&!win.active);
    for(auto b:bindings)assert(field<Image>(slot(base,b.index),0)==base+b.offset);
    std::puts("CN61 tap, repeated tap, hold, untouched, foreign callback and scene cleanup passed");
}
