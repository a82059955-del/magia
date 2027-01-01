// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include "MagiaDiagonal66.hpp"
#include "MagiaDirection67.hpp"
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <string>

extern "C" bool magiaBattlePath63(const char *, char *, std::size_t);

namespace mg67 {
constexpr unsigned ChainLabel = 90, StatusLabel = 91;

namespace icons {
using mg66::LabelResult;
// V66 pushes 32 bytes after the CN92 setDiscInfo prologue saved x20 and
// LR at sp+48 and sp+72. Only QbUiEntry::setup's ticket-driven path uses
// the caller's x20 as a Connect receiver. The live hand uses getDiscUnit.
struct DiscStack {
    mg66::LabelFrame label;
    unsigned char reserved[56];
    void *receiver;
    unsigned char saved[16];
    std::uintptr_t caller;
};
static_assert(offsetof(DiscStack, receiver) == 80 && offsetof(DiscStack, caller) == 104);
struct Chain {
    void *ticket;
    std::string *name;
};
struct Status {
    void *unit;
    const char *name;
};
static_assert(sizeof(Chain) == 16 && sizeof(Status) == 16);
static_assert(offsetof(Chain, name) == 8 && offsetof(Status, name) == 8);

struct SpriteCache {
    std::uintptr_t base;
    void *cache;
    bool has(const std::string &name) const {
        using Find = void *(*)(void *, const std::string &);
        return reinterpret_cast<Find>(base + 0x9c119c)(cache, name);
    }
    void add(const std::string &plist, const std::string &texture) const {
        using Load = void (*)(void *, const std::string &, const std::string &);
        reinterpret_cast<Load>(base + 0x9c0888)(cache, plist, texture);
    }
};

// Use CN's current SpriteFrameCache on the rendering thread. Never retain
// frames or remember "loaded" across a quest atlas purge or a battle change.
template<class Cache>
inline bool ensure(const Cache &cache, const std::string &name) {
    if (cache.has(name)) return true;
    char plist[1024], texture[1024];
    if (!magiaBattlePath63("resource/image_native/bg/quest/quest_diagonal67.plist", plist, sizeof plist) ||
        !magiaBattlePath63("resource/image_native/bg/quest/quest_diagonal67.png", texture, sizeof texture))
        return false;
    cache.add(plist, texture);
    return cache.has(name);
}

template<class Available, class Direction>
inline LabelResult select(std::uintptr_t base, void *raw, unsigned point,
                          Available available, Direction direction) {
    if (!base || !raw) return LabelResult::Native;
    if (point == mg66::DiscLabel) {
        // Keep the original portrait. Android entryAll receives the
        // converted type from the ticket when rebuilding the top row.
        mg66::LabelFrame hand;
        std::memcpy(&hand, raw, sizeof hand);
        hand.disc = static_cast<std::uint32_t>(hand.disc);
        if ((hand.disc == 2 || hand.disc == 3) && hand.owner &&
            ticketField<std::uintptr_t>(raw, offsetof(DiscStack, caller)) == base + 0x2aa130) {
            if (auto receiver = ticketField<void *>(raw, offsetof(DiscStack, receiver)))
                hand.owner = receiver;
        }
        return mg66::label(base, hand, available);
    }
    if (point == ChainLabel) {
        // Chain effects use entry tickets. Connect can change the attacking
        // unit, so use the same effective direction as the attack itself.
        Chain chain;
        std::memcpy(&chain, raw, sizeof chain);
        if (!chain.ticket || !chain.name ||
            (*chain.name != "ui_command_tx_01.png" && *chain.name != "ui_command_tx_02.png"))
            return LabelResult::Native;
        const int axis = direction(chain.ticket);
        if (axis != 2 && axis != 3) return LabelResult::Native;
        const std::string key = axis == 2 ? "ui_command_tx_08.png" : "ui_command_tx_07.png";
        if (!available(key)) return LabelResult::Missing;
        *chain.name = key;
        return LabelResult::Replaced;
    }
    if (point == StatusLabel) {
        Status status;
        std::memcpy(&status, raw, sizeof status);
        if (!status.name || !mg66::diagonalOwner(base, status.unit)) return LabelResult::Native;
        const char *key;
        if (!std::strcmp(status.name, "qus_command_blast_h.png")) key = "qus_command_blast_s.png";
        else if (!std::strcmp(status.name, "qus_command_blast_v.png")) key = "qus_command_blast_b.png";
        else return LabelResult::Native;
        if (!available(key)) return LabelResult::Missing;
        status.name = key;
        std::memcpy(raw, &status, sizeof status);
        return LabelResult::Replaced;
    }
    return LabelResult::Native;
}
} // namespace icons

inline mg66::LabelResult icon(std::uintptr_t base, void *raw, unsigned point) {
    return icons::select(base, raw, point, [base](const std::string &key) {
        auto cache = reinterpret_cast<void *(*)()>(base + 0x9be948)();
        return cache && icons::ensure(icons::SpriteCache{base, cache}, key);
    }, [base](void *ticket) { return mg67::direction(base, ticket); });
}
} // namespace mg67
