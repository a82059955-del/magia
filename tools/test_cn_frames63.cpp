// SPDX-License-Identifier: GPL-3.0-only
#include "../original/cn-offline/MagiaFrames63.hpp"
#include <cassert>
#include <cstddef>
#include <fstream>
#include <iostream>
#include <iterator>
#include <set>

using namespace mg63::frames;
struct Cast {
    char pad[80]{};
    void *frame=nullptr;
};
struct Frame {
    char pad[24]{};
    std::string name;
    char rest[48-sizeof(std::string)]{};
    Words args;
    int a=0,b=0;
    char gap[32]{};
    void *unit=this,*ticket=this,*owner=nullptr,*view=this,*effect=nullptr,*field=this;
};
static_assert(offsetof(Frame,name)==24&&offsetof(Frame,args)==72&&offsetof(Frame,a)==96);
static_assert(offsetof(Frame,unit)==136&&offsetof(Frame,owner)==152&&offsetof(Frame,field)==176);
static_assert(offsetof(Cast,frame)==80);

struct Fake {
    std::set<std::string> paths,played;
    std::vector<std::string> calls;
    int magiaId=130200,doppelId=130300;
    bool side=true,decode=true;
    unsigned cleared=0;
    Clip last{};
    bool hit(Obj,bool back){calls.emplace_back(back?"B":"S");return true;}
    bool visible(Obj,bool show){calls.emplace_back(show?"show":"hide");return true;}
    bool background(Obj f){calls.emplace_back(std::to_string(get<int>(f,96)));return true;}
    int mini(Obj,bool m){return m?magiaId:doppelId;}
    bool right(Obj){return side;}
    std::string resolve(const std::string& path){
        return paths.count(path)?"/test/"+path:"";
    }
    bool play(Obj,const std::string& path,bool mirror){
        assert(path.compare(0,6,"/test/")==0);
        if(decode)played.insert(path.substr(6));
        calls.emplace_back(mirror?"flip":"play");
        return decode;
    }
    void report(const Clip& clip,bool found,bool ok){
        assert(found==!clip.path.empty()&&ok==(found&&decode));
        last=clip;
    }
    void clear(){++cleared;}
};

static bool callback(Obj,unsigned){return true;}
static void original(Obj){}
static void other(Obj){}

static void bindingTest(const char *path) {
    std::ifstream input(path,std::ios::binary);
    std::vector<unsigned char> image(0x1204000);
    assert(input.read(reinterpret_cast<char*>(image.data()),0x1194df0));
    Address base=reinterpret_cast<Address>(image.data());
    // Rebase only the two CN dispatch entries used by the adapter.
    using B=Bindings;
    for(auto pos:{B::unit,B::field}){
        auto v=B::read<Address>(base,pos);
        B::write(base,pos,base+(v-0x100000000));
    }
    B b;
    assert(b.bind(base,callback,original,original));
    assert(B::read<Entry>(base,B::entry)==callback);
    assert(B::read<Handler>(base,B::unit)==original);
    assert(!b.bind(base,callback,original,original));
    B::write(base,B::field,other);
    b.unbind(callback,original,original);
    assert(!B::read<Address>(base,B::entry)&&B::read<Address>(base,B::unit)==base+0x10f034);
    assert(B::read<Handler>(base,B::field)==other);
    assert(!b.bind(base,callback,original,original));
    B::write(base,B::field,base+0x10f430);
    for(std::size_t off:{0xc50,0x11288c,0xf5e24,0x1338c8,0xf6a34,0x134a90,0x1203050,0x1164e58}){
        image[off]^=1;
        assert(!b.bind(base,callback,original,original));
        image[off]^=1;
    }
    assert(B::compatible(base));
}

