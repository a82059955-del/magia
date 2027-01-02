# SPDX-License-Identifier: GPL-3.0-only
"""Run with CN92 [source.ipa or android.apk ...]. Exercise the ARM64 SP
effect setup, optional attachments and frame callback, without a renderer.
"""
import json
from pathlib import Path
import sys
from zipfile import ZipFile

from unicorn import UC_ERR_READ_UNMAPPED, UC_HOOK_CODE, UcError
from unicorn.arm64_const import (
    UC_ARM64_REG_LR as LR, UC_ARM64_REG_PC as PC, UC_ARM64_REG_SP as SP,
    UC_ARM64_REG_X0 as X0, UC_ARM64_REG_X1 as X1, UC_ARM64_REG_X2 as X2,
    UC_ARM64_REG_X3 as X3, UC_ARM64_REG_X8 as X8, UC_ARM64_REG_X19 as X19,
    UC_ARM64_REG_X23 as X23)

from cn_battle_v63 import SLOT
from cn_charge7120 import START, REGIONS, apply_charge_combo
from cn_draws60 import BASE
from cn_story719 import stage
from test_cn_connect7118 import STACK, Tickets

NUMBER = 'sp_charge_combo_nm00'


def asset_layout(path):
    with ZipFile(path) as archive:
        name, = [s for s in archive.namelist() if s.endswith('/qb_ef_sp_combo/qb_ef_sp_combo.ExportJson')]
        data = json.loads(archive.read(name))
    movie, = [m for a in data['animation_data'] for m in a['mov_data'] if m['name'] == 'sp_charge_combo']
    events = [f['fi'] for track in movie['mov_bone_data'] for f in track['frame_data']
              if f.get('evt') == 'setChargeCount']
    assert events and max(events) < movie['dr']
    bones = {b['name'] for a in data['armature_data'] for b in a['bone_data']}
    print(f'{Path(path).name}: number bone={NUMBER in bones}, setChargeCount={events}')
    return NUMBER in bones


