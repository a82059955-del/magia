#pragma once

// Use the same empty Node + TTF label arrangement as CN92's
// QbEffectAnimeSkillName::setTitleToBone. Both display indices are used:
// index 1 at frame 0, then index 0 during the reveal and fade out.
// Build both children before replacing either of the original sprites.
static void localizeReplay62(Obj banner) {
    using Bone = Obj (*)(Obj, const std::string&);
    using Label = Obj (*)(const std::string&, const std::string&, float, const ReplayVec62&, int, int);
    auto bone = game.fn<Bone>(0x94bf10)(banner, "replaytxt");
    if (!bone) return;
    const std::string title = "回放中　长按结束", font = "fonts/TTZhiHeiGB3-W4.ttf";
    Obj layers[2]{};
    for (auto& layer : layers) {
        auto label = game.fn<Label>(0x986de8)(title, font, 24.f, {300.f,42.f}, 1, 1);
        if (!label) return;
        layer = game.fn<Obj(*)()>(0x95fdf4)();
        if (!layer) return;
        game.fn<void(*)(Obj,const ReplayVec62&)>(0x960a6c)(label, {.5f,.5f});
        game.fn<void(*)(Obj,bool)>(0x9632f0)(layer, true);
        game.fn<void(*)(Obj,Obj)>(0x96196c)(layer, label);
    }
    for (int i=0; i<2; ++i)
        game.fn<void(*)(Obj,Obj,int)>(0x9ac4b8)(bone, layers[i], i);
}
