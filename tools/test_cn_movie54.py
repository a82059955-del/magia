"""Exercise native movie alias reimports and the actual staged JS scene owner."""
import gzip
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from cn_web_v22 import MOVIE

SRC = Path(__file__).resolve().parents[1] / 'original/cn-offline'
HARNESS = r"""
#include "MagiaReadiness51.h"
#include <assert.h>
int main(void){
    int src=open("input",O_RDONLY|O_DIRECTORY),dst=open("data",O_RDONLY|O_DIRECTORY);
    MGImport51 r={0};
    r.markers=open("state",O_RDONLY|O_DIRECTORY);
    assert(src>=0&&dst>=0&&r.markers>=0);
    mergeInto(src,dst,&r,0);
    close(dst);close(r.markers);
    MG221Stats stats={0};
    mg34movies("data","","bundle","char",&stats);
    mg34movies("data","magica/","bundle","other",&stats);
    printf("%u %u %u\n",r.moved,r.failed,stats.linked);
}
"""


def aliases(root):
    runner = root / 'movie-test'
    subprocess.run([os.environ.get('CC', 'cc'), '-Wall', '-Wextra', '-Werror', '-I', str(SRC),
                    '-x', 'c', '-', '-o', str(runner)], input=HARNESS, text=True, check=True)
    for name in ('input', 'data', 'state', 'bundle'):
        (root / name).mkdir()

    def run():
        return tuple(map(int, subprocess.check_output([runner], cwd=root, text=True).split()))

    def provide(relative, data):
        path = root / 'input' / relative
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_bytes(data)

    char = Path('resource/movie/char/movie_1001.usm')
    story = Path('magica/resource/movie/other/story.usm')
    mini = Path('resource/image_native/mini/movie/movie_100100_d_r.usm')
    old, new = b'CRID' + bytes(64), b'CRID' + bytes(96)
    for path in (char, story, mini):
        provide(path, old)
    provide(story.parent / 'low' / story.name, old + b'low')
    assert run() == (4, 0, 3)
    assert run() == (0, 0, 0)
    flat = root / 'data' / char
    high, low = [flat.parent / q / flat.name for q in ('high', 'low')]
    assert flat.samefile(high) and flat.samefile(low)
    marker = root / 'state/aliases51.plist'
    marker.write_bytes(b'cached')
    provide(char, b'not a movie')
    assert run() == (0, 1, 0)
    assert marker.exists() and flat.samefile(high) and flat.samefile(low)
    assert flat.read_bytes() == old
    # A mini movie is an independent native asset, even if a similarly
    # named hard link exists under a directory called high.
    other = root / 'data' / mini
    copy = other.parent / 'high' / other.name
    copy.parent.mkdir()
    os.link(other, copy)
    for path in (char, story, mini):
        provide(path, new)
    assert run() == (3, 0, 3)
    assert not marker.exists() and flat.samefile(high) and flat.samefile(low)
    assert flat.read_bytes() == new and other.read_bytes() == new and copy.read_bytes() == old
    movie = root / 'data' / story
    assert movie.samefile(movie.parent / 'high' / movie.name)
    assert (movie.parent / 'low' / movie.name).read_bytes() == old + b'low'
    # A later real high variant is independent. Leave foreign links alone.
    provide(char.parent / 'high' / char.name, new + b'high')
    assert run() == (1, 0, 0)
    low.unlink()
    low.symlink_to(other)
    provide(char, old)
    assert run() == (1, 0, 0)
    assert flat.read_bytes() == old and high.read_bytes() == new + b'high'
    assert low.is_symlink() and low.read_bytes() == new


