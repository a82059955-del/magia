// MagiaOffline 注入验证骨架（Phase 1）：加载即显示标记窗口 + 写日志文件。
#import <UIKit/UIKit.h>
#import <Foundation/Foundation.h>

static void magiaLog(NSString *fmt, ...) {
    va_list ap;
    va_start(ap, fmt);
    NSString *msg = [[NSString alloc] initWithFormat:fmt arguments:ap];
    va_end(ap);
    NSLog(@"[MagiaOffline] %@", msg);
    NSArray *paths = NSSearchPathForDirectoriesInDomains(NSDocumentDirectory, NSUserDomainMask, YES);
    NSString *doc = paths.firstObject ?: NSTemporaryDirectory();
    NSString *line = [NSString stringWithFormat:@"%@ %@\n",
                      [NSDate date].description, msg];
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

static void showMarker(void) {
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(2.0 * NSEC_PER_SEC)),
                   dispatch_get_main_queue(), ^{
        UIWindow *win = [[UIWindow alloc] initWithFrame:[UIScreen mainScreen].bounds];
        win.windowLevel = UIWindowLevelAlert + 10;
        win.backgroundColor = [[UIColor magentaColor] colorWithAlphaComponent:0.85f];
        UILabel *label = [[UILabel alloc] initWithFrame:win.bounds];
        label.text = @"MagiaOffline 注入成功\n(Phase 1 marker)";
        label.numberOfLines = 0;
        label.textAlignment = NSTextAlignmentCenter;
        label.font = [UIFont boldSystemFontOfSize:22];
        label.textColor = [UIColor whiteColor];
        [win addSubview:label];
        win.hidden = NO;
        magiaLog(@"marker window shown");
    });
}

__attribute__((constructor))
static void magiaOfflineInit(void) {
    magiaLog(@"dylib loaded, pid=%d", getpid());
    showMarker();
}
