# SPDX-License-Identifier: GPL-3.0-only
"""Keep CN92's own pause, status, help and retire UI for offline Mirrors."""
from hashlib import sha256
from pathlib import Path
from struct import pack_into, unpack_from
import sys

from cn_battle_v61 import stage as previous
from cn_draws60 import BASE, _branch

# V60 uses the first 96 bytes of padding and three zero-filled pointer slots.
# The next word is a pointer to the native prompt during an offline match.
# Null preserves the original decisions and strings in every other scene.
CODE, END, PROMPT = 0x4060, 0x40C0, 0x11F83B8
REGIONS = (
    # CN92 replay listener, armature, native two-button modal and scene ownership.
    (0x55c8, 0x55d0, 'b0360005080f14ed19be84f12c62fe0a0e03ebda6c8ab5217362a93dc4f3a5a5'),
    (0x5f4c8, 0x5f708, '973b053d2f8cc924131b2d5d4eb3126502daf255556adcd3f981f872d432a6e7'),
    (0x5f78c, 0x5f7b8, '912243cbbed391a055e9e07e0556a3daea734e9abfc522c46fd90c6cc8029cfb'),
    (0x5fea0, 0x5fea8, '55c912a1dbd9123581f7a0ef324688dc7c5a41a0641b32fbd398102038037dda'),
    (0x630f4, 0x631ec, 'c7591ff0fdb5501a9d91ec394f1f5b06dc8d9fc31a817291aad660fdad1adf74'),
    (0xc03f4, 0xc0444, '6ade6738e687c04cedf711031547d3ce155b0a022709c13c7e98f10bbab77185'),
    (0xc132c, 0xc1590, 'a1937ea5f13db5aa6a3bd5b3432b38caf90786c7877d32a4e66cc6d801428134'),
    (0xe0288, 0xe0788, '0df0d760c1299b4b12e332600597c5b241bc696c1ad31cef7ebe91ea316d886f'),
    (0xe0c7c, 0xe0d18, '311bdef8fa4a4499f5f0bcae77668b7441d2dca8741e2ebf950d34bc9aacc838'),
    (0x16fb74, 0x170520, 'f251edcb09c8118050915bd032bcb5858a2c77df298a2e2c38b6abd913c82aec'),
    (0x1d97c8, 0x1d9980, 'f742b01eb1e782c9a89ec01da3bb2395197bfd0cae481baaa1660a58b222c0ce'),
    (0x252308, 0x252388, 'ebf58f91a464fff062072460431abbd5525ee76597a607f1a3fa1b79b69aca68'),
    (0x2525ec, 0x25266c, 'f5fc20e24fb21e40de094f83835ff770ec8fd9d91e870b890f26c7a71b8061b6'),
    (0x253b84, 0x253b8c, '19647f57f48e23c8730ecfc85bdce80bf67ce4eae56e82f97661432fa2018025'),
    (0x27f340, 0x27f380, '1f308b71cb3e1cdef5213eb0332768d900b4311f5e233e3b09c1442c155ff924'),
    (0x2c2e80, 0x2c318c, '21f34248136a2a5ba60024341ac18e11e9002a470c72c216b9ae19f26ed84f18'),
    (0x943b1c, 0x943b68, 'bdafef229671629ec128dfd2b17f36fab7de28c44d52474798b05a1f5e71ac7c'),
    (0x9443f8, 0x944418, 'c8fd66136e38dc916a55596ad05ff74de5dd39d43b19b45ee9afb404c9cb8360'),
    (0x94af08, 0x94afec, 'ed0aec73b873a078e37ac98f2ff573f7428481a0a6a28506b42afed67748e6f2'),
    (0x9513d4, 0x951444, 'abe40d2c45755ed05f94226d45f20e9ec2344ef6d089b0a2676070425aba0c4a'),
    (0x9534a0, 0x9534c4, '80f24d85c15e50af71d7d91e2d285dd8d7cdf03d6ac11b4100a8750004159393'),
    (0x9607a4, 0x9607d8, '406fd65ec16d70363fd3411f6c6cb6b389e7b93d8cb3a13f80796c0e4717a4b9'),
    (0x9608dc, 0x960920, '20c7fe720fc4ba3021f65804b410de593bbb21c51305a9538ae5ee14f61169c4'),
    (0x960a34, 0x960a6c, '7d04688bc7013fd92c33a0db199ef4a3a1537c07a54a8bb9a2dbb1822173b6ed'),
    (0x96195c, 0x96196c, '003c0d2fa97ae47d8e7eae7624b171f605e126d29808cae0efa83ecf861da390'),
    (0x9eae8c, 0x9eaf60, 'ed04393a3a8053c6b4d1ad38ba3f1aeac21b4cf31d206bec678b13549fa934b8'),
    (0xcef4c8, 0xcef4cc, '75e253f50979177eba47b2d0805ad36038789108924514d2a761a70de057d16f'),
    # CN92 replay caption nodes, TTF factory and armature display slots.
    (0x94bf10, 0x94bf30, '10b275850657bbfa74f9dfd98ded8b86551f23b1afbafa885a9064ab9b6984a6'),
    (0x986de8, 0x986eb4, 'ec4c2492777c84a143e5b863561ea894656550d5c985b4f15037928328afc721'),
    (0x95fdf4, 0x95fe80, 'e4a2a2b48e8f1e2155b035a55bbb985a3ff5f3a55a6abdadffdb5b181ec9bd23'),
    (0x960a6c, 0x960ac4, '558d469e04b2a415d8b2596c3b2c0939ac876b44174eaa66f0ba996110b74a3b'),
    (0x9632f0, 0x96331c, '1752393aa04238d1093d4506dee0c639a6b446feb2c9fd19fce3369d602e76a9'),
    (0x96196c, 0x9619b4, '0eb4a88229ad9237c658299efb4a91c61fe2547c7f84870510cb74e73814c7a9'),
    (0x9ac4b8, 0x9ac4c0, '1abcacd7f19f5883e5e6306404f0acb0a34790f3dd755cc2016507dd174d3865'),
    # CN92 live Mirrors and native pause / resume.
    (0x5f708, 0x5f78c, '96940dbc1c424d131ab252fe10b63df00fb71d59ea680a5239782f488782f727'),
    (0x60d30, 0x6119c, '087b84ebed8f70373a4570e68a6e2e1ed21aeb134b46c51393671e334fc4d99d'),
    (0x61ba8, 0x61f40, '42db1132d7349b9506c4739fe15c09956a48a8c3a174714f60b933407bdfda58'),
    (0x62354, 0x623e8, '0fd7d95e75ecbb82c37a27c4b70c5f08fdcf931430ed11d3471cca7531cd39b1'),
    (0x62ccc, 0x62da4, 'a3cb4493972678630ce56a3a5572f8d315affbb435d85ca20a13326c8ed6bbb3'),
    (0xc2224, 0xc2480, 'd565fc1637c2175ef73a74ce28c92c779d163f61c5b25d21fe31afe1d19cb1f2'),
    (0x1211a8, 0x121308, 'b223e2705dc4b5414316b33558c8c8121351a76f1c0c2e2a70fb02383ad8e773'),
    (0x17cdb4, 0x17d1a0, '6d44e4d44183b6b98f5910eb109f6ba58d90652c1c4ba99c454362159b56b1d3'),
    (0x17de98, 0x17df08, 'a0a0ce706d939c0e0b4b79a2b26cadd434ca0be7dadadd03c5efaaed79c67912'),
    (0x17e234, 0x17e2b8, 'd19b4516bf36ed3a0f864139fa2d3bdbd9142497d3939278f253ffa74bbc61ef'),
    (0x1e3e98, 0x1e42a0, '9c5abe2cea5c9c1218a7a924196ce61dfd1705bebd28423115efa9d5477082e6'),
    (0x1e4550, 0x1e45a4, '2148f31d7986ad36dbdafac010be7fbbbd77f9250cbd525d569ced71c56b8169'),
    (0x252754, 0x2527b0, '9039e99e0fc92e31236d3015db857916c940fcbf6774f44d40417ba73ce3207c'),
    (0x252ad4, 0x252b0c, 'b27cd40ef854c94e739752c4086d99f85c120bb9fa4c8c34b9455431627c75fb'),
    (0x252f88, 0x252fb0, 'c1164b5fcd65d6652551174a8b208e41b32f5906ac1a85d46cea37d2d73a09a7'),
    (0x27ea08, 0x27eb2c, '1289bef345274cb9f3ae60c0b994adf9bdc47f7f781dc5bb06d16a92e1877f5c'),
    (0x27ec2c, 0x27ec58, '2ea8e521c5a351217cac927f1cd1de88b7e19972ed83753d276229443cce98f9'),
    (0x27ed1c, 0x27eda0, 'be0defbecc3fc99a25f917669a7e046c515aaa44e7414d490ef718f1951aebd0'),
    (0x27ee6c, 0x27f048, '49b009f698b84e7e4ade53687f5e46c1354e1ad50029a8206976d7160d634151'),
    (0x282c80, 0x282e18, 'c7428ffe2c1dd7acf465f04eb9ab84d061b58ae773a6b5b7e1e201beffbb0daf'),
    (0x9a0f70, 0x9a1140, 'c325a115dc999e401acc14534a0d44393870df8b104eeaed2531713cc3074405'),
    (0x9a2c88, 0x9a2d58, '33aef5b8ac33d7219661a458a062fc5ba33a501a4a8c72368d030b140fc7cad2'),
    (0xe03ee7, 0xe03f2e, '8c7514230cb499adc279447af324607fb797e6fe252d63b3edf4f9258e2864aa'),
    (0xfd38a8, 0xfd3e08, '58d24c29b25f72eff23754f771cfeb88aac4280fc87644fbe53b6e0c379e683d'),
)


