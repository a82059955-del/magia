#ifndef MAGIA_MAINTENANCE_H
#define MAGIA_MAINTENANCE_H
#include <string.h>

// EnterGameLayer reads a plain object. "status" is a game value, not HTTP.
#define MAGIA_CONFIG_PATH "/maintenance/magica/config"
#define MAGIA_CN_ORIGINS \
    "[\"https://l1-prod-all-gs-mfsn2.bilibiligame.net\"," \
    "\"https://l2-prod-all-gs-mfsn2.bilibiligame.net\"," \
    "\"https://l3-prod-all-gs-mfsn2.bilibiligame.net\"]"

static const char magiaMaintenanceJSON[] =
    "{\"domain\":" MAGIA_CN_ORIGINS ",\"resourceLocation\":" MAGIA_CN_ORIGINS
    ",\"status\":0,\"leastversion\":\"0\",\"assetver\":\"0\","
    "\"forcelocation\":\"\",\"servicelocation\":\"\","
    "\"ipAddr\":\"127.0.0.1\",\"resDir\":\"master\"}";
#undef MAGIA_CN_ORIGINS

static inline int magiaMaintenanceGET(const char *method, const char *target) {
    const size_t size = sizeof(MAGIA_CONFIG_PATH)-1;
    return method && target && !strcmp(method,"GET") &&
        !strncmp(target,MAGIA_CONFIG_PATH,size) && (!target[size] || target[size]=='?');
}
#endif
