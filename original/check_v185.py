"""Check the v1.8.5 release table against native specs and optional local ZIPs.
Run python3 original/check_v185.py [directory]. Missing files fail a full scan.
"""
import argparse
import hashlib
from pathlib import Path
import re
import sys

# Android display order, actual asset filename, bytes, SHA-256.
# https://github.com/HiiragiNemu/ProgettoMagius-1/releases/tag/v1.8.5
PACKS = [
    [1, "cn_scenario_update.zip", 192928598, "f268c6e4791b778984db2de934f6bc5e0b0b155b217e198663ec3c34d64ffa6c"],
    [2, "cn_js_update_v2.zip", 311866748, "26a5c951bcda0261ef4211888abdd7a2d719fe12cd77fb523ae293e7a2a641ec"],
    [3, "cn_base_00_db.zip", 7437513, "1a7f06accd3471f3cc2a434bd55406ad270ba4682d2f03faadf8096a7abb8a26"],
    [4, "cn_base_01_json.zip", 5749047, "cf3acebc7c207843d7aaf9701cae0922fb3df83498fa4d6e892589fe590ee866"],
    [5, "cn_base_02.zip", 957669887, "310495d71bd90cda15a9891cacd7fc53ffa8e9f2c8c9e0471ee38aae263f8391"],
    [6, "cn_base_03.zip", 1422289288, "3feca234ed824a26f27906d3108c9e83312015603f384dba23729cb73d923930"],
    [7, "cn_base_04.zip", 790972163, "3f5b12cc976a526b55721d5c1ad70e43af003ca6f8b99e02c9c909380d50362b"],
    [8, "cn_base_05.zip", 915609476, "2fa1305b92502b5ab86affb51d36f7f5e1063ebc6d9078151f92fec75125fd43"],
    [9, "cn_base_06.zip", 1135265479, "06222b97088eed93f316ec8040280bbccef1015918d37e58d139133ae8c70bd2"],
    [10, "cn_magica_resource.zip", 398763022, "a613d1e7ac8faf669a5c2cfd14fad57457b3b069796be7cafffdbb45c314ccd8"],
    [11, "cn_scenario_img.zip", 517376952, "a0ced9fbbaec00f496d745b05123c73b4d78648cb10b02151fcefa7f44c30eaa"],
    [12, "cn_voice_01.zip", 1985163011, "c93d2926b9a9a5d24833173e896fd565f0d495aa984c467e649a993b8aa19980"],
    [13, "cn_voice_02_done.zip", 1801181697, "b9ce4f858727a274c7124663975864089f5b72a5eb6285643172319d70d2fff0"],
    [14, "movie.zip", 1423520951, "42f0bcf09cbf8de6d3ccff84807461ba7a681437dd876271f17482d29eda6ecd"],
    [15, "movie2.zip", 1400241490, "f671f584b8890b1122f73af0cf5811f8732bbb6a6e5b40741b1120f165486bb4"],
    [16, "magia-1.8.0-b1713001077-JS101-import.zip", 224792963, "b2f3dba8ea3a3ca93d8bb3260779de81c5ae62b17dd49eddd625cc06b9e11faf"],
    [17, "cn_offline_update.zip", 487855839, "7842b59d00d46854ac01638c254fd3f24d4d2e0eb6cb610ceaf7e0d5242393f6"],
    [18, "magia-1.8.0-b1713001077-Pack68-import.zip", 104188879, "78a1d1915153544a352324c5d9f355369298e274c60d9e2515ad9a793c7ff579"],
]


def check(directory):
    header = (Path(__file__).parent / 'ios/Packs.h').read_text()
    specs = re.findall(r'@"(\d+)":@\[@"([^"]+)",@(\d+),@"([0-9a-f]{64})"\]', header)
    native = {name: (key, int(size), digest) for key, name, size, digest in specs}
    if len(native) != len(specs) or len(native) < 8 or native.keys() - {r[1] for r in PACKS}:
        raise ValueError('Unexpected iOS pack specification')
    failed = False
    for number, name, size, digest in PACKS:
        key, length, sha = native.get(name, ('-', None, None))
        status = 'unchecked'
        if directory:
            path = directory / name
            if not path.is_file():
                status = 'missing'
            elif path.stat().st_size != size:
                status = 'wrong size'
            else:
                h = hashlib.sha256()
                with path.open('rb') as stream:
                    for block in iter(lambda: stream.read(1024 * 1024), b''):
                        h.update(block)
                status = 'OK' if h.hexdigest() == digest else 'wrong SHA-256'
            failed |= status != 'OK'
        if key != '-' and (length, sha) != (size, digest):
            status += ' / native spec mismatch'
            failed = True
        print(f'{number:02} iOS={key:>2} {name} {status}')
    return int(failed)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', nargs='?', type=Path)
    sys.exit(check(parser.parse_args().directory))
