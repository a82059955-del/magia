"""Test the scene owner, then optionally check CN 92, Android 1.8.5 and staged www/magica."""
import os
from pathlib import Path
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from cn_web_v22 import DRAW, between, patch_draw551

SRC = Path(__file__).resolve().parents[1] / 'original/cn-offline'


def native(cn, apk, web):
    def code(image, offset, *words):
        assert struct.unpack_from(f'<{len(words)}I', image, offset) == words, hex(offset)

    with ZipFile(apk) as archive:
        android = archive.read('lib/arm64-v8a/libmadomagi_native.so')
        original = archive.read('assets/magia/offline/frontend/js/gacha/GachaAnimation.js').decode()
    # GachaCardExpectationDirectionState::nextState checks the item type,
    # character ID and isNew on both clients. A movie is conditional.
    code(cn, 0x149144, 0xb9445aa8, 0x34000148)
    code(cn, 0x149170, 0xb94466a8, 0x34fffec8, 0x395252a8, 0x34fffe88)
    code(android, 0x9c1e90, 0xb9463a68, 0x340000e8)
    code(android, 0x9c1eb0, 0xb9464668, 0x34ffff48, 0x3959d268, 0x34ffff08)
    code(android, 0x9c1ed0, 0x34000060, 0x32000be1)  # download flag -> movie standby
    code(cn, 0x1492b4, 0x36000116, 0x528000c1, 0x940009a9)  # file check -> movie
    code(cn, 0x24777c, 0x11000718)  # continuation file index
    code(cn, 0x274fc0, 0x52800221, 0xd63f0100)  # GachaFinalize pops 17
    assert cn[0xe0807e:].startswith(b'nativeCallback("GachaResult");\0')
    code(cn, 0x27500c, 0x97f69802)  # evaluateJS
    patched = patch_draw551(between(original, '$("#commandDiv").on("nativeCallback"', '},500);window.isBrowser', DRAW))
    assert patched == (web/'js/gacha/GachaAnimation.js').read_text()
    return patched


def scene():
    text = (SRC/'MagiaStartupTrace.mm').read_text()
    at = text.index('extern "C" int magiaGachaState551(void)')
    query = text[at:text.index('\n}', at)+2]
    program = '''
#include <cassert>
struct State { bool exists,visible; };
struct {
    void **manager;
    bool (*exists)(void *,int);
    bool (*visible)(void *,int);
} api;
''' + query + '''
int main(){
    assert(magiaGachaState551()==-1);
    State s={false,false};
    void *manager=&s;
    api.manager=&manager;
    api.exists=[](void *p,int tag){assert(tag==17);return static_cast<State*>(p)->exists;};
    api.visible=[](void *p,int tag){assert(tag==17);return static_cast<State*>(p)->visible;};
    assert(magiaGachaState551()==0);
    s.exists=true;
    assert(magiaGachaState551()==2);
    s.visible=true;
    assert(magiaGachaState551()==1);
    manager=nullptr;
    assert(magiaGachaState551()==-1);
}
'''
    with TemporaryDirectory() as tmp:
        file = Path(tmp)/'gacha'
        subprocess.run([os.environ.get('CXX','c++'),'-std=c++11','-Wall','-Werror','-x','c++',
                        '-','-o',file],input=program,text=True,check=True)
        subprocess.run([file],check=True)


