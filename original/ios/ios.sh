#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
app=build/Payload/Magia.app
test -s "$app/www/magica/master.bin"
mkdir -p "$app"
bash ../audio/build.sh
python3 scenarios.py
python3 - <<'PY'
from pathlib import Path
import shutil
base=Path('build/Payload/Magia.app/www/magica')
shutil.copyfile('../interaction/talk.js',base/'talk/talk.js')
engine=base/'engine.js'
prefix=engine.read_text().split('function addRoutes(){')[0]
menu=Path('start.js').read_text().split('function addRoutes(){')[1]
engine.write_text(prefix+'function addRoutes(){'+menu+'\n})();')
shutil.copyfile('voice.js',base/'talk/voice.js')
for name in ['index.html','collection.html']:
 p=base/name
 s=p.read_text()
 if 'talk/voice.js' not in s:
  assert 'talk/talk.js' in s
  p.write_text(s.replace('<script src="talk/talk.js">','<script src="talk/voice.js"></script><script src="talk/talk.js">'))
PY
python3 package_ios.py
