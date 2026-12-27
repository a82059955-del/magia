// cc -Wall -Wextra -Werror tools/test_cn_hosts.c -o /tmp/cn-hosts && /tmp/cn-hosts
#include "../original/cn-offline/MagiaHostRoute.h"
#include <assert.h>
#include <stdio.h>

int main(void) {
    assert(magiaHostRoute("l1-prod-all-gs-mfsn2.bilibiligame.net")==MagiaCNGame);
    assert(magiaHostRoute("L23-PROD-ALL-GS-MFSN2.BILIBILIGAME.NET.")==MagiaCNGame);
    assert(magiaHostRoute("line3-realtime-api.biligame.net")==MagiaLegacy);
    assert(magiaHostRoute("BILIGAME.NET.")==MagiaLegacy);
    const char *untouched[]={
        "", ".", "bilibiligame.net", "line3-sdkcenter-login.bilibiligame.net",
        "foo.bilibiligame.net", "notbiligame.net", "l1-prod-all-gs-mfsn2.bilibiligame.net.evil",
        "l1-prod-all-gs-mfsn2.bilibiligame.net..", "l-prod-all-gs-mfsn2.bilibiligame.net",
        "l2-prod-all-gs-other.bilibiligame.net", "127.0.0.1", "::1"
    };
    assert(magiaHostRoute(NULL)==MagiaDirect);
    for (size_t i=0;i<sizeof(untouched)/sizeof(*untouched);++i)
        assert(magiaHostRoute(untouched[i])==MagiaDirect);
    assert(!strcmp(magiaDnsToken("host\ninvalid"),"redacted"));
    assert(!strcmp(magiaDnsToken("https://x/?token=secret"),"redacted"));
    assert(!strcmp(magiaDnsToken("443"),"443"));
    assert(!strcmp(magiaDnsToken(NULL),"none"));
    puts("CN host route tests passed");
}
