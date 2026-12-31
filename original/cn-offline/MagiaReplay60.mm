// CN 2.2.1 (92). One temporary in-process Mirrors recording. Persistent
// records belong to the selected profile, never to this singleton.
#import <UIKit/UIKit.h>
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
static bool watching=false,started=false;
static const uint8_t *eventImage64=nullptr;
static const unsigned char *mainImage(){
    return reinterpret_cast<const unsigned char*>(_dyld_get_image_header(0));
}
static void clearReplay(){
    if(eventImage64){
        if(field60<const char*>(eventImage64,promptSlot62)==livePrompt62)setPrompt62(eventImage64,nullptr);
        eventImage64=nullptr;
    }
    unbind();
    matchID=nil;frozen=nil;encoded=nil;owner=nil;
    prepared=Packet{};
    watching=started=false;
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
        packet.detailed=game.tape.detailed;
        auto bytes=packet.pack();
        if(bytes.empty())return nil;
        Packet check;
        if(!check.unpack(bytes.data(),bytes.size())||check.detailed!=packet.detailed||
           check.words!=packet.words||
           check.draws!=packet.draws||check.won!=game.win||check.reply!=packet.reply)return nil;
        encoded=[[NSData dataWithBytes:bytes.data() length:bytes.size()] base64EncodedStringWithOptions:0];
    }
    return encoded;
}
}

extern "C" void magiaReplayClear60(void){
    if([NSThread isMainThread])clearReplay();
}
// Ranking and event missions use only the V62 native menu guards. Keep
// CN92's own retire restrictions and leave the sequence and draw tables alone.
extern "C" void magiaEventMenu64(void){
    if(![NSThread isMainThread]||eventImage64||watching||game.image||matchID)return;
    auto image=mainImage();
    const bool ok=image&&field60<uint32_t>(image,0x4060)==0x90008fb0&&
        field60<uint32_t>(image,0x4064)==0xf941de10&&!field60<uintptr_t>(image,promptSlot62);
    if(ok){
        setPrompt62(image,livePrompt62);
        eventImage64=image;
    }
    magiaStage(@"battle",@"menu62",ok,@"event");
}
// An unsuccessful native/get may never reach bind(). End this loading
// attempt once so the existing spectator status loop can safely pop it.
// A late duplicate cannot invalidate an already running replay.
extern "C" void magiaReplayPrepareFailed66(WKWebView *view,NSString *qid){
    if(![NSThread isMainThread]||!view||!watching||started||owner!=view||![matchID isEqual:qid])return;
    started=true;
    prepared=Packet{};
    game.mode=Mode::Diverged;
    traceReplay(@"prepare_failed",NO);
}
extern "C" BOOL magiaReplayGet60(WKWebView *view,NSString *qid,NSString *reply,BOOL play){
    if(![NSThread isMainThread]||!view||!qid.length||!reply.length)return NO;
    if(play){
        if(!watching||owner!=view||![matchID isEqual:qid]||![frozen isEqualToString:reply])return NO;
        if(started)return game.mode==Mode::Playing;
        started=true;
        if(!mgreplay60::bind(mainImage(),&prepared)){
            game.mode=Mode::Diverged;traceReplay(@"unsupported",NO);return NO;
        }
        prepared=Packet{};
        traceReplay(@"playing",YES);
        magiaStage(@"battle",@"menu62",YES,@"replay");
        return YES;
    }
    if(watching)return NO;
    if([matchID isEqual:qid]&&owner==view)return YES;
    clearReplay();
    matchID=[qid copy];owner=view;frozen=[reply copy];
    // An unsupported recording must never interrupt or change a live match.
    const bool ok=mgreplay60::bind(mainImage(),nullptr);
    traceReplay(@"recording",ok);
    magiaStage(@"battle",@"menu62",ok,@"live");
    return YES;
}
extern "C" id magiaReplayMessage60(WKWebView *view,NSDictionary *body,NSString *liveID){
    if(![NSThread isMainThread]||!view)return nil;
    NSString *op=body[@"op"],*qid=body[@"id"];
    if(![qid isKindOfClass:NSString.class]||!qid.length||qid.length>180)return nil;
    if([op isEqual:@"open"]){
        NSString *payload=body[@"data"];
        if(liveID||watching||!view.window||!magiaReplayPopped60()||![payload isKindOfClass:NSString.class]||
           !payload.length||payload.length>=mgreplay60::EncodedLimit||![body[@"version"] isEqual:@"60.0.1"])return nil;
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
    if([op isEqual:@"state"]){
        const bool cancelled=game.mode==Mode::Cancelled;
        NSString *state=cancelled?@"cancel":!started?@"loading":game.mode==Mode::Done?@"done":
            game.mode==Mode::Diverged?@"diverged":@"playing";
        if(cancelled||game.mode==Mode::Done||game.mode==Mode::Diverged)
            traceReplay(state,game.mode!=Mode::Diverged);
        return state;
    }
    return nil;
}
