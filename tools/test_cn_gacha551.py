"""Test the scene owner, then optionally check CN 92, Android 1.8.9 and staged www/magica."""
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
    # SceneCommand::pushSceneGacha requests scene 17 with the normal flags.
    # CN creates a single MenuItemImage with the same file for both touch
    # states. onSkipBase replaces both frames on that same item.
    code(cn, 0x83a14, 0x52800228, 0xb9002688)
    code(cn, 0x83a38, 0x3901029f, 0xb900469f)
    code(cn, 0x2da6b4, 0xf941f408, 0xb9400108, 0x7100051f, 0x540002c0, 0x7100091f, 0x540004e1)
    assert cn[0xe0e39e:].startswith(b'gacha_skip_b01.png\0gacha_skip_b02.png\0')
    code(cn, 0x2da7ec, 0x900059a1, 0x910e7821, 0x9100a3e0, 0x52800242)
    code(cn, 0x2da878, 0x9100a3f7, 0x910043e0, 0x910043e1, 0x9100a3e2, 0x941b221b)
    code(cn, 0x2da8bc, 0xaa1503e0, 0x941b1957)
    code(cn, 0x2dab94, 0x900059a1, 0x910ec421, 0x910023e0, 0x52800242)
    code(cn, 0x2dabc8, 0xaa1503e0, 0xaa1603e1, 0x941b2177, 0xaa1503e0, 0xaa1603e1, 0x941b2169)
    # WaitingForStartState::onSkip returns immediately on both platforms.
    # CN Menu swallows item touches. A separate screen touch calls nextState
    # (voiceStop, changeState). Expectation::onSkip only stops the jingle.
    code(cn, 0x21d85c, 0xd65f03c0)
    code(cn, 0x9a1088, 0x52800021, 0x97fe8500)
    code(cn, 0x21ddb4, 0xf9400400, 0x17fffeaa)
    code(cn, 0x21db5c, 0x97fcd070, 0xf941da60, 0x52800061, 0x97fcb77e)
    code(cn, 0x27d39c, 0x90007be8, 0xd503201f, 0xf942b900, 0x17fb5395)
    code(cn, 0x27d53c, 0xf9400408, 0xf941d900, 0x52800081, 0x17fb3906)
    code(android, 0x9d13f0, 0xd65f03c0)
    code(android, 0x9d1b9c, 0xf9400400, 0x17f9d894)
    code(android, 0x9d192c, 0x97f949a1, 0xf942ba60, 0x321e03e1, 0x97f9d34e)
    code(android, 0x9c70f4, 0xd0009988, 0xf941b108, 0xf9400100, 0x17f96bdc)
    # GachaStateBase::onSkipBase. Both clients start in mode 1. The
    # first press keeps queued isNew or rarity enum > 1 (RANK_3 up).
    # It changes the button to mode 2, which requests the result state.
    code(cn, 0x124dc4, 0xf941f768, 0x52800029, 0xb9000109)
    assert cn[0xdfd4cd:].startswith(b'rarity\0') and cn[0xdfd501:].startswith(b'isNew\0')
    code(cn, 0x1255a4, 0x900066c3, 0x91140463, 0x528000a4, 0x942efd6e, 0x34001280)
    code(cn, 0x125804, 0x79402f68, 0x36184148, 0x7100291f, 0x1a9f17e8, 0x3903b3e8)
    code(cn, 0x125944, 0xf94007ea, 0xf9400149, 0xf840514a, 0xf804d2aa, 0xf90026a9)
    code(cn, 0x1267c8, 0x52800048, 0x14000004, 0x52800068, 0x14000002, 0x52800088, 0xb9000e68)
    code(cn, 0x2daab0, 0xf941f668, 0xb9400108, 0x7100091f, 0x540004a0, 0x7100051f, 0x54000d61)
    code(cn, 0x2dac08, 0x394152a9, 0x35ffff69, 0x910042a0, 0xb9400c09, 0x7100053f, 0x54fffeec)
    code(cn, 0x2dac64, 0xf941f668, 0x52800049, 0xb9000109)
    code(cn, 0x2dab50, 0xf941da60, 0x528000e1, 0x97f9c3d3)
    # GachaSceneLayer and parameter vtables, shared mode and queue fields.
    code(cn, 0x29469c, 0xf0006888, 0x912da108, 0xf9000008)
    code(cn, 0x29483c, 0xf9017e75)
    code(cn, 0x2946cc, 0xb9032268)
    code(cn, 0x181e10, 0xb0007008, 0x911a6108, 0xf9000008)
    code(cn, 0x2dac30, 0xf9403509, 0xd1000529, 0xf9003509)
    code(android, 0x9ca7d0, 0xf942db68, 0x320003e9, 0xb9000109)
    code(android, 0x9cb074, 0x79405d08, 0x7100291f, 0x1a9f17e8, 0x3903f3e8)
    code(android, 0x9ceedc, 0xf942da68, 0xb9400108, 0x7100091f, 0x540009a0, 0x7100051f, 0x54000a41)
    code(android, 0x9cefc8, 0x394152a9, 0x35ffff69, 0xb9401ea9, 0x7100053f, 0x54ffff0c)
    code(android, 0x9cf02c, 0xf942da68, 0x321f03e9, 0xb9000109)
    code(android, 0x9cf01c, 0xf942ba60, 0x321d03e1, 0x97fa3fa7)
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
    patched = patch_draw551(between(original, '$("#commandDiv").on("nativeCallback"', '},500);window.isBrowser', DRAW), web)
    assert patched == (web/'js/gacha/GachaAnimation.js').read_text()
    return patched


