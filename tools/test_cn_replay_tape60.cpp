// g++ -std=c++17 tools/test_cn_replay_tape60.cpp -lz -o /tmp/test_cn_replay_tape60
#include "../original/cn-offline/MagiaReplayTape60.hpp"
#include <cassert>
#include <cstdio>
#include <random>

using namespace mgreplay60;
namespace {
struct Event { Step step; Words fields; };
using Events=std::vector<Event>;
using Order=std::array<int32_t,Fields>;
const Order normal{1,1,10,0,1,1,0},connect{1,2,11,1,5,1,4},magia{2,3,0,0,7,3,-1};

Words orders(std::initializer_list<Order> tickets){
    Words v{int32_t(tickets.size()),10};
    for(const auto& t:tickets)v.insert(v.end(),t.begin(),t.end());
    return v;
}
Events sample(bool win){
    auto state=[](int turn,int side,int hp,int other,int next=0){
        Words v{turn,side,1,100101,hp,52,1,2,100201,0,0,0,3,100301,0,0,0,
                10,100401,other,75,0,11,100501,0,0,0};
        if(next)v.push_back(next);
        return v;
    };
    auto action=[](const Order& t,Words v){
        v.insert(v.begin(),t.begin(),t.end());
        return v;
    };
    auto end=state(2,2,win?7400:0,win?0:6100);
    return {{Prep,state(1,1,9000,12000,14)},{SkillAction,{1,1,0,8074,10}},
            {AfterSkill,state(1,1,9000,11300)},{Orders,orders({normal,connect,magia})},
            {Action,action(normal,state(1,1,9000,6100))},{AI,state(1,2,9000,6100)},
            {TurnEnd,state(1,2,7400,6100)},{Prep,state(2,1,7400,6100,22)},
            {SwitchAuto,{1}},{SkillAction,{0,10,1,9799,0}},
            {Action,action({5,10,1,0,0,0,-1},end)},{TurnEnd,end},{win?Victory:Defeat,end}};
}
Tape record(const Events& events){
    Tape t;
    for(const auto& e:events){
        assert(!t.peek()&&!t.complete(true)&&!t.complete(false));
        assert(t.put(e.step,e.fields));
    }
    return t;
}
Packet packet(const Words& words,bool won=true){
    Packet p;
    p.reply=R"({"status":200,"body":{"battleType":"ARENA","userName":"镜界"}})";
    p.words=words;p.draws={0,0xff,0x80,0,4,0,5};p.won=won;
    return p;
}
bool accepts(const Bytes& data){
    Packet decoded;
    return decoded.unpack(data.data(),data.size());
}
void compare(bool win){
    const auto events=sample(win);
    auto t=record(events);
    assert(t.complete(win)&&!t.complete(!win)&&t.actions==4);
    const auto p=packet(t.words,win);
    const auto packed=p.pack();
    assert(!packed.empty()&&packed.size()<=MaxPacked);
    Packet decoded;
    assert(decoded.unpack(packed.data(),packed.size()));
    assert(decoded.words==p.words&&decoded.reply==p.reply&&decoded.draws==p.draws&&decoded.won==win);
    assert(!t.put(Action,{1})&&!t.complete(win));
    t.reset();
    assert(t.ok&&!t.play&&t.words.empty()&&!t.cursor&&!t.actions&&!t.outcome);
    t.play=true;t.words=decoded.words;
    for(const auto& e:events){
        const auto at=t.cursor;
        assert(t.peek()==e.step);
        assert(!t.inspect(e.step,e.fields.size()+1)&&!t.inspect(e.step,MaxWords+1));
        const auto* fields=t.inspect(e.step,e.fields.size());
        assert(fields&&std::equal(e.fields.begin(),e.fields.end(),fields)&&t.cursor==at);
        // Include the lock target, every disc field and both turn snapshots.
        for(size_t i=0;i<e.fields.size();i++){
            Tape bad=t;
            auto changed=e.fields;changed[i]^=1;
            assert(!bad.put(e.step,changed)&&!bad.ok&&!bad.peek()&&bad.cursor==at);
            assert(!bad.put(e.step,e.fields)&&!bad.complete(win));
        }
        Tape wrong=t,shorter=t;
        assert(!wrong.put(e.step==Action?AI:Action,e.fields));
        assert(!shorter.put(e.step,Words(e.fields.size()-1)));
        assert(t.put(e.step,e.fields));
    }
    assert(t.complete(win)&&!t.complete(!win)&&!t.peek()&&t.words==p.words);
    t.words.push_back(0);
    assert(!t.complete(win));
}
void checkOrders(){
    for(int type=1;type<=5;type++){
        auto a=normal;a[4]=type;
        assert(validOrder(a.data()));
    }
    for(int type:{7,8}){
        auto a=magia;a[4]=type;
        assert(validOrder(a.data()));
    }
    auto validate=[](const Words& fields){
        auto events=sample(true);events[3].fields=fields;
        return accepts(packet(record(events).words).pack());
    };
    for(const auto& v:{orders({normal}),orders({connect,magia}),orders({normal,connect,magia})})
        assert(validate(v));
    assert(!validate(orders({}))&&!validate(orders({normal,normal,normal,normal})));
    auto wrong=orders({normal});wrong[0]=2;
    assert(!validate(wrong));
    wrong=orders({normal});
    for(int lock:{0,10,18}){wrong[1]=lock;assert(validate(wrong));}
    for(int lock:{-1,9,19}){wrong[1]=lock;assert(!validate(wrong));}
    auto reject=[&](Order a,int i,int x){
        a[i]=x;
        assert(!validOrder(a.data()));
        assert(!validate(orders({normal,connect,a})));
    };
    reject(normal,0,0);reject(normal,1,0);reject(normal,1,10);
    reject(normal,2,9);reject(normal,2,19);reject(normal,3,1);reject(normal,3,10);
    for(int type:{-1,0,6,7,8})reject(normal,4,type);
    reject(normal,5,0);reject(normal,5,10);reject(normal,6,-2);reject(normal,6,64);
    reject(magia,3,1);reject(magia,4,5);reject(magia,4,9);reject(magia,5,2);
}
void checkDetailed(){
    const Words roster{1,100101,9000,52,1,10,100401,12000,75,0};
    auto state=[&](int draws){
        Words v{1,1,2,3,draws};
        v.insert(v.end(),roster.begin(),roster.end());
        return v;
    };
    auto prep=state(1);
    prep.insert(prep.begin()+5,{1,1,2,1,3,1,4,1,5,1});
    prep.push_back(14);
    auto validate=[&](const Words& first,const Words& switching,int total=2){
        auto p=packet(record({{Prep,first},{SwitchAuto,switching},
                              {SkillAction,{1,1,0,8074,0}},{Victory,state(total)}}).words);
        p.detailed=true;
        return accepts(p.pack());
    };
    assert(validate(prep,{1,10})&&validate(prep,{1,0}));
    assert(!validate(prep,{1})&&!validate(prep,{1,1})&&!validate(prep,{1,10},0));
    for(int id:{-1,0,2,19}){auto bad=prep;bad[6]=id;assert(!validate(bad,{1,10}));}
    for(int n=1;n<16;++n)assert(!validate(Words(prep.begin(),prep.begin()+n),{1,10}));
}
void checkEventShapes(){
    const Words state{0,1,1,100101,0,50,0,10,100201,0,6,0};
    auto validate=[&](const Event& event){
        return accepts(packet(record({event,{SkillAction,{1,1,0,8074,0}},{Victory,state}}).words).pack());
    };
    assert(!accepts(packet(record({{TurnEnd,state},{Victory,state}}).words).pack()));
    assert(!accepts(packet(record({{SkillAction,{1,1,0,8074,0}},{Defeat,state}}).words).pack()));
    assert(validate({SwitchAuto,{1}})&&!validate({SwitchAuto,{0}})&&!validate({SwitchAuto,{1,1}}));
    for(const Words& v:std::vector<Words>{{0,10,1,1,0},{0,1,18,1,18},{0,10,0,1,0},{1,9,0,1,10}})
        assert(validate({SkillAction,v}));
    for(const Words& v:std::vector<Words>{{0,1,1,1},{2,1,0,1,0},{1,10,0,1,0},{1,1,1,1,0},
                {0,0,0,1,0},{0,19,0,1,0},{0,1,-1,1,0},{0,1,19,1,0},{0,1,1,0,0},{0,1,1,1,9}})
        assert(!validate({SkillAction,v}));
    assert(validate({AI,state})&&!validate({Prep,state}));
    auto v=state;v.push_back(15);assert(!validate({Prep,v}));
    for(int n:{14,22}){v.back()=n;assert(validate({Prep,v}));}
    assert(!validate({AfterSkill,v})&&!validate({Action,state}));
    for(auto bad:std::vector<Words>{{0,1,1,1,0,0,0},{-1,1,1,1,0,0,0,10,1,0,0,0}})assert(!validate({AI,bad}));
    v=state;v[1]=3;assert(!validate({TurnEnd,v}));
    for(int id:{-1,0,1,2,19}){v=state;v[7]=id;assert(!validate({AfterSkill,v}));}
    v={1,2};
    for(int id=1;id<=18;++id)v.insert(v.end(),{id,1000+id,0,0,0});
    assert(validate({TurnEnd,v}));
    v.insert(v.end(),{1,5,0,0,0});assert(!validate({TurnEnd,v}));
    auto events=sample(true);
    events[4].fields[Fields+1]=0;
    assert(!accepts(packet(record(events).words).pack()));
}
// Frame hostile input independently from the production compressor, so a
// bad length is tested even when pack() would also have refused the input.
Bytes deflateFixture(const Bytes& raw){
    uLongf n=compressBound(raw.size());
    Bytes out(n);
    assert(compress2(out.data(),&n,raw.data(),raw.size(),Z_BEST_SPEED)==Z_OK);
    out.resize(n);
    return out;
}
void checkLimits(){
    static_assert(((MaxPacked+2)/3)*4<512*1024);
    static_assert(((MaxPacked+3)/3)*4==512*1024);
    Tape t;
    for(size_t i=0;i<MaxWords/4;++i)assert(t.put(Action,{1,10}));
    assert(t.cursor==MaxWords&&!t.put(Action,{1,10})&&!t.ok);
    t.reset();assert(!t.put(Action,Words(257)));
    const auto valid=packet(record(sample(true)).words);
    auto bytes=valid.pack();
    assert(!Packet{}.unpack(nullptr,bytes.size())&&!Packet{}.unpack(bytes.data(),0));
    assert(!accepts(Bytes(MaxPacked+1)));
    assert(!accepts(Bytes(bytes.begin(),bytes.end()-1)));
    auto corrupt=bytes;corrupt.back()^=1;
    assert(!accepts(corrupt));
    auto trailing=bytes;trailing.push_back(0);
    assert(!accepts(trailing));
    trailing=bytes;trailing.insert(trailing.end(),bytes.begin(),bytes.end());
    assert(!accepts(trailing));
    auto p=valid;p.reply.clear();assert(p.pack().empty());
    p=valid;p.draws.clear();assert(p.pack().empty());
    p=valid;p.words.clear();assert(p.pack().empty());
    p=valid;p.words.resize(MaxWords+1);assert(p.pack().empty());
    p=valid;p.draws.resize(MaxPacked+8192);
    std::mt19937 random(60);
    for(auto& b:p.draws)b=uint8_t(random());
    assert(p.pack().empty());
    Bytes raw(MaxPacket);
    uLongf length=raw.size();
    assert(uncompress(raw.data(),&length,bytes.data(),bytes.size())==Z_OK);
    raw.resize(length);
    assert(accepts(deflateFixture(raw))&&!accepts(deflateFixture(Bytes(23))));
    auto change=[&](size_t offset,uint32_t v){
        Bytes copy=raw;
        assert(offset+4<=copy.size());
        std::memcpy(copy.data()+offset,&v,4);
        assert(!accepts(deflateFixture(copy)));
    };
    change(0,0);change(4,2);change(8,2);change(8,0);
    for(size_t i:{12,16,20}){change(i,0);change(i,UINT32_MAX);}
    change(16,MaxWords+1);
    const size_t offset=24+valid.reply.size();
    change(offset,0);change(offset,Defeat+1);change(offset,Victory);
    change(offset+4,0);change(offset+4,257);change(offset+4,UINT32_MAX);
    change(offset+4*(valid.words.size()-sample(true).back().fields.size()-1),256);
    // Exact output limit followed by the same valid frame one byte too large.
    p=valid;p.draws.resize(p.draws.size()+MaxPacket-raw.size());
    assert(accepts(p.pack()));
    p.draws.push_back(0);assert(p.pack().empty());
    raw.resize(MaxPacket+1);
    const uint32_t oversized=uint32_t(p.draws.size());
    std::memcpy(raw.data()+20,&oversized,4);
    const auto over=deflateFixture(raw);
    assert(over.size()<MaxPacked&&!accepts(over));
}
}
int main(){
    compare(true);compare(false);
    checkLimits();checkOrders();checkEventShapes();checkDetailed();
    std::puts("V60 tape: win/loss, per-field divergence, orders, framing and compression limits passed");
}
