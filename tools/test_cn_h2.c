// cc -Wall -Wextra -Werror tools/test_cn_h2.c -lnghttp2 -o /tmp/test_cn_h2 && /tmp/test_cn_h2
#include "../original/cn-offline/MagiaH2Wire.h"
#include <stdio.h>
#include <assert.h>
#define NV(k,v) {(uint8_t *)(k),(uint8_t *)(v),sizeof(k)-1,sizeof(v)-1,NGHTTP2_NV_FLAG_NONE}
typedef struct {int settings,acks,requests,responses; size_t prefix;} Stats;
static int frame(nghttp2_session *s,const nghttp2_frame *f,void *ctx) {
    Stats *stats=ctx;
    if (f->hd.type==NGHTTP2_SETTINGS) {
        if (f->hd.flags&NGHTTP2_FLAG_ACK) stats->acks++;
        else stats->settings++;
    }
    if (f->hd.type==NGHTTP2_HEADERS) {
        if (f->headers.cat==NGHTTP2_HCAT_REQUEST) {
            stats->requests++;
            nghttp2_nv headers[]={NV(":status","200")};
            assert(!nghttp2_submit_response(s,f->hd.stream_id,headers,1,NULL));
        } else stats->responses++;
    }
    return 0;
}
static void pump(nghttp2_session *a,nghttp2_session *b,Stats *server) {
    const uint8_t *out=NULL;
    for (;;) {
        ssize_t n=nghttp2_session_mem_send(a,&out);
        assert(n>=0);
        if (!n) return;
        for (ssize_t i=0;i<n;i++) {
            if (server) assert(magiaPreface(&server->prefix,out+i,1)>=0);
            assert(!magiaFeed(b,out+i,1));
        }
    }
}
int main(void) {
    assert(magiaIsH2("h2") && !magiaIsH2(NULL) && !magiaIsH2("") && !magiaIsH2("http/1.1"));
    size_t prefix=0;
    assert(magiaPreface(&prefix,(const uint8_t *)"GET",3)==-1);
    Stats a={0},b={0};
    nghttp2_session *client=NULL,*server=NULL;
    nghttp2_session_callbacks *cb=NULL;
    assert(!nghttp2_session_callbacks_new(&cb));
    nghttp2_session_callbacks_set_on_frame_recv_callback(cb,frame);
    assert(!nghttp2_session_client_new(&client,cb,&a));
    assert(!nghttp2_session_server_new(&server,cb,&b));
    nghttp2_session_callbacks_del(cb);
    assert(!magiaSettings(server));
    assert(!nghttp2_submit_settings(client,NGHTTP2_FLAG_NONE,NULL,0));
    nghttp2_nv headers[]={NV(":method","GET"),NV(":scheme","https"),NV(":authority","localhost"),NV(":path","/test")};
    assert(nghttp2_submit_request(client,NULL,headers,4,NULL,NULL)==1);
    assert(nghttp2_submit_request(client,NULL,headers,4,NULL,NULL)==3);
    for (int i=0;i<3;i++) { pump(client,server,&b); pump(server,client,NULL); }
    assert(b.prefix==24 && b.settings==1 && b.acks==1 && a.settings==1 && a.acks==1);
    assert(b.requests==2 && a.responses==2);
    nghttp2_session_del(client);
    nghttp2_session_del(server);
    puts("ALPN gate, fragmented preface, SETTINGS/ACK, streams 1 and 3 passed");
}
