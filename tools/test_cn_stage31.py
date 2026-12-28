"""Exercise V23 against the current V20 image handler without an IPA or SDK."""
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
            self.assertIn('homeCanvas', result)
            self.assertIn('b.settingThemeInit()', settings.read_text())


if __name__ == '__main__':
    main()
