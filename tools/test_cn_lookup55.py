"""Read-only arm64 lookup checks. Run python3 tools/test_cn_lookup55.py <CN build 92>."""
from pathlib import Path
import struct
import sys


def check(game):
    def expect(pc, actual, wanted):
        if actual != wanted:
            raise AssertionError(f'CN resource lookup changed at {pc:#x}: {actual!r} != {wanted!r}')

    def code(pc, *words):
        expect(pc, struct.unpack_from(f'<{len(words)}I', game, pc), words)

    def call(pc, target):
        code(pc, 0x94000000 | (((target - pc) // 4) & 0x3ffffff))

    def pointer(pc):
        return struct.unpack_from('<Q', game, pc)[0] - 0x100000000

    def literal(pc, value):
        expect(pc, game[pc:pc + len(value) + 1], value + b'\0')

    def invoke(load, branch, slot, reg=9):
        # ldr xReg, [x8, #slot] followed by blr xReg.
        code(load, 0xf9400100 | (slot // 8 << 10) | reg)
        code(branch, 0xd63f0000 | (reg << 5))

    # FileUtilsApple vtable, after the two ABI header words.
    for slot, target in (
        (40, 0x97322c), (56, 0x9735e4), (64, 0x9737b0), (80, 0x9743c4),
        (136, 0x974fe0), (168, 0xa0cf5c), (312, 0x9754d8),
        (520, 0x9741b8), (528, 0xa0d3b4),
    ):
        pc = 0xfdc9d8 + 16 + slot
        expect(pc, pointer(pc), target)

    # AppDelegate pushes the two download paths in this order before MainScene.
    # x21 holds "Madomagi" in little endian. The first path adds 32 to the M.
    code(0x194ef0, 0xd28c29b5, 0xf2adec95, 0xf2cc2db5, 0xf2ed2cf5)
    code(0x195070, 0x52800108, 0x39005fe8, 0x910082a8)
    code(0x1950b8, 0x52800228, 0x39005fe8, 0x52800ca8, 0x790023e8,
         0xb0006368, 0x9128c508)
    literal(0xe02a31, b'madomagi/resource')
    for pc in (0x19506c, 0x1950b4, 0x195108):
        call(pc, 0xa0cd5c)  # FileUtils::getInstance
    invoke(0x195088, 0x195094, 168)
    call(0x1950a0, 0x19530c)
    invoke(0x1950dc, 0x1950e8, 168)
    call(0x1950f4, 0x19530c)
    invoke(0x195110, 0x195118, 136, 8)
    call(0x195160, 0x257af8)
    # Startup can run while the background importer is still working.
    call(0x257c30, 0x257d80)  # MainScene::createStartSceneLayer
    for pc, index in ((0xe049a4, 1), (0xe049bf, 2), (0xe049da, 3)):
        literal(pc, f'package/startup/logo0{index}.png'.encode())
    call(0x21eff0, 0xc4068)  # TopSceneLayer::initArmature probes the local file
    call(0x21f014, 0x2c2e80)
    literal(0xe0de38, b'package/loading/loading_icon.png')
    literal(0xe0de59, b'package/loading/loading_char.png')

    # getDownloadResourcePath uses NSApplicationSupportDirectory (14), user domain.
    code(0xa0cf78, 0x528001c0, 0x52800021, 0x52800022)
    call(0xa0cf84, 0xce473c)
    code(0xa0cfd4, 0xb00030c2, 0x9105a042)
    literal(pointer(0x1025168 + 16), b'%@/%@/')

    # setSearchPaths clears cached hits and appends the default root last.
    call(0x97501c, 0x979608)
    code(0x975020, 0x91012274)
    code(0x97502c, 0xa9466275)
    call(0x975198, 0x972bc4)
    code(0x9751c8, 0x37000099, 0x9101e261)
    call(0x9751d4, 0x972bc4)
    # fullPathForFilename walks that vector and caches the first resolved path.
    call(0x97445c, 0x97b410)
    code(0x9744ac, 0xa944e6b7)
    invoke(0x9744cc, 0x9744e4, 520)
    code(0x974518, 0xb5000288)
    code(0x974528, 0x910062f7, 0xeb1902ff, 0x54fffc61)
    call(0x974574, 0x9745f8)
    invoke(0x9742fc, 0x974310, 528)
    code(0xa0d3e4, 0x7100bd1f, 0x54000361)  # leading '/'
    code(0xa0d42c, 0x90003928, 0xf9466501)
    literal(pointer(0x1131cc8), b'fileExistsAtPath:')
    code(0xa0d4a8, 0xf0003928, 0xf9451501)
    literal(pointer(0x1134a28), b'pathForResource:ofType:inDirectory:')

    # Live2D v2 PlatformManager::loadLive2DModel -> loadBytes -> getFileData.
    invoke(0x2c53f8, 0x2c5400, 32, 8)
    expect(0xf67a60, pointer(0xf67a60), 0xbd90c)
    invoke(0xbd928, 0xbd930, 16, 8)
    expect(0xf67a50, pointer(0xf67a50), 0xbd808)
    invoke(0xbd894, 0xbd8ac, 64, 8)
    invoke(0x9737ec, 0x9737fc, 56, 8)
    invoke(0x973624, 0x973630, 80)  # getContents -> fullPathForFilename

    # StoryEffectUnit resolves ExportJson through CacheManager before loading.
    call(0x10210c, 0xe7b3c)
    call(0x10211c, 0x2c2e80)
    code(0x278654, 0x90005c80, 0x91046800)
    literal(0xe0811a, b'general/')
    call(0x278680, 0xe7b3c)  # StoryBgUnit::setCameraPanEffect
    call(0x2786b0, 0x2c2e80)
    invoke(0x2c2ea8, 0x2c2eb4, 80)
    invoke(0x2c2ec0, 0x2c2ec8, 312, 8)
    call(0x2c302c, 0x944aa4)
    # Both SPFX file callbacks use FileUtils, including linked resources.
    code(0x53e98, 0x100011e9, 0xd503201f, 0x10001f0a, 0xd503201f, 0xf90037e9, 0xf9003fea)
    call(0x53f1c, 0x446744)
    call(0x543d0, 0x540d4)
    invoke(0x5417c, 0x5418c, 80)
    invoke(0x541a8, 0x541b4, 40)
    invoke(0x973264, 0x973274, 56, 8)

    # CRI initialization uses getResourcePath, BGM and voice resolve directly.
    call(0x26feec, 0x1f780c)
    call(0x26ff5c, 0x1f780c)
    call(0x1f7820, 0xa0cd5c)
    code(0x1f7828, 0xf9402902)
    code(0x1f783c, 0xd61f0040)
    invoke(0x271140, 0x271150, 80)
    invoke(0x2735e8, 0x2735f8, 80)
    call(0x153a24, 0x8ffcc)  # CriMovieLayer::addFilePath
    invoke(0x8fff4, 0x90000, 80)
    invoke(0x9000c, 0x90014, 312, 8)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    check(Path(sys.argv[1]).read_bytes())
    print('CN build 92 resource lookup OK (FileUtils, Live2D v2, story, SPFX, CRI)')
