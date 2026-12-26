// MagiaLog：dylib 的文件日志（magia_offline.log in Documents）。
#import <Foundation/Foundation.h>

void magiaFileLog(NSString *fmt, ...) {
    va_list ap;
    va_start(ap, fmt);
    NSString *msg = [[NSString alloc] initWithFormat:fmt arguments:ap];
    va_end(ap);
    NSLog(@"[MagiaOffline] %@", msg);
    NSArray *paths = NSSearchPathForDirectoriesInDomains(NSDocumentDirectory, NSUserDomainMask, YES);
    NSString *doc = paths.firstObject ?: NSTemporaryDirectory();
    NSString *line = [NSString stringWithFormat:@"%@ %@\n", [NSDate date].description, msg];
    NSString *file = [doc stringByAppendingPathComponent:@"magia_offline.log"];
    NSFileHandle *fh = [NSFileHandle fileHandleForWritingAtPath:file];
    if (!fh) {
        [line writeToFile:file atomically:YES encoding:NSUTF8StringEncoding error:nil];
    } else {
        [fh seekToEndOfFile];
        [fh writeData:[line dataUsingEncoding:NSUTF8StringEncoding]];
        [fh closeFile];
    }
}
