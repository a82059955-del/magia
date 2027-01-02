// SPDX-License-Identifier: GPL-3.0-only
// c++ -std=c++17 tools/test_cn_story_voices7117.cpp -o /tmp/story-voices && /tmp/story-voices
#include "../original/cn-offline/MagiaStoryVoices7117.hpp"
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
int main(){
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