TEST = r"""
const assert=require('node:assert/strict')
const events=new Map(),handlers=new Map(),timers=new Map(),posts=[],commands=[],visible=[]
const location={href:'#/GachaAnimation'}
let now=0,idx=0,reply=1,draw,prep=true,probes=[],confirmed=0,popped=0
function setTimeout(fn,ms){timers.set(++idx,{fn,at:now+ms});return idx}
function clearTimeout(key){timers.delete(key)}
async function advance(dt){
 const end=now+dt
 for(;;){
   for(let n=0;n<5;n++)await Promise.resolve()
   const next=[...timers.entries()].sort((a,b)=>a[1].at-b[1].at)[0]
   if(!next||next[1].at>end)break
   const [id,{fn,at}]=next
   timers.delete(id);now=at;fn()
 }
 now=end
}
const div={
 on(key,fn){handlers.set(key,fn)},
 off(ns){for(const k of handlers.keys())if(k.endsWith(ns))handlers.delete(k)}
}
const $=()=>div
const data={gachaAnimation:{direction1:2,direction2:1,direction3:2,gachaResultList:[
 {type:'CARD',charaId:1006,isNew:true},{type:'CARD',charaId:1001,isNew:false},
 {type:'PIECE',pieceId:8888,isNew:true}
]}}
const app={gachaResultJson:data,tutorialUtil:{step(){confirmed++}}}
const bridge={endGachaAnimation(){popped++},setWebView(x){visible.push(x)}}
const window={
 addEventListener:(name,fn)=>events.set(name,fn),
 removeEventListener:(name,fn)=>{if(events.get(name)===fn)events.delete(name)},
 gameCommand(cmd){commands.push(cmd);return reply===1},
 webkit:{messageHandlers:{magiaPacks:{postMessage(msg){
   posts.push(msg)
   if(msg.op==='gacha')return Promise.resolve(prep)
   assert.equal(msg.op,'gachaState551')
   return Promise.resolve(msg.phase===1&&probes.length?probes.shift():1)
 }}}}
}
function define(deps,factory){draw=factory(null,null,app,null,bridge,null)}
function callback(){return handlers.get('nativeCallback.mgDraw551')}
function remove(){draw.remove(()=>{})}
function start(){location.href='#/GachaAnimation';app.gachaResultJson=data;draw.init()}
function idle(){assert.equal(events.size+handlers.size+timers.size,0)}
// MODULE
;(async()=>{
 start();remove();await advance(1000);idle();assert.equal(posts.length,0)
 start();events.get('hashchange')();await advance(501)
 assert.deepEqual(posts[0],{key:'22',op:'gacha',total:3,cards:2,newIds:[1006],costume:0,cue:0,pose:0,first:2,second:1,third:2})
 assert.equal(commands[0],'game:231,'+JSON.stringify(data))
 assert.deepEqual(visible,[false])
 const old=callback()
 old({},'Other');probes=[2,1,0,1,2,1]
 await advance(175000);assert.equal(popped,0);assert.equal(location.href,'#/GachaAnimation')
 old({},'GachaResult');old({},'GachaResult');idle()
 assert.equal(location.href,'#/GachaResult');assert.equal(popped,0);assert.deepEqual(visible,[false,true])
 const before=structuredClone(data)
 const jp='新しい年、どんな巡り合わせがあるかしら…？'
 const original={...data,gachaAnimation:{...data.gachaAnimation,live2dId:111700,live2dDetail:'00101100',messageId:9,message:jp}}
 app.gachaResultJson=original
 location.href='#/GachaAnimation';draw.init();await advance(550)
 const shown=JSON.parse(commands.at(-1).slice('game:231,'.length)).gachaAnimation
 assert.equal(shown.message,'新的一年，会有怎样的邂逅呢……？')
 assert.equal(original.gachaAnimation.message,jp)
 assert.equal(shown.live2dId,111700)
 assert.deepEqual(shown.gachaResultList,before.gachaAnimation.gachaResultList)
 assert.equal(posts.at(-1).costume,111700)
 assert.equal(posts.at(-1).pose,1)
 callback()({},'GachaResult');idle()
 // An absent layer, not an elapsed duration, allows callback recovery.
 probes=[0,0];start();await advance(15600);assert.equal(location.href,'#/GachaAnimation')
 await advance(3000);idle();assert.equal(location.href,'#/GachaResult');assert.equal(popped,0)
 // A pending query must not affect a subsequent draw.
 let resolve
 probes=[new Promise(done=>resolve=done)]
 start();await advance(16000);callback()({},'GachaResult')
 start();await advance(550);resolve(0);await advance(6000)
 old({},'GachaResult');assert.equal(location.href,'#/GachaAnimation');assert.equal(popped,0)
 location.href='#/ShopTop';events.get('hashchange')();idle();assert.equal(popped,1)
 // Missing bridge, rejection, tutorial and removal during preparation.
 probes=[-1,-1,-1,-1];start();await advance(130000);idle();assert.equal(popped,2)
 reply=0;start();await advance(501);idle();assert.equal(popped,2)
 reply=1;app.tutorialId='step';start();await advance(501);callback()({},'GachaResult');idle()
 assert.equal(confirmed,1)
 prep=new Promise(done=>resolve=done)
 start();await advance(501);const n=commands.length;remove();resolve(true);await advance(30001)
 idle();assert.equal(commands.length,n)
 console.log('Gacha ownership, hidden layers, callbacks, tutorial and stale replies passed')
})().catch(err=>{console.error(err);process.exitCode=1})
"""


if __name__ == '__main__':
    scene()
    if len(sys.argv) == 4:
        module = native(Path(sys.argv[1]).read_bytes(),sys.argv[2],Path(sys.argv[3]))
    elif len(sys.argv) == 1:
        module = patch_draw551('define([],function(f,g,a,e,b,h){var c,k=function(){a.gachaResultJson.tips={type:2};setTimeout(function(){'
            + DRAW + '},500);window.isBrowser};return{init:k,remove:function(a){c&&c.remove();a()}}})')
    else:
        sys.exit('Expected no arguments or <CN 92> <Android 1.8.5 APK> <staged www/magica>')
    subprocess.run(['node','-'],input=TEST.replace('// MODULE',module),text=True,check=True)
