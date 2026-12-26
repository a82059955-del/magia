// MagiaLog：dylib 的文件日志（magia_offline.log in Documents）。
// 构造器劫持 stderr：游戏进程的 NSLog/printf/fprintf(stderr) 全部落进同一文件。
#import <Foundation/Foundation.h>
#import <unistd.h>
#import <fcntl.h>

static int magiaLogFd = -1;

__attribute__((constructor))
static void magiaLogInit(void) {
    NSArray *paths = NSSearchPathForDirectoriesInDomains(NSDocumentDirectory, NSUserDomainMask, YES);
    NSString *doc = paths.firstObject ?: NSTemporaryDirectory();
    NSString *file = [doc stringByAppendingPathComponent:@"magia_offline.log"];
    magiaLogFd = open(file.UTF8String, O_WRONLY | O_CREAT | O_APPEND, 0644);
    if (magiaLogFd >= 0) {
        dup2(magiaLogFd, 2);  // stderr → 日志文件（游戏 NSLog 也走这里）
        write(magiaLogFd, "\n=== stderr 捕获开始 ===\n", 26);
    }
}

void magiaFileLog(NSString *fmt, ...) {
    va_list ap;
    va_start(ap, fmt);
    NSString *msg = [[NSString alloc] initWithFormat:fmt arguments:ap];
    va_end(ap);
    NSLog(@"[MagiaOffline] %@", msg);
    NSArray *paths = NSSearchPathForDirectoriesInDomains(NSDocumentDirectory, NSUserDomainMask, YES);
    NSString *doc = paths.firstObject ?: NSTemporaryDirectory();
    NSString *line = [NSString stringWithFormat:@"%@ %@\n", [NSDate date].description, msg];
    if (magiaLogFd >= 0) {
        NSData *d = [line dataUsingEncoding:NSUTF8StringEncoding];
        write(magiaLogFd, d.bytes, d.length);
    } else {
        NSString *file = [doc stringByAppendingPathComponent:@"magia_offline.log"];
        [line writeToFile:file atomically:YES encoding:NSUTF8StringEncoding error:nil];
    }
}
