#pragma once
// Each stream belongs to exactly one completed local Mirrors battle.
// No object, address, clock, account slot or current process state is serialized.
#include <algorithm>
#include <array>
#include <cstdint>
#include <cstring>
#include <vector>
#include <string>
#include <zlib.h>

namespace mgreplay60 {
using Words=std::vector<int32_t>;
using Bytes=std::vector<uint8_t>;
constexpr size_t MaxWords=128*1024, MaxPacket=4*1024*1024;
// Web accepts strictly fewer than 512 KiB of padded Base64.
constexpr size_t EncodedLimit=512*1024, MaxPacked=(EncodedLimit-1)/4*3;
enum Step:int32_t { Prep=1, Orders, SwitchAuto, SkillAction, AI, Action, AfterSkill, TurnEnd, Victory, Defeat, AutoSettings };
constexpr int MaxUnits=9, Fields=7;
inline bool player(int i){return i>=1&&i<=MaxUnits;}
inline bool enemy(int i){return i>MaxUnits&&i<=2*MaxUnits;}
inline bool validAutoSettings(const int32_t* a){
    // CN92 sequence, Auto button, Magia/Doppel, Connect, active memoria.
    return (a[0]==13||a[0]==15||a[0]==22)&&(a[1]==0||a[1]==1)&&
           a[2]>=0&&a[2]<=2&&a[3]>=0&&a[3]<=2&&a[4]>=0&&a[4]<=2;
}
inline bool validOrder(const int32_t* a){
    // Ticket type, actor, target, Connect donor, disc type, disc owner, disc number.
    if(!player(a[1])||(a[2]&&!enemy(a[2]))||a[6]<-1||a[6]>63)return false;
    if(a[0]==2)return !a[3]&&(a[4]==7||a[4]==8)&&a[5]==a[1];
    return a[0]==1&&(!a[3]||(player(a[3])&&a[3]!=a[1]))&&a[4]>=1&&a[4]<=5&&player(a[5]);
}
// v2 keeps the same frozen battle and native draw stream. Check the
// start-of-hand copy only at decisions, before UI/AI consumes the pool.
constexpr int HandSize=5;
inline bool handStep(int step){return step==Prep||step==AfterSkill||step==AI;}
struct Tape {
    Words words;
    size_t cursor=0;
    bool play=false,ok=true,detailed=false;
    int outcome=0;
    unsigned actions=0;
    void reset(){*this=Tape{};}
    Step peek() const{
        if(!play||!ok||cursor>=words.size())return Step(0);
        int n=words[cursor];return n>=Prep&&n<=AutoSettings?Step(n):Step(0);
    }
    const int32_t* inspect(Step s,size_t n)const{
        if(peek()!=s||n>MaxWords||words.size()-cursor<n+2||words[cursor+1]!=int(n))return nullptr;
        return words.data()+cursor+2;
    }
    bool put(Step s,const Words& v){
        if(!ok||outcome||v.size()>256||cursor+v.size()+2>MaxWords)return ok=false;
        if(play){
            auto next=inspect(s,v.size());
            if(!next||!std::equal(v.begin(),v.end(),next))return ok=false;
        }else{
            words.push_back(int32_t(s));words.push_back(int32_t(v.size()));
            words.insert(words.end(),v.begin(),v.end());
        }
        cursor+=2+v.size();
        if(s==Action||s==SkillAction)++actions;
        if(s==Victory||s==Defeat)outcome=int(s);
        return true;
    }
    bool complete(bool win)const{
        return ok&&actions&&outcome==(win?Victory:Defeat)&&cursor==words.size();
    }
};
// The ID/owner binding is checked again by the offline profile service. The
// native payload is a frozen, already projected native/get response, not a
// second request for a paid match. JSON and draw data are length delimited.
struct Packet {
    std::string reply;
    Words words;
    Bytes draws;
    bool won=false,detailed=false;
    Bytes pack()const{
        if(reply.empty()||words.empty()||draws.empty()||words.size()>MaxWords||
           reply.size()>MaxPacket||draws.size()>MaxPacket)return {};
        const uint32_t head[]={0x3036524d,detailed?2u:1u,uint32_t(won),uint32_t(reply.size()),
                               uint32_t(words.size()),uint32_t(draws.size())};
        const size_t size=sizeof head+reply.size()+4*words.size()+draws.size();
        if(size>MaxPacket)return {};
        Bytes raw(size);uint8_t *p=raw.data();
        auto add=[&](const void *src,size_t n){std::memcpy(p,src,n);p+=n;};
        add(head,sizeof head);add(reply.data(),reply.size());
        add(words.data(),4*words.size());add(draws.data(),draws.size());
        uLongf len=std::min<uLongf>(compressBound(size),MaxPacked);
        Bytes zipped(len);
        if(compress2(zipped.data(),&len,raw.data(),size,Z_BEST_SPEED)!=Z_OK)return {};
        zipped.resize(len);return zipped;
    }
    bool unpack(const uint8_t* src,size_t size){
        if(!src||!size||size>MaxPacked)return false;
        Bytes raw(MaxPacket);
        z_stream z={};z.next_in=const_cast<Bytef*>(src);z.avail_in=uInt(size);
        z.next_out=raw.data();z.avail_out=uInt(raw.size());
        if(inflateInit(&z)!=Z_OK)return false;
        const bool success=inflate(&z,Z_FINISH)==Z_STREAM_END&&!z.avail_in;
        const size_t n=z.total_out;inflateEnd(&z);
        uint32_t h[6];
        if(!success||n<sizeof h)return false;
        std::memcpy(h,raw.data(),sizeof h);
        if(h[0]!=0x3036524d||(h[1]!=1&&h[1]!=2)||h[2]>1||!h[3]||!h[4]||!h[5]||h[4]>MaxWords||
            sizeof h+size_t(h[3])+4*size_t(h[4])+h[5]!=n)return false;
        const auto p=raw.data()+sizeof h;
        Words stream(h[4]);
        std::memcpy(stream.data(),p+h[3],h[4]*4);
        const bool v2=h[1]==2;
        size_t i=0;int last=0,drawCursor=0;bool acted=false;
        while(i<stream.size()){
            if(stream.size()-i<2)return false;
            last=stream[i++];const auto length=stream[i++];
            if(last<Prep||last>AutoSettings||length<1||length>256||size_t(length)>stream.size()-i)return false;
            const auto a=stream.data()+i;
            if(last==Orders){
                const auto count=a[0];
                if(count<1||count>3||length!=2+count*Fields||(a[1]&&!enemy(a[1])))return false;
                for(int j=0;j<count;++j)if(!validOrder(a+2+j*Fields))return false;
            }else if(last==SwitchAuto){
                if(length!=(v2?2:1)||a[0]!=1||(v2&&a[1]&&!enemy(a[1])))return false;
            }else if(last==AutoSettings){
                if(length!=5||!validAutoSettings(a))return false;
            }else if(last==SkillAction){
                if(length!=5||(a[0]!=0&&a[0]!=1)||a[3]<=0||(a[4]&&!enemy(a[4])))return false;
                if(a[0]){
                    if(!player(a[1])||a[2])return false;
                }else if(a[1]<1||a[1]>2*MaxUnits||a[2]<0||a[2]>2*MaxUnits)return false;
            }else{
                // Action tickets include special attacks. Only compare them
                // during playback, never interpret them as manual orders.
                const int start=last==Action?Fields:0,end=length-(last==Prep?1:0);
                const int first=start+2+(v2?3+(handStep(last)?2*HandSize:0):0);
                const int units=end-first;
                if(units<10||units>2*MaxUnits*5||units%5||a[start]<0||
                   (a[start+1]!=1&&a[start+1]!=2))return false;
                if(last==Prep&&a[end]!=14&&a[end]!=22)return false;
                // The native roster includes fallen units and both camps.
                unsigned seen=0;
                for(int j=first;j<end;j+=5){
                    const int id=a[j];
                    if(id<1||id>2*MaxUnits)return false;
                    const unsigned bit=1u<<(id-1);
                    if(seen&bit)return false;
                    seen|=bit;
                }
                if(!(seen&((1u<<MaxUnits)-1))||!(seen>>MaxUnits))return false;
                if(v2){
                    const auto extra=a+start+2;
                    if(extra[2]<drawCursor)return false;
                    drawCursor=extra[2];
                    for(int j=start+5;j<first;j+=2){
                        const int id=a[j+1];
                        if(!id&&!a[j])continue; // no pool or fewer than five entries
                        if(id<1||id>2*MaxUnits||!(seen&(1u<<(id-1))))return false;
                    }
                }
            }
            if(last==Action||last==SkillAction)acted=true;
            i+=length;
            if((last==Victory||last==Defeat)&&i!=stream.size())return false;
        }
        if(!acted||last!=(h[2]?Victory:Defeat))return false;
        reply.assign(reinterpret_cast<const char*>(p),h[3]);
        words.swap(stream);
        draws.assign(p+h[3]+4*h[4],p+h[3]+4*h[4]+h[5]);
        won=h[2]!=0;detailed=v2;
        return true;
    }
};
}
