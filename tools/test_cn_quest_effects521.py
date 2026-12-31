"""Exercise quest alias publication and SPFX assembly with optional 1.8.5 APK and cn_js_update_v2.zip."""
import os
from pathlib import Path
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
import zipfile


INCLUDE = Path(__file__).resolve().parents[1] / 'original/cn-offline'
BASE = 'resource/image_native/effect'
MODEL = 'ef_art1109.vfxb'
SIDE = 'ef_art1109.mobile.vfxt'

# Each call starts a new process. Only an opaque proof of a successful write
# survives, so cache and upgrade tests cannot accidentally depend on globals.
DRIVER = r"""
#include <assert.h>
#include <signal.h>
#include <sys/resource.h>
#include "MagiaQuestEffects521.h"

int main(int argc, char **argv) {
    assert(argc >= 2 && argc <= 4);
    if (argc == 2) {
        MG221Stats stats = {0};
        assert(mg221install("data", argv[1], "bundle", 1, &stats) && !stats.failed);
        return 0;
    }
    int parent = mgOpen("data", argv[1], 1);
    int src = mg221child(parent, "quest_v2"), dst = mg221child(parent, "quest");
    int bundle = mgOpen("bundle", MG221_ROOT "effect/quest", 1);
    assert(src >= 0 && dst >= 0 && bundle >= 0);
    MG521Proof proof = {0};
    FILE *f = fopen("proof", "rb");
    if (f) {
        assert(fread(&proof, sizeof proof, 1, f) == 1 && fgetc(f) == EOF);
        fclose(f);
    } else assert(errno == ENOENT);
    if (argc == 4) {
        // Force a short write on both macOS and Linux, even in a privileged CI job.
        struct rlimit limit = {8, 8};
        assert(signal(SIGXFSZ, SIG_IGN) != SIG_ERR && !setrlimit(RLIMIT_FSIZE, &limit));
    }
    int external = mg55questOpen("bundle", "MagiaUpdates43");
    int result = mg55questOriginal(dst, external, argv[2]) ? MG521_SKIP
                                                        : mg521file(dst, src, bundle, argv[2], &proof);
    if (external >= 0) close(external);
    close(src); close(dst); close(parent); close(bundle);
    if (result == MG521_WRITTEN) {
        f = fopen("proof", "wb");
        assert(f && fwrite(&proof, sizeof proof, 1, f) == 1 && !fclose(f));
    }
    switch (result) {
        case MG521_SKIP: puts("skip"); break;
        case MG521_CACHED: puts("cached"); break;
        case MG521_WRITTEN: puts("written"); break;
        case MG521_INVALID: puts("invalid"); break;
        case MG521_IO: puts("io"); break;
        default: return 1;
    }
    return 0;
}
"""


def word(n):
    return struct.pack('<I', n)


def chunk(tag, data):
    return tag + word(len(data)) + data + bytes(-len(data) % 4)


def fixture(revision=1, pixel=1):
    """One literal-only LZ4 block and one RGBA texel, with the exact expected legacy bytes."""
    header = chunk(b'diuG', b'XFPS') + chunk(b'reV\0', b'\x01' * 4)
    rev = chunk(b'.veR', word(revision))
    body = chunk(b'CldM', word(0)) + chunk(b'unit', b'keep')
    raw = rev + body
    block = bytes([0xf0, len(raw) - 15]) + raw
    packed = b'PCPS' + word(1) + word(len(raw)) + word(len(block)) + block
    model = header + chunk(b'rjaM', word(2)) + chunk(b'RxeT', word(1)) + chunk(b'SPMC', packed)
    dds = (b'DDS ' + word(124) + word(0x1007) + word(1) * 2 + bytes(56) +
           struct.pack('<9I', 32, 0x41, 0, 32, 0xff0000, 0xff00, 255, 0xff000000, 0x1000) +
           bytes(16) + word(pixel))
    label = chunk(b'lbL\0', b'spark\0')
    count = chunk(b'CxeT', word(1))
    side = count + chunk(b'xeT\0', chunk(b'hsaH', bytes(8)) + chunk(b'ABGR', dds) + label)
    table = count + chunk(b'xeT\0', chunk(b'ataD', dds) + label)
    native = header + chunk(b'CxfV', word(0)) + chunk(b'kcaP', rev + table + body)
    return model, side, native


def snapshot(path):
    if not path.is_symlink() and not path.exists():
        return None
    st = path.lstat()
    return st.st_dev, st.st_ino, st.st_mtime_ns, path.read_bytes()


def replace(path, data):
    staged = path.with_suffix('.new')
    staged.write_bytes(data)
    staged.replace(path)


