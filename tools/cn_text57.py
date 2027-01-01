"""Use the supplied CN web font in captions and check the staged native UI font."""
import json
import shutil
import struct
import unicodedata
from pathlib import Path

FACE = 'TTZhiHeiGB3-W4.ttf'
# Symbols present in the Android CN supplementary font and actual CN labels.
RANKS = 'ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫ'
WIDTHS = ''.join(chr(c) for c in range(0xff01, 0xff5f))
SYMBOLS = RANKS + WIDTHS + '♪♫♬♩♭♮♯♥★☆⇒⇔≪≫〜・—·∞×𫚕'
PROFILES = {
    'chara/CharaDetail': 'model.chara.description',
    'collection/CharaCollectionDetail': 'model.chara.description',
    'collection/DoppelCollection': 'model.description',
    'collection/EnemyCollection': 'model.description',
    'memoria/MemoriaPopup': 'model.piece.description',
}


def coverage(path):
    """Unicode cmap, including supplementary planes. Never infer coverage from a filename."""
    data = path.read_bytes()
    if data[:4] != b'\x00\x01\x00\x00':
        raise ValueError('not a standalone TrueType font')
    count, = struct.unpack_from('>H', data, 4)
    tables = {tag: data[start:start+size] for tag, _, start, size in
              struct.iter_unpack('>4sIII', data[12:12+16*count])}
    glyphs, = struct.unpack_from('>H', tables[b'maxp'], 4)
    cmap = tables[b'cmap']
    _, count = struct.unpack_from('>HH', cmap)
    points = set()
    seen = set()
    for platform, encoding, offset in struct.iter_unpack('>HHI', cmap[4:4+8*count]):
        if not (platform == 0 or (platform == 3 and encoding in (1, 10))) or offset in seen:
            continue
        seen.add(offset)
        kind, = struct.unpack_from('>H', cmap, offset)
        if kind == 12:
            size, _, n = struct.unpack_from('>III', cmap, offset+4)
            if size != 16+12*n or offset+size > len(cmap):
                raise ValueError('bad Unicode group size')
            end = -1
            for lo, hi, gid in struct.iter_unpack('>III', cmap[offset+16:offset+size]):
                if not end < lo <= hi <= 0x10ffff or gid+hi-lo >= glyphs:
                    raise ValueError('bad Unicode group')
                points.update(range(lo+(gid == 0), hi+1))
                end = hi
        elif kind == 4:
            size, _, twice = struct.unpack_from('>HHH', cmap, offset+2)
            words = struct.unpack_from('>'+str(size//2)+'H', cmap, offset)
            n = twice//2
            end = -1
            for i in range(n):
                hi, lo, delta, shift = (words[7+i], words[8+n+i], words[8+2*n+i], words[8+3*n+i])
                if not end < lo <= hi or shift & 1:
                    raise ValueError('bad BMP segment')
                for cp in range(lo, hi+1):
                    gid = words[8+3*n+i+shift//2+cp-lo] if shift else cp
                    if (not shift or gid) and 0 < ((gid+delta) & 65535) < glyphs:
                        points.add(cp)
                end = hi
        elif kind != 14:
            raise ValueError('unhandled Unicode cmap')
    if not points:
        raise ValueError('empty Unicode cmap')
    return points


def font_gaps(web):
    # Only a repack working copy has this exact layout. Keep source directories
    # intact. No scans of the resource packs.
    web = web.absolute()
    app = web.parents[2]
    ui = app/'fonts'/FACE
    source = web/'fonts'/FACE
    if (app.suffix != '.app' or web != app/'offline-web/www/magica' or
            not source.is_file() or not ui.is_file() or
            any(p.is_symlink() for p in (ui, source, ui.parent, source.parent))):
        return '', {}
    try:
        native, supplied = coverage(ui), coverage(source)
    except (ValueError, KeyError, IndexError, struct.error) as exc:
        print('V57 preserving unrecognized native font', exc)
        return '', {}
    needed = set(map(ord, SYMBOLS + (web/'talk/lines.js').read_text(encoding='utf8')))
    missing = {cp for cp in (needed & supplied) - native if cp >= 32}
    if missing and native <= supplied:
        shutil.copyfile(source, ui)
        print('V57 native UI font uses staged CN glyphs', len(missing))
        return '', {}
    print('V57 preserved native UI font, caption fallback glyphs', len(missing))
    aliases = {}
    for c in RANKS + WIDTHS:
        replacement = unicodedata.normalize('NFKC', c)
        if ord(c) in missing and all(ord(ch) in native for ch in replacement):
            aliases[c] = replacement
    return ''.join(map(chr, sorted(missing))), aliases


def stage_text57(web):
    web = Path(web)
    # These fields are presentation-only. The legacy CardUtil has already
    # expanded some full-width separators. Avoid a blanket replace in JSON,
    # player names, usernames, addresses, existing HTML or battle tables.
    for name, field in PROFILES.items():
        path = web/'template'/(name+'.html')
        raw = path.read_text(encoding='utf8')
        old = '<%= '+field+' '
        if raw.count(old) != 1:
            raise ValueError('V57 description anchor: '+name)
        value = raw.replace(old, '<%= window.mgDescription57('+field+') ')
        path.write_text(value, encoding='utf8')

    entry = web/'entry.js'
    raw = entry.read_text(encoding='utf8')
    anchor = 'const mgCharacter38=(()=>{'
    if raw.count(anchor) != 1:
        raise ValueError('V57 caption anchor')
    helper = r"""
window.mgDescription57=value=>typeof value==='string'?
 value.replace(/＠|@(?=[\u3000-\u9fff\uff01-\uffef“‘…—])|\r\n?|\n/g,'<br>'):value
"""
    from cn_fonts7111 import stage_fonts7111
    stage_fonts7111(web)
    missing, aliases = font_gaps(web)
    if aliases:
        helper += 'window.mgGlyphs57='+json.dumps(aliases, ensure_ascii=True)+'\n'
    gaps = json.dumps(missing, ensure_ascii=True)
    raw = raw.replace(anchor, helper + anchor + '\n const missing57=new Set('+gaps+')')
    raw = raw.replace('if(show(key,window.mgAdded42?.has(key)))',
                      'if(show(key,window.mgAdded42?.has(key)||' +
                      '(missing57.size>0&&Array.from(line(key)).some(c=>missing57.has(c)))))')
    family = 'px/1.4 "MagiReco CN Medium",system-ui,sans-serif'
    entry.write_text(raw.replace('px/1.4 system-ui', family), encoding='utf8')
    talk = web/'talk/talk.js'
    raw = talk.read_text(encoding='utf8')
    talk.write_text(raw.replace('px/1.4 system-ui', family), encoding='utf8')
    gallery = web/'collection.css'
    gallery.write_text('@import url("css/_common/fonts.css");\n'+gallery.read_text(encoding='utf8'),
                       encoding='utf8')
