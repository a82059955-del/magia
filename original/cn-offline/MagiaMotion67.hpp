// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include "MagiaAttack63.hpp"
#include "MagiaDirection67.hpp"
#include <cstdint>
#include <cstring>
#include <string>

namespace mg67 {
namespace movement {
struct Selection {
    void *action;
    const char *name;
};
struct Position {
    void *ticket;
    mg63::Attack63::Cell cell;
};
static_assert(sizeof(Selection) == 16 && sizeof(Position) == 16);
static_assert(offsetof(Selection, name) == 8 && offsetof(Position, cell) == 8);

struct Native {
    std::uintptr_t base;
    int axis(void *ticket) const { return mg67::direction(base, ticket); }
    bool contains(void *avatar, const char *name) const {
        using Get = void *(*)(void *);
        using Find = void *(*)(void *, const std::string &);
        auto am = reinterpret_cast<Get>(base + 0x6de34)(avatar);
        auto animation = am ? reinterpret_cast<Get>(base + 0x94c15c)(am) : nullptr;
        auto data = animation ? reinterpret_cast<Get>(base + 0x9a86c8)(animation) : nullptr;
        return data && reinterpret_cast<Find>(base + 0xa10268)(data, name);
    }
    mg63::Attack63::Cell origin(void *ticket, bool backslash) const {
        return mg63::Attack63::native(base).origin(ticket, backslash, false);
    }
};

// Android 1.8.5 QbAutoPlayUnitAttack selects its motion *after* choosing
// the move type. S/B share H/V move types but have distinct movement names.
// Keep the CN ticket, frame listener and movement-complete listeners intact.
template<class Engine, class Report>
inline bool dispatch(const Engine &engine, void *raw, unsigned phase, Report report) {
    if (!raw || phase < 71 || phase > 76) return false;
    if (phase >= 75) {
        Position pos;
        std::memcpy(&pos, raw, sizeof pos);
        int axis = pos.ticket ? engine.axis(pos.ticket) : 0;
        if (axis != 2 && axis != 3) return false;
        pos.cell = engine.origin(pos.ticket, axis == 3);
        if (!pos.cell.valid()) return false;
        std::memcpy(raw, &pos, sizeof pos);
        return true;
    }

    Selection selected{raw, nullptr};
    if (phase <= 72) std::memcpy(&selected, raw, sizeof selected);
    if (!selected.action) return false;
    auto ticket = mg63::Attack63::read<void *>(selected.action, 72);
    int axis = ticket ? engine.axis(ticket) : 0;
    if (axis != 2 && axis != 3) return false;
    bool entering = phase == 71 || phase == 73;
    const char *name = axis == 2 ? (entering ? "attacks_in" : "attacks_out")
                                 : (entering ? "attackb_in" : "attackb_out");
    if (phase >= 73) {
        // These are notifications from onSubAttackInWait and SubAttackDone.
        // The action already completed. Never synthesize a completion.
        report(phase, axis, name, true);
        return true;
    }
    auto avatar = mg63::Attack63::read<void *>(selected.action, 184);
    bool found = avatar && engine.contains(avatar, name);
    if (found) {
        selected.name = name;
        std::memcpy(raw, &selected, sizeof selected);
    }
    // Report before native playback, so a missing clip is visible even when
    // the client never reaches the end-of-battle diagnostics.
    report(phase, axis, name, found);
    return found;
}
} // namespace movement

template<class Report>
inline bool motion(std::uintptr_t base, void *object, unsigned phase, Report report) {
    return base && movement::dispatch(movement::Native{base}, object, phase, report);
}
}