def scene():
    text = (SRC/'MagiaStartupTrace.mm').read_text()
    at = text.index('extern "C" int magiaGachaState551(void)')
    query = text[at:text.index('\n}', at)+2]
    at = text.index('extern "C" int magiaGachaSkip7112(')
    snapshot = text[at:text.index('\n}', at)+2].replace('[NSThread isMainThread]', 'mainThread')
    program = '''
#include <cassert>
#include <cstdint>
#include <stddef.h>
#include <map>
struct State { bool exists,visible; };
struct {
    void **manager;
    bool (*exists)(void *,int);
    bool (*visible)(void *,int);
} api;
''' + query + '''
bool mainThread=true;
std::map<uintptr_t,uintptr_t> words;
template<typename T> bool field(uintptr_t base, size_t offset, T &value){
    if(!base||!words.count(base+offset))return false;
    value=(T)words.at(base+offset);
    return true;
}
bool hasTable(uintptr_t obj,uintptr_t expected){
    uintptr_t table=0;
    return field(obj,0,table)&&table==expected;
}
void *child(const void *root,int tag){
    assert(tag==17&&(uintptr_t)root==2000);
    return (void *)3000;
}
decltype(&child) sceneLookup7112(uintptr_t manager,uintptr_t &root){
    root=2000;
    return manager==1000?child:nullptr;
}
''' + snapshot + '''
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
    int pending=-1;
    assert(magiaGachaSkip7112(&pending)==-1&&pending==-1);
    words={{(uintptr_t)api.manager,1000},{3000,0xfa7b68},{3000+0x320,1},
        {3000+0x2f8,4000},{4000,0xf82698},{4000+0x68,10}};
    assert(magiaGachaSkip7112(&pending)==1&&pending==10);
    words[3000+0x320]=2;words[4000+0x68]=3;
    assert(magiaGachaSkip7112(&pending)==2&&pending==3);
    pending=-1;mainThread=false;
    assert(magiaGachaSkip7112(&pending)==-1&&pending==-1);
    mainThread=true;words[4000+0x68]=101;
    assert(magiaGachaSkip7112(&pending)==-1&&pending==-1);
    words[4000+0x68]=3;words.erase(4000);
    assert(magiaGachaSkip7112(&pending)==-1&&pending==-1);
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
 {type:'CARD',charaId:1006,isNew:true,rarity:'RANK_2'},
 {type:'CARD',charaId:1001,isNew:false,rarity:'RANK_2'},
 {type:'PIECE',pieceId:8888,isNew:true,rarity:'RANK_1'},
 {type:'PIECE',pieceId:8889,isNew:false,rarity:'RANK_3'},
 {type:'ITEM',itemId:'A',isNew:false,rarity:'RANK_1'},
 {type:'REWARD',isNew:false,rarity:'RANK_1'},
 {type:'CARD',charaId:1007,isNew:false,rarity:'RANK_4'},
 {type:'PIECE',pieceId:8888,isNew:false,rarity:'RANK_1'},
 {type:'CARD',charaId:1006,isNew:false,rarity:'RANK_2'},
 {type:'CARD',charaId:1008,isNew:true,rarity:'RANK_3'}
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
 assert.deepEqual(posts[0],{key:'22',op:'gacha',total:10,cards:5,newIds:[1006,1008],newRows:3,firstKeep:5,invalid:0,costume:0,cue:0,pose:0,first:2,second:1,third:2})
 assert.deepEqual(commands,['game:231,'+JSON.stringify(data)])
 assert.deepEqual(visible,[false])
 const old=callback()
 old({},'Other');probes=[2,1,0,1,2,1]
 await advance(700)
 assert.deepEqual(posts.at(-1),{key:'22',op:'gachaState551',phase:0})
 await advance(175000);assert.equal(popped,0);assert.equal(location.href,'#/GachaAnimation')
 assert.equal(posts.filter(x=>x.phase===0).length,1)
 old({},'GachaResult');old({},'GachaResult');idle()
 assert.equal(location.href,'#/GachaResult');assert.equal(popped,0);assert.deepEqual(visible,[false,true])
 const before=structuredClone(data)
 const jp='新しい年、どんな巡り合わせがあるかしら…？'
 const original={...data,gachaAnimation:{...data.gachaAnimation,live2dId:111700,live2dDetail:'00101100',messageId:9,message:jp}}
 app.gachaResultJson=original
 location.href='#/GachaAnimation';draw.init();await advance(550)
 const shown=JSON.parse(commands.at(-1).slice('game:231,'.length)).gachaAnimation
 assert.equal(shown.message,jp)
 assert.equal(original.gachaAnimation.message,jp)
 assert.equal(shown.live2dId,111700)
 assert.deepEqual(shown.gachaResultList,before.gachaAnimation.gachaResultList)
 assert.equal(posts.at(-1).costume,111700)
 assert.equal(posts.at(-1).pose,1)
 callback()({},'GachaResult');idle()
 // The CN table uses a leading pose digit. Require both the original sentence and cue.
 for(const [id,expected] of [[5,'真奇妙，你的因果似乎发生了变化。'],[6,null]]){
   const message='ふしぎ、あなたの因果に変化が起きたみたい'
   app.gachaResultJson={...data,gachaAnimation:{...data.gachaAnimation,live2dDetail:'0001000',messageId:id,message}}
   location.href='#/GachaAnimation';draw.init();await advance(550)
   const animation=JSON.parse(commands.at(-1).slice('game:231,'.length)).gachaAnimation
   assert.equal(animation.message,expected||message)
   assert.equal(app.gachaResultJson.gachaAnimation.message,message)
   callback()({},'GachaResult');idle()
 }
 // Already finished: no late initial snapshot on this or the next page.
 start();await advance(550);remove();idle();await advance(1000)
 assert.equal(posts.filter(x=>x.phase===0).length,1)
 assert.equal(popped,1);popped=0
 // Diagnostics must not rewrite a bad receipt or suppress the animation.
 const bad={gachaAnimation:{gachaResultList:[
  {type:'PIECE',rarity:'RANK_3',isNew:'true'},{type:'CARD',rarity:3,isNew:true}]}}
 app.gachaResultJson=bad
 location.href='#/GachaAnimation';draw.init();await advance(550)
 assert.equal(posts.at(-1).invalid,2)
 assert.equal(commands.at(-1),'game:231,'+JSON.stringify(bad))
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
            + DRAW + '},500);window.isBrowser};return{init:k,remove:function(a){c&&c.remove();a()}}})', SRC.parents[1]/'qa/Payload/Magia.app/www/magica')
    else:
        sys.exit('Expected no arguments or <CN 92> <Android 1.8.9 APK> <staged www/magica>')
    subprocess.run(['node','-'],input=TEST.replace('// MODULE',module),text=True,check=True)
