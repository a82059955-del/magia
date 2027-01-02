// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <cstdint>
#include <cstring>
#include <string>

namespace mg719 {
// These two v4 ensemble cues have no mix in the source packs. Each set of
// stems has the same sample count and no embedded sibling cue/stop command.
// Do not search by numeric prefix. E.g. 103205-5-22 already plays its
// individual tracks through the inline text commands.
template<class Exists,class Send>
inline void storyVoice(int actor,const std::string& cue,Exists exists,Send send){
    static const char *const trio[]={"_alex","_asahi","_urara",nullptr};
    static const char *const duo[]={"_mikage","_nayuta",nullptr};
    const char *const *parts=nullptr;
    if(actor==103401 && cue=="fullvoice/section_103204/vo_full_103204-5-2")parts=trio;
    if(actor==103701 && cue=="fullvoice/section_103204/vo_full_103204-5-5")parts=duo;
    if(!parts||exists(cue))return send(cue);
    for(auto cursor=parts;*cursor;++cursor)
        if(!exists(cue+*cursor))return send(cue);
    // No separate player. The same named parts are sent on play and stop.
    for(auto cursor=parts;*cursor;++cursor)send(cue+*cursor);
}

// Read-only view of CN92's 64-bit RapidJSON values. Read fields by copy:
// a short string, an integer and an object share the same 24 bytes.
struct StoryValue {
    const unsigned char *bytes;
    template<class T> T read(unsigned offset)const{
        T result;
        std::memcpy(&result,bytes+offset,sizeof result);
        return result;
    }
    uint16_t flags()const{return read<uint16_t>(22);}
    const char *text()const{
        if(!(flags()&0x400))return nullptr;
        return flags()&0x1000?reinterpret_cast<const char *>(bytes):read<const char *>(8);
    }
    template<class Visit> void members(Visit visit)const{
        if(flags()!=3)return;
        auto p=read<const unsigned char *>(8);
        for(uint32_t n=read<uint32_t>(0);p&&n;--n,p+=48){
            auto key=StoryValue{p}.text();
            if(key)visit(key,StoryValue{p+24});
        }
    }
};

// Synthetic members live only through parseTurn, which copies both strings.
// Use non-owning strings even for the short key. Never mutate the document.
struct StoryStringRef {
    uint32_t size,reserved=0;
    const char *data;
    uint16_t padding[3]={},flags=0x405;
    explicit StoryStringRef(const char *s):size(uint32_t(std::strlen(s))),data(s){}
};
static_assert(sizeof(StoryStringRef)==24,"CN92 RapidJSON layout");

// Android's parseTurn and parseChara save every voiceFullAuto on this
// turn, then add one named sound-unit stop per cue to the NEXT turn.
// Reading the previous object avoids retaining pointers across groups,
// resetting on LOG, or interrupting a duet when a second actor speaks.
template<class Exists,class Parse>
inline void storyAutoStops(const void *previous,Exists exists,Parse parse){
    auto stop=[&](int actor,StoryValue value){
        auto cue=value.text();
        if(!cue||!*cue)return;
        storyVoice(actor,cue,exists,[&](const std::string& path){
            const StoryStringRef member[]={StoryStringRef("voiceFullStop"),StoryStringRef(path.c_str())};
            parse(member);
        });
    };
    StoryValue{static_cast<const unsigned char *>(previous)}.members([&](const char *key,StoryValue value){
        if(!std::strcmp(key,"voiceFullAuto"))stop(0,value);
        if(std::strcmp(key,"chara")||value.flags()!=4)return;
        auto p=value.read<const unsigned char *>(8);
        for(uint32_t n=value.read<uint32_t>(0);p&&n;--n,p+=24){
            int actor=0;
            StoryValue voice{};
            StoryValue{p}.members([&](const char *name,StoryValue field){
                if(!std::strcmp(name,"id")&&(field.flags()&0x20))actor=field.read<int>(0);
                if(!std::strcmp(name,"voiceFullAuto"))voice=field;
            });
            if(voice.bytes)stop(actor,voice);
        }
    });
}
}
