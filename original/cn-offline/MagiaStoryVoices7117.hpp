// SPDX-License-Identifier: GPL-3.0-only
#pragma once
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
}
