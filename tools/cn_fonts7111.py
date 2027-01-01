# SPDX-License-Identifier: GPL-3.0-only
"""Fill gaps in both CN faces without changing the original game strings or fonts."""
from hashlib import sha256
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

from cn_text57 import FACE, coverage

# v71.10 checks only TTZhiHei and refuses to swap it because of its 162
# native-only characters. The ADV/LOG font also has 26 private-use glyphs.
# Keep *every* original glyph, metric, order, font name and layout table.
_NATIVE = {
    'TTDaYuanGB3.ttf': '01bbb65b3b21f8d445fe15412fc3b5864425033f534464be26de0aa7ed8150c0',
    FACE: '01a4be2e5fca489c30219b3bec5edac0b7c98128c5fa629c34a0208ed5b0ba34',
}
_DONOR = 'fa0710a050e8c0c73623d482be4d25a4aed23a8d2fb6056fad79fd98de22289e'
_WHEEL = 'fonttools-4.61.1-py3-none-any.whl'
_WHEEL_SHA = '17d2bf5d541add43822bcf0c43d7d847b160c9bb01d15d5007d84e2217aaa371'
_URL = ('https://files.pythonhosted.org/packages/c7/4e/'
        'ce75a57ff3aebf6fc1f4e9d508b8e5810618a33d900ad6c19eb30b290b97/' + _WHEEL)


def _hash(path):
    return sha256(path.read_bytes()).hexdigest()


def _load(cache):
    # No pip install or Python environment changes. A local wheel also works
    # for an entirely offline first build on both Intel and Apple silicon.
    if not os.environ.get('MG_FONTTOOLS_WHEEL'):
        try:
            import fontTools.ttLib
            return
        except ImportError:
            pass
    wheel = Path(os.environ.get('MG_FONTTOOLS_WHEEL', cache / _WHEEL)).expanduser()
    if not wheel.exists() and 'MG_FONTTOOLS_WHEEL' not in os.environ:
        print('Fetching fontTools once. Offline: MG_FONTTOOLS_WHEEL=/path/to/' + _WHEEL, flush=True)
        with TemporaryDirectory(dir=cache) as tmp:
            path = Path(tmp) / _WHEEL
            subprocess.run(['curl', '-fsSL', '--retry', '3', '--connect-timeout', '40',
                            '--proto', '=https', '--proto-redir', '=https', _URL, '-o', str(path)], check=True)
            if _hash(path) != _WHEEL_SHA:
                raise ValueError('Incomplete or unexpected fontTools wheel')
            path.replace(wheel)
    if _hash(wheel) != _WHEEL_SHA:
        raise ValueError('Expected unmodified ' + _WHEEL)
    sys.path.insert(0, str(wheel.resolve()))


def _merge(native, source, target):
    from fontTools.misc.roundTools import otRound
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    from fontTools.ttLib import TTFont
    from fontTools.ttLib.tables._c_m_a_p import CmapSubtable
    with TTFont(native, recalcTimestamp=False) as dst, TTFont(source) as donor:
        table = dst.getBestCmap().copy()
        src = donor.getBestCmap()
        scale = dst['head'].unitsPerEm / donor['head'].unitsPerEm
        outlines = donor.getGlyphSet()
        for point in sorted(src.keys() - table.keys()):
            # Preserve engine controls, including line breaks. Supplement all
            # other mapped characters, not just those seen in one test chapter.
            if point < 32:
                continue
            old = src[point]
            name = 'supplement%06X' % point
            path = DecomposingRecordingPen(outlines)
            outlines[old].draw(path)
            pen = TTGlyphPen(None)
            path.replay(TransformPen(pen, (scale, 0, 0, scale, 0, 0)))
            dst['glyf'][name] = pen.glyph()
            for tag in ('hmtx', 'vmtx'):
                dst[tag][name] = tuple(otRound(v * scale) for v in donor[tag][old])
            table[point] = name
        bmp = {cp: name for cp, name in table.items() if cp <= 0xffff}
        for sub in dst['cmap'].tables:
            sub.cmap = bmp
        for platform, enc in ((0, 4), (3, 10)):
            sub = CmapSubtable.newSubtable(12)
            sub.platformID, sub.platEncID, sub.language = platform, enc, 0
            sub.cmap = table
            dst['cmap'].tables.append(sub)
        dst['OS/2'].recalcUnicodeRanges(dst)
        dst.save(target)


def stage_fonts7111(web):
    web = Path(web).absolute()
    app = web.parents[2]
    donor = web / 'fonts' / FACE
    if (app.suffix != '.app' or web != app/'offline-web/www/magica' or
            not donor.is_file() or donor.is_symlink() or donor.parent.is_symlink() or
            (app/'fonts').is_symlink() or _hash(donor) != _DONOR):
        return
    cache = Path(__file__).resolve().parents[1]/'build/cn-offline/.fonts7111'
    for name, expected in _NATIVE.items():
        path = app/'fonts'/name
        if not path.is_file() or path.is_symlink() or _hash(path) != expected:
            continue
        cache.mkdir(parents=True, exist_ok=True)
        key = sha256((expected + _DONOR + _hash(Path(__file__))).encode()).hexdigest()
        cached, receipt = cache/(key+'.ttf'), cache/(key+'.sha256')
        if not (cached.is_file() and receipt.is_file() and _hash(cached) == receipt.read_text()):
            _load(cache)
            with TemporaryDirectory(dir=cache) as tmp:
                out = Path(tmp) / name
                _merge(path, donor, out)
                before, after = coverage(path), coverage(out)
                if before | {cp for cp in coverage(donor) if cp >= 32} != after:
                    raise ValueError('Incomplete character coverage: ' + name)
                out.replace(cached)
                receipt.write_text(_hash(cached))
        shutil.copyfile(cached, path)
        print('V71.11 native glyphs', name, 'U+266A=ok', _hash(path)[:16])
