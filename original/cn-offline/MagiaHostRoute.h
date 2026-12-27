#ifndef MAGIA_HOST_ROUTE_H
#define MAGIA_HOST_ROUTE_H
#include <string.h>
#include <strings.h>

enum MagiaRoute { MagiaDirect, MagiaLegacy, MagiaCNGame };

// V10 observed l1-prod-all-gs-mfsn2. Accept numeric line changes only.
// Other products and SDK endpoints on bilibiligame.net keep normal resolution.
static inline enum MagiaRoute magiaHostRoute(const char *host) {
    if (!host) return MagiaDirect;
    size_t n = strnlen(host, 255);
    if (n && host[n-1]=='.') --n;
    if (!n || n>253 || host[0]=='.' || host[n-1]=='.' || strstr(host,".."))
        return MagiaDirect;
    const char legacy[] = "biligame.net";
    const size_t len = sizeof(legacy)-1;
    if (n>=len && (n==len || host[n-len-1]=='.') &&
        !strncasecmp(host+n-len,legacy,len)) return MagiaLegacy;
    if (host[0]!='l' && host[0]!='L') return MagiaDirect;
    size_t i=1;
    while (i<n && host[i]>='0' && host[i]<='9') ++i;
    const char tail[]="-prod-all-gs-mfsn2.bilibiligame.net";
    if (i>1 && i+sizeof("-prod-all-gs-mfsn2")-1<=63 &&
        n-i==sizeof(tail)-1 && !strncasecmp(host+i,tail,n-i))
        return MagiaCNGame;
    return MagiaDirect;
}

// Only single DNS tokens belong in the log. Never include URL credentials,
// path, query, fragments or control characters.
static inline const char *magiaDnsToken(const char *value) {
    if (!value || !*value) return "none";
    size_t n=strnlen(value,255);
    if (n>=255 || strspn(value,"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-:")!=n)
        return "redacted";
    return value;
}
#endif
