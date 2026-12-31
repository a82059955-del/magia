"""Run without an iOS SDK. Checks both production selectors and delayed sampling."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

TOOLS = Path(__file__).resolve().parent
SRC = TOOLS.parent / 'original/cn-offline'
BUILD = (TOOLS / 'build_cn_offline.sh').read_text(encoding='utf8')
CXX = os.environ.get('CXX', 'c++')

SAMPLES = r'''
#include "MagiaSamples56.hpp"
#include "MagiaProbe49.hpp"
#include <cassert>
int main(){
    using S=mg56::Samples;
    S s;
    assert(s.change(0)==0);
    for(unsigned i=0;i<50;++i){
        unsigned old=s.generation;
        assert(s.change(1)==S::Reset);
        assert(!s.due(old,1000,31000,30));
        assert(s.change(2)==S::Start);
        assert(s.change(2)==0);
        unsigned t=s.generation;
        assert(!s.due(t,1000,6000,5));
        assert(s.change(3)==S::Leave);
        assert(s.change(3)==0);
        assert(s.due(t,1000,6000,5));
        assert(s.change(0)==S::Close);
        assert(s.change(0)==0);
        assert(s.due(t,8000,8000,0));
        assert(s.due(t,8000,13000,5));
        assert(s.due(t,1000,31000,30));
        assert(s.due(t,8000,38000,30));
        assert(!s.due(t,8000,31000,30));
        assert(!s.due(t,8000,42000,30));
        assert(!s.due(t,8000,7999,0));
    }
    assert(s.change(1)==S::Reset);
    assert(s.change(0)==0);  // cancelled before native/get
    assert(s.change(2)==S::Start);
    assert(s.change(0)==(S::Leave|S::Close));  // no result submission
    unsigned t=s.generation;
    assert(s.change(2)==S::Start);
    assert(!s.due(t,1000,6000,5));
    mg49::Pulse pulse{};
    pulse.sample(1000,459);
    pulse.sample(1040,461);
    pulse.sample(1350,429);
    assert(pulse.high==461);
    pulse.tick(1000); pulse.pause(); pulse.tick(9000);
    assert(pulse.gaps==0 && pulse.tick(9290) && pulse.gaps==1);
}
'''

WEB = r'''
const vm=require("vm"),assert=require("node:assert/strict"),source=require("fs").readFileSync(0,"utf8");
const diag=process.argv[1]==="1",sent=[],trace=[];
const w={location:{origin:'http://127.0.0.1:8982',pathname:'/magica/index.html'},
 document:{addEventListener(){},open(){},getElementById(){}},addEventListener(){},
 MutationObserver:class {observe(){}},setTimeout(){},navigator:{},
 webkit:{messageHandlers:{mgTrace17:{postMessage:d=>trace.push(d)},gameCommand:{postMessage:c=>sent.push(c)}}}};
w.window=w;
vm.runInNewContext(source,w);
assert(w.__mgSound19("game:110,button"));
assert(w.__mgDisplay20("game:410"));
assert.deepEqual(sent,["game:110,button","game:410"]);
w.__mgStory18("loaded","271_superior53",610220700);
assert.equal(trace.length,diag?3:0);
for(const [phase,id] of [["loaded","271_quest"],["loaded","271_shown47"],["loaded","271_retired481"],
                         ["failed","271_missing"],["homeBound","210300"]]){
  w.__mgStory18(phase,id,1);
  assert.equal(trace.at(-1).asset,id);
}
'''


class MonitorTests(unittest.TestCase):
    def test_sampling_boundaries(self):
        with tempfile.TemporaryDirectory() as tmp:
            exe = Path(tmp)/'samples'
            subprocess.run([CXX, '-std=c++17', '-Wall', '-Wextra', '-Werror', '-I', SRC,
                            '-x', 'c++', '-', '-o', exe], input=SAMPLES, text=True, check=True)
            subprocess.run([exe], check=True)

    def test_native_selector(self):
        for diag in (False, True):
            for file, tracked in [('MagiaSpy.mm', ('tick49(', 'sigaction(', 'magia-quest46.bin', 'NSTimer')),
                                  ('MagiaSdkLogin.m', ('task_threads(', 'magiaDumpInit(', '[MagiaSample]'))]:
                # Supply the actual local flag header, exclude platform imports.
                source = '\n'.join(line for line in (SRC/file).read_text(encoding='utf8').splitlines()
                                   if not line.startswith(('#import','#include')) or 'MagiaDiagnostics56.h' in line)
                text = subprocess.check_output([CXX, '-x', 'c++', '-E', '-P', '-I', SRC,
                                                '-DMG_DIAGNOSTICS56='+str(int(diag)), '-'],
                                               text=True, input=source)
                for marker in tracked:
                    self.assertEqual(marker in text, diag, marker)
                if file=='MagiaSpy.mm':
                    for marker in ('memory_warning46','close30','leave30','lifetime497','magiaActiveSkills(',
                                   'magiaProbeAllowsReveal(', 'magiaQuestPopped481('):
                        self.assertIn(marker,text)
                    if diag:
                        tick=text[text.index('static void tick49'):text.index('static void monitor49')]
                        self.assertEqual(tick.count('footprint56()'),1)
                        self.assertIn('pulse49.sample(now,mib)',tick)
                        self.assertIn('sample497(@"playing",mib)',tick)
                else:
                    self.assertIn('magiaNoteSDKReceiver(',text)

    def test_packaged_web_modes(self):
        # Exercise the same source-to-header conversion that the macOS build runs.
        script = BUILD.split("<<'PYBOOT'\n",1)[1].split('\nPYBOOT\n',1)[0]
        with tempfile.TemporaryDirectory() as tmp:
            header = Path(tmp)/'MagiaBootSource.h'
            for diag in ('0','1'):
                subprocess.run([sys.executable,'-',SRC/'MagiaWebBoot.js',header], input=script,
                               env=dict(os.environ,MG_DIAGNOSTICS56=diag),text=True,check=True)
                literal = header.read_text(encoding='utf8').split(' = ',1)[1].strip()[:-1]
                source = json.loads(literal.replace(r'\?', '?'))
                subprocess.run(['node','-e',WEB,diag],input=source,text=True,check=True)
        bad = subprocess.run(['bash',TOOLS/'build_cn_offline.sh','extracted','game'],
                             env=dict(os.environ,MG_DIAGNOSTICS56='typo'),text=True,capture_output=True)
        self.assertEqual(bad.returncode,2)
        self.assertIn('MG_DIAGNOSTICS56',bad.stderr)


if __name__=='__main__':
    unittest.main()
