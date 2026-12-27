#ifndef MAGIA_VISIBILITY_H
#define MAGIA_VISIBILITY_H
#include <stdbool.h>

// Independent of UIKit so the diagnostic reveal guard can be tested on the host.
static inline bool magiaProbeAllowsReveal(int seconds, bool ready, bool onHome,
                                          bool bootError, bool bodyPresent,
                                          int lastCommand, int hides, bool tested) {
    return seconds>=6 && seconds<=15 && ready && onHome && !bootError &&
        bodyPresent && lastCommand>=0 && hides==0 && !tested;
}
#endif
