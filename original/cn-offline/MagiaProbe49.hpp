#pragma once
#include <stdint.h>
#include <unistd.h>

namespace mg49 {
// Build once before installing signal handlers. No loader calls in a handler.
struct Site { unsigned offset; char image[48]; };
struct Range { uintptr_t start, size; char name[48]; };
struct Images {
    Range entries[1536];
    unsigned count;
    void add(uintptr_t start, uintptr_t size, const char *name) {
        if (!start || !size || !name || count >= sizeof(entries)/sizeof(entries[0])) return;
        auto &r=entries[count++];
        r.start=start;
        r.size=size;
        unsigned i=0;
        for (; i+1<sizeof r.name && name[i]; ++i) r.name[i]=name[i];
        r.name[i]=0;
    }
    void locate(uintptr_t p, Site &out) const {
        for (unsigned i=0;i<count;++i) {
            const Range &r=entries[i];
            if (p<r.start || p-r.start>=r.size) continue;
            out.offset=(unsigned)(p-r.start);
            for (unsigned j=0;j<sizeof out.image;++j)
                if (!(out.image[j]=r.name[j])) break;
            return;
        }
    }
};
// Only the kernel reads candidate frame records. A corrupt frame pointer
// must not fault the crash handler. No raw pointers go to the log or disk.
struct Stack492 {
    unsigned count;
    Site frames[24];
    void collect(const Images &images, uintptr_t sp, uintptr_t fp, const int *fds) {
        count=0;
        if(!sp || fds[0]<0 || fds[1]<0)return;
        for(unsigned i=0;i<24 && fp>=sp && fp-sp<1024*1024 && !(fp&15);++i){
            uintptr_t pair[2];
            if(write(fds[1],reinterpret_cast<const void *>(fp),sizeof pair)!=sizeof pair ||
               read(fds[0],pair,sizeof pair)!=sizeof pair)break;
            // Shared system code may save signed return addresses on arm64.
            Site &site=frames[count];
            site.image[0]=0;
            images.locate(pair[1]&0x0000ffffffffffffULL,site);
            if(site.image[0])++count;
            if(pair[0]<=fp)break;
            fp=pair[0];
        }
    }
};
struct Pulse {
    uint64_t last, sampled;
    unsigned high, gaps, longest;
    bool tick(uint64_t now) {
        uint64_t gap=last && now>=last ? now-last : 0;
        last=now;
        if (gap<250) return false;
        ++gaps;
        if (gap>longest) longest=(unsigned)gap;
        return gaps<=3 || (gaps & (gaps-1))==0;
    }
    void pause() { last=sampled=0; }
    bool due(uint64_t now) const { return !sampled || now-sampled>=1000; }
    void sample(uint64_t now, unsigned mib) {
        sampled=now;
        if (mib>high) high=mib;
    }
};
}
