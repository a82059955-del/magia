// SPDX-License-Identifier: GPL-3.0-only
#pragma once

namespace mg719 {
struct Point { float x,y; };
static_assert(sizeof(Point)==8,"CN92 Vec2 size");

// StoryCharaLive2DSprite combines both local offsets before setting the
// LAppView center. Its Y offset is halved, then projected by W/H. Cocos
// anchors count from the bottom and shift the image opposite the pivot.
// The outer node still owns the authored slot, companion offset and motion.
inline Point storyAnchor(float frameTop,float frameHeight,float textureAspect,
                         float stageAspect,Point local,Point quest){
    const float x=local.x+quest.x;
    const float y=(local.y+quest.y)*.5f*stageAspect;
    return {.5f-x/(frameHeight*textureAspect),1.f+(frameTop-y)/frameHeight};
}
}