def frame_origins(root):
    # Ten left USMs in the merged pack have an action only on the right.
    # The film header and the source of its frame metadata are independent.
    harness = r"""
#include "MagiaMovieFrames54.h"
#include <assert.h>
int main(int argc,char **argv){
    assert(argc==2);
    MGFrameRoot551 roots[]={{open("anime",O_DIRECTORY|O_RDONLY),"anime"},
                            {open("anime_v2",O_DIRECTORY|O_RDONLY),"anime_v2"}};
    MGFrameOrigin551 origin;
    MGFrameInfo54 info;
    char stem[11];
    assert(mg54movieStem(argv[1],stem));
    int ok=mg551movieFrames(roots,2,stem,&info,&origin);
    printf("%s %d %c %s %d %d %d\n",stem,ok,origin.side,origin.source,
           origin.gzip,info.first,info.second);
    for(unsigned i=0;i<2;i++)close(roots[i].dir);
}
"""
    runner = root/'frames'
    subprocess.run([os.environ.get('CC','cc'), '-Wall','-Wextra','-Werror','-I',str(SRC),
                    '-x','c','-', '-o',str(runner),'-lz'], input=harness, text=True, check=True)
    legacy, current = root/'anime', root/'anime_v2'
    legacy.mkdir()
    current.mkdir()

    def inspect(stem, expected):
        out = subprocess.check_output([runner, 'movie_'+stem+'.usm'], cwd=root, text=True)
        assert out.strip() == stem+' '+expected, out

    right = b'{"frames":[{"fi":205,"evt":"playMovie"},{"evt":"playMovie_1","fi":620}]}'
    left = b'{"frames":[{"fi":14,"evt":"playMovie"}]}'
    for ident in ('130200','130300','130900','150100','250200'):
        for form in ('m','d'):
            name = ident+'_'+form
            (current/('mini_'+name+'_r.ExportJson.gz')).write_bytes(gzip.compress(right))
            for side in ('l','r'):
                inspect(name+'_'+side, '1 r anime_v2 1 205 620')
    inspect('130301_d_l', '0 - none 0 -1 -1')
    (legacy/'mini_130200_m_r.ExportJson').write_bytes(right)
    target = current/'mini_130200_m_l.ExportJson.gz'
    target.write_bytes(gzip.compress(left))
    inspect('130200_m_l', '1 l anime_v2 1 14 -1')
    broken = legacy/'mini_130200_m_l.ExportJson'
    for data in (b'', b'no JSON', b'{"unfinished":1'):
        broken.write_bytes(data)
        inspect('130200_m_l', '0 l anime 0 -1 -1')
    broken.unlink()
    broken.symlink_to(target)
    inspect('130200_m_l', '0 l anime 0 -1 -1')
    broken.unlink()
    target.write_bytes(gzip.compress(left)[:-5])
    inspect('130200_m_l', '0 l anime_v2 1 -1 -1')
    target.unlink()
    inspect('130200_m_l', '1 r anime 0 205 620')
    assert not target.exists() and not broken.exists()


def visibility(root):
    # Compile the production query against a fake SceneLayerManager. Do not
    # conflate hidden, uninitialized and absent while the web view waits.
    src = (SRC / 'MagiaStartupTrace.mm').read_text(encoding='utf8')
    start = src.index('extern "C" int magiaMovieVisible22(void)')
    fn = src[start:src.index('\n}', start)+2]
    harness = r"""
#include <cassert>
struct Scene { bool live, shown; };
struct {
    void **manager;
    bool (*exists)(void *,int);
    bool (*visible)(void *,int);
} api;
""" + fn + r"""
int main(){
    assert(magiaMovieVisible22()==-1);
    Scene movie={false,false};
    void *manager=&movie;
    api.manager=&manager;
    api.exists=[](void *p,int tag){assert(tag==21);return static_cast<Scene*>(p)->live;};
    assert(magiaMovieVisible22()==-1);
    api.visible=[](void *p,int tag){
        auto s=static_cast<Scene*>(p);
        assert(tag==21&&s->live);
        return s->shown;
    };
    assert(magiaMovieVisible22()==0);
    movie.live=true;
    assert(magiaMovieVisible22()==-1);
    movie.shown=true;
    assert(magiaMovieVisible22()==1);
    manager=nullptr;
    assert(magiaMovieVisible22()==-1);
}
"""
    runner = root / 'movie-visibility'
    subprocess.run([os.environ.get('CXX', 'c++'), '-std=c++11', '-Wall', '-Wextra', '-Werror',
                    '-x', 'c++', '-', '-o', str(runner)], input=harness, text=True, check=True)
    subprocess.run([runner], check=True)


