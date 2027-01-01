# SPDX-License-Identifier: GPL-3.0-only
"""python3 tools/test_cn_story_text7114.py CN92.ipa [JP-arm64-native.so] [cn_scenario_update.zip]"""
from collections import Counter
from functools import lru_cache
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import plistlib
import re
from struct import pack, unpack, unpack_from
import sys
from zipfile import ZipFile

from cn_story_text7114 import MESSAGE_AREA, STAGED_SHA, STAGED_HOME_SHA, TEXT_HOME, apply_story_text


def mov_float(image, offset):
    # MOVZ w8, imm16, LSL #16 followed by FMOV of the raw bits.
    word, = unpack_from('<I', image, offset)
    assert word & 0xffe0001f == 0x52a00008
    return unpack('<f', pack('<I', ((word >> 5) & 0xffff) << 16))[0]


def check_native(original):
    image = bytearray(original)
    apply_story_text(image)
    start, end = MESSAGE_AREA
    assert sha256(image[start:end]).hexdigest() == STAGED_SHA
    assert unpack_from('<I', image, 0x12a46c) == (0x1e275000,)  # fmov s0,26
    assert (mov_float(image, 0x12a4d4), mov_float(image, 0x12a4e4)) == (114, 454)
    assert unpack_from('<4f', image, 0xcfe618) == (-207, 30, -222, 20)
    assert unpack_from('<I', image, 0x12a4b8) == (0x52800002,)  # TOP
    anchor, move, store = unpack_from('<III', image, 0x12a490)
    assert (anchor & 0xffe0001f, move, store) == (0xd2e00008, 0x9e670100, 0xfd0017e0)
    assert unpack('<ff', pack('<Q', ((anchor >> 5) & 0xffff) << 48)) == (0, 1)
    step = mov_float(image, 0x12a4c0)
    assert step == 32
    # Label::computeAlignmentOffset (0x9961d8). CENTER offsets the first
    # row by half the unused height. TOP leaves it at the upper anchor.
    old_step = mov_float(original, 0x12a4c0)
    old_anchor, = unpack_from('<f', original, 0xcfe62c)
    old_top = (old_anchor - 1) * 114
    assert abs(old_top + (114 - old_step) / 2 - 26.6) < .001
    assert abs(old_top + 2 * old_step - 2 * step) < 1

    # onTextHome alone: Color4B args, fcmp s8,16, cset ne, add 2. Its
    # existing str w8,[sp] and mov v0,v8 still supply the size and font.
    assert sha256(image[slice(*TEXT_HOME)]).hexdigest() == STAGED_HOME_SHA
    assert unpack_from('<7I', image, 0xb2c08) == (
        0x2a0803fb, 0xb9000be9, 0x1e261000, 0x1e202100, 0x1a9f07e8, 0x11000908, 0xb90003e8)
    assert unpack_from('<I', image, 0xb2c38) == (0x4ea81d00,)
    # Name label, LOG, native wrapping, typewriter and other UI stay intact.
    image[0xb2c08:0xb2c20] = original[0xb2c08:0xb2c20]
    for addr in (0x12a490, 0x12a494, 0x12a4b8, 0x12a4c0, 0x12a4e4):
        image[addr:addr+4] = original[addr:addr+4]
    assert image == original
    for addr in (start, TEXT_HOME[0]):
        image[addr] ^= 1
        before = bytes(image)
        try:
            apply_story_text(image)
        except ValueError:
            assert image == before
        else:
            raise AssertionError('Accepted an unknown label creator')
        image[addr] ^= 1
    return step


