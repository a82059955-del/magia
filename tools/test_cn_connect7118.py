# SPDX-License-Identifier: GPL-3.0-only
"""CN92 ARM64 ticket regression for TU440 and direct triple Charge. Run with
python3 tools/test_cn_connect7118.py /path/to/MagiaCN.patched9 [android189.apk]

Exercise the same three-disc sequences on the original and staged program.
The test covers ticket creation, Connect validation, target selection, CP
and the Charge table. It does not simulate rendering, sounds or combat damage.
"""
from itertools import product
from pathlib import Path
from struct import pack, unpack, unpack_from
from zipfile import ZipFile
import sys

from unicorn import Uc, UC_ARCH_ARM64, UC_MODE_ARM, UC_HOOK_CODE
from unicorn.arm64_const import (
    UC_ARM64_REG_X0, UC_ARM64_REG_X1, UC_ARM64_REG_X2, UC_ARM64_REG_X3,
    UC_ARM64_REG_X19, UC_ARM64_REG_X20, UC_ARM64_REG_X25, UC_ARM64_REG_X28,
    UC_ARM64_REG_LR, UC_ARM64_REG_PC, UC_ARM64_REG_SP, UC_ARM64_REG_S0, UC_ARM64_REG_S8)

from cn_draws60 import BASE
from cn_story719 import stage

STACK = 0x40000000


