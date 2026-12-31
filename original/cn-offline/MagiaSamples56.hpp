#pragma once
#include <stdint.h>

namespace mg56 {
// Main queue only. Result submission can be retried. A result page can
// outlive the battle, and a subsequent quest invalidates both sets of samples.
struct Samples {
    enum Change { Start=1, Leave=2, Close=4, Reset=8 };
    unsigned generation=0;
    bool playing=false, submitted=false;
    unsigned change(int phase) {
        if (phase==1) {
            ++generation;
            playing=submitted=false;
            return Reset;
        }
        if (phase==2) {
            if (playing) return 0;
            ++generation;
            playing=true;
            submitted=false;
            return Start;
        }
        if (phase!=3 && phase!=0) return 0;
        unsigned changes=0;
        if (playing) {
            playing=false;
            submitted=true;
            changes=Leave;
        }
        if (!phase && submitted) {
            submitted=false;
            changes|=Close;
        }
        return changes;
    }
    bool due(unsigned ticket, uint64_t start, uint64_t now, unsigned seconds) const {
        // Discard expired timers after suspension. Late observations are
        // not comparable to those made at the requested deadline.
        uint64_t delay=seconds*1000ULL;
        return ticket==generation && !playing && now>=start &&
               now-start+50>=delay && now-start<=delay+1500;
    }
};
}
