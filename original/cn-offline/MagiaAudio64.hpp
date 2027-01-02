// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <algorithm>
#include <atomic>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string_view>

namespace mg64::audio {
enum Kind : unsigned {
    Music=1, Cue, CueNumber, Effect, Voice, Returned, Check, Refresh,
    StopPlayer, StopId, Recycle, Denied, Frame, Phase, Cast, EndCast, FollowUp, ChargeMotion
};
constexpr uint32_t InvalidId=UINT32_MAX;
struct Counters { int used=-1, limit=-1, free=-1; };
struct Scene { int wave=0,turn=0,rapid=-1,state=-1; };
struct Event {
    uint64_t ms=0;
    uintptr_t player=0,thread=0; // comparison only, never formatted or dereferenced
    unsigned kind=0,id=0;
    int discId=-1;
    Counters counts{};
    Scene scene{};
    char name[56]={};
    void label(std::string_view raw) noexcept {
        // Do not leak the installation path or permit additional log fields.
        const auto pos=raw.find_last_of("/\\");
        if(pos!=raw.npos)raw.remove_prefix(pos+1);
        size_t i=0;
        for(unsigned char c:raw){
            if(i==sizeof(name)-1)break;
            name[i++]=((c>='a'&&c<='z')||(c>='A'&&c<='Z')||
                       (c>='0'&&c<='9')||c=='_'||c=='-'||c=='.')?char(c):'_';
        }
        name[i]=0;
    }
};

// Audio and game threads publish independent, self-contained records. Never
// block a callback on the consumer, even if the log file stalls. A producer
// which loses contention too many times drops only its diagnostic record.
template<unsigned N> class Queue {
    struct Slot { std::atomic<bool> ready{false}; Event event; };
    Slot slots[N]{};
    uint64_t resetAt=0; // consumer only
    std::atomic<uint64_t> tail{0},head{0};
    static_assert(std::atomic<uint64_t>::is_always_lock_free);
public:
    std::atomic<unsigned> dropped{0};
    bool send(const Event& e) noexcept {
        uint64_t i=tail.load(std::memory_order_relaxed);
        for(unsigned retry=0;retry<8;++retry){
            if(i-head.load(std::memory_order_acquire)>=N)break;
            if(!tail.compare_exchange_weak(i,i+1,std::memory_order_relaxed))continue;
            Slot& row=slots[i%N];
            row.event=e;
            row.ready.store(true,std::memory_order_release);
            return true;
        }
        dropped.fetch_add(1,std::memory_order_release);
        return false;
    }
    bool next(Event& e) noexcept {
        auto i=head.load(std::memory_order_relaxed);
        Slot& row=slots[i%N];
        if(!row.ready.load(std::memory_order_acquire))return false;
        e=row.event;
        row.ready.store(false,std::memory_order_relaxed);
        head.store(i+1,std::memory_order_release);
        return true;
    }
    template<class Consumer> void drain(Consumer& tracker) {
        if(unsigned lost=dropped.exchange(0,std::memory_order_acquire)){
            tracker.loss(lost);
            // A queued start may already have lost its matching retirement.
            // Clear that backlog at the boundary, even if a producer is late.
            resetAt=tail.load(std::memory_order_acquire);
        }
        Event e;
        for(unsigned i=0;i<N&&next(e);++i){
            tracker.accept(e);
            if(resetAt&&head.load(std::memory_order_relaxed)==resetAt){
                tracker.forgetIds();
                resetAt=0;
            }
        }
    }
};

template<typename T> inline T readField(const void *obj,size_t offset) noexcept {
    T value;
    std::memcpy(&value,static_cast<const unsigned char*>(obj)+offset,sizeof value);
    return value;
}
// Only called in the live CN92 scene update. Like MagiaMirror60, read the
// game's current integer value without invoking allocating copy constructors.
inline Scene context(const void *scene) noexcept {
    Scene result;
    if(!scene)return result;
    result.state=readField<int>(scene,112);
    auto director=readField<const void*>(scene,32);
    auto model=director?readField<const void*>(director,24):nullptr;
    if(!model||model!=readField<const void*>(scene,72))return result;
    const auto value=[model](size_t field){
        auto p=readField<const void*>(model,field+8);
        return p?readField<int>(model,field)^readField<int>(p,0):0;
    };
    result.wave=value(312);result.turn=value(328);result.rapid=value(600);
    return result;
}
// Same live onCloseDisc point and list layout as Mirror60::recordOrders.
// Copy scalar values on the scene thread only. The reader never holds a
// Qb ticket or unit, and a frame has no sound label to preserve.
struct Orders7118 {
    int count=0,charge=0;
    struct Disc { int type=0,actor=0,donor=0,discId=-1; } disc[3];
};
static_assert(sizeof(Orders7118)<=sizeof(Event::name));
inline bool captureOrders7118(Event& event,const void *scene) noexcept {
    if(!scene||event.kind!=Frame||event.scene.state!=14||event.scene.turn<=0)return false;
    if(readField<unsigned char>(scene,153))return false; // menu paused before onCommand
    using Obj=const void *;
    const auto ptr=readField<Obj>;
    const auto val=readField<int>;
    Obj ui=ptr(scene,104),model=ptr(scene,72),tm=ptr(scene,96);
    if(!ui||val(ui,112)!=14||!model||!tm)return false;
    Obj camp=ptr(model,48);
    if(!camp||ptr(model,504)!=camp)return false;
    const auto count=readField<size_t>(tm,32);
    if(!count||count>3)return false;
    const auto id=[&](Obj unit){
        if(!unit)return 0;
        Obj end=static_cast<const unsigned char*>(camp)+32;
        Obj node=ptr(camp,40);
        for(unsigned i=0;i<9&&node&&node!=end;++i,node=ptr(node,8))
            if(ptr(node,16)==unit)return val(unit,16);
        return -1;
    };
    Orders7118 o;
    o.count=int(count);o.charge=val(camp,236);
    Obj end=static_cast<const unsigned char*>(tm)+16;
    Obj node=ptr(tm,24);
    for(size_t i=0;i<count;++i,node=ptr(node,8)){
        if(!node||node==end)return false;
        Obj t=ptr(node,16);
        if(!t||(val(t,8)!=1&&val(t,8)!=2))return false;
        auto& d=o.disc[i];
        d={val(t,72),id(ptr(t,24)),id(ptr(t,40)),val(t,88)};
        if(d.actor<=0||d.donor<0||d.type<1||d.type>8)return false;
    }
    if(node!=end)return false;
    std::memcpy(event.name,&o,sizeof o);
    return true;
}
// The same live action as MagiaMotion67. The first two sites pass a Selection
// and both wait/done sites pass the action directly. Never retain either.
// CN92 0x71cc4 and Android 1.8.9 QbTicket::getDiscId (0xabd288) use
// +88. This is the disc ID, independent of the order selected by the user.
inline bool chargeDisc(const void *raw,unsigned point,int& discId) noexcept {
    if(!raw||point<71||point>74)return false;
    const auto ptr=readField<const void*>;
    auto action=point<=72?ptr(raw,0):raw;
    auto ticket=action?ptr(action,72):nullptr;
    if(!ticket||readField<int>(ticket,8)!=1||readField<int>(ticket,72)!=5)return false;
    discId=readField<int>(ticket,88);
    return true;
}
inline const char *category(unsigned kind) {
    switch(kind){
        case Music:return "bgm";
        case Cue:return "cue";
        case CueNumber:return "cueId";
        case Effect:return "se";
        case Voice:return "voice";
        default:return "internal";
    }
}
inline uint64_t elapsed(uint64_t t,uint64_t start){return t>=start?t-start:0;}
using Sink=void(*)(const char*,bool,const char*);

// Only the serial consumer touches playback state. Player stop is a request,
// not a release. Retain the ID until FreeInfo, including across scene changes.
class Tracker {
    struct Play {
        Event start{};
        unsigned match=0,frame=0;
        uint32_t playback=InvalidId;
        uint64_t stop=0;
        int before=-1,after=-1;
        bool denied=false,watched=false;
        bool same(const Event& e)const {
            return e.kind==start.kind&&e.id==start.id&&!std::strcmp(e.name,start.name);
        }
    };
    struct Summary {
        unsigned calls=0,success=0,failed=0,denied=0,refresh=0,stops=0,freed=0,unmatched=0;
        unsigned high=0,burst=0,loss=0;
    } stats;
    // Larger than the CN92 capacity so that incomplete capture is visible
    // rather than silently displacing an old playback.
    Play live[48]{},pending[32]{},recent[16]{};
    unsigned count=0,depth=0,history=0,match=0,phase=0,frame=0,requests=0;
    unsigned gaps=0,cast=0,dumps=0;
    uint64_t lastDump=0;
    uint32_t retired[64]{};
    unsigned retirements=0;
    Scene scene{};
    Event action{};
    bool triple=false;
    unsigned tripleSounds=0;
    Sink sink;
    bool verbose;

