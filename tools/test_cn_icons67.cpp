// SPDX-License-Identifier: GPL-3.0-only
#include "../original/cn-offline/MagiaIcons67.hpp"
#include <cassert>
#include <cstdio>
#include <set>

namespace {
constexpr std::uintptr_t base = 0x100000000;
using mg66::LabelResult;
struct Unit { unsigned char pad[16]{}; int id = 1002; };
struct Ticket {
    unsigned char pad[8]{};
    int kind = 1;
    unsigned char gap[12]{};
    Unit *actor = nullptr;
    unsigned char units[16]{};
    Unit *connected = nullptr;
    unsigned char info[16]{};
    int disc = 2;
    Unit *owner = nullptr;
};
static_assert(offsetof(Ticket, kind) == 8 && offsetof(Ticket, actor) == 24 &&
              offsetof(Ticket, connected) == 48 && offsetof(Ticket, disc) == 72 &&
              offsetof(Ticket, owner) == 80);

constexpr const char *folder = "resource/image_native/bg/quest/quest_diagonal67";
bool plist = false, texture = false;
int lookups = 0;
struct Cache {
    mutable std::set<std::string> frames;
    mutable int loads = 0;
    bool complete = true;
    bool has(const std::string &key) const { return frames.count(key); }
    void add(const std::string &p, const std::string &t) const {
        assert(p == "/data/quest_diagonal67.plist" && t == "/data/quest_diagonal67.png");
        ++loads;
        frames.insert("ui_command_tx_07.png");
        if (complete) frames.insert({"ui_command_tx_08.png", "qus_command_blast_s.png",
                                     "qus_command_blast_b.png"});
    }
};
}

extern "C" bool magiaBattlePath63(const char *relative, char *path, std::size_t size) {
    ++lookups;
    assert(size == 1024);
    const bool image = relative == std::string(folder) + ".png";
    assert(image || relative == std::string(folder) + ".plist");
    if (!(image ? texture : plist)) return false;
    std::snprintf(path, size, "/data/quest_diagonal67.%s", image ? "png" : "plist");
    return true;
}

int main() {
    using namespace mg67;
    Cache cache;
    Unit unit, other;
    Ticket ticket;
    auto select = [&](void *raw, unsigned point) {
        return icons::select(base, raw, point, [&](const std::string &key) {
            return icons::ensure(cache, key);
        }, [&](void *p) {
            assert(p == &ticket);
            return direction(base, p);
        });
    };
    unit.id = 1042;
    std::string name = "ui_command_tx_01.png";
    icons::DiscStack stack{};
    auto &hand = stack.label;
    hand = {2, &unit, &name};
    auto disc = [&] { return select(&stack, mg66::DiscLabel); };
    assert(disc() == LabelResult::Missing && lookups == 1);
    plist = true;
    assert(disc() == LabelResult::Missing && cache.loads == 0);
    texture = true;
    cache.complete = false;
    assert(disc() == LabelResult::Missing && cache.loads == 1);
    assert(name == "ui_command_tx_01.png");
    cache.complete = true;
    cache.frames.clear();
    // Status may be the first UI to need the supplement.
    icons::Status status{&unit, "qus_command_blast_v.png"};
    assert(select(&status, StatusLabel) == LabelResult::Replaced && cache.loads == 2);
    assert(std::string(status.name) == "qus_command_blast_b.png");
    const auto loaded = lookups;
    for (int id : {1033, 1042, 1133}) {
        unit.id = id;
        for (unsigned axis : {2, 3}) {
            const char *stock = axis == 2 ? "ui_command_tx_01.png" : "ui_command_tx_02.png";
            const char *expected = axis == 2 ? "ui_command_tx_08.png" : "ui_command_tx_07.png";
            hand.disc = (std::uintptr_t(7) << 32) | axis;
            hand.owner = &unit;
            name = stock;
            assert(disc() == LabelResult::Replaced && name == expected);
            assert(disc() == LabelResult::Native && name == expected);
            hand.owner = &other;
            name = stock;
            assert(disc() == LabelResult::Native && name == stock);
            status = {&unit, axis == 2 ? "qus_command_blast_h.png" : "qus_command_blast_v.png"};
            assert(select(&status, StatusLabel) == LabelResult::Replaced);
            assert(std::string(status.name) == (axis == 2 ? "qus_command_blast_s.png" :
                                                            "qus_command_blast_b.png"));
            icons::Chain chain{&ticket, &name};
            ticket.disc = axis;
            for (Unit *owner : {&unit, &other}) {
                for (Unit *actor : {&unit, &other}) {
                    ticket.owner = owner;
                    ticket.actor = actor;
                    ticket.connected = owner == actor ? nullptr : owner;
                    name = stock;
                    const bool diagonal = actor == &unit;
                    assert(select(&chain, ChainLabel) == (diagonal ? LabelResult::Replaced :
                                                                     LabelResult::Native));
                    assert(name == (diagonal ? expected : stock));
                    hand.owner = owner;
                    stack.receiver = actor == owner ? nullptr : actor;
                    // Live hand, manually selected row, adjacent instruction,
                    // then the ticket-driven redraw. Only the last converts.
                    for (auto caller : {0, 0x2aa094, 0x2aa12c, 0x2aa130}) {
                        stack.caller = base + caller;
                        name = stock;
                        const bool converted = (caller == 0x2aa130 ? actor : owner) == &unit;
                        assert(disc() == (converted ? LabelResult::Replaced : LabelResult::Native));
                        assert(name == (converted ? expected : stock));
                        assert(hand.owner == owner);
                    }
                }
            }
        }
    }
    // No path probe if CN already has the frames. A purge triggers a new query.
    assert(lookups == loaded && cache.loads == 2);
    cache.frames.clear();
    status = {&unit, "qus_command_blast_h.png"};
    assert(select(&status, StatusLabel) == LabelResult::Replaced && cache.loads == 3);
    cache.frames.clear();
    texture = false;
    status = {&unit, "qus_command_blast_v.png"};
    assert(select(&status, StatusLabel) == LabelResult::Missing);
    assert(std::string(status.name) == "qus_command_blast_v.png");
    ticket.actor = ticket.owner = &unit;
    name = "ui_command_tx_02.png";
    icons::Chain chain{&ticket, &name};
    assert(select(&chain, ChainLabel) == LabelResult::Missing && name == "ui_command_tx_02.png");
    const auto before = lookups;
    ticket.kind = 2;
    assert(select(&chain, ChainLabel) == LabelResult::Native);
    ticket.kind = 1;
    name = "ui_command_tx_05.png";
    assert(select(&chain, ChainLabel) == LabelResult::Native);
    status = {&unit, "qus_command_accele.png"};
    assert(select(&status, StatusLabel) == LabelResult::Native);
    status = {&other, "qus_command_blast_h.png"};
    assert(select(&status, StatusLabel) == LabelResult::Native);
    assert(icon(base, nullptr, StatusLabel) == LabelResult::Native);
    assert(icon(0, &chain, ChainLabel) == LabelResult::Native);
    assert(lookups == before);
    std::puts("V67 hand, entry chain, Connect, status, native cache and supplement fallback passed");
}
