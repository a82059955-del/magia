// CN 2.2.1 (92). One temporary in-process Mirrors recording. Persistent
// records belong to the selected profile, never to this singleton.
#import <UIKit/UIKit.h>
#import <QuartzCore/QuartzCore.h>
#import <WebKit/WebKit.h>
#import <mach-o/dyld.h>
#include "MagiaMirror60.hpp"

extern "C" void magiaStage(NSString *,NSString *,BOOL,NSString *);
extern "C" BOOL magiaReplayPopped60(void);
using namespace mgreplay60;
namespace {
static NSString *matchID,*frozen,*encoded;
static __weak WKWebView *owner;
static Packet prepared;
static UIView *cover;
static bool watching=false,cancelled=false,started=false;
static const unsigned char *mainImage(){
    return reinterpret_cast<const unsigned char*>(_dyld_get_image_header(0));
}
static void clearReplay(){
    unbind();
    [cover removeFromSuperview];cover=nil;
    matchID=nil;frozen=nil;encoded=nil;owner=nil;
    prepared=Packet{};
    watching=cancelled=started=false;
}
static void traceReplay(NSString *status,BOOL ok){
    magiaStage(@"battle",@"mirror60",ok,[NSString stringWithFormat:@"%@ frames=%u actions=%u step=%zu",
        status,game.frames,game.tape.actions,game.tape.cursor]);
}
static id packetForSave(NSDictionary *params){
    if(game.mode!=Mode::Recorded||!game.tape.complete(game.win)||!frozen||
       ![params[@"outcome"] isEqual:(game.win?@"WIN":@"LOSE")])return nil;
    if(!encoded){
        NSData *json=[frozen dataUsingEncoding:NSUTF8StringEncoding];
        if(!json.length||json.length>MaxPacket)return nil;
        Packet packet;
        packet.reply.assign(static_cast<const char*>(json.bytes),json.length);
        packet.draws=game.draws;packet.words=game.tape.words;packet.won=game.win;
        auto bytes=packet.pack();
        if(bytes.empty())return nil;
        Packet check;
        if(!check.unpack(bytes.data(),bytes.size())||check.words!=packet.words||
           check.draws!=packet.draws||check.won!=game.win||check.reply!=packet.reply)return nil;
        encoded=[[NSData dataWithBytes:bytes.data() length:bytes.size()] base64EncodedStringWithOptions:0];
    }
    return encoded;
}
}

// Eat playfield touches in spectator mode. The only control over the live
// game view is an exit button. The WK page and its list stay mounted.
@interface MagiaReplayCover60 : UIView
@property(nonatomic,strong) UIButton *quit;
@end
@implementation MagiaReplayCover60
- (instancetype)initWithFrame:(CGRect)frame {
    self=[super initWithFrame:frame];
    if(self){
        self.autoresizingMask=UIViewAutoresizingFlexibleWidth|UIViewAutoresizingFlexibleHeight;
        self.backgroundColor=UIColor.clearColor;
        _quit=[UIButton buttonWithType:UIButtonTypeSystem];
        [_quit setTitle:@"退出回放" forState:UIControlStateNormal];
        [_quit setTitleColor:UIColor.whiteColor forState:UIControlStateNormal];
        _quit.backgroundColor=[UIColor colorWithWhite:0 alpha:0.62];
        _quit.layer.cornerRadius=18;
        [_quit addTarget:self action:@selector(leaveReplay) forControlEvents:UIControlEventTouchUpInside];
        [self addSubview:_quit];
    }
    return self;
}
- (void)layoutSubviews {
    [super layoutSubviews];
    _quit.frame=CGRectMake(CGRectGetWidth(self.bounds)-self.safeAreaInsets.right-108,
                            self.safeAreaInsets.top+8,96,40);
}
- (void)leaveReplay { cancelled=true;self.quit.enabled=NO; }
@end

extern "C" void magiaReplayClear60(void){
    if([NSThread isMainThread])clearReplay();
}
extern "C" BOOL magiaReplayGet60(WKWebView *view,NSString *qid,NSString *reply,BOOL play){
    if(![NSThread isMainThread]||!view||!qid.length||!reply.length)return NO;
    if(play){
        if(!watching||owner!=view||![matchID isEqual:qid]||![frozen isEqualToString:reply]||cancelled)return NO;
        if(started)return game.mode==Mode::Playing;
        started=true;
        if(!mgreplay60::bind(mainImage(),&prepared)){
            game.mode=Mode::Diverged;traceReplay(@"unsupported",NO);return NO;
        }
        prepared=Packet{};
        traceReplay(@"playing",YES);
        return YES;
    }
    if(watching)return NO;
    if([matchID isEqual:qid]&&owner==view)return YES;
    clearReplay();
    matchID=[qid copy];owner=view;frozen=[reply copy];
    // An unsupported recording must never interrupt or change a live match.
    const bool ok=mgreplay60::bind(mainImage(),nullptr);
    traceReplay(@"recording",ok);
    return YES;
}
extern "C" id magiaReplayMessage60(WKWebView *view,NSDictionary *body,NSString *liveID){
    if(![NSThread isMainThread]||!view)return nil;
    NSString *op=body[@"op"],*qid=body[@"id"];
    if(![qid isKindOfClass:NSString.class]||!qid.length||qid.length>180)return nil;
    if([op isEqual:@"open"]){
        NSString *payload=body[@"data"];
        if(liveID||watching||!view.window||!magiaReplayPopped60()||![payload isKindOfClass:NSString.class]||
           !payload.length||payload.length>=512*1024||![body[@"version"] isEqual:@"60.0.1"])return nil;
        NSData *bytes=[[NSData alloc] initWithBase64EncodedString:payload options:0];
        Packet p;
        if(!bytes.length||!p.unpack(static_cast<const uint8_t*>(bytes.bytes),bytes.length)||
           ![body[@"outcome"] isEqual:(p.won?@"WIN":@"LOSE")])return nil;
        NSString *json=[[NSString alloc] initWithBytes:p.reply.data() length:p.reply.size()
                                             encoding:NSUTF8StringEncoding];
        if(!json.length)return nil;
        clearReplay();
        matchID=[qid copy];owner=view;frozen=json;prepared=std::move(p);
        watching=true;
        return frozen;
    }
    if(owner!=view||![matchID isEqual:qid])return nil;
    if([op isEqual:@"save"]&&!watching&&[liveID isEqual:qid]){
        id packet=packetForSave(body);
        traceReplay(@"save",packet!=nil);
        return packet;
    }
    if(!watching)return nil;
    if([op isEqual:@"popped"])return @(magiaReplayPopped60());
    if([op isEqual:@"cancel"]){
        clearReplay();return @1;
    }
    if([op isEqual:@"show"]&&view.window&&!cover){
        cover=[[MagiaReplayCover60 alloc] initWithFrame:view.window.bounds];
        [view.window addSubview:cover];
        return @1;
    }
    if([op isEqual:@"state"]){
        if(cover.window)[cover.window bringSubviewToFront:cover];
        NSString *state=cancelled?@"cancel":!started?@"loading":game.mode==Mode::Done?@"done":
            game.mode==Mode::Diverged?@"diverged":@"playing";
        if(cancelled||game.mode==Mode::Done||game.mode==Mode::Diverged)
            traceReplay(state,game.mode!=Mode::Diverged);
        return state;
    }
    return nil;
}