class Tickets:
    def __init__(self, image):
        self.cpu = cpu = Uc(UC_ARCH_ARM64, UC_MODE_ARM)
        cpu.mem_map(BASE, 0x1204000)
        cpu.mem_write(BASE, bytes(image[:0x1198000]))
        cpu.mem_map(STACK - 0x40000, 0x40000)
        cpu.mem_map(0x30000000, 0x800000)
        self.read, self.write = cpu.reg_read, cpu.reg_write
        for pc in (0xce515c, 0xce512c, 0xc0074, 0xa72b0, 0xa9b70, 0xa7810, 0x1c158c,
                   0x10bc1c, 0x10c060, 0x15f230, 0x23b548, 0xf125c, 0x1dae8c, 0x1db06c,
                   0x71cf8, 0x17620c, 0x293798, 0x23a254, 0x1bb674):
            cpu.hook_add(UC_HOOK_CODE, self.external, begin=BASE+pc, end=BASE+pc)

    def alloc(self, size):
        address = self.heap
        self.heap += (size + 15) & ~15
        assert self.heap < 0x30800000
        return address

    def put(self, address, *values):
        self.cpu.mem_write(address, pack(f'<{len(values)}Q', *values))

    def put_int(self, address, value):
        self.cpu.mem_write(address, pack('<I', value))

    def ptr(self, address):
        return unpack('<Q', self.cpu.mem_read(address, 8))[0]

    def value(self, address):
        return unpack('<I', self.cpu.mem_read(address, 4))[0]

    def ring(self, root, items):
        last = root
        for obj in items:
            node = self.alloc(24)
            self.put(node, last, root, obj)
            self.put(last+8, node)
            last = node
        self.put(root, last)
        self.put(root+16, len(items))

    def unit(self, char_id, camp, active=True):
        unit = self.alloc(0x600)
        self.put(unit, BASE+0xf67760)  # QbUnitPlayer
        self.put_int(unit+16, char_id)
        self.put(unit+0x290, camp)
        self.put(unit+0xa0, unit+0x510)
        self.put(unit+0x510, 1000)  # alive
        self.put(unit+0xb0, unit+0x540)
        self.put(unit+0x540, 2000)  # max HP
        self.put(unit+0x370, unit+0x520)  # isResolvedArts
        if not char_id:
            return unit
        skill = self.alloc(0x200)
        self.put(unit+0x210, skill, self.alloc(24))
        self.put_int(skill+12, 4)  # QbArtUnit::isConnect
        self.put(skill+0xa0, skill+0x1f0)
        self.put(skill+0x1f0, active)
        # 1011022 first Connect arts: Momoko BuffAttack, Iroha HealHp.
        art, behavior, entries = self.alloc(0x100), self.alloc(0x80), self.alloc(8)
        self.put(art, BASE+0xf75018)
        self.put_int(art+0x14, 3)  # CONNECT
        if char_id == 1001:
            self.put_int(art+0xb0, 1)  # HEAL / HP
        self.put(behavior, BASE+(0xfae048 if char_id == 1010 else 0xf5c7a8), art)
        self.put(art+0xf0, behavior)
        self.put(entries, art)
        self.put(skill+0xc0, entries, entries+8, entries+8)
        return unit

    def external(self, cpu, address, size, user):
        pc = address - BASE
        obj = self.read(UC_ARM64_REG_X0)
        result = 0
        if pc == 0x293798:  # observe, then run QbTicketConnect::action
            self.connects.append(obj)
            return
        if pc == 0xce515c:
            result = self.alloc(obj)
        elif pc == 0x23b548:  # no change of the locked enemy
            result = self.read(UC_ARM64_REG_X1)
        elif pc == 0xf125c:  # bypass the director singleton, run getArtTarget
            self.write(UC_ARM64_REG_X3, self.read(UC_ARM64_REG_X1))
            self.write(UC_ARM64_REG_X2, obj)
            self.write(UC_ARM64_REG_X1, self.ptr(obj+0x290))
            self.write(UC_ARM64_REG_X0, self.logic)
            self.write(UC_ARM64_REG_PC, BASE+0x1de160)
            return
        elif pc == 0x1bb674:  # same singleton bypass for getHealTarget
            self.write(UC_ARM64_REG_X0, self.logic)
            self.write(UC_ARM64_REG_PC, BASE+0x1bb690)
            return
        elif pc in (0x1dae8c, 0x1db06c):
            self.ring(obj+24, self.party)
        elif pc == 0x71cf8:  # stop attack tickets before damage and animation
            self.attacks.append(obj)
            result = 1
        elif pc == 0x17620c:  # no counter or pursuit
            self.write(UC_ARM64_REG_PC, BASE+0x1762c4)
            return
        elif pc == 0x23a254:  # neutral getBuffRate(6) for Charge release
            assert obj == self.party[1] and self.read(UC_ARM64_REG_X1) == 6
            cpu.reg_write(UC_ARM64_REG_S0, 0x3f800000)
        # The remaining callbacks stand in for deletion, random masks,
        # counters, recording, applying effects and starting the animation.
        self.write(UC_ARM64_REG_X0, result)
        self.write(UC_ARM64_REG_PC, self.read(UC_ARM64_REG_LR))

    def call(self, start, *args, end=0):
        self.write(UC_ARM64_REG_SP, STACK-256)
        self.write(UC_ARM64_REG_LR, BASE)
        for n, arg in enumerate(args):
            self.write(UC_ARM64_REG_X0+n, arg)
        self.cpu.emu_start(BASE+start, BASE+end, count=100000)
        assert self.read(UC_ARM64_REG_PC) == BASE+end
        assert self.read(UC_ARM64_REG_SP) == STACK-256

    def trial(self, active, reverse, disc, slot, charge):
        self.attacks, self.connects = [], []
        manager, results = self.alloc(80), self.alloc(72)
        self.logic = self.alloc(0x300)
        self.put(self.logic+120, results, results, results+72)
        home, away = self.alloc(0x400), self.alloc(0x400)
        for camp, opponent in ((home, away), (away, home)):
            self.put(camp, BASE+0xf66b10)
            self.put(camp+0xb0, opponent)
        first, second = (1001, 1010) if reverse else (1010, 1001)
        sender, receiver = self.unit(first, home, active), self.unit(second, home)
        self.party = [sender, receiver]
        enemy = self.unit(0, away)
        self.ring(home+32, self.party)
        self.ring(away+32, [enemy])
        self.put(sender+0xf0, sender+0x530)
        self.put(sender+0x530, 3)
        tickets = [self.alloc(0x130) for _ in range(3)]
        for n, ticket in enumerate(tickets):
            self.call(0x71c4c, ticket, receiver, enemy, sender if n == slot else 0,
                      disc if n == slot else 5, sender if n == slot else receiver, n)
        self.ring(manager+16, tickets)
        self.call(0x175df8, manager, home)  # QbTicketManager::analyze
        assert self.attacks == tickets and len(self.connects) == int(active)
        assert self.value(self.ptr(sender+0xf0)) == (0 if active else 3)
        assert self.ptr(self.ptr(sender+0x218)+8) == int(active)
        if active:
            connect, = self.connects
            assert self.ptr(connect+24) == sender
            assert self.ptr(connect+48) == self.ptr(results) == receiver
            assert self.ptr(connect+56) == self.ptr(sender+0x210)
        selected = tickets[slot]
        assert self.ptr(selected+40) == (sender if active else 0)
        assert self.ptr(selected+24) == self.ptr(selected+48) == receiver
        assert self.value(selected+72) == disc
        # Execute the actual conditional Charge path in resolveAttackNormal.
        sp = STACK-256
        self.put(sp+40, home)
        self.put(sp+64, 0)
        self.put_int(sp+76, int(active))
        self.put(sp+80, receiver)
        self.put_int(home+0xec, charge)
        self.write(UC_ARM64_REG_X20, selected)
        self.write(UC_ARM64_REG_X28, 0)
        self.call(0x2bd4cc, end=0x2bd5a4)
        assert self.value(sp+48) == disc
        assert self.value(home+0xec) == (charge if disc == 5 else 0)
        return tuple(self.read(reg) for reg in (UC_ARM64_REG_X19, UC_ARM64_REG_X25, UC_ARM64_REG_S8))

    def run(self):
        self.heap = 0x30000000
        return [self.trial(*args) for args in product(
            (True, False), (False, True), (2, 3, 4, 5), range(3), (0, 1, 3, 20))]