class Combo(Tickets):
    def __init__(self, image):
        super().__init__(image)
        self.heap = 0x30000000
        self.scene, self.effect, self.rig, self.bone = [self.alloc(0x400) for _ in range(4)]
        self.table, self.ui, self.label, self.manager = [self.alloc(0x600) for _ in range(4)]
        self.put(self.scene+0x38, self.ui)
        self.put(self.rig, self.table)
        self.put(self.effect, self.table)
        self.put(self.bone+0x2c8, self.manager)
        # Cocos virtual calls plus the optional bound observation slot.
        for offset in (0x540, 0x550, 0x580):
            self.put(self.table+offset, BASE+offset)
        for pc in (0x540, 0x550, 0x580, 0x600, 0x20d56c, 0x9a8434, 0x9f9330, 0x986de8,
                   0xce5084, 0xce4eec, 0xce4e44, 0xa04188, 0xce4ef8, 0xce4eb0, 0xce509c,
                   0xce4b68, 0x2b8820, 0x71d88):
            self.cpu.hook_add(UC_HOOK_CODE, self.external, begin=BASE+pc, end=BASE+pc)

    def short_string(self, where, data):
        self.cpu.mem_write(where, data.ljust(23, b'\0')+bytes([len(data)]))

    def external(self, cpu, address, size, user):
        pc, obj, arg = address-BASE, self.read(X0), self.read(X1)
        result = 0
        if pc == 0x71cf8:
            return  # run QbTicketAttack::action through applyChain
        if pc == 0x71d88:
            self.write(PC, BASE+0x71e1c)  # skip actual damage and playback
            return
        if pc == 0x600:
            self.events.append((arg, bool(obj)))
        elif pc == 0x20d56c:
            assert cpu.mem_read(self.read(X2), 15) == b'qb_ef_sp_combo\0'
            assert cpu.mem_read(self.read(X3), 16) == b'sp_charge_combo\0'
            result = self.effect
        elif pc == 0x580:
            assert obj == self.rig
            result = self.rig + 128
        elif pc == 0x9a8434:
            assert obj == self.rig + 128 and self.ptr(arg+8) == self.scene
            self.listener = self.alloc(16)
            self.put(self.listener, self.ptr(arg), self.scene)
        elif pc == 0x540:
            assert obj == self.rig and cpu.mem_read(arg, 21) == NUMBER.encode()+b'\0'
            result = self.bone if self.number else 0
        elif pc == 0x550:
            assert (obj, arg) == (self.effect, 1)
            self.visible = True
        elif pc == 0xce4e44:  # ostream << bonus
            self.text = str(arg).encode()
        elif pc == 0xa04188:
            self.short_string(self.read(X8), self.text)
        elif pc == 0x986de8:
            assert cpu.mem_read(obj, len(self.text)) == self.text
            result = self.label if self.font else 0
        elif pc == 0x9f9330:  # run Bone::addDisplay itself before stubbing DisplayManager
            assert obj == self.manager and arg == self.label and self.read(X2) == 0
            self.attached += 1
        elif pc == 0xce4b68:  # std::string::compare
            result = int(cpu.mem_read(obj, 14) != cpu.mem_read(self.read(X3), 14))
        elif pc == 0x2b8820:
            assert obj == self.ui
            self.counts.append(arg)
        elif pc not in (0xce5084, 0xce4eec, 0xce4ef8, 0xce4eb0, 0xce509c):
            return super().external(cpu, address, size, user)
        self.write(X0, result)
        self.write(PC, self.read(LR))

    def select(self, actors=(1, 1, 1), discs=(5, 5, 5), donor=-1):
        home, away = self.alloc(0x400), self.alloc(0x400)
        self.logic, results, manager = self.alloc(0x300), self.alloc(72), self.alloc(80)
        self.put(self.logic+120, results, results, results+72)
        for camp, opponent in ((home, away), (away, home)):
            self.put(camp, BASE+0xf66b10, self.logic)
            self.put(camp+0xb0, opponent)
        self.put(home+24, manager)
        self.party = [self.unit(char, home) for char in (1001, 1010)]
        enemy = self.unit(0, away)
        self.ring(home+32, self.party)
        self.ring(away+32, [enemy])
        for actor in self.party:
            self.put(actor+0x248, actor+0x248, actor+0x248)
            self.put(actor+0xf0, actor+0x530)
            self.put(actor+0x530, 3)
        tickets = [self.alloc(0x130) for _ in range(3)]
        for i, ticket in enumerate(tickets):
            actor = self.party[actors[i]]
            sender = self.party[1-actors[i]] if i == donor else 0
            self.call(0x71c4c, ticket, actor, enemy, sender, discs[i], sender or actor, (1, 3, 4)[i])
        self.ring(manager+16, tickets)
        self.call(0xa8cf8, home)  # QbCamp::checkChainCombo
        if discs == (5, 5, 5):
            assert self.value(home+0xec) == 2
            self.connects = []
            self.call(0x175df8, manager, home)
            assert len(self.connects) == int(donor >= 0) and self.value(home+0xec) == 5
            assert self.value(home+0xf0) == self.value(home+0xf4) == 2
        # Run the native selection logic just after the director returned the camp.
        self.put(self.scene+0xb8, 0)
        self.write(X19, self.scene)
        self.call(0x177e3c, home, end=0x177e98)
        self.write(X23, self.scene)
        return home

    def controls(self):
        for actors, discs, expected in (
            ((1, 1, 1), (2, 5, 4), b'chara_combo'),
            ((1, 1, 0), (5, 5, 5), b'chain_support'),
        ):
            self.select(actors, discs)
            self.cpu.emu_start(BASE+0x178084, BASE+0x20d56c, count=500)
            assert self.read(PC) == BASE+0x20d56c
            assert self.cpu.mem_read(self.read(X3), len(expected)+1) == expected+b'\0'

    def exercise(self, number, *, patched=True, bonus=2, rig=True, font=True, bound=True,
                 actors=(1, 1, 1), donor=-1):
        camp = self.select(actors, donor=donor)
        self.number, self.font = number, font
        self.events, self.counts, self.attached, self.text = [], [], 0, None
        self.visible, self.listener = False, None
        self.put(BASE+SLOT, BASE+0x600 if bound else 0)
        self.put_int(self.effect+0x2b0, 0)
        self.put(self.effect+0x2d8, self.rig if rig else 0)
        if bonus != 2:  # additional check that the label isn't hard-coded
            self.put_int(camp+0xf4, bonus)
        # Start after getEntryTickets with an empty vector to isolate the
        # SP branch, event registration and count label from disc rendering.
        sp = STACK-0x400
        self.cpu.mem_write(sp, bytes(0x300))
        self.write(SP, sp)
        self.write(X23, self.scene)
        self.cpu.emu_start(BASE+0x178084, BASE+0x178fc4, count=4000)
        assert self.read(PC) == BASE+0x178fc4 and self.read(X23) == self.scene and self.read(SP) == sp
        expected = [(92, True)] + ([(93, number)] if rig else [])
        assert self.events == (expected if patched and bound else [])
        assert self.visible == rig and self.value(self.effect+0x2b0) == int(not rig)
        assert self.attached == int(rig and number and font)
        assert self.text == (str(bonus).encode() if rig and number else None)
        if rig:
            event = self.alloc(24)
            self.short_string(event, b'setChargeCount')
            fn = self.ptr(self.ptr(self.listener)+0x30) - BASE
            self.call(fn, self.listener, 0, event, 65, 65)
            assert self.counts == [2] and self.value(camp+0xec) == 5

    def portrait(self):
        for bone, node in ((self.bone, self.label), (0, self.label), (self.bone, 0)):
            self.attached = 0
            self.call(0x178aac, bone, node, 0, end=0x178ab0)
            assert self.attached == int(bool(bone and node))


if __name__ == '__main__':
    raw = Path(sys.argv[1]).read_bytes()
    original = Combo(raw)
    original.controls()
    original.exercise(True, patched=False)
    try:
        original.exercise(False, patched=False)
    except UcError as exc:
        assert exc.errno == UC_ERR_READ_UNMAPPED and original.read(PC) == BASE+0x9ac4b8
        print('Reproduced original CN92 null bone read in Bone::addDisplay')
    else:
        raise AssertionError('Expected a missing number bone to fault on original CN92')
    patched = Combo(stage(raw))
    patched.controls()
    for present in (False, True):
        for donor in (-1, 0, 1, 2):
            patched.exercise(present, donor=donor)
        patched.exercise(present, actors=(0, 0, 0))
        patched.exercise(present, bound=False, bonus=4)
    patched.exercise(True, font=False)
    patched.exercise(False, rig=False)
    patched.portrait()
    for path in sys.argv[2:]:
        patched.exercise(asset_layout(path))
    for address in [START] + [lo for lo, _, _ in REGIONS]:
        image = bytearray(raw)
        image[address] ^= 1
        try:
            apply_charge_combo(image)
        except ValueError:
            continue
        raise AssertionError(f'Unexpected SP layout accepted at {address:#x}')
    print('CN92 SP combo, cut-in continuation, number, portraits and frame callback passed')