    template<typename... A> void log(const char *event,bool ok,const char *fmt,A... args)const {
        char line[1024];
        std::snprintf(line,sizeof line,fmt,args...);
        sink(event,ok,line);
    }
    static unsigned long long stamp(uint64_t t){return static_cast<unsigned long long>(t);}
    static const char *name(const Play& r){return r.start.name[0]?r.start.name:"-";}
    Play *find(const Event& e){
        for(unsigned i=depth;i;--i){
            auto& p=pending[i-1];
            if(p.start.player==e.player&&p.start.thread==e.thread)return &p;
        }
        return nullptr;
    }
    void erase(Play *p){
        if(!p)return;
        unsigned i=static_cast<unsigned>(p-pending);
        while(++i<depth)pending[i-1]=pending[i];
        --depth;
    }
    void describe(const Play& p,const char *point,const Event& e)const {
        log("audio_id64",true,
            "at=%llu battle=%u point=%s id=%u type=%s cue=%s number=%u since=%llu ageMs=%llu origin=%u frame=%u stopMs=%lld",
            stamp(e.ms),match,point,p.playback,category(p.start.kind),name(p),p.start.id,
            stamp(p.start.ms),stamp(elapsed(e.ms,p.start.ms)),p.match,p.frame,
            p.stop?static_cast<long long>(elapsed(e.ms,p.stop)):-1LL);
    }
    void report(const Event& e,const char *point,const Play& p){
        unsigned carried=0,stopping=0,repeat=0,prior=0,samePlayer=0;
        for(unsigned i=0;i<count;++i){
            const auto& r=live[i];
            live[i].watched=true;
            if(r.match!=match)++carried;
            if(r.start.player&&r.start.player==p.start.player)++samePlayer;
            if(r.stop)++stopping;
            if(frame&&phase==2&&r.match==match&&r.frame==frame&&r.same(p.start))++repeat;
            if(r.start.ms<=e.ms&&elapsed(e.ms,r.start.ms)<=50)++prior;
        }
        log("audio_pressure64",e.kind!=Denied,
            "at=%llu battle=%u phase=%u point=%s frame=%u wave=%d turn=%d rapid=%d step=%d cast=%u action=%s "
            "type=%s cue=%s number=%u used=%d limit=%d free=%d before=%d after=%d requests=%u sameCueLive=%u "
            "live50ms=%u tracked=%u carry=%u stopping=%u samePlayer=%u gaps=%u",
            stamp(e.ms),match,phase,point,frame,scene.wave,scene.turn,scene.rapid,scene.state,cast,
            action.name[0]?action.name:"-",category(p.start.kind),name(p),p.start.id,
            e.counts.used,e.counts.limit,e.counts.free,p.before,p.after,requests,repeat,prior,count,carried,stopping,samePlayer,gaps);
        // The first incident in a cluster records every active ID and recent
        // attempt. Subsequent failures still have their own timestamp and cue.
        if(dumps&&elapsed(e.ms,lastDump)<250)return;
        lastDump=e.ms;++dumps;
        for(unsigned i=0;i<count;++i)describe(live[i],"live",e);
        for(unsigned i=std::min(history,16u);i;--i){
            auto& r=recent[(history-i)%16];
            describe(r,r.playback==InvalidId?"rejected":"recent",e);
        }
    }
    void snapshot(const Event& e,const char *point)const {
        unsigned carried=0,stopping=0;
        for(unsigned i=0;i<count;++i){
            if(live[i].match!=match)++carried;
            if(live[i].stop)++stopping;
        }
        log("audio64",!stats.denied&&!stats.failed&&!stats.loss&&e.counts.limit>0,
            "at=%llu battle=%u point=%s phase=%u frame=%u used=%d limit=%d free=%d peak=%u maxRequests=%u "
            "starts=%u played=%u failed=%u refresh=%u denied=%u stops=%u recycled=%u unmatched=%u "
            "tracked=%u carry=%u stopping=%u pending=%u gaps=%u",
            stamp(e.ms),match,point,phase,frame,e.counts.used,e.counts.limit,e.counts.free,
            stats.high,stats.burst,stats.calls,stats.success,stats.failed,stats.refresh,stats.denied,
            stats.stops,stats.freed,stats.unmatched,count,carried,stopping,depth,gaps);
        for(unsigned i=0;i<count;++i)describe(live[i],point,e);
    }
public:
    explicit Tracker(Sink write,bool all=false):sink(write),verbose(all){}
    void loss(unsigned n){
        if(!n)return;
        stats.loss+=n;gaps+=n;
        log("audio_loss64",false,"battle=%u lost=%u gaps=%u",match,n,gaps);
        // After a gap an old start can no longer safely be paired with a
        // return, nor is absence of a free evidence of a surviving ID.
        forgetIds();
    }
    void forgetIds(){
        depth=count=history=retirements=0;
        triple=false;
    }
    void accept(const Event& e){
        if(e.kind==Phase&&e.id==1){
            ++match;stats={};scene={};action={};cast=frame=dumps=requests=0;
        }
        if(e.counts.used>0)stats.high=std::max(stats.high,unsigned(e.counts.used));
        if(e.kind==Phase){
            if(e.id>3)return;
            triple=false;
            phase=e.id;requests=0;
            const char *points[]={"close","open","playing","leave"};
            snapshot(e,points[e.id]);
            if(phase==0||phase==3)action={};
            return;
        }
        if(e.kind==FollowUp){
            snapshot(e,e.id==5?"close5":"close30");
            return;
        }
        if(e.kind==Frame){
            ++frame;requests=0;
            if(e.scene.turn!=scene.turn||e.scene.wave!=scene.wave)triple=false;
            if(e.scene.wave!=scene.wave||e.scene.turn!=scene.turn||e.scene.rapid!=scene.rapid)
                log("audio_frame64",true,"at=%llu battle=%u frame=%u wave=%d turn=%d rapid=%d used=%d free=%d",
                    stamp(e.ms),match,frame,e.scene.wave,e.scene.turn,e.scene.rapid,e.counts.used,e.counts.free);
            if(e.scene.state==14&&e.name[0]){
                Orders7118 o;
                std::memcpy(&o,e.name,sizeof o);
                triple=o.count==3&&o.disc[0].type==5&&o.disc[1].type==5&&o.disc[2].type==5;
                tripleSounds=0;
                for(int i=0;i<o.count&&i<3;++i){
                    const auto& d=o.disc[i];
                    log("disc7118",true,"at=%llu battle=%u frame=%u wave=%d turn=%d chargeStart=%d order=%d type=%d actor=%d donor=%d discId=%d",
                        stamp(e.ms),match,frame,e.scene.wave,e.scene.turn,o.charge,i+1,d.type,d.actor,d.donor,d.discId);
                }
            }
            if(triple&&(e.scene.state!=scene.state||e.name[0]))
                log("charge_step",true,"at=%llu battle=%u frame=%u wave=%d turn=%d step=%d used=%d free=%d",
                    stamp(e.ms),match,frame,e.scene.wave,e.scene.turn,e.scene.state,e.counts.used,e.counts.free);
            scene=e.scene;
            return;
        }
        if(e.kind==ChargeMotion){
            constexpr const char *points[]={"in","out","inReady","done"};
            if(triple&&e.id>=71&&e.id<=74)
                log("charge_motion",true,"at=%llu battle=%u frame=%u wave=%d turn=%d step=%d discId=%d point=%s",
                    stamp(e.ms),match,frame,scene.wave,scene.turn,scene.state,e.discId,points[e.id-71]);
            return;
        }
        if(e.kind==Cast||e.kind==EndCast){
            if(e.kind==Cast){++cast;action=e;}
            log("audio_cast64",true,"at=%llu battle=%u frame=%u wave=%d turn=%d cast=%u point=%s form=%u action=%s used=%d free=%d",
                stamp(e.ms),match,frame,scene.wave,scene.turn,cast,e.kind==Cast?"begin":"end",action.id,
                action.name[0]?action.name:"-",e.counts.used,e.counts.free);
            if(e.kind==EndCast)action={};
            return;
        }
        if(e.kind>=Music&&e.kind<=Voice){
            if(depth>=32){loss(1);return;}
            auto& p=pending[depth++];
            p={e,match,frame};
            ++stats.calls;
            if(phase==2&&frame)stats.burst=std::max(stats.burst,++requests);
            return;
        }
        if(e.kind==StopPlayer||e.kind==StopId){
            ++stats.stops;
            for(unsigned i=0;i<count;++i){
                auto& p=live[i];
                if((e.kind==StopId?p.playback==e.id:p.start.player==e.player)&&!p.stop){
                    p.stop=e.ms;
                    if(verbose)describe(p,"stop",e);
                }
            }
            return;
        }
        if(e.kind==Recycle){
            ++stats.freed;
            retired[retirements++%64]=e.id;
            for(unsigned i=0;i<count;++i)if(live[i].playback==e.id){
                if(verbose||live[i].match!=match||live[i].watched)describe(live[i],"free",e);
                live[i]=live[--count];
                return;
            }
            ++stats.unmatched; // Child records need not have their own game call.
            return;
        }
        auto p=find(e);
        if(e.kind==Check){if(p)p->before=int(e.id);return;}
        if(e.kind==Refresh||e.kind==Denied){
            Play unknown;
            auto& play=p?*p:unknown;
            if(e.kind==Refresh){
                ++stats.refresh;
                play.after=int(e.id);
                if(play.after>0)report(e,"refresh",play);
            }else{
                ++stats.denied;play.denied=true;
                report(e,"denied",play);
            }
            return;
        }
        if(e.kind!=Returned)return;
        if(!p){++stats.unmatched;return;}
        p->playback=e.id;
        recent[history++%16]=*p;
        if(verbose||e.id==InvalidId||(triple&&tripleSounds++<32))
            log("audio_start64",e.id!=InvalidId,
                "at=%llu battle=%u frame=%u type=%s cue=%s number=%u id=%u before=%d after=%d used=%d free=%d denied=%d",
                stamp(p->start.ms),p->match,p->frame,category(p->start.kind),name(*p),p->start.id,e.id,
                p->before,p->after,e.counts.used,e.counts.free,int(p->denied));
        if(e.id==InvalidId)++stats.failed;
        else{
            ++stats.success;
            const unsigned n=std::min(retirements,64u);
            // The CRI worker can finish a very short cue before Start returns.
            if(std::find(retired,retired+n,e.id)==retired+n){
                if(count==48){loss(1);return;}
                live[count++]=*p;
            }
        }
        erase(p);
    }
};
}
