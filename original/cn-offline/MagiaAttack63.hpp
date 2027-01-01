// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

namespace mg63 {
// Android's Slash and Backslash handlers select one diagonal cell for
// this frame. CN92's attackF already filters the result list by cell,
// checks art flags and sends the original QbResult to setDamageMotion.
// No additional attacks, result objects or gameplay rolls are produced.
struct Attack63 {
    using Getter = void *(*)(void *);
    using Coordinate = int (*)(void *);
    using FrameFn = void (*)(void *);
    using Cast = void *(*)(void *, const void *, const void *, std::ptrdiff_t);
    using Words = std::vector<std::string>;
    Cast cast;
    const void *ticketType, *attackType;
    Getter target, protect, protectedUnit, resultUnit, frameTarget;
    Coordinate gridX, gridY;
    FrameFn fixed, unit, field;
    void (*setParam)(void *, int);

    static Attack63 native(std::uintptr_t base) {
        return {
            reinterpret_cast<Cast>(base + 0xce5228),
            reinterpret_cast<const void *>(base + 0xf88dd8),
            reinterpret_cast<const void *>(base + 0xf61ec0),
            reinterpret_cast<Getter>(base + 0x23d2c),
            reinterpret_cast<Getter>(base + 0x71efc),
            reinterpret_cast<Getter>(base + 0x71f0c),
            reinterpret_cast<Getter>(base + 0x1bbd8c),
            reinterpret_cast<Getter>(base + 0x11225c),
            reinterpret_cast<Coordinate>(base + 0xbcec0),
            reinterpret_cast<Coordinate>(base + 0xbcec8),
            reinterpret_cast<FrameFn>(base + 0x10eba0),
            reinterpret_cast<FrameFn>(base + 0x10f034),
            reinterpret_cast<FrameFn>(base + 0x10f430),
            reinterpret_cast<void (*)(void *, int)>(base + 0x112f1c)
        };
    }
    template<typename T> static T read(const void *p, std::size_t offset) {
        T v;
        std::memcpy(&v, static_cast<const unsigned char *>(p) + offset, sizeof v);
        return v;
    }

    struct Cell {
        int x, y;
        bool valid() const { return unsigned(x) < 3 && unsigned(y) < 3; }
        int diagonal(long step, bool backslash) const {
            if (!valid() || step < -1 || step > 3) return -1;
            int delta = int(step) - 1;
            Cell cell{x + (backslash ? delta : -delta), y + delta};
            return cell.valid() ? 3 * cell.y + cell.x : -1;
        }
    };

    Cell grid(void *u, bool project, bool backslash) const {
        if (!u) return {-1, -1};
        Cell c{gridX(u), gridY(u)};
        if (project && c.valid()) {
            // For attack tickets the S/B selector supplies the direction.
            // Android disc ids 4 and 5 mean Accele and Charge on CN92.
            // Magia/Doppel keep the result unit's actual position.
            int y = c.y + (backslash ? 1 - c.x : c.x - 1);
            if (unsigned(y) < 3) return {1, y};
        }
        return c;
    }

    Cell origin(void *ticket, bool backslash, bool motion) const {
        auto attack = cast(ticket, ticketType, attackType, 0);
        // Android ticket slots +336/+352 are protector/protected.
        // Provoke has already changed the selected target before this point.
        auto protector = attack ? protect(attack) : nullptr;
        if (motion && protector) return grid(protector, true, backslash);
        // QbTicket::getAttackGrid uses the explicit target when there
        // are no results. Otherwise it visits the results in order.
        const auto *head = static_cast<unsigned char *>(ticket) + 144;
        auto count = read<std::size_t>(head, 16);
        if (!count) return grid(target(ticket), false, backslash);
        if (protector) {
            auto guarded = protectedUnit(attack);
            return grid(guarded ? guarded : protector, true, backslash);
        }
        Cell c{1, 1};
        auto node = read<void *>(head, 8);
        for (; count && node && node != head; --count, node = read<void *>(node, 8)) {
            auto result = read<void *>(node, 16);
            if (!result) return {-1, -1};
            if (auto u = resultUnit(result)) c = grid(u, attack != nullptr, backslash);
        }
        if (count || node != head) return {-1, -1};
        return c;
    }

    bool hit(void *frame, bool backslash) const {
        if (!frame) return false;
        auto ticket = read<void *>(frame, 144);
        if (!ticket || !read<void *>(frame, 136) || !read<void *>(frame, 160)) return false;
        auto &step = *reinterpret_cast<int *>(static_cast<unsigned char *>(frame) + 96);
        int index = origin(ticket, backslash, true).diagonal(step, backslash);
        if (index < 0) {
            // Preserve daOff/efOn state on a frame with no possible targets.
            setParam(frame, 2);
            return true;
        }
        struct Restore {
            int &slot;
            int saved;
            ~Restore() { slot = saved; }
        } restore{step, step};
        step = index;
        fixed(frame);
        return true;
    }

    void play(void *frame, FrameFn original) const {
        if (!frame) return;
        auto &args = *reinterpret_cast<Words *>(static_cast<unsigned char *>(frame) + 72);
        if (args.size() < 3 || args[2].empty() || (args[2][0] != 's' && args[2][0] != 'b')) {
            original(frame);
            return;
        }
        // CN's original selector alphabets lack s/b. Keep all its layer,
        // priority and animation flags and substitute only the cell.
        auto ticket = read<void *>(frame, 144);
        if (args.size() < 4 || args[1].size() < 3 || !ticket || !read<void *>(frame, 136) ||
            !read<void *>(frame, 176) || !frameTarget(frame)) return;
        bool backslash = args[2][0] == 'b';
        long step = std::strtol(args[2].c_str() + 1, nullptr, 10);
        int index = origin(ticket, backslash, false).diagonal(step, backslash);
        if (index < 0) return; // CN uses a nine-entry field position table.
        struct Restore {
            Words &args;
            std::string *begin;
            std::string saved;
            ~Restore() {
                if (args.data() == begin && args.size() >= 3) args[2].swap(saved);
            }
        } restore{args, args.data(), {'f', char('0' + index)}};
        args[2].swap(restore.saved);
        original(frame);
    }
};

inline bool attack(std::uintptr_t base, void *frame, bool backslash) {
    return base && Attack63::native(base).hit(frame, backslash);
}
inline void playUnit(std::uintptr_t base, void *frame) {
    if (base) {
        auto cn = Attack63::native(base);
        cn.play(frame, cn.unit);
    }
}
inline void playField(std::uintptr_t base, void *frame) {
    if (base) {
        auto cn = Attack63::native(base);
        cn.play(frame, cn.field);
    }
}
}
