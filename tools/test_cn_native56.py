"""Check both native build modes without requiring an iPhone SDK."""
import os
from pathlib import Path
import re
import subprocess
import tempfile
import unittest

SRC = Path(__file__).resolve().parents[1] / 'original/cn-offline'
CXX = os.environ.get('CXX', 'c++')


def preprocess(name, diagnostic):
    # Leave the actual build switch in place. Other imports need the Apple SDK.
    source = (SRC / name).read_text(encoding='utf8')
    source = '\n'.join(line for line in source.splitlines()
                        if not line.startswith(('#import', '#include')) or 'MagiaDiagnostics56.h' in line)
    flags = ['-DMG_DIAGNOSTICS56=1'] if diagnostic else []
    return subprocess.check_output([CXX, '-x', 'c++', '-E', '-P', '-I', SRC, *flags, '-'],
                                   text=True, input=source)


PROBE = r'''
#include <cassert>
#include <string>
#define NO false
#define YES true
#define magiaStage(...) ++logs
int logs, mode, checked;
std::string releases;
int dataToken, instanceToken;
bool exists(const char*) { ++checked; return mode != 1; }
void *load(const char*, void*, const char*, int, const char*) {
    return mode == 2 ? nullptr : &dataToken;
}
bool dataError(void *p) { assert(p == &dataToken); return mode == 3; }
void *create(void *p, const void*, void*, const char*, int, const char*) {
    assert(p == &dataToken && mode != 3);
    return mode == 4 ? nullptr : &instanceToken;
}
bool instanceError(void *p) { assert(p == &instanceToken); return mode == 5; }
void dropInstance(void *p) { assert(p == &instanceToken); releases += 'I'; }
void dropData(void *p) { assert(p == &dataToken); releases += 'D'; }
bool probe() {
    const char *paths[] = {"a", "b"};
    // PRODUCTION_LOOP
}
int main(){
    const char *expected[] = {"IDID", "", "", "D", "D", "ID"};
    for(mode=0; mode<=5; mode++){
        checked=logs=0;
        releases.clear();
        assert(probe()==(mode==0));
        assert(releases==expected[mode]);
        assert(checked==(mode==0 ? 2 : 1));
        assert(logs==(mode==0 ? 2*DIAGNOSTIC : 1));
    }
}
'''


class NativeModes(unittest.TestCase):
    def test_scene_queries_and_effect_lifetime(self):
        for diag in (False, True):
            with self.subTest(diagnostic=diag), tempfile.TemporaryDirectory() as tmp:
                trace = preprocess('MagiaStartupTrace.mm', diag)
                effects = preprocess('MagiaEffects251.h', diag)
                bridge = preprocess('MagiaPackBridge.m', diag)
                for marker in ('sampleScenes(', 'dumpViews(', 'dispatch_source_set_timer(',
                               '"active_resolve"', '"art35"', '"barrier_absorb"'):
                    self.assertEqual(marker in trace, diag, marker)
                for marker in ('configureScenes();', 'magiaQuestPopped481(', 'magiaMovieVisible22(',
                               'magiaGachaState551(', 'mgactive::bind(', 'hitDispatch34('):
                    self.assertIn(marker, trace)
                self.assertIn('magiaProbe251(paths)', effects)
                self.assertIn('mg261restore(', effects)
                self.assertLess(effects.index('if(!effect251('), effects.index('"spfx_siblings34"'))
                self.assertIn('gachaSummary551(body)', bridge)
                self.assertIn('reply(@(layer),nil)', bridge)
                self.assertEqual('inventory();' in bridge, diag)

                # Use the production loop with mock CN functions. Only replace
                # Foundation iteration and the log sink, including format args.
                start = trace.index('for(NSString *path in paths)')
                loop = trace[start:trace.index('\n}', start)]
                loop = re.sub(r'for\(NSString \*path in paths\)\{\s*const char \*file=path.UTF8String;',
                              'for(const char *file:paths){', loop)
                exe = Path(tmp) / 'probe'
                subprocess.run([CXX, '-std=c++17', '-Wall', '-Werror', '-x', 'c++',
                                '-DDIAGNOSTIC='+str(int(diag)), '-', '-o', exe],
                               input=PROBE.replace('// PRODUCTION_LOOP', loop), text=True, check=True)
                subprocess.run([exe], check=True)


if __name__ == '__main__':
    unittest.main()