def check_layout(out):
    for start, end, expected in REGIONS:
        if sha256(out[start:end]).hexdigest() != expected:
            raise ValueError(f'Unexpected CN92 battle menu at {start:#x}')
    # previous() already verifies the load commands, architecture and UUID.
    cursor, found = 32, set()
    for _ in range(unpack_from('<I', out, 16)[0]):
        cmd, length = unpack_from('<II', out, cursor)
        if cmd == 25:
            name, vm, size, file, used, _, access, count = unpack_from('<16s4Q3I', out, cursor+8)
            if name.rstrip(b'\0') == b'__TEXT' and vm == BASE and not file and used >= END and access == 5:
                found.add('text')
            if name.rstrip(b'\0') == b'__DATA' and vm+used <= BASE+PROMPT <= vm+size-8 and access == 3:
                found.add('data')
            for p in range(cursor+72, cursor+72+count*80, 80):
                addr, span = unpack_from('<QQ', out, p+32)
                for start, end in ((CODE, END), (PROMPT, PROMPT+8)):
                    if addr < BASE+end and addr+span > BASE+start:
                        raise ValueError('Occupied CN92 offline menu region')
        cursor += length
    if found != {'text', 'data'} or cursor > CODE or any(out[CODE:END]):
        raise ValueError('Unexpected CN92 menu layout')