SCENES = r"""
const assert=require('node:assert/strict')
const timers=new Map(),events=new Map(),handlers=new Map(),calls=[]
let probes=[],counter=0,sent=true,notices=0,callbacks=0
const location={href:'https://example.invalid/#/Scene0'}
const div={
 0:{},
 on(name,fn){handlers.set(name,fn)},
 one(name,fn){this.on(name,fn)},
 off(ns){for(const k of handlers.keys())if(!ns||k.endsWith(ns))handlers.delete(k)},
 triggerHandler(name){return handlers.get(name+'.mgMovie21')?.()}
}
const window={
 jQuery:()=>div,
 addEventListener:(n,f)=>events.set(n,f),
 removeEventListener:(n,f)=>{if(events.get(n)===f)events.delete(n)},
 __mgDisplay20(c){calls.push(c);return sent},
 gameCommand(c){calls.push(c)},
 nativeCallback(){callbacks++;div.triggerHandler('nativeCallback')},
 iosGame:{notice(){notices++}},
 webkit:{messageHandlers:{magiaPacks:{postMessage(q){
   assert.deepEqual(q,{key:'22',op:'movie'})
   assert(probes.length)
   return probes.shift()
 }}}}
}
function setTimeout(fn,ms){timers.set(++counter,{fn,ms});return counter}
function clearTimeout(id){timers.delete(id)}
function tick(ms){
 assert.equal(timers.size,1)
 const [[id,job]]=timers
 assert.equal(job.ms,ms)
 timers.delete(id)
 return job.fn()
}
function clean(){
 assert.equal(timers.size+events.size+handlers.size,0)
 assert.equal(mgMovie54,null)
}
async function run(){
 const movie='game:361,movie_1001.usm',story='game:351,resource/movie/other/story.usm'
 const intro='game:353,resource/movie/other/op_movie3.usm'
 assert.equal(mgMedia21(movie),true)
 assert.deepEqual(calls,[movie])
 window.nativeCallback()
 clean()
 mgMedia21(story)
 mgMedia21('game:352')
 clean()
 assert.deepEqual(calls,[movie,story,'game:352'])
 // Late probe or callback from A cannot release movie B's listeners.
 let resolve
 probes=[new Promise(r=>resolve=r)]
 mgMedia21(intro)
 assert.equal(calls.at(-1),intro.replace('353','351'))
 const late=events.get('hashchange'),pending=tick(4000)
 mgMedia21(movie)
 late()
 resolve(0)
 await pending
 assert.equal(timers.size,1)
 // Even the old 240 second deadline cannot interrupt a live native scene.
 probes=[1,0,-1,0,1]
 await tick(240000)
 await tick(60000)
 await tick(3000)
 await tick(60000)
 await tick(3000)
 assert.equal(calls.at(-1),movie)
 assert.equal(notices,0)
 window.nativeCallback()
 clean()
 for(const event of ['hashchange','pagehide']){
   mgMedia21(story)
   events.get(event)()
   clean()
 }
 mgMedia21(story)
 mgMedia21('game:231,{}')
 clean()
 mgMedia21(movie)
 div.off()
 await tick(240000)
 clean()
 mgMedia21(movie)
 window.jQuery=()=>({0:{}})
 await tick(240000)
 clean()
 window.jQuery=()=>div
 assert.equal(callbacks,2)
 // Confirmed absent layer and rejected dispatch both recover exactly once.
 mgMedia21(intro)
 probes=[0,0]
 await tick(4000)
 await tick(3000)
 clean()
 assert.equal(calls.at(-1),'game:400,true')
 assert.equal(calls.filter(x=>x==='game:352').length,1)
 assert.equal(callbacks,3)
 sent=false
 mgMedia21(movie)
 await tick(0)
 clean()
 assert.deepEqual(calls.slice(-2),[movie,'game:400,true'])
 assert.equal(callbacks,4)
 assert.equal(notices,2)
 window.__mgDisplay20=()=>{window.nativeCallback();return true}
 mgMedia21(story)
 clean()
}
run().catch(e=>{console.error(e);process.exitCode=1})
"""


if __name__ == '__main__':
    with TemporaryDirectory() as tmp:
        aliases(Path(tmp))
        frame_origins(Path(tmp))
        visibility(Path(tmp))
    subprocess.run(['node', '-'], input=MOVIE + SCENES, text=True, check=True)
    print('V54 frame origins, USM replacement, variant preservation, playback, skip and late callback checks passed')
