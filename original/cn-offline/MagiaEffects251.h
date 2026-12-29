// Only the serial pack queue stages compatibility files. Keep the original
// _v2 inode intact, including when V22.1 made a hard link to the legacy path.
#import "MagiaSPFX251.h"
extern BOOL magiaProbe251(NSArray<NSString *> *);
static NSData *part251(int dir,NSString *name,off_t max){
    if(dir<0||!mg221safe(name.UTF8String)||[name containsString:@"/"])return nil;
    return read24(openat(dir,name.UTF8String,O_RDONLY|O_NONBLOCK|O_NOFOLLOW),max);
}
#include "MagiaAlias261.h"
static BOOL alias251(int dir,int src,NSString *name,NSData *bytes){
    return mg261alias(dir,src,name.UTF8String,bytes.bytes,bytes.length,NULL);
}
static BOOL effect251(int dir,int src,int bundle,NSString *name,MG261Change *changes,size_t *count,BOOL battle){
    NSData *native=part251(bundle,name,67108864);
    NSData *legacy=part251(dir,name,67108864);
    NSString *mode=@"bundle";
    BOOL ok=NO;
    NSData *raw=native?:legacy?:part251(src,name,67108864);
    if(raw){
        NSData *side=nil;
        uint8_t *result=NULL;size_t n=0;
        MG251Span file={raw.bytes,raw.length};
        int status=mg251assemble(file,(MG251Span){0},&result,&n);
        // A zero texture count may be the separate mobile representation.
        if(!native){
            NSString *pair=[name.stringByDeletingPathExtension stringByAppendingString:@".mobile.vfxt"];
            side=part251(src,pair,67108864)?:part251(dir,pair,67108864);
            if(side)status=mg251assemble(file,(MG251Span){side.bytes,side.length},&result,&n);
        }
        if(status==2){
            NSData *built=[NSData dataWithBytesNoCopy:result length:n freeWhenDone:YES];
            mode=@"assembled";
            ok=*count<64&&mg261alias(dir,src,name.UTF8String,built.bytes,built.length,&changes[*count]);
            if(ok)(*count)++;
            magiaStage(@"resource",@"spfx_stage261",ok,[NSString stringWithFormat:@"name=%@ bytes=%lu",name,(unsigned long)n]);
        }else if(status==1){
            if(native){
                ok=!legacy||[legacy isEqualToData:native]||alias251(dir,src,name,native);
            }else{
                mode=legacy?@"legacy":@"v2";
                ok=legacy!=nil||alias251(dir,src,name,raw);
            }
        }else if(!battle&&mg26container(file)){
            // Never convert an unfamiliar stream. The mandatory CN load and
            // instance check still runs before either display command.
            mode=@"native_probe";
            ok=native?(!legacy||[legacy isEqualToData:native]):(legacy!=nil||alias251(dir,src,name,raw));
        }else mode=@"invalid_container";
        if(!status)magiaStage(@"resource",@"spfx_layout26",ok,[NSString stringWithFormat:
          @"name=%@ size=%lu side=%lu first=%08x",name,(unsigned long)raw.length,(unsigned long)side.length,
          side.length>=4?(unsigned)mg251u(side.bytes):0]);
    }else mode=@"missing";
    magiaStage(@"resource",@"spfx_file251",ok,[NSString stringWithFormat:@"name=%@ source=%@ bytes=%lu",name,mode,(unsigned long)raw.length]);
    return ok;
}
static BOOL config251(int dir,int bundle,NSString *name,NSMutableOrderedSet *effects){
    NSData *raw=part251(bundle,name,2097152)?:part251(dir,name,2097152);
    NSDictionary *json=raw?[NSJSONSerialization JSONObjectWithData:raw options:0 error:NULL]:nil;
    NSArray *groups=[json isKindOfClass:NSDictionary.class]?json[@"spark_gear_data"]:nil;
    if(![groups isKindOfClass:NSArray.class]||groups.count>2048)return NO;
    for(NSDictionary *group in groups){
        if(![group isKindOfClass:NSDictionary.class])return NO;
        NSArray *items=group[@"ef_list"]?:@[];
        if(![items isKindOfClass:NSArray.class])return NO;
        for(NSDictionary *item in items){
            NSString *file=[item isKindOfClass:NSDictionary.class]?item[@"name"]:nil;
            if(![file isKindOfClass:NSString.class]||file.length>128||!mg221safe(file.UTF8String)||
               [file containsString:@"/"]||![file hasSuffix:@".vfxb"])return NO;
            [effects addObject:file];
            if(effects.count>64)return NO;
        }
    }
    return YES;
}
static NSArray *prepare251(int parent,int bundle,NSString *ident,BOOL enemy,BOOL battle){
    BOOL mini=ident!=nil;
    BOOL packaged=mini&&!battle&&mg221has(bundle,[[NSString stringWithFormat:@"mini_%@_r.ExportJson",ident] UTF8String])&&
        mg221has(bundle,[[NSString stringWithFormat:@"mini_%@_r0.png",ident] UTF8String])&&
        mg221has(bundle,[[NSString stringWithFormat:@"mini_%@_r0.plist",ident] UTF8String]);
    if(battle){
        BOOL ready=mg32battle(parent,bundle,ident.UTF8String,enemy);
        magiaStage(@"resource",enemy?@"enemy_sd32":@"player_sd32",ready,ident);
        if(!ready)return nil;
    }else if(!packaged&&(parent<0||!mg22prepare(parent,ident.UTF8String,bundle)||(!mini&&!mg22backImage(parent))))return nil;
    int dir=mg221child(parent,mini?"anime":"gacha"),src=mg221child(parent,mini?"anime_v2":"gacha_v2");
    if(packaged&&dir>=0){
        NSString *stem=[NSString stringWithFormat:@"mini_%@_r",ident];
        BOOL complete=YES;
        for(NSString *suffix in @[@".ExportJson",@"0.plist",@"0.png",@".vfxj"]){
            NSString *file=[stem stringByAppendingString:suffix];
            if(!mg27sibling(dir,bundle,file.UTF8String))complete=NO;
        }
        magiaStage(@"resource",@"mini_bundle27",complete,ident);
    }
    NSString *prefix=mini?@"resource/image_native/mini/anime/":@"resource/image_native/scene/gacha/";
    NSMutableOrderedSet *effects=[NSMutableOrderedSet orderedSet];
    NSMutableArray *paths=[NSMutableArray array];
    NSArray *configs=mini?@[[NSString stringWithFormat:@"mini_%@_%@.vfxj",ident,enemy?@"l":@"r"]]:
        @[@"Gacha_ef00.vfxj",@"Gacha_ef01.vfxj",@"Gacha_ef02.vfxj",@"Gacha_ef03.vfxj",
          @"Gacha_ef04.vfxj",@"Gacha_ef05.vfxj",@"Gacha_ef06.vfxj",@"Gacha_ef07.vfxj",@"Gacha_ef10.vfxj"];
    BOOL ok=YES;
    for(NSString *cfg in configs){
        if(!config251(dir,bundle,cfg,effects)){
            magiaStage(@"resource",@"spfx_config251",NO,cfg);ok=NO;break;
        }
    }
    MG261Change changes[64];
    size_t count=0;
    if(ok)for(NSString *file in effects){
        @autoreleasepool {
            if(!effect251(dir,src,bundle,file,changes,&count,battle)){ok=NO;break;}
            [paths addObject:[prefix stringByAppendingString:file]];
        }
    }
    // Battle owns the live SparkGear lifecycle. Stage files only, without
    // creating temporary renderer instances during /native/get.
    if(ok&&paths.count&&!battle){
        // Only this background queue writes compatibility files. Finish the
        // main-thread engine check before another request can reuse them.
        __block BOOL passed=NO;
        dispatch_sync(dispatch_get_main_queue(),^{passed=magiaProbe251(paths);});
        ok=passed;
    }
    if(!ok)while(count){
        MG261Change *change=&changes[--count];
        magiaStage(@"resource",@"spfx_rollback261",mg261restore(dir,src,change),
                   [NSString stringWithUTF8String:change->file]);
    }
    if(dir>=0)close(dir);
    if(src>=0)close(src);
    return ok&&paths.count?paths:nil;
}