class QuestEffects(unittest.TestCase):
    apk = None
    update = None

    @classmethod
    def setUpClass(cls):
        tmp = TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.runner = Path(tmp.name) / 'check'
        library = '-lcompression' if sys.platform == 'darwin' else '-l:liblz4.so.1'
        subprocess.run([os.getenv('CC', 'cc'), '-Wall', '-Wextra', '-Werror', '-I', str(INCLUDE),
                        '-x', 'c', '-', '-o', str(cls.runner), library, '-lz'],
                       input=DRIVER, text=True, check=True)

    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.bundle = self.root / 'bundle' / BASE / 'quest'
        self.bundle.mkdir(parents=True)

    def publish(self, model, side, prefix=''):
        self.base = prefix + BASE
        src = self.root / 'data' / self.base / 'quest_v2'
        src.mkdir(parents=True)
        self.model, self.side = src / MODEL, src / SIDE
        self.alias = src.parent / 'quest' / MODEL
        self.model.write_bytes(model)
        self.side.write_bytes(side)
        subprocess.run([self.runner, prefix], cwd=self.root, check=True, timeout=10)

    def check(self, expected, name=MODEL, short_write=False):
        sources = [snapshot(self.model), snapshot(self.side)]
        args = [self.runner, self.base, name]
        if short_write:
            args.append('short')
        result = subprocess.check_output(args, cwd=self.root, text=True, timeout=10).strip()
        self.assertEqual(result, expected)
        self.assertEqual(sources, [snapshot(self.model), snapshot(self.side)])
        self.assertFalse(list(self.alias.parent.glob('.*')))

    def test_publish_cache_and_updates(self):
        model, side, native = fixture()
        self.publish(model, side)
        self.assertTrue(self.alias.samefile(self.model))
        self.assertTrue((self.alias.parent / SIDE).samefile(self.side))
        self.check('written')
        self.assertFalse(self.alias.samefile(self.model))
        self.assertEqual(self.alias.read_bytes(), native)
        previous = snapshot(self.alias)
        subprocess.run([self.runner, ''], cwd=self.root, check=True, timeout=10)
        self.check('cached')
        self.assertEqual(snapshot(self.alias), previous)
        # Alias sidecar still points at the original inode. Read from quest_v2.
        _, updated, native = fixture(pixel=2)
        replace(self.side, updated)
        self.check('written')
        self.assertEqual(self.alias.read_bytes(), native)
        self.assertEqual((self.alias.parent / SIDE).read_bytes(), side)
        model, _, native = fixture(revision=2, pixel=2)
        replace(self.model, model)
        self.check('written')
        self.assertEqual(self.alias.read_bytes(), native)
        self.check('cached')

    def test_upgrade_to_standalone(self):
        model, side, _ = fixture()
        self.publish(model, side)
        self.check('written')
        native = fixture(revision=3)[2]
        replace(self.model, native)
        self.side.unlink()
        self.check('written')
        self.assertEqual(self.alias.read_bytes(), native)
        previous = snapshot(self.alias)
        self.check('cached')
        self.assertEqual(snapshot(self.alias), previous)

    def test_short_write_then_retry(self):
        model, side, _ = fixture()
        self.publish(model, side)
        self.check('io', short_write=True)
        self.assertTrue(self.alias.samefile(self.model))
        self.check('written')
        previous = snapshot(self.alias)
        _, newer, native = fixture(pixel=7)
        replace(self.side, newer)
        self.check('io', short_write=True)
        self.assertEqual(snapshot(self.alias), previous)
        self.check('written')
        self.assertEqual(self.alias.read_bytes(), native)

    def test_invalid_pairs_keep_last_good_file(self):
        model, side, native = fixture()
        self.publish(model, side, 'magica/')
        (self.alias.parent / SIDE).unlink()
        self.check('written')
        self.assertEqual(self.alias.read_bytes(), native)
        good = snapshot(self.alias)
        for binary, texture in ((model[:-4], side), (model, side[:-1]),
                                (model, side.replace(b'DDS ', b'bad!')),
                                (model, side[:8] + word(2) + side[12:])):
            replace(self.model, binary)
            replace(self.side, texture)
            self.check('invalid')
            self.assertEqual(snapshot(self.alias), good)
        _, fixed, native = fixture(pixel=3)
        replace(self.side, fixed)
        self.check('written')
        self.assertEqual(self.alias.read_bytes(), native)

    def test_bundle_wins(self):
        model, side, native = fixture()
        bundled = self.bundle / MODEL
        bundled.write_bytes(native)
        before = snapshot(bundled)
        self.publish(model, side)
        self.check('skip')
        self.assertFalse(self.alias.exists())
        self.assertEqual(snapshot(bundled), before)

    def mark_external(self, plan=True):
        marker = self.root / 'MagiaUpdates43/external55' / BASE / 'quest' / MODEL
        marker.parent.mkdir(parents=True)
        os.link(self.alias, marker)
        if plan:
            path = self.root / 'bundle/offline-web/resources51.json'
            path.parent.mkdir()
            path.write_bytes(b'{}')
        return marker

    def test_split_native_marker_blocks_assembly_only_for_same_inode(self):
        model, side, native = fixture()
        self.publish(model, side)
        marker = self.mark_external()
        self.assertTrue(marker.samefile(self.model))
        before = snapshot(marker)
        self.check('skip')
        replace(self.side, fixture(pixel=3)[1])
        self.check('skip')
        self.assertEqual(snapshot(self.alias), before)
        self.assertFalse((self.root / 'proof').exists())
        # Same name and bytes, but a detached marker no longer owns this path.
        replace(marker, model)
        replace(self.side, side)
        self.check('written')
        self.assertEqual(self.alias.read_bytes(), native)
        self.check('cached')

    def test_full_ipa_ignores_leftover_split_marker(self):
        model, side, native = fixture()
        self.publish(model, side)
        marker = self.mark_external(plan=False)
        self.check('written')
        self.assertEqual(self.alias.read_bytes(), native)
        self.assertEqual(marker.read_bytes(), model)

    def test_external_marker_rejects_symlink(self):
        model, side, native = fixture()
        self.publish(model, side, 'magica/')
        marker = self.mark_external()
        marker.unlink()
        marker.symlink_to(self.alias)
        self.check('written')
        self.assertEqual(self.alias.read_bytes(), native)

    def test_embedded_and_other_names(self):
        model, side, embedded = fixture()
        self.publish(embedded, side)
        other = self.model.parent / 'mini_405300_d_r_ef00.vfxb'
        other.write_bytes(model)
        other.with_suffix('.mobile.vfxt').write_bytes(side)
        subprocess.run([self.runner, ''], cwd=self.root, check=True, timeout=10)
        for name in (MODEL, SIDE, other.name, '../' + MODEL):
            self.check('skip', name)
        self.assertTrue((self.alias.parent / other.name).samefile(other))
        self.assertTrue(self.alias.samefile(self.model))

    def test_unmanaged_copy(self):
        model, side, _ = fixture()
        self.publish(model, side)
        replace(self.alias, model)
        custom = snapshot(self.alias)
        self.check('skip')
        self.assertEqual(snapshot(self.alias), custom)

    def test_local_edit_after_install(self):
        model, side, _ = fixture()
        self.publish(model, side)
        self.check('written')
        # Same file and same length, with a changed texture.
        self.alias.write_bytes(fixture(pixel=8)[2])
        custom = snapshot(self.alias)
        replace(self.side, fixture(pixel=2)[1])
        self.check('skip')
        self.assertEqual(snapshot(self.alias), custom)

    def test_symlinks(self):
        model, side, _ = fixture()
        self.publish(model, side)
        self.alias.unlink()
        self.alias.symlink_to(self.model)
        self.check('skip')
        self.assertTrue(self.alias.is_symlink())
        self.alias.unlink()
        os.link(self.model, self.alias)
        external = self.root / 'outside'
        external.write_bytes(side)
        self.side.unlink()
        self.side.symlink_to(external)
        self.check('invalid')
        self.assertTrue(self.alias.samefile(self.model))
        self.assertTrue(self.side.is_symlink())
        self.assertEqual(external.read_bytes(), side)
        replace(self.side, side)
        self.model.unlink()
        self.model.symlink_to(self.alias)
        self.check('invalid')
        self.assertTrue(self.model.is_symlink())
        self.assertEqual(self.alias.read_bytes(), model)

    def test_update_tables(self):
        if not self.update:
            self.skipTest('optional cn_js_update_v2.zip')
        # This archive provides texture tables only. Reuse a synthetic model
        # to check conversion, cache invalidation and publication for each.
        missing = {'ef_art' + n for n in '1109 1110 1111 1113 1114 1116 1209 1211 1212 1214 1339'.split()}
        tables = textures = 0
        with zipfile.ZipFile(self.update) as archive:
            for name in archive.namelist():
                if '/effect/quest_v2/ef_art' not in '/' + name or not name.endswith('.mobile.vfxt'):
                    continue
                with self.subTest(table=name):
                    data = archive.read(name)
                    if tables:
                        replace(self.side, data)
                    else:
                        self.publish(fixture()[0], data)
                    self.check('written')
                    self.check('cached')
                    count = struct.unpack_from('<I', data, 8)[0]
                    self.assertGreater(count, 0)
                    self.assertEqual(self.alias.read_bytes().count(b'DDS '), count)
                    missing.discard(Path(name).name.split('.')[0])
                    tables += 1
                    textures += count
        self.assertFalse(missing)
        print(f'Quest fixture verified {tables} texture tables and {textures} DDS textures')

    def test_android_sample(self):
        if not self.apk:
            self.skipTest('optional Android 1.8.5 APK')
        # The APK has a real split mini stream, not the downloadable ef_art1109.
        # Feed it through the same quest path to exercise ETC2 conversion.
        with zipfile.ZipFile(self.apk) as archive:
            name = next(n for n in archive.namelist() if n.endswith('/mini_405300_d_r_ef00.vfxb'))
            self.publish(archive.read(name), archive.read(name[:-5] + '.mobile.vfxt'))
        self.check('written')
        native = self.alias.read_bytes()
        # 13 constant emitter counts shrink from 68-byte parameters to 4-byte integers.
        self.assertEqual(len(native), 2184936 - 13 * 64)
        self.assertEqual(native.count(b'DDS '), 42)
        self.check('cached')


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1].endswith('.apk'):
        QuestEffects.apk = sys.argv.pop(1)
    if len(sys.argv) > 1 and sys.argv[1].endswith('.zip'):
        QuestEffects.update = sys.argv.pop(1)
    unittest.main()