def check_resources(ipa, app, step):
    from PIL import Image, ImageFont
    font = ImageFont.truetype(BytesIO(ipa.read(app + 'fonts/TTDaYuanGB3.ttf')), 26,
                              layout_engine=ImageFont.Layout.BASIC)
    assert sum(font.getmetrics()) == step
    for text in ('是的……', '…………', '智能手机为什么这么复杂啊……'):
        assert font.getlength(text) <= 450 and font.getbbox(text)[3] <= step
    path = app + 'package/story/story_ui_sprites00'
    frames = plistlib.loads(ipa.read(path + '.plist'))['frames']
    atlas = Image.open(BytesIO(ipa.read(path + '.png')))
    def numbers(value):
        return tuple(map(int, re.findall(r'-?\d+', value)))
    limits = []
    for key, frame in frames.items():
        if not key.startswith('story_ui_fukidashi_'):
            continue
        # Locate the lower white edge across all 454 body columns, including
        # the angled type-6 background. Account for atlas trimming/rotation.
        x, y, w, h = numbers(frame['frame'])
        left, top, _, _ = numbers(frame['sourceColorRect'])
        width, height = numbers(frame['sourceSize'])
        if frame['rotated']:
            sprite = atlas.crop((x, y, x+h, y+w)).rotate(90, expand=True)
        else:
            sprite = atlas.crop((x, y, x+w, y+h))
        dx, dy = (-207, 30) if key.endswith('_02_r.png') else (-222, 20)
        x0, y0 = width // 2 + dx - left, height // 2 - dy - top
        box = sprite.crop((x0, y0, x0 + 454, y0 + int(step * 3)))
        assert min(channel[0] for channel in box.getextrema()) > 215, key
        for column in range(x0, x0 + 454):
            for row in reversed(range(y0, sprite.height)):
                r, g, b, alpha = sprite.getpixel((column, row))
                if min(r, g, b) > 215 and alpha > 170:
                    limits.append(row + 1 - y0)
                    break
    assert len(limits) == 7 * 454 and min(limits) >= step * 3
    print('CN92 ADV: 7 frames, minimum depth', min(limits), 'three rows', step * 3)
    return font


def check_scenarios(path, font):
    # Estimate glyph wrapping separately from explicit @ breaks. Cocos
    # compares the glyph's right edge (including one atlas pixel), then
    # advances by the font metric. This is not a device rendering test.
    @lru_cache(None)
    def glyph(c):
        mask, offset = font.getmask2(c)
        box = mask.getbbox()
        return int(font.getlength(c)), offset[0] + box[2] + 1 if box else 0

    def rows(text, limit):
        count, x = 1, 0
        for c in text:
            advance, right = glyph(c)
            if c == '@' or (x and x + right > limit and not c.isspace()):
                x = 0
                count += 1
            if c != '@':
                x += advance
        return count

    counts = Counter()
    with ZipFile(path) as src:
        for name in src.namelist():
            if not name.endswith('.json'):
                continue
            data = json.loads(src.read(name))
            story = data.get('story', {}) if isinstance(data, dict) else {}
            for group in story.values() if isinstance(story, dict) else [story]:
                if not isinstance(group, list):
                    continue
                for cue in group:
                    if not isinstance(cue, dict):
                        continue
                    for field in ('textLeft', 'textCenter', 'textRight'):
                        text = cue.get(field)
                        if not isinstance(text, str) or not text:
                            continue
                        text = re.sub(r'\[text\w+:(.*?)\]', r'\1', text)
                        text = re.sub(r'\[[^\]]*\]', '', text)
                        n = rows(text, 454)
                        assert n <= 3, (name, field, text)
                        if name.endswith('/310212-2.json') and '交涉，@' in text:
                            assert rows(text, 450) == 4 and n == 3
                        counts[n] += 1
    assert all(counts[i] for i in (1, 2, 3))
    print('Estimated dialogue rows:', counts)


if __name__ == '__main__':
    with ZipFile(sys.argv[1]) as ipa:
        info, = (p for p in ipa.namelist() if p.count('/') == 2 and p.endswith('.app/Info.plist'))
        app = info.removesuffix('Info.plist')
        executable = plistlib.loads(ipa.read(info))['CFBundleExecutable']
        font = check_resources(ipa, app, check_native(ipa.read(app + executable)))
    for path in sys.argv[2:]:
        if path.endswith('.zip'):
            check_scenarios(path, font)
            continue
        jp = Path(path).read_bytes()
        # Android's underlying JP creator, before StoryBodyLayout overrides.
        assert unpack_from('<I', jp, 0xce89b0) == (0xb2491be9,)  # mov x9,0x3f80000000000000
        assert unpack_from('<I', jp, 0xce89d0) == (0x2a1f03e2,)  # mov w2,wzr
        assert unpack_from('<f', jp, 0x1692be0) == (38,)
        assert unpack_from('<f', jp, 0x16ab288) == (410,)
        print('JP ADV: upper-left anchor, TOP, 38 line height, 410 width')
