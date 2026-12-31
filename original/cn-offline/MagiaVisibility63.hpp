// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <cstdint>
#include <cstring>

// Called synchronously for a single QbFrameEvent::execute token. Use CN's
// wave background list and its filtered, living avatars on the player side.
namespace mg63 {
struct Visibility63 {
    using Getter = void* (*)(void*);
    using BgId = int (*)(void*, int);
    using Activate = void (*)(void*, int);
    using Square = void (*)(void*, bool, bool);
    using Avatars = void (*)(void*, void*, bool, bool);
    void *director;
    Getter getView, getField, getModel, getCampPlayer;
    BgId getBgId;
    Activate setActiveBg;
    Square viewMagicSquare;
    Avatars viewAvatar;

    template<typename T> static T read(const void *obj, unsigned offset) {
        T value;
        std::memcpy(&value, static_cast<const unsigned char*>(obj) + offset, sizeof value);
        return value;
    }

    static Visibility63 native(std::uintptr_t base) {
        // Read the existing QbDirector without constructing a new scene.
        return {
            read<void*>(reinterpret_cast<const void*>(base), 0x11f97d0),
            reinterpret_cast<Getter>(base + 0x253b94),
            reinterpret_cast<Getter>(base + 0x62ff0),
            reinterpret_cast<Getter>(base + 0x253b8c),
            reinterpret_cast<Getter>(base + 0x1223ac),
            reinterpret_cast<BgId>(base + 0x22c558),
            reinterpret_cast<Activate>(base + 0x22c7bc),
            reinterpret_cast<Square>(base + 0x22ad78),
            reinterpret_cast<Avatars>(base + 0x22d8d4)
        };
    }

    void *currentField(void *frame) const {
        if (!director || !frame) return nullptr;
        auto view = getView(director);
        if (!view || view != read<void*>(frame, 160)) return nullptr;
        auto field = getField(view);
        return field == read<void*>(frame, 176) ? field : nullptr;
    }

    bool background(void *frame) const {
        auto field = currentField(frame);
        if (!field) return false;
        // The argument is an index. Both engines fall back to index zero
        // for out-of-range indices and have already loaded the wave's IDs.
        int id = getBgId(field, read<int>(frame, 96));
        setActiveBg(field, id);
        return true;
    }

    bool player(void *frame, bool visible) const {
        auto field = currentField(frame);
        if (!field) return false;
        auto model = getModel(director);
        auto playerCamp = model ? getCampPlayer(model) : nullptr;
        // Null camp means "all" in viewAvatar, never use it during teardown.
        if (!playerCamp) return false;
        // Android showPlayerSide toggles square zero and only live players.
        // CN's show path calls setToneDown(false), which also sets visible.
        // Keep the last argument false so the current motion is preserved.
        viewMagicSquare(field, true, visible);
        viewAvatar(field, playerCamp, visible, false);
        return true;
    }
};

inline bool changeBg(std::uintptr_t base, void *frame) {
    return base && frame && Visibility63::native(base).background(frame);
}

inline bool showPlayer(std::uintptr_t base, void *frame, bool visible) {
    return base && frame && Visibility63::native(base).player(frame, visible);
}
}
