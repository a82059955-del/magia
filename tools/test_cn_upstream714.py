# SPDX-License-Identifier: GPL-3.0-only
"""Compare the iOS service baseline and mobile editor with pinned 1.8.9 releases."""
import argparse
from pathlib import Path
import re
from zipfile import ZipFile

from cn_offline50 import adapt_services, payload
from cn_editor711 import APK_HASH, digest, files

SOURCE_SHA = '8f3b2a74bae588be31378cceb7e7ee6eeee2b293b89a3cf9493569208daeab76'
WEB = Path(__file__).resolve().parents[1] / 'qa/Payload/Magia.app/www/magica'


def check_editor(z, prefix):
    # The generator validates each path, size and the final SHA-256 manifest.
    for _ in files(z, prefix):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='a90ec975 current-source ZIP from the 1.8.9 release')
    parser.add_argument('apk', type=Path, help='b1713001092 release APK')
    parser.add_argument('--web', type=Path, default=WEB, help='unmodified Web46/48 www/magica')
    args = parser.parse_args()
    if digest(args.source) != SOURCE_SHA or digest(args.apk) != APK_HASH:
        raise ValueError('Expected the original Android 1.8.9 source and APK')
    baseline = (args.web / 'engine.js').read_text(encoding='utf8')
    engine = adapt_services(baseline, payload()['modules'])
    names = re.findall(r'factories\["\./([^"]+)"\]', engine)
    if len(set(names)) != 78 or len(names) != 78 or 'offline-transport' not in names:
        raise ValueError('Unexpected service list')
    with ZipFile(args.source) as z:
        for name in names:
            if name == 'offline-transport':
                continue
            body = z.read('offline/src/' + name + '.js').decode('utf8').replace('\r\n', '\n').strip()
            marker = 'factories["./' + name + '"]=function(module,exports,require){\n'
            if not body or not engine.split(marker, 1)[1].lstrip().startswith(body):
                raise ValueError('Different service source ' + name)
        check_editor(z, 'offline/save-editor/')
    with ZipFile(args.apk) as z:
        check_editor(z, 'assets/magia/save-editor/')
    print('1.8.9 verified: 77 upstream module bodies before iOS patches, 1 iOS transport, 3624 editor files')


if __name__ == '__main__':
    main()
