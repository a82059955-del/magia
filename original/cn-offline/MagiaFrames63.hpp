// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>
#include <string_view>
#include <vector>

// The CN dispatcher has already split a single event on '_' and populated
// its two int arguments. Use only this live event, not the exported timeline.
// All callbacks run synchronously on the game thread.
namespace mg63::frames {
using Obj = void *;
using Address = std::uintptr_t;
using Entry = bool (*)(Obj,unsigned);
using Handler = void (*)(Obj);
using Words = std::vector<std::string>;
#ifdef __APPLE__
static_assert(sizeof(std::string)==24 && sizeof(Words)==24 && sizeof(Obj)==8);
#endif
template<class T> inline T get(const void *p, std::size_t offset) {
    T v;
    std::memcpy(&v,static_cast<const unsigned char *>(p)+offset,sizeof v);
    return v;
}
enum Event { Slash, Backslash, PlayMovie, ChangeBg, Hide, Show, Unknown };
inline Event token(std::string_view key) {
    constexpr std::string_view events[]={"attackS","attackB","playMovie","changeBg","hidePlayer","showPlayer"};
    for(unsigned i=0;i<Unknown;i++)if(key==events[i])return static_cast<Event>(i);
    return Unknown;
}

struct Clip {
    int id;
    bool magia,right;
    unsigned part;
    bool mirror=false;
    std::string path;
    template<class API> bool resolve(API& api) {
        if(id<=0)return false;
        // The segment belongs to this exact cast. A missing left clip can
        // use the same right clip reflected, never another segment or skill.
        for(unsigned pass=0;pass<(right?1u:2u);++pass){
            char file[96];
            mirror=pass!=0;
            char side=right||mirror?'r':'l';
            int n=std::snprintf(file,sizeof file,
                "resource/image_native/mini/movie/movie_%d_%c_%c",id,magia?'m':'d',side);
            if(n<0 || std::size_t(n)>=sizeof file)return false;
            std::string name(file);
            if(part){name+='_';name+=std::to_string(part);}
            name+=".usm";
            path=api.resolve(name);
            if(!path.empty())return true;
        }
        mirror=false;
        return false;
    }
};

struct Session {
    // Identity only. Never dereference a previous auto play or frame after
    // a native callback. New casts can reuse the same two allocations.
    Address owner=0,frameId=0;
    unsigned segment=0;
    bool magia=false;
    unsigned seen[Unknown]={},failed=0,started=0,mirrored=0;

    template<class API> void finish(API& api) {
        owner=frameId=0;
        segment=0;
        api.clear();
    }
    template<class API> bool movie(Obj frame,API& api) {
        if(!owner||frameId!=reinterpret_cast<Address>(frame)||
           owner!=get<Address>(frame,152))return false;
        Obj unit=get<Obj>(frame,136);
        if(!unit||!get<Obj>(frame,160)||!get<Obj>(frame,176))return false;
        // Consume the ordinal even on a missing segment. This is the
        // Android onPlayMovie counter, not a cast time or filename suffix
        // parsed from the event arguments.
        Clip clip{api.mini(unit,magia),magia,api.right(unit),segment++,false,{}};
        bool found=clip.resolve(api);
        bool ok=found&&api.play(frame,clip.path,clip.mirror);
        if(ok){++started;if(clip.mirror)++mirrored;}
        api.report(clip,found,ok);
        return ok;
    }
    template<class API> bool invoke(Obj object,unsigned point,API& api) {
        if(!object)return false;
        if(point==1||point==2){
            if(owner)finish(api);
            Obj frame=get<Obj>(object,80);
            if(!frame||get<Obj>(frame,152)!=object)return false;
            owner=reinterpret_cast<Address>(object);
            frameId=reinterpret_cast<Address>(frame);
            segment=0;
            // Both engines set the name on CommonFrameEvent at +24.
            // Skip animations have no playable movie asset of their own.
            const auto& name=*reinterpret_cast<const std::string*>(static_cast<unsigned char*>(frame)+24);
            magia=name.find("_m_")!=std::string::npos;
            if(!magia&&name.find("_d_")==std::string::npos)magia=point==1;
            return true;
        }
        if(point==3){
            if(owner==reinterpret_cast<Address>(object))finish(api);
            return true;
        }
        if(point)return false;
        const auto& args=*reinterpret_cast<const Words*>(static_cast<unsigned char*>(object)+72);
        Event event=args.empty()?Unknown:token(args[0]);
        if(event==Unknown)return false; // let CN append it to the unhandled list
        ++seen[event];
        bool ok=false;
        switch(event){
            case Slash: case Backslash: ok=api.hit(object,event==Backslash);break;
            case PlayMovie: ok=movie(object,api);break;
            case ChangeBg: ok=api.background(object);break;
            case Hide: case Show: ok=api.visible(object,event==Show);break;
            default:return false;
        }
        if(!ok)++failed;
        // A missing optional clip must not replay an attack or block the
        // following hit, effect or movement event on this very same frame.
        return true;
    }
};

struct Bindings {
    static constexpr Address entry=0x1203050, unit=0x1164e50, field=0x1164e60;
    Address base=0;
    template<class T> static T read(Address base,Address offset) {
        return get<T>(reinterpret_cast<const void*>(base),offset);
    }
    template<class T> static void write(Address base,Address offset,T value) {
        std::memcpy(reinterpret_cast<void*>(base+offset),&value,sizeof value);
    }
    static bool compatible(Address image) {
        constexpr unsigned char uuid[]={0x57,0xbf,0x2f,0x10,0x9d,0x72,0x3b,0xf1,
                                        0x84,0xc0,0xff,0x87,0x75,0xdf,0x45,0x1d};
        return image && !std::memcmp(reinterpret_cast<const void*>(image+0xc50),uuid,sizeof uuid)
            && read<uint32_t>(image,0x11288c)==0x17fbc5ad
            && read<uint32_t>(image,0xf5e24)==0x17fc3851
            && read<uint32_t>(image,0x1338c8)==0x17fb41b0
            && read<uint32_t>(image,0xf6a34)==0x17fc355d
            && read<uint32_t>(image,0x134a90)==0x17fb3d4e
            && !read<Address>(image,entry)
            && read<Address>(image,unit)==image+0x10f034 && !read<Address>(image,unit+8)
            && read<Address>(image,field)==image+0x10f430 && !read<Address>(image,field+8);
    }
    bool bind(Address image,Entry dispatch,Handler playUnit,Handler playField) {
        if(base||!dispatch||!playUnit||!playField||!compatible(image))return false;
        base=image;
        write(base,unit,playUnit);
        write(base,field,playField);
        write(base,entry,dispatch);
        return true;
    }
    void unbind(Entry dispatch,Handler playUnit,Handler playField) {
        if(!base)return;
        if(read<Entry>(base,entry)==dispatch)write(base,entry,Address(0));
        if(read<Handler>(base,unit)==playUnit)write(base,unit,base+0x10f034);
        if(read<Handler>(base,field)==playField)write(base,field,base+0x10f430);
        base=0;
    }
};
}
