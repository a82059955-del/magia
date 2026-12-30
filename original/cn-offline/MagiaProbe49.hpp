#pragma once
#include <stdint.h>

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