def stage(game):
    out = previous(game)
    check_layout(out)
    # These short blocks are called on the same main thread that binds and
    # clears the scene. x16 is scratch. Branches do not disturb NZCV, LR or SP.
    page = 0x90008fb0  # adrp x16, page of PROMPT from page of CODE
    read = 0xf9400210 | (((PROMPT & 4095) // 8) << 10)  # ldr x16, [x16, #952]

    def redirect(pc, block, *words, link=False):
        if len(words) != 6 or not CODE <= block <= END-24:
            raise ValueError('Bad CN92 menu block')
        pack_into('<I', out, pc, _branch(pc, block, link))
        pack_into('<6I', out, block, *words)

    # QbModel::setEnabledButtons. Retain the prologue and director vetoes,
    # pause/resume and every original setEnabledButtons(false) transition.
    redirect(0x1212cc, 0x4060, page, read, 0x1a9f97f5,  # cset w21, hi (original)
             0xb4000050, 0x2a1403f5,                  # cbz x16, +8; mov w21, w20
             _branch(0x4074, 0x1212d0))
    # QbView::checkMenu. Only its ArenaNormal query may return false here.
    redirect(0x62cf8, 0x4078, page, read, 0xb5000050,  # cbnz x16, +8
             _branch(0x4084, 0x1211a8), 0x52800000, 0xd65f03c0, link=True)
    # QbModel::isDisabledRetire. Allow type 1, keeping the last-wave death
    # guard, tutorial and type 5. The original comparison flags are live.
    redirect(0x121214, 0x4090, page, read, 0x5280054a,  # mov w10, #42
             0xb4000050, 0x5280050a,                  # cbz x16, +8; mov w10, #40
             _branch(0x40a4, 0x121218))
    # QbWindowRetire::setup. Use the original Chinese label and button
    # callbacks. EXP, CC and treasure do not describe either Mirrors mode.
    redirect(0x1e4254, 0x40a8, page, read-14, 0xb5000062,  # ldr x2; cbnz x2, +12
             0xf0006fe2, _branch(0x40b8, 0x1e4258),  # adrp x2, 0xe03000; original add
             _branch(0x40bc, 0x1e425c))
    return out


if __name__ == '__main__':
    data = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(data)
    print('V62 verified CN92 menu, pause, native retirement and replay exit')
