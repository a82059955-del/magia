"""python3 tools/test_cn_text57.py <staged www/magica>"""
import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from cn_text57 import FACE, PROFILES, coverage, font_gaps


def check_native():
    with TemporaryDirectory() as tmp:
        app = Path(tmp)/'Game.app'
        web = app/'offline-web/www/magica'
        for folder in [app/'fonts', web/'fonts', web/'talk']:
            folder.mkdir(parents=True)
        ui = app/'fonts'/FACE
        ui.write_bytes(b'native')
        (web/'fonts'/FACE).write_bytes(b'staged')
        (web/'talk/lines.js').write_text('甲♪', encoding='utf8')
        extra = set(map(ord, '甲♪IVⅣ'))
        with patch('cn_text57.coverage', side_effect=[set(map(ord, '甲IV私')), extra]):
            gaps, folds = font_gaps(web)
            assert set(gaps) == set('♪Ⅳ') and folds == {'Ⅳ':'IV'}
            assert ui.read_bytes() == b'native'
        with patch('cn_text57.coverage', side_effect=[set(map(ord, '甲IV')), extra]):
            assert font_gaps(web) == ('', {})
            assert ui.read_bytes() == b'staged'


def check_staged(web):
    for path, field in PROFILES.items():
        assert ('window.mgDescription57('+field+')') in (web/'template'/(path+'.html')).read_text(encoding='utf8')
    points = coverage(web/'fonts'/FACE)
    assert set(map(ord, '♪Ⅳ𫚕')) <= points
    entry = (web/'entry.js').read_text(encoding='utf8')
    helper = entry[entry.index('window.mgDescription57='):entry.index('const mgCharacter38=')]
    boot = (Path(__file__).resolve().parents[1]/'original/cn-offline/MagiaWebBoot.js').read_text(encoding='utf8')
    battle = boot[boot.index('const suspect32='):boot.index('async function prepareBattle32')]
    jquery = (web/'js/libs/jquery-3.7.1.min.js').read_text(encoding='utf8')
    tables, _ = json.JSONDecoder().raw_decode(jquery.split('var cn = ', 1)[1])
    descriptions = [item['description'] for table in ('charaList','doppelList','enemyList','pieceList')
                    for item in tables[table].values() if '@' in item.get('description', '')]
    assert descriptions
    subprocess.run(['node'], input='const window={}, assert=require("node:assert/strict");\n'+
                   helper+'\n'+battle+'\nconst cases='+json.dumps(descriptions)+';\n'+r"""
for(const text of cases)assert.equal(window.mgDescription57(text),text.replace(/[@＠]/g,'<br>'))
const text='邮件 x@example.net @name<br>身份＠姓名@职业'
assert.equal(window.mgDescription57(text),'邮件 x@example.net @name<br>身份<br>姓名<br>职业')
const skill={memoriaId:1502113,type:'SKILL',name:'攻击[Ⅳ]',description:'[Ⅵ]！',artList:[310201103]}
const data={artList:[{artId:310201103,code:'BUFF',target:'SELF',sub:'ATTACK',effect:100,turn:1}],
            memoriaList:[skill]}
const saved=JSON.stringify(data)
window.mgGlyphs57={'Ⅳ':'IV','！':'!'}
assert.deepEqual(questEffects32(data,1).memoriaList[0],{...skill,name:'攻击[IV]',description:'[Ⅵ]!'})
delete window.mgGlyphs57
assert.deepEqual(questEffects32(data,1).memoriaList[0],skill)
assert.equal(JSON.stringify(data),saved)
console.log('V57 mixed descriptions',cases.length,'and isolated native labels passed')
""", text=True, check=True)


if __name__ == '__main__':
    check_native()
    check_staged(Path(sys.argv[1]))
