#pragma once
// Android MagiaOfflineSlotArchive/v1. No filesystem extraction or ZIP64.
#include <zlib.h>
#include <cstdint>
#include <map>
#include <set>
#include <stdexcept>
#include <string>
#include <regex>
namespace slotzip {
using Files=std::map<std::string,std::string>;
constexpr size_t MB=1024*1024;
inline void check(bool ok){if(!ok)throw std::runtime_error("invalid archive");}
inline size_t limit(const std::string &s){
    static const std::regex state(R"(state/off3_(selected|(bak_)?(progress|new|full)_(head|[ab]_([0-9]|[12][0-9]|3[01]))|diag_(progress|new|full)|(replay|activity)_(progress|new|full)(_[a-z0-9]{1,10})?)\.json)");
    static const std::regex native(R"(native/((start|send|record|storyData)\.json|(replay|data[0-9]{1,24})\.bin))");
    if(s=="manifest.json")return 128*1024;
    if(s=="preferences.json"||s=="native/entryQuest.json")return 16384;
    if(std::regex_match(s,state))return MB/2;
    if(std::regex_match(s,native))return 32*MB;
    throw std::runtime_error("unexpected entry");
}
inline uint32_t crc(const std::string &s){return crc32(0,(const Bytef*)s.data(),(uInt)s.size());}
inline Files read(const uint8_t *p,size_t len){
    check(len>=22&&len<=160*MB);
    auto u16=[&](size_t i)->uint32_t{check(i+2<=len);return p[i]|(p[i+1]<<8);};
    auto u32=[&](size_t i){return u16(i)|(u16(i+2)<<16);};
    size_t end=len-22,n=u16(end+10),dir=u32(end+16);
    check(u32(end)==0x06054b50&&!u32(end+4)&&u16(end+8)==n&&n>=2&&n<=256&&!u16(end+20)&&dir+u32(end+12)==end);
    Files files;
    size_t total=0,i=dir;
    std::map<size_t,size_t> ranges;
    while(n--){
        check(i+46<=end&&u32(i)==0x02014b50&&u16(i+6)<=20&&!u16(i+32)&&!u16(i+34));
        size_t flags=u16(i+8),method=u16(i+10),size=u32(i+24),packed=u32(i+20),name=u16(i+28),off=u32(i+42);
        auto mode=(u32(i+38)>>16)&0170000;
        check((!mode||mode==0100000)&&!(flags&~0x808)&&(method==0||method==8)&&name&&name<=96&&i+46+name<=end);
        std::string key((const char*)p+i+46,name);
        check(!files.count(key)&&size<=limit(key)&&(total+=size)<=128*MB);
        check(off+30+name<=dir&&u32(off)==0x04034b50&&u16(off+4)<=20&&u16(off+6)==flags&&u16(off+8)==method);
        check(u16(off+26)==name&&key.compare(0,name,(const char*)p+off+30,name)==0);
        size_t start=off+30+name+u16(off+28),stop=start+packed;
        check(stop<=dir);
        if(flags&8){
            if(u32(stop)==0x08074b50)stop+=4;
            check(stop+12<=dir&&u32(stop)==u32(i+16)&&u32(stop+4)==packed&&u32(stop+8)==size);
            stop+=12;
        }else check(u32(off+14)==u32(i+16)&&u32(off+18)==packed&&u32(off+22)==size);
        check(ranges.emplace(off,stop).second);
        auto &out=files[key];
        if(!method){check(packed==size);out.assign((const char*)p+start,size);}
        else{
            out.resize(size+1);
            z_stream z={};
            z.next_in=(Bytef*)p+start;z.avail_in=(uInt)packed;
            z.next_out=(Bytef*)out.data();z.avail_out=(uInt)out.size();
            check(inflateInit2(&z,-MAX_WBITS)==Z_OK);
            int status=inflate(&z,Z_FINISH);
            inflateEnd(&z);
            check(status==Z_STREAM_END&&z.total_in==packed&&z.total_out==size);
            out.resize(size);
        }
        check(crc(out)==u32(i+16));
        i+=46+name+u16(i+30);
    }
    size_t next=0;
    for(auto &r:ranges){check(next==r.first);next=r.second;}
    check(next==dir&&i==end&&files.count("manifest.json")&&files.count("preferences.json"));
    return files;
}
inline std::string write(const Files &files){
    std::string out,dir;
    auto put=[](std::string &s,size_t v,int n=2){while(n--){s.push_back((char)(v&255));v>>=8;}};
    check(files.size()<=256&&files.count("manifest.json")&&files.count("preferences.json"));
    size_t total=0;
    for(auto &entry:files){
        const auto &k=entry.first,&v=entry.second;
        check(k.size()<=96&&v.size()<=limit(k)&&(total+=v.size())<=128*MB);
        std::string h;
        put(h,20);put(h,0x800);put(h,0);put(h,0);put(h,33);
        put(h,crc(v),4);put(h,v.size(),4);put(h,v.size(),4);put(h,k.size());put(h,0);
        put(dir,0x02014b50,4);put(dir,20);dir+=h;dir.append(10,'\0');put(dir,out.size(),4);dir+=k;
        put(out,0x04034b50,4);out+=h;out+=k;out+=v;
    }
    size_t start=out.size();
    out+=dir;put(out,0x06054b50,4);put(out,0,4);put(out,files.size());put(out,files.size());
    put(out,dir.size(),4);put(out,start,4);put(out,0);
    return out;
}
}
