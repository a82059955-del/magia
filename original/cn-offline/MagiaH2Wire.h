#pragma once
#include <nghttp2/nghttp2.h>
#include <string.h>

// TLS must have an actual negotiated value. Configuration alone is not proof.
static inline int magiaIsH2(const char *value) {
    return value && strcmp(value,"h2")==0;
}
static inline int magiaPreface(size_t *used,const uint8_t *bytes,size_t n) {
    static const char magic[]="PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n";
    const size_t total=sizeof(magic)-1;
    if (*used>total) return -1;
    if (n>total-*used) n=total-*used;
    if (n && memcmp(magic+*used,bytes,n)) return -1;
    *used+=n;
    return *used==total;
}
static inline int magiaSettings(nghttp2_session *session) {
    const nghttp2_settings_entry entries[]={
        {NGHTTP2_SETTINGS_MAX_CONCURRENT_STREAMS,16},
        {NGHTTP2_SETTINGS_MAX_HEADER_LIST_SIZE,65536}
    };
    return nghttp2_submit_settings(session,NGHTTP2_FLAG_NONE,entries,2);
}
static inline int magiaFeed(nghttp2_session *session,const uint8_t *bytes,size_t len) {
    while (len) {
        ssize_t used=nghttp2_session_mem_recv(session,bytes,len);
        if (used<0) return (int)used;
        if (!used || (size_t)used>len) return NGHTTP2_ERR_PROTO;
        bytes+=used;
        len-=(size_t)used;
    }
    return 0;
}
