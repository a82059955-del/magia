// SPDX-License-Identifier: GPL-3.0-only
// c++ -std=c++17 tools/test_cn_story_voices7117.cpp -o /tmp/story-voices && /tmp/story-voices
#include "../original/cn-offline/MagiaStoryVoices7117.hpp"
#include <array>
#include <cassert>
#include <set>
#include <vector>

using Names=std::vector<std::string>;
static Names run(int actor,const std::string& cue,const std::set<std::string>& files){
    Names calls;
    mg719::storyVoice(actor,cue,[&](const std::string& path){
        return files.count(path);
    },[&](const std::string& path){calls.push_back(path);});
    return calls;
}

static void check(int actor,const std::string& cue,const Names& split){
    std::set<std::string> files(split.begin(),split.end());
    auto plays=run(actor,cue,files);
    auto stops=run(actor,cue,files);
    assert(plays==split&&stops==plays);
    assert(run(actor+1,cue,files)==Names{cue});
    assert(run(actor,cue+"0",files)==Names{cue+"0"});
    files.insert(cue);
    assert(run(actor,cue,files)==Names{cue});
    files.erase(cue);
    files.erase(split.back());
    assert(run(actor,cue,files)==Names{cue});
    assert(run(actor,cue,{})==Names{cue});
}

using Value=std::array<unsigned char,24>;
static Value raw(uint16_t flags,uint32_t count,const void *data=nullptr){
    Value bytes{};
    std::memcpy(bytes.data(),&count,4);
    std::memcpy(bytes.data()+8,&data,8);
    std::memcpy(bytes.data()+22,&flags,2);
    return bytes;
}
static Value text(const char *s){
    const auto n=std::strlen(s);
    if(n>21)return raw(0xc05,n,s);
    auto bytes=raw(0x1c05,0);
    std::memcpy(bytes.data(),s,n);
    bytes[21]=21-n;
    return bytes;
}
static void checkAutoStops(){
    const char *cue="fullvoice/section_102303/vo_full_102303-11-3";
    const char *trio="fullvoice/section_103204/vo_full_103204-5-2";
    Value a[]={text("voiceFullAuto"),text(trio),text("id"),raw(0x1f6,103401)};
    Value b[]={text("voiceFull"),text("explicit"),text("voiceFullAuto"),text(cue)};
    Value c[]={text("voiceFullAuto"),raw(0x1f6,77),text("voiceFullStop"),text("explicit")};
    Value actors[]={raw(3,2,a),raw(3,2,b),raw(3,2,c)};
    Value row[]={text("chara"),raw(4,3,actors),text("voiceFullAuto"),text("narrator"),
                 text("voice"),text("keep"),text("voiceFullAutoX"),text("ignore"),
                 text("item"),raw(4,3,actors)};
    auto previous=raw(3,5,row);
    Names stops;
    auto parse=[&](const mg719::StoryStringRef *member){
        assert(member[0].flags==0x405&&member[1].flags==0x405);
        assert(std::string(member[0].data,member[0].size)=="voiceFullStop");
        stops.emplace_back(member[1].data,member[1].size);
    };
    auto exists=[&](const std::string& path){return path!=trio;};
    mg719::storyAutoStops(&previous,exists,parse);
    assert((stops==Names{std::string(trio)+"_alex",std::string(trio)+"_asahi",
                         std::string(trio)+"_urara",cue,"narrator"}));
    stops.clear();
    auto explicitOnly=raw(3,1,b);
    mg719::storyAutoStops(&explicitOnly,exists,parse);
    auto empty=raw(3,0);
    mg719::storyAutoStops(&empty,exists,parse);
    assert(stops.empty());
}
int main(){
    checkAutoStops();
    const std::string group="fullvoice/section_103204/vo_full_103204-5-";
    check(103401,group+"2",{group+"2_alex",group+"2_asahi",group+"2_urara"});
    check(103701,group+"5",{group+"5_mikage",group+"5_nayuta"});
    for(std::string cue:{"fullvoice/section_103205/vo_full_103205-5-22",
                         "fullvoice/section_102303/vo_full_102303-10-1","vo_char_1034_00_01"}){
        int calls=0;
        mg719::storyVoice(103401,cue,[](const std::string&){assert(false);return false;},
                           [&](const std::string& name){assert(name==cue);++calls;});
        assert(calls==1);
    }
}
