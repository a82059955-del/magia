// One append-only descriptor for the lifetime of the process, including early constructors.
#import <Foundation/Foundation.h>
#import <unistd.h>
#import <fcntl.h>
#import <errno.h>

static int magiaLogFd = -1;
static NSObject *sLogLock;
static void magiaLogInit(void) {
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        sLogLock = [NSObject new];
        NSString *dir = NSSearchPathForDirectoriesInDomains(NSDocumentDirectory, NSUserDomainMask, YES).firstObject;
        NSString *file = [(dir ?: NSTemporaryDirectory()) stringByAppendingPathComponent:@"magia_offline.log"];
        magiaLogFd = open(file.fileSystemRepresentation, O_WRONLY|O_CREAT|O_APPEND, 0600);
        if (magiaLogFd >= 0) {
            dup2(magiaLogFd, STDERR_FILENO);
            const char start[] = "\n=== V12.1 session ===\n";
            write(magiaLogFd,start,sizeof(start)-1);
        }
    });
}

void magiaFileLog(NSString *fmt, ...) {
    int saved = errno;
    magiaLogInit();
    va_list ap;
    va_start(ap, fmt);
    NSString *msg = [[NSString alloc] initWithFormat:fmt arguments:ap];
    va_end(ap);
    if (magiaLogFd < 0) {
        NSLog(@"[MagiaOffline] %@",msg);
    } else {
        NSData *line = [[NSString stringWithFormat:@"%@ %@\n",NSDate.date,msg] dataUsingEncoding:NSUTF8StringEncoding];
        @synchronized (sLogLock) {
            const uint8_t *bytes = line.bytes;
            NSUInteger left = line.length;
            while (left) {
                ssize_t n = write(magiaLogFd,bytes,left);
                if (n < 0 && errno == EINTR) continue;
                if (n <= 0) break;
                bytes += n;
                left -= n;
            }
        }
    }
    errno = saved;
}
