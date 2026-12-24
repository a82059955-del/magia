"""Check the uploaded Android source and run iOS quest tests in temporary storage."""
import argparse
import hashlib
from pathlib import Path
import subprocess
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
WEB = "Payload/Magia.app/www/magica/"
ANDROID = "0b13d42a154d5de15748c03167aaaada8da6fac8ade64f5007af92a34c129dc0"
IOS = ("4dfdf07d36fbf00d9ebfa53744a19bd9cb6dc603382d2eb161e5e796622d5f93",
       "4241de903c48149b39a787e4660545310e7b2a567dd918d3af02eabb570871f0")


def verify(path, expected):
    with path.open('rb') as stream:
        allowed = expected if isinstance(expected, tuple) else (expected,)
        if hashlib.file_digest(stream, 'sha256').hexdigest() not in allowed:
            raise ValueError(f"unexpected input {path.name}")


def run(ipa, source):
    verify(ipa, IOS)
    verify(source, ANDROID)
    with tempfile.TemporaryDirectory() as folder:
        web = Path(folder)
        with zipfile.ZipFile(ipa) as z:
            for name in ('master.bin', 'engine.js'):
                (web / name).write_bytes(z.read(WEB + name))
        engine = (web / 'engine.js').read_text(encoding='utf-8')
        with zipfile.ZipFile(source) as z:
            for module in ('battle', 'settlement', 'session', 'native-continue', 'ap', 'profiles'):
                js = z.read(f'offline/src/{module}.js').decode('utf-8').replace('\r\n', '\n').strip()
                marker = f'factories["./{module}"]=function(module,exports,require){{'
                if engine.count(marker) != 1 or not engine.split(marker, 1)[1].lstrip().startswith(js):
                    raise ValueError(f"Android source mismatch in {module}")
                print(f'PASS {module}', flush=True)
        for test in ('quest101_test.cjs', 'quest_runtime_test.cjs'):
            subprocess.run(['node', HERE / test, web], check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('ipa', type=Path)
    parser.add_argument('source', type=Path)
    args = parser.parse_args()
    run(args.ipa, args.source)