static const std::string prefix="resource/image_native/mini/movie/movie_";
int main(int argc,char **argv){
    if(argc>1)bindingTest(argv[1]);
    Fake api;
    Frame f;
    Cast cast,stale;
    cast.frame=&f; f.owner=&cast;
    Session s;
    auto issue=[&](std::string command,int arg=0){
        f.args={command,std::to_string(arg)};
        f.a=arg;
        return s.invoke(&f,0,api);
    };
    for(auto key:{"attackSx","attack","playMovie2","unknown","showplayer","changebg","vfx",""})
        assert(!issue(key));
    assert(issue("changeBg",1)&&issue("hidePlayer")&&issue("changeBg",2));
    assert(issue("attackS")&&issue("attackB")&&issue("showPlayer")&&issue("changeBg"));
    assert((api.calls==Words{"1","hide","2","S","B","show","0"}));
    f.name="mini_130200_m_r";
    const auto main=prefix+"130200_m_r.usm",left=prefix+"130200_m_l.usm";
    api.paths={main,left,prefix+"130300_d_r.usm",prefix+"130300_d_r_1.usm"};
    assert(s.invoke(&cast,1,api)&&api.played.empty());
    assert(issue("playMovie",99)&&api.last.path=="/test/"+main&&!api.last.mirror);
    s.invoke(&stale,3,api);
    assert(api.cleared==0&&s.owner);
    s.invoke(&cast,3,api);
    assert(!s.owner&&api.cleared==1);
    // Address reuse, a left USM independent of the action side, then fallback.
    api.side=false;
    s.invoke(&cast,1,api);
    assert(issue("playMovie")&&api.last.path=="/test/"+left&&!api.last.mirror);
    api.paths.erase(left);
    s.invoke(&cast,1,api);
    assert(issue("playMovie")&&api.last.path=="/test/"+main&&api.last.mirror);
    // Missing first clip must not shift the second cue to the first filename.
    f.name="mini_130300_d_r";
    api.paths.erase(prefix+"130300_d_r.usm");
    s.invoke(&cast,2,api);
    assert(issue("playMovie")&&api.last.path.empty()&&api.last.part==0&&s.failed==1);
    assert(issue("playMovie")&&api.last.part==1&&api.last.mirror&&
           api.last.path=="/test/"+prefix+"130300_d_r_1.usm");
    api.decode=false;
    api.paths.insert(prefix+"130300_d_r.usm");
    s.invoke(&cast,2,api);
    assert(issue("playMovie")&&s.failed==2&&issue("showPlayer"));
    s.finish(api);
    assert(!s.owner&&!s.frameId&&!s.segment);
    assert(s.seen[PlayMovie]==6&&s.started==4&&s.mirrored==2);
    // The resource inventory owns IDs and segment counts. Do not encode them
    // in runtime code. Exercise both battle sides of every supported form.
    if(argc>2){
        std::ifstream file(argv[2]);
        std::string path;
        api=Fake{};
        while(file>>path)api.paths.insert(path);
        assert(api.paths.size()==44);
        s={};
        for(auto& item:api.paths){
            if(item.substr(item.size()-6)!="_r.usm")continue;
            auto stem=item.substr(prefix.size(),8);
            api.magiaId=api.doppelId=std::stoi(stem.substr(0,6));
            for(bool side:{true,false}){
                api.side=side;f.name="mini_"+stem+"_r";
                s.invoke(&cast,stem.back()=='m'?1:2,api);
                int count=api.paths.count(prefix+stem+"_r_1.usm")?2:1;
                for(int i=0;i<count;++i){
                    std::string tail=i?"_1.usm":".usm";
                    auto normal=prefix+stem+"_r"+tail;
                    auto alt=prefix+stem+"_l"+tail;
                    auto exact=side?normal:alt;
                    bool flip=!api.paths.count(exact);
                    assert(issue("playMovie")&&api.last.mirror==flip);
                    assert(api.last.path=="/test/"+(flip?normal:exact));
                }
                s.invoke(&cast,3,api);
            }
        }
        assert(!s.failed&&api.played==api.paths);
        std::cout<<"V63 "<<api.played.size()<<" USMs, "<<s.started<<" dispatches, "
                 <<s.mirrored<<" mirrored fallbacks passed\n";
    }
    std::cout<<"V63 token routing, ordinal, stale callback, actor side, decode error and teardown passed\n";
}
