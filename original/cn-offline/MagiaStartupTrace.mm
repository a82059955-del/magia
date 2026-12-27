// MagiaStartupTrace：V7-A 加载层观测（UIKit 层 + 覆盖层判定）。
// 回答「哪个界面还在显示、谁负责关闭它」的 UIKit 侧证据；
// Cocos 原生场景内部不可见处标记 unknown（在摘要中体现）。
#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>

extern "C" void magiaStage(NSString *stage, NSString *event, BOOL ok, NSString *detail);
extern "C" void magiaFileLog(NSString *fmt, ...);

static void magiaDumpLayerTree(void) {
    dispatch_async(dispatch_get_main_queue(), ^{
        NSMutableString *out = [NSMutableString string];
        for (UIWindow *win in [UIApplication sharedApplication].windows) {
            NSString *cls = NSStringFromClass(win.class);
            [out appendFormat:@" W(%@ hid=%d key=%d)", cls,
             win.isHidden ? 1 : 0, win.isKeyWindow ? 1 : 0];
            // 最上层视图链（最多 4 层）
            UIView *v = win;
            int depth = 0;
            while (v && depth < 4) {
                UIView *top = v.subviews.lastObject;
                if (!top) break;
                [out appendFormat:@" >%@", NSStringFromClass(top.class)];
                if (top.userInteractionEnabled) [out appendString:@"(int)"];
                v = top;
                depth++;
            }
            UIViewController *vc = win.rootViewController;
            if (vc) [out appendFormat:@" VC=%@", NSStringFromClass(vc.class)];
        }
        magiaStage(@"ui", @"layer_tree", YES, out);
        magiaFileLog(@"[MagiaStartupTrace]%@", out);
        // Cocos 场景内部不可见
        magiaStage(@"scene", @"cocos_internal", YES, @"unknown");
    });
}

__attribute__((constructor))
static void magiaStartupTraceInit(void) {
    // 在 5/15/30/60/120 秒摘要节点同步输出 UIKit 层快照
    static const int marks[] = {5, 15, 30, 60, 120, 0};
    for (int i = 0; marks[i] != 0; i++) {
        int m = marks[i];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)m * NSEC_PER_SEC),
                       dispatch_get_main_queue(), ^{
            magiaStage(@"ui", @"layer_mark", YES, [NSString stringWithFormat:@"t=%ds", m]);
            magiaDumpLayerTree();
        });
    }
}
