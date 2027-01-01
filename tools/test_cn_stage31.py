"""Exercise V23 against the current V20 image handler without an IPA or SDK."""
from contextlib import ExitStack
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main
from unittest.mock import patch

import cn_web_v16
import cn_web_v20
import cn_web_v23
import cn_web_v24


class WebStage(TestCase):
    def test_no_reward_rewrite(self):
        with TemporaryDirectory() as root:
            base = Path(root) / 'www/magica'
            (base / 'js/user').mkdir(parents=True)
            settings = base / 'js/user/BackgroundSet.js'
            settings.write_text('b.responseSetStorage(a);new b.PopupClass')
            entry = base / 'entry.js'
            entry.write_text(cn_web_v20.DISPLAY + cn_web_v16.PATCH + """
window.mgBackground98={change,load}
 let gameModel=''
if(host&&!host.isConnected){
           removePartner()
         }else if(!host){}
     window.__mgStory18?.('live',id)
""")
            with patch.object(cn_web_v23, 'previous', return_value=None):
                cn_web_v24.stage(root, audit=False)
            result = entry.read_text()
            self.assertIn(cn_web_v20.DISPLAY, result)
            self.assertNotIn('mgReward20', result)
            self.assertIn('window.mgHomeRefresh23=', result)
            self.assertIn("document.querySelector('#MyPage .live2dArea')", result)
            self.assertIn("target.prepend(engine.view)", result)
            self.assertIn('b.settingThemeInit()', settings.read_text())


    def test_final_story_package(self):
        import plistlib
        import zipfile
        import cn_story31 as story
        import repack_cn_ipa
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            app = root / 'input/Payload/Test.app'
            app.mkdir(parents=True)
            (app / 'Info.plist').write_bytes(plistlib.dumps({'CFBundleExecutable': 'Test'}))
            (app / 'Test').write_bytes(b'test')
            game, lib, ipa = root/'game', root/'MagiaOffline.dylib', root/'test.ipa'
            game.write_bytes(b'game')
            lib.write_bytes(b'library')
            web = root / 'offline-web'
            base = web / 'www/magica'
            files = {
                'entry.js': '/* MG31_NATIVE_STORY */\nif(!document.querySelector("#magiaStory"))start()',
                'index.html': """<script defer src = './intro.js?v=4'></script><script src="entry.js"></script>""",
                story.COMMON: story.OLD_CALLBACK,
                story.TOP: story.OLD_SUCCESS,
                'intro.js': 'legacy', 'adv/index.json': '{}', 'adv/12.json': '{}',
                'resource/scenario/json/adv/scenario_1/123.json': '{}',
            }
            for name, content in files.items():
                (base/name).parent.mkdir(exist_ok=True, parents=True)
                (base/name).write_text(content)
            def finalize(staged, audit, native_catalog=None):
                story.finish_story(Path(staged) / 'www/magica')
            args = ['repack', str(root/'input'), str(game), str(lib), str(ipa), str(web), '--web-v31']
            with ExitStack() as stack:
                stack.enter_context(patch('sys.argv',args))
                stack.enter_context(patch('cn_web_v26.stage',side_effect=finalize))
                for fn in ('cn_offline50.stage_offline50','cn_resources43.stage43','cn_resources43.verify43',
                           'repack_cn_ipa.stage_pages','cn_sd44.verify_native44'):
                    stack.enter_context(patch(fn))
                # This fixture omits the editor and image inputs with stage_pages.
                # The real V51 assets and HTTP responses are tested in test_cn_assets715.
                stack.enter_context(patch('cn_assets715.stage_assets715', return_value={}))
                stack.enter_context(patch('cn_sd44.native44',return_value={}))
                repack_cn_ipa.main()
            prefix = 'Payload/Test.app/offline-web/www/magica/'
            with zipfile.ZipFile(ipa) as z:
                from cn_replay_assets62 import verify_replay_assets62
                verify_replay_assets62(z,'Payload/Test.app/')
                story.verify_story(z, prefix)
                self.assertNotIn(prefix+'adv/12.json', z.namelist())
                self.assertIn(prefix+'resource/scenario/json/adv/scenario_1/123.json', z.namelist())
                self.assertEqual(z.read(prefix+'index.html'), b'<script src="entry.js"></script>')
                self.assertIn(b'watchPuellaHistoriaPrologue', z.read(prefix+story.TOP))
            self.assertEqual((base/'index.html').read_text(), files['index.html'])

    def test_story_reports_all_violations(self):
        import io
        import zipfile
        import cn_story31 as story
        with zipfile.ZipFile(io.BytesIO(), 'w') as z:
            z.writestr('entry.js', 'MG31_NATIVE_STORY MG31_NATIVE_STORY\nshowStory() mgReading magiaStory mgPersonal97')
            z.writestr('index.html', '<script src="intro.js"></script>')
            z.writestr('adv/index.json', '{}')
            for name in (story.TOP, story.COMMON):
                z.writestr(name, '__mgIntroResult18')
            with self.assertRaises(ValueError) as error:
                story.verify_story(z, '')
            for token in ('entry.js:2:1', 'count=2 expected=1', 'showStory(', 'mgReading',
                          'magiaStory', 'mgPersonal97', 'intro.js', 'adv/index.json',
                          story.TOP, story.COMMON):
                self.assertIn(token, str(error.exception))


if __name__ == '__main__':
    main()