class DirectCharge(Tickets):
    """1011021, turn 4: three support discs with no Connect sender."""

    def __init__(self, image):
        super().__init__(image)
        stop = BASE + 0x71d88  # immediately before damage resolution
        self.cpu.hook_add(UC_HOOK_CODE, self.external, begin=stop, end=stop)

    def external(self, cpu, address, size, user):
        if address == BASE + 0x71cf8:
            return  # execute QbTicketAttack::action, including applyChain
        if address == BASE + 0x71d88:
            ticket = self.read(UC_ARM64_REG_X20)
            self.attacks.append(ticket)
            actor = self.ptr(ticket + 24)
            assert not self.ptr(ticket + 40)
            assert self.value(ticket + 88) == len(self.attacks) - 1
            assert self.value(self.ptr(actor + 0x290) + 0xec) == min(20, self.start + 2 + len(self.attacks))
            assert bool(self.value(ticket + 0x70) & 16) == (self.start + 2 + len(self.attacks) <= 20)
            def scalar(where):
                return unpack('<f', cpu.mem_read(where, 4))[0]
            rate = scalar(self.ptr(actor + 0x3c8)) - scalar(actor + 0x3c0)
            assert abs(rate - self.rate) < 1e-5
            self.write(UC_ARM64_REG_PC, BASE + 0x71e1c)  # skip damage and playback
            return
        super().external(cpu, address, size, user)

    def triples(self, mixed_power):
        self.heap = 0x30000000
        count = 0
        for ids, start in product(product((0, 1), repeat=3), (0, 15, 16, 17, 18, 19, 20)):
            self.attacks, self.connects = [], []
            manager, home, away = self.alloc(80), self.alloc(0x400), self.alloc(0x400)
            for camp, opponent in ((home, away), (away, home)):
                self.put(camp, BASE + 0xf66b10, self.alloc(0x300))
                self.put(camp + 0xb0, opponent)
            self.put(home + 0x18, manager)
            self.party = [self.unit(char, home) for char in (1001, 1010)]
            enemy = self.unit(0, away)
            self.ring(home + 32, self.party)
            self.ring(away + 32, [enemy])
            tickets = [self.alloc(0x130) for _ in ids]
            for actor in self.party:
                self.put(actor + 0x248, actor + 0x248, actor + 0x248)  # no passive arts
            for n, ticket in enumerate(tickets):
                actor = self.party[ids[n]]
                self.call(0x71c4c, ticket, actor, enemy, 0, 5, actor, n)
            self.ring(manager + 16, tickets)
            self.start = start
            self.put_int(home + 0xec, start)
            self.call(0xa8cf8, home)  # QbCamp::checkChainCombo
            puella = len(set(ids)) == 1
            assert self.ptr(home + 0xf8) == (self.party[ids[0]] if puella else 0)
            assert self.value(home + 0xe8) == 5 and self.value(home + 0xf4) == 2
            assert self.value(home + 0xec) == min(20, start + 2)
            self.rate = 1.2 if puella else mixed_power
            self.call(0x175df8, manager, home)
            assert self.attacks == tickets and not self.connects
            count += 1
        return count


if __name__ == '__main__':
    original = Path(sys.argv[1]).read_bytes()
    staged = stage(original)
    expected = Tickets(original).run()
    assert Tickets(staged).run() == expected
    print(f'CN92 original/staged Connect and Charge ticket paths matched in {len(expected)} cases')
    if len(sys.argv) > 2:
        with ZipFile(sys.argv[2]) as apk:
            native = apk.read('lib/arm64-v8a/libmadomagi_native.so')
        # 1.8.9 QbDef::MAX_CHARGE, COMBO_CHARGE_BONUS and DiscChargeDamageTable.
        assert unpack_from('<ii', native, 0x16a5a90) == (20, 2)
        assert native[0x16a5b7c:0x16a5b9c] == staged[0xcef700:0xcef720]
    trials = DirectCharge(original).triples(0.8)
    assert DirectCharge(staged).triples(1.0) == trials
    print(f'CN92 original/staged direct triple Charge tested in {trials} cases each')
