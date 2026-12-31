#pragma once

// Included inside mgreplay60 after Mirror. CN92's static MessageBox::open
// attaches its CommonWindowEx to the running scene. The native close action
// invokes the chosen callback, releases both functions and removes the modal.
static bool showDialog62(Obj view, std::function<void(bool)> cb) {
    using Button = std::function<void(Obj)>;
    using Open = void (*)(const char *, const char *, const char *, const Button &,
                          const char *, const Button &, bool);
#if defined(__APPLE__)
    static_assert(sizeof(Button) == 32, "CN92 requires the original libc++ function ABI");
#endif
    if (!view || !cb) return false;
    auto director = game.fn<Obj (*)()>(0x9513d4)();
    auto opened = game.fn<bool (*)()>(0x16fec8);
    // MessageBox replaces any existing prompt. Leave another owner's modal
    // alone and let the replay listener remain available for another gesture.
    if (!director || !ptr(director, 344) || opened()) return false;

    auto pending = std::make_shared<std::function<void(bool)>>(std::move(cb));
    auto finish = [pending](bool exitReplay) {
        std::function<void(bool)> once;
        once.swap(*pending);
        if (once) once(exitReplay);
    };
    const Button ok = [finish](Obj) { finish(true); };
    const Button cancel = [finish](Obj) { finish(false); };
    game.fn<Open>(0x170154)("结束回放", "确定要结束本次回放吗？",
                           "确定", ok, "取消", cancel, false);
    return opened();
}
