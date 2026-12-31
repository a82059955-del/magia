#include "MagiaDiagnostics56.h"
#import "MagiaResources.h"
#import <Foundation/Foundation.h>
#import "MagiaWebHTTP.h"
#include <sys/socket.h>
#include <fcntl.h>
#include <unistd.h>
#include <errno.h>
#include <string.h>

extern void magiaStage(NSString *, NSString *, BOOL, NSString *);
extern BOOL magiaEngineIsReady(void);
extern void magiaWaitForUpdates43(void);

static void recordImageMiss(const char *relative) {
    static NSMutableSet *seen;
    static dispatch_once_t once;
    dispatch_once(&once,^{seen=[NSMutableSet set];});
    NSString *path=[NSString stringWithUTF8String:relative];
    @synchronized (seen) {
        if (seen.count>=300 || [seen containsObject:path]) return;
        [seen addObject:path];
    }
    magiaStage(@"web",@"image_missing",NO,[@"path=" stringByAppendingString:path]);
}

// Binding and listen complete before WebKit receives the first local URL.
// The page has its own engine.js and master.bin, independent of native JSC.
NSString *magiaWebTicket(void) {
    static dispatch_once_t once;
    static NSString *ticket;
    static dispatch_source_t source;
    dispatch_once(&once,^{
        NSString *www=[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"offline-web/www"];
        int root=open(www.fileSystemRepresentation,O_RDONLY|O_DIRECTORY|O_NOFOLLOW);
        int listener=root<0 ? -1 : magiaWebListen();
        if (listener<0 || fcntl(listener,F_SETFL,O_NONBLOCK)<0) {
            int reason=errno;
            if (listener>=0) close(listener);
            if (root>=0) close(root);
            magiaStage(@"web",@"web_listener",NO,[NSString stringWithFormat:@"errno=%d",reason]);
            return;
        }
        dispatch_queue_t queue=dispatch_queue_create("magia.web.accept",DISPATCH_QUEUE_SERIAL);
        dispatch_semaphore_t slots=dispatch_semaphore_create(12);
        source=dispatch_source_create(DISPATCH_SOURCE_TYPE_READ,listener,0,queue);
        if (!source) {
            close(root);
            close(listener);
            magiaStage(@"web",@"web_listener",NO,@"source_failed");
            return;
        }
        ticket=NSUUID.UUID.UUIDString;
        dispatch_source_set_event_handler(source,^{
            int client=accept(listener,NULL,NULL);
            if (client<0) return;
            if (fcntl(client,F_SETFL,0)<0 || dispatch_semaphore_wait(slots,DISPATCH_TIME_NOW)) {
                close(client);
                magiaStage(@"web",@"web_busy",NO,nil);
                return;
            }
            dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),^{
                @autoreleasepool {
                    magiaWaitForUpdates43();
                    const char *kind=NULL;
                    int code=magiaWebServeTracked(client,root,ticket.UTF8String,&kind,magiaResourceOpen,recordImageMiss);
                    close(client);
                    dispatch_semaphore_signal(slots);
                    if(!MG_DIAGNOSTICS56 && code==200)return;
                    static unsigned failures,hits;
                    if (code==200 && !strcmp(kind,"imported") && __atomic_fetch_add(&hits,1,__ATOMIC_RELAXED)>=12) return;
                    if (strcmp(kind,"other") || (code!=200 && __atomic_fetch_add(&failures,1,__ATOMIC_RELAXED)<20))
                        magiaStage(@"web",@"web_asset",code==200,[NSString stringWithFormat:
                            @"kind=%s status=%d host_ready=%d",kind,code,magiaEngineIsReady()]);
                }
            });
        });
        dispatch_resume(source);
        magiaStage(@"web",@"web_listener",YES,@"loopback=1 port=8982");
    });
    return ticket;
}
