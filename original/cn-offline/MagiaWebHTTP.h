#ifndef MAGIA_WEB_HTTP_H
#define MAGIA_WEB_HTTP_H
#define MAGIA_WEB_HOST "127.0.0.1:8982"
#define MAGIA_WEB_ORIGIN "http://" MAGIA_WEB_HOST
#ifdef __cplusplus
extern "C" {
#endif
int magiaWebListen(void);
typedef int (*MGAssetOpen)(const char *);
int magiaWebServeWithAssets(int socketFD,int rootFD,const char *ticket,const char **kind,MGAssetOpen resolve);
int magiaWebServe(int socketFD, int rootFD, const char *ticket, const char **kind);
#ifdef __cplusplus
}
#endif
#endif
