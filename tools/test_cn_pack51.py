"""Cross-check the portable reader with the production Python pack writer."""
from pathlib import Path
import os
import random
import subprocess
import tempfile
import unittest
import zlib

from cn_split51 import MAGIC, HEADER, ENTRY, LIMIT, write_pack, sha


HARNESS = r"""
#include "MagiaPack51.h"
#include <fcntl.h>
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>

static int visit(void *ctx, const char *hex, uint32_t size, uint32_t packed, off_t offset) {
    printf("%s %" PRIu32 " %" PRIu32 " %jd\n", hex, size, packed, (intmax_t)offset);
    return *(const int *)ctx;
}

int main(int argc, char **argv) {
    if (argc != 3 && argc != 7) return 2;
    int fd = open(argv[1], O_RDONLY);
    if (fd < 0 || lseek(fd, 1, SEEK_SET) != 1) return 2;
    int ok;
    if (argc == 3) {
        int allow = atoi(argv[2]);
        ok = mg51walk(fd, &allow, visit);
    } else {
        int out = open(argv[5], atoi(argv[6]) ? O_WRONLY | O_TRUNC : O_RDONLY);
        if (out < 0) return 2;
        ok = mg51inflate(fd, (off_t)strtoll(argv[2], NULL, 10),
                         (uint32_t)strtoul(argv[3], NULL, 10),
                         (uint32_t)strtoul(argv[4], NULL, 10), out);
        if (close(out) != 0) return 2;
    }
    if (lseek(fd, 0, SEEK_CUR) != 1 || close(fd) != 0) return 2;
    return ok ? 0 : 1;
}
"""


class PackReader(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        root = Path(tmp.name)
        cls.runner = root/'reader'
        cls.pack = root/'test.mgpack'
        cls.output = root/'out'
        cls.output.touch()
        source = root/'test.c'
        source.write_text(HARNESS)
        includes = Path(__file__).resolve().parents[1]/'original/cn-offline'
        subprocess.run([os.environ.get('CC', 'cc'), '-std=c11', '-D_POSIX_C_SOURCE=200809L',
                        '-Wall', '-Wextra', '-Werror', '-I', str(includes), str(source),
                        '-o', str(cls.runner), '-lz'], check=True)

    def check(self, *args, valid=True):
        proc = subprocess.run([str(self.runner), str(self.pack), *map(str, args)],
                              capture_output=True, text=True, timeout=10)
        self.assertEqual(proc.returncode, 0 if valid else 1, (args, proc.stderr))
        return proc.stdout

    def test_roundtrip(self):
        files = (b'x', b'0'*16384, b'A'*(1 << 20), random.Random(51).randbytes(98304))
        sources = {sha(data):data for data in files}
        write_pack(self.pack, sources)
        rows = self.check(1).splitlines()
        self.assertEqual([line.split()[0] for line in rows], sorted(sources))
        for line in rows:
            key, size, packed, offset = line.split()
            self.check(offset, packed, size, self.output, 1)
            self.assertEqual(self.output.read_bytes(), sources[key])
        self.check(0, valid=False)
        write_pack(self.pack, {})
        self.assertEqual(self.check(1), '')

    def test_bad_frames(self):
        def member(key, size=1, packed=1):
            return ENTRY.pack(bytes([key])*32, size, packed)+b'x'
        header = HEADER.pack(MAGIC, 1)
        first = member(1)
        for blob in (b'', header[:-1], b'X'+header[1:]+first, header, header+first[:-1],
                     header+first+b'x', header+member(1, 0), header+member(1, LIMIT+1),
                     header+member(1, 1, 0), header+member(1, 1, 129*1024**2+1),
                     HEADER.pack(MAGIC, 100001), HEADER.pack(MAGIC, 2)+first+first,
                     HEADER.pack(MAGIC, 2)+member(2)+first):
            self.pack.write_bytes(blob)
            self.check(1, valid=False)

    def test_exact_member_bounds(self):
        raw = b'abc' * 50000
        stream = zlib.compress(raw)
        n, size = len(stream), len(raw)
        self.pack.write_bytes(b'P'+stream+stream)
        for offset, count, expected in [(1, n-1, size), (1, n+1, size), (1, n*2, size),
                                       (1, n, size-1), (1, n, size+1), (1, n, 0),
                                       (1, n, LIMIT+1), (1, 0, size), (-1, n, size),
                                       (2**63-1, n, size), (n+1, n+1, size)]:
            self.check(offset, count, expected, self.output, 1, valid=False)
            self.assertLessEqual(self.output.stat().st_size, expected)
        self.check(1, n, size, self.output, 0, valid=False)
        self.pack.write_bytes(stream[:-1]+bytes([stream[-1]^1]))
        self.check(0, n, size, self.output, 1, valid=False)


if __name__ == '__main__':
    unittest.main()
