// SPDX-License-Identifier: GPL-3.0-only
// c++ -std=c++17 tools/test_cn_story_frame719.cpp -o /tmp/story-frame719 && /tmp/story-frame719
#include "../original/cn-offline/MagiaStoryFrame719.hpp"
#include <cassert>
#include <cmath>

static void near(float a,float b){assert(std::abs(a-b)<.0002f);}

static void check(float height){
    // The reference mip's texture dimensions can be rounded independently
    // of the logical frame. Measure the translation of the center in pixels.
    const float h=3100.f*665.6f/2400.f,aspect=665.f/860.f;
    const float ratio=1024.f/height,top=90.f*ratio-h/2;
    const auto origin=mg719::storyAnchor(top,h,aspect,ratio,{},{});
    near(origin.x,.5f);
    near((origin.y-1.f)*h,top);
    const auto pose=mg719::storyAnchor(top,h,aspect,ratio,{40,-50},{});
    near((origin.x-pose.x)*h*aspect,40);
    near((pose.y-origin.y)*h,25.f*ratio);
    const auto combined=mg719::storyAnchor(top,h,aspect,ratio,{40,-50},{-90,130});
    near((origin.x-combined.x)*h*aspect,-50);
    near((combined.y-origin.y)*h,-40.f*ratio);
    const auto reset=mg719::storyAnchor(top,h,aspect,ratio,{-40,50},{40,-50});
    near(reset.x,origin.x);
    near(reset.y,origin.y);
}

int main(){
    check(576);
    check(768);
}
