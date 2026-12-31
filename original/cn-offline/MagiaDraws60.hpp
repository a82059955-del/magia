#pragma once
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>
#ifdef __APPLE__
#include <pthread.h>
#else
#include <thread>
#endif

// CN92 Mirrors. Only the game decisions listed in cn_draws60.py participate.
// Never share replay state with a worker thread or another scene.
namespace mgdraws60 {
using std::uint8_t;
using std::uint16_t;
using std::uint32_t;
using std::uintptr_t;
static_assert(sizeof(float)==4 && sizeof(int)==4 && sizeof(uintptr_t)==8);
static const unsigned char *base=nullptr;
static constexpr uint32_t sites[]={
    0xa83ac,0xa98c4,0xd3358,0xd33a0,0xd374c,0xd3990,0xd3eac,0xd4154,
    0x145af8,0x1db23c,0x1db858,0x1dbdc8,0x1dce00,0x1dd0fc,0x1ddbf8,
    0x1de414,0x1deb5c,0x21b738,0x2b352c,0x2b3874,0x2dc3c4,0x2dc3fc,
    0x2beb30,0x2bf6d4, // power and the minimum damage fallback
    0xa9d70,0xa9dbc,0xa9fb4,0x189724 // shared camp target and art count
};
static constexpr unsigned count=sizeof(sites)/sizeof(sites[0]);
static constexpr unsigned floatStart=22,contextStart=24,capacity=16384;
#ifdef __APPLE__
static bool mainThread(){return pthread_main_np()!=0;}
#else
static const auto hostMain=std::this_thread::get_id();
static bool mainThread(){return hostMain==std::this_thread::get_id();}
#endif

// The wire format is a version and count followed by (site, argument bits,
// result bits) triples. All words are little endian on the supported build.
// One FIFO per decision site. An unrelated target check cannot shift the
// damage sequence. Main-thread gameplay performs no dynamic allocation.
struct Draw {uint32_t bound,value; uint16_t next; uint8_t site;};
struct Channel {uint16_t head,tail;};
enum class Mode {Idle,Record,Play};
static struct {
    Mode mode;
    bool failed;
    unsigned used,remaining;
    Channel queues[count];
    Draw items[capacity+1]; // 0 terminates a channel
} tape;
static constexpr uint32_t signature=0x01303644; // D60, v1
static uint32_t word(const void *p){
    uint32_t x;
    std::memcpy(&x,p,4);
    return x;
}
static float asFloat(uint32_t x){
    float v;
    std::memcpy(&v,&x,4);
    return v;
}
static bool acceptable(unsigned site,uint32_t bound,uint32_t value){
    if(site>=count)return false;
    if(site>=floatStart&&site<contextStart){
        const float limit=asFloat(bound),result=asFloat(value);
        return std::isfinite(limit)&&limit>0&&std::isfinite(result)&&result>=0&&result<=limit;
    }
    return bound<=0x7fffffff && (bound<2?value==0:value<bound);
}
static bool append(unsigned site,uint32_t bound,uint32_t value){
    if(tape.used>=capacity||!acceptable(site,bound,value))return false;
    auto &q=tape.queues[site];
    const auto index=static_cast<uint16_t>(++tape.used);
    tape.items[index]={bound,value,0,static_cast<uint8_t>(site)};
    if(q.tail)tape.items[q.tail].next=index;
    else q.head=index;
    q.tail=index;
    return true;
}
static uint32_t take(unsigned site,uint32_t bound){
    if(!tape.failed&&site<count){
        auto &q=tape.queues[site];
        if(q.head&&tape.items[q.head].bound==bound){
            const auto &draw=tape.items[q.head];
            q.head=draw.next;
            --tape.remaining;
            return draw.value;
        }
    }
    tape.failed=true;
    return 0;
}
static uintptr_t relative(uintptr_t ret){return ret-reinterpret_cast<uintptr_t>(base)-4;}
static unsigned indexOf(uintptr_t pc,unsigned first,unsigned until){
    for(unsigned i=first;i<until;i++)if(pc==sites[i])return i;
    return count;
}
using Integer=int(*)(int);
using Scalar=float(*)(float);
static Integer originalInt=nullptr;
static Scalar originalFloat=nullptr;
static int integer(int n,uintptr_t ret){
    if(!mainThread()||tape.mode==Mode::Idle)return originalInt(n);
    const auto site=indexOf(relative(ret),0,floatStart);
    if(tape.mode==Mode::Play)return static_cast<int>(take(site,n));
    const int value=originalInt(n);
    if(!tape.failed&&!append(site,n,value))tape.failed=true;
    return value;
}
static float scalar(float limit,uintptr_t ret){
    if(!mainThread()||tape.mode==Mode::Idle)return originalFloat(limit);
    const auto site=indexOf(relative(ret),floatStart,contextStart);
    if(tape.mode==Mode::Play)return asFloat(take(site,word(&limit)));
    const float value=originalFloat(limit);
    if(!tape.failed&&!append(site,word(&limit),word(&value)))tape.failed=true;
    return value;
}
static int contextual(int n,uintptr_t ret,uintptr_t caller){
    if(!mainThread()||tape.mode==Mode::Idle)return originalInt(n);
    const auto pc=relative(ret),from=relative(caller);
    // Exclude voice selection, win messages and native save serialization.
    if(pc==0x189724?from!=0x1de2fc:from!=0xf8230&&from!=0x23c528&&from!=0x23c564)
        return originalInt(n);
    const auto site=indexOf(pc,contextStart,count);
    if(tape.mode==Mode::Play)return static_cast<int>(take(site,n));
    const int value=originalInt(n);
    if(!tape.failed&&!append(site,n,value))tape.failed=true;
    return value;
}

// These three words are in the zero-filled gap after __bss. All executable
// code is fixed at build time. Only publish our own handlers during a match.
static uintptr_t *slot(const unsigned char *image,unsigned i){
    return reinterpret_cast<uintptr_t*>(reinterpret_cast<uintptr_t>(image)+0x11f83a0+8*i);
}
static uintptr_t handler(unsigned i){
    return i==0?reinterpret_cast<uintptr_t>(&integer):i==1?
        reinterpret_cast<uintptr_t>(&scalar):reinterpret_cast<uintptr_t>(&contextual);
}
static bool install(const unsigned char *image){
    if(!mainThread()||!image||(base&&base!=image))return false;
    static constexpr uint8_t uuid[]={0x57,0xbf,0x2f,0x10,0x9d,0x72,0x3b,0xf1,
        0x84,0xc0,0xff,0x87,0x75,0xdf,0x45,0x1d};
    static constexpr uint32_t adapters[]={
        0x90008fb0,0x910e8210,0xc8dffe10,0xb4000070,0xaa1e03e1,0xd61f0200,0x1402f028,0xd503201f,
        0x90008fb0,0x910ea210,0xc8dffe10,0xb4000070,0xaa1e03e0,0xd61f0200,0x1402f033,0xd503201f,
        0x90008fb0,0x910ec210,0xc8dffe10,0xb4000090,0xaa1e03e1,0xf94007a2,0xd61f0200,0x1402f017
    };
    if(word(image)!=0xfeedfacf||word(image+4)!=0x100000c||std::memcmp(image+0xc50,uuid,sizeof uuid)||
       std::memcmp(image+0x4000,adapters,sizeof adapters)||
       word(image+0xc00b8)!=0x7100081f||word(image+0xc0104)!=0x6dbe23e9)return false;
    for(unsigned i=0;i<count;i++){
        const unsigned target=i<floatStart?0x4000:i<contextStart?0x4020:0x4040;
        if(word(image+sites[i])!=(0x94000000u|(((target-sites[i])>>2)&0x3ffffff)))return false;
    }
    for(unsigned i=0;i<3;i++){
        const auto p=__atomic_load_n(slot(image,i),__ATOMIC_ACQUIRE);
        if(p!=(tape.mode==Mode::Idle?0:handler(i)))return false;
    }
    if(!base){
        base=image;
        originalInt=reinterpret_cast<Integer>(reinterpret_cast<uintptr_t>(image)+0xc00b8);
        originalFloat=reinterpret_cast<Scalar>(reinterpret_cast<uintptr_t>(image)+0xc0104);
    }
    return true;
}
static void reset(){
    if(!mainThread())return;
    if(base&&tape.mode!=Mode::Idle){
        for(unsigned i=0;i<3;i++){
            auto expected=handler(i);
            __atomic_compare_exchange_n(slot(base,i),&expected,uintptr_t(0),false,__ATOMIC_RELEASE,__ATOMIC_RELAXED);
        }
    }
    tape.mode=Mode::Idle;
    tape.failed=false;
    tape.used=tape.remaining=0;
    std::memset(tape.queues,0,sizeof tape.queues);
}
static bool enable(Mode mode){
    if(!install(base))return false;
    tape.mode=mode;
    tape.remaining=tape.used;
    for(unsigned i=0;i<3;i++)__atomic_store_n(slot(base,i),handler(i),__ATOMIC_RELEASE);
    return true;
}
static bool valid(){return mainThread()&&tape.mode!=Mode::Idle&&!tape.failed;}
inline int consumed(){
    return int(tape.used-(tape.mode==Mode::Play?tape.remaining:0));
}
static bool beginRecord(){
    if(!mainThread())return false;
    reset();
    return enable(Mode::Record);
}
static std::vector<uint8_t> finishRecord(){
    std::vector<uint8_t> data;
    if(!mainThread())return data;
    if(tape.mode==Mode::Record&&valid()){
        data.resize(8+9*tape.used);
        std::memcpy(data.data(),&signature,4);
        std::memcpy(data.data()+4,&tape.used,4);
        for(unsigned i=0;i<tape.used;i++){
            const auto &item=tape.items[i+1];
            auto *p=data.data()+8+9*i;
            p[0]=item.site;
            std::memcpy(p+1,&item.bound,4);
            std::memcpy(p+5,&item.value,4);
        }
    }
    reset();
    return data;
}
static bool beginPlay(const std::vector<uint8_t> &data){
    if(!mainThread())return false;
    reset();
    if(data.size()<8||data.size()>8+9*capacity||word(data.data())!=signature||
       word(data.data()+4)>capacity||data.size()!=8+9*word(data.data()+4))return false;
    for(size_t offset=8;offset<data.size();offset+=9){
        const auto *p=data.data()+offset;
        if(!append(p[0],word(p+1),word(p+5))){reset();return false;}
    }
    return enable(Mode::Play);
}
static bool finishPlay(){
    const bool ok=valid()&&tape.mode==Mode::Play&&!tape.remaining;
    reset();
    return ok;
}
}
