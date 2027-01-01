# SPDX-License-Identifier: GPL-3.0-only
"""Run the C resolver from MagiaInventory.m against flat and split resource trees."""
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

SRC = Path(__file__).resolve().parents[1] / 'original/cn-offline'
HARNESS = r"""
#include <assert.h>
#include <stdbool.h>
#include <sys/param.h>
#include "MagiaResources.h"

static int opened = -1;
int magiaResourceOpen(const char *name) { return opened = mgResourceAt(".", name); }

#ifdef __linux__
// Darwin's F_GETPATH returns the absolute path of the open descriptor.
static int get_path(int fd, char *path) {
    char link[64];
    snprintf(link, sizeof link, "/proc/self/fd/%d", fd);
    ssize_t n = readlink(link, path, MAXPATHLEN);
    if (n < 0 || n >= MAXPATHLEN) return -1;
    path[n] = '\0';
    return 0;
}
#define fcntl(fd, command, path) get_path(fd, path)
#endif

/* RESOLVER */

#ifdef __linux__
#undef fcntl
#endif
int main(int argc, char **argv) {
    char path[MAXPATHLEN] = {0};
    assert(!magiaBattlePath63(NULL, path, sizeof path));
    assert(!magiaBattlePath63(argv[1], NULL, sizeof path));
    assert(!magiaBattlePath63(argv[1], path, sizeof path - 1));
    assert(opened == -1);
    assert(magiaBattlePath63(argv[1], path, sizeof path) == (argc == 3));
    if (argc == 3) assert(opened >= 0 && !strcmp(path, argv[2]));
    if (opened >= 0) assert(fcntl(opened, F_GETFD) == -1 && errno == EBADF);
}
"""


def test_movie_path():
    source = (SRC / 'MagiaInventory.m').read_text()
    start = source.index('bool magiaBattlePath63(')
    resolver = source[start:source.index('\n}', start) + 2]
    # Since V67 the same function also resolves two atlas files. Substitute
    # only Foundation's three iOS root paths for this portable C fixture.
    begin = resolver.index('        NSString *docs=')
    roots = resolver[begin:resolver.index('        if(fd<0)return false;', begin)]
    assert roots.count('mgResourceAt(') == 3
    resolver = resolver.replace(roots, '        int fd=magiaResourceOpen(relative);\n')
    with TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        binary = root / 'resolver'
        subprocess.run([os.getenv('CC', 'cc'), '-Wall', '-Wextra', '-Werror', '-I', SRC,
                        '-x', 'c', '-', '-o', binary], check=True, text=True,
                       input=HARNESS.replace('/* RESOLVER */', resolver))

        def check(name, *expected):
            subprocess.run([binary, name, *expected], cwd=root, check=True)

        for ext, blob in [('plist', b'<plist/>'), ('png', b'\x89PNG\r\n\x1a\n')]:
            leaf = Path('resource/image_native/bg/quest/quest_diagonal67.' + ext)
            (root / leaf).parent.mkdir(parents=True, exist_ok=True)
            check(leaf)
            (root / leaf).write_bytes(blob)
            check(leaf, root / leaf)
            other = leaf.with_name('other.' + ext)
            (root / other).write_bytes(blob)
            check(other)

        data = b'CRID' + bytes(40)
        folder = Path('resource/image_native/mini/movie')
        name = folder / 'movie_130300_m_r_1.usm'
        flat, split = root / name, root / 'magica' / name
        for clip in (flat, split):
            clip.parent.mkdir(parents=True)
        check(name)
        for bad in (b'', data[:32], b'JUNK' + data[4:]):
            flat.write_bytes(bad)
            check(name)
        split.write_bytes(data)
        check(name, split)  # a corrupt flat copy must not mask a valid split install
        flat.write_bytes(data)
        check(name, flat)
        check(folder / 'movie_130300_m_r.usm')
        for wrong in (name.with_suffix('.mp4'), folder / 'other.usm',
                      folder / 'movie_130300' / 'nested.usm', Path('resource/movie/char') / name.name):
            (root / wrong).parent.mkdir(parents=True, exist_ok=True)
            (root / wrong).write_bytes(data)
            check(wrong)


if __name__ == '__main__':
    test_movie_path()
    print('V63 movie path checks passed')
