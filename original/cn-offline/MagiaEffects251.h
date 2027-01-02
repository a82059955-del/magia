// Only the serial pack queue stages compatibility files. Keep the original
// _v2 inode intact, including when V22.1 made a hard link to the legacy path.
#include "MagiaDiagnostics56.h"
#import "MagiaSPFX251.h"
#import "MagiaEffectCache494.h"
extern BOOL magiaProbe251(NSArray<NSString *> *);
static NSData *part251(int dir,NSString *name,off_t max){
    if(dir<0||!mg221safe(name.UTF8String)||[name containsString:@"/"])return nil;
    return read24(openat(dir,name.UTF8String,O_RDONLY|O_NONBLOCK|O_NOFOLLOW),max);
}
#include "MagiaEffectSource54.h"
#include "MagiaBattleForms54.h"
#include "MagiaReferences68.h"
static BOOL alias251(int dir,int src,NSString *name,NSData *bytes){
    return mg261alias(dir,src,name.UTF8String,bytes.bytes,bytes.length,NULL);
}
static BOOL effect251(int dir,int src,int bundle,NSString *name,MG261Change *changes,size_t *count,BOOL battle){
    static MG494Cache cache;
    MG494Stamp before={0},after={0};
    const char *fileName=name.UTF8String;
    const BOOL gacha=mg7111gachaEffect(fileName);
    if(fileName&&*count<64){
        int recorded=0;
        int pair=mg54mini(dir,src,bundle,fileName,&changes[*count],&recorded);
        if(pair==MG521_CACHED)return YES;
        if(pair!=MG521_SKIP){
            BOOL ready=pair==MG521_WRITTEN;
            if(ready)(*count)++;
            if(MG_DIAGNOSTICS56||gacha||!ready)
                magiaStage(@"resource",@"spfx_pair54",ready,[NSString stringWithFormat:
                    @"name=%@ result=%d recorded=%d",name,pair,recorded]);
            return ready;
        }
    }
    BOOL track=battle&&fileName&&mg221safe(fileName)&&!strchr(fileName,'/')&&
        mg494current(dir,bundle,fileName,&before);
    if(track&&mg494known(&cache,before))return YES;
    NSData *native=part251(bundle,name,67108864);
    // The bundle wins. Compare a conflicting local copy with bounded
    // reads instead of materializing another complete NSData.
    NSData *legacy=native?nil:part251(dir,name,67108864);
    BOOL compatible=YES;
    if(native && dir>=0){
        struct stat st={0};
        if(!fstatat(dir,fileName,&st,AT_SYMLINK_NOFOLLOW)){
            compatible=S_ISREG(st.st_mode) &&
                (mg261same(bundle,fileName,&st) || mg485matches(dir,fileName,&st,native.bytes,native.length));
        }else compatible=errno==ENOENT;
    }
    NSString *mode=@"bundle";
    BOOL ok=NO;
    NSData *raw=native?:legacy?:part251(src,name,67108864);
    if(raw){
        NSData *side=nil;
        uint8_t *result=NULL;size_t n=0;
        MG251Span file={raw.bytes,raw.length};
        int embedded=0;
        int status=mg494assemble(file,(MG251Span){0},&result,&n,&embedded);
        // A zero texture count may be the separate mobile representation.
        if(!native&&!embedded){
            NSString *pair=[name.stringByDeletingPathExtension stringByAppendingString:@".mobile.vfxt"];
            side=legacy?part251(dir,pair,67108864):nil;
            if(!side)side=part251(src,pair,67108864)?:part251(dir,pair,67108864);
            if(side){
                MG251Span texture={side.bytes,side.length};
                MG66ParticleAudit audit={0};
                // Legacy-only installs can still supply a detached mobile pair.
                // Joining DDS alone leaves Android PrV2 particles invisible on CN.
                status=(battle||gacha)?mg66assemble(file,texture,&result,&n,&audit):mg251assemble(file,texture,&result,&n);
                if(battle||gacha)mg66report(fileName,audit);
            }
        }
        if(status==2){
            // Detached split-file replacement needs the exact source for rollback.
            if(native)legacy=compatible?native:part251(dir,name,67108864);
            NSData *built=[NSData dataWithBytesNoCopy:result length:n freeWhenDone:YES];
            mode=@"assembled";
            ok=*count<64&&mg485install(dir,src,name.UTF8String,built.bytes,built.length,&changes[*count],
                legacy.bytes,legacy.length);
            if(ok)(*count)++;
            if(MG_DIAGNOSTICS56||!ok)
                magiaStage(@"resource",@"spfx_stage261",ok,[NSString stringWithFormat:@"name=%@ bytes=%lu errno=%d",name,(unsigned long)n,ok?0:errno]);
        }else if(status==1){
            if(native){
                ok=compatible||alias251(dir,src,name,native);
            }else{
                mode=legacy?@"legacy":@"v2";
                ok=legacy!=nil||alias251(dir,src,name,raw);
            }
        }else if(!battle&&!(gacha&&side)&&mg26container(file)){
            // Never convert an unfamiliar stream. The mandatory CN load and
            // instance check still runs before either display command.
            mode=@"native_probe";
            ok=native?compatible:(legacy!=nil||alias251(dir,src,name,raw));
        }else mode=@"invalid_container";
        if(ok&&embedded&&track&&before.bytes==(off_t)raw.length&&mg494current(dir,bundle,fileName,&after))
            mg494remember(&cache,before,after);
        if(!status&&(MG_DIAGNOSTICS56||!ok))magiaStage(@"resource",@"spfx_layout26",ok,[NSString stringWithFormat:
          @"name=%@ size=%lu side=%lu first=%08x",name,(unsigned long)raw.length,(unsigned long)side.length,
          side.length>=4?(unsigned)mg251u(side.bytes):0]);
    }else mode=@"missing";
    if(MG_DIAGNOSTICS56||!ok)
        magiaStage(@"resource",@"spfx_file251",ok,[NSString stringWithFormat:@"name=%@ source=%@ bytes=%lu",name,mode,(unsigned long)raw.length]);
    return ok;
}
static BOOL config251(int dir,int src,int bundle,NSString *name,NSMutableOrderedSet *effects,BOOL *readable,NSMutableOrderedSet *deferred){
    NSData *raw=part251(bundle,name,2097152)?:part251(dir,name,2097152)?:part251(src,name,2097152);
    *readable=raw!=nil;
    const unsigned char *bytes=raw.bytes;
    NSUInteger n=raw.length;
    while(n&&!bytes[n-1])--n;
    NSUInteger start=n>=3&&!memcmp(bytes,"\xef\xbb\xbf",3)?3:0;
    if(start||n!=raw.length)raw=[raw subdataWithRange:NSMakeRange(start,n-start)];
    NSDictionary *json=raw?[NSJSONSerialization JSONObjectWithData:raw options:0 error:NULL]:nil;
    NSArray *groups=[json isKindOfClass:NSDictionary.class]?json[@"spark_gear_data"]:nil;
    if(![groups isKindOfClass:NSArray.class]||groups.count>2048)return NO;
    for(NSDictionary *group in groups){
        if(![group isKindOfClass:NSDictionary.class])return NO;
        NSArray *items=group[@"ef_list"]?:@[];
        if(![items isKindOfClass:NSArray.class])return NO;
        for(NSDictionary *item in items){
            NSString *file=[item isKindOfClass:NSDictionary.class]?item[@"name"]:nil;
            // The SD export lists a literal editor label for a trigger
            // with no keyframe. Never use it as a file path. Keep all
            // named dependencies, including effects shared across outfits.
            if(deferred&&[group[@"keyframe"] isEqual:@""]&&[file isEqual:@"トリガー.vfxb"]){
                [deferred addObject:file];
                continue;
            }
            // This literal placeholder is part of both published configs.
            // Do not pass a wildcard to a file operation or edit the config.
            if(deferred&&[name isEqual:@"mini_710300_l.vfxj"]&&
               [file isEqual:@"mini_******_l_ef03.vfxb"]){
                [deferred addObject:file];
                continue;
            }
            if(![file isKindOfClass:NSString.class]||file.length>128||
               !mg221safe(file.UTF8String)||strlen(file.UTF8String)!=file.length||
               [file containsString:@"/"]||![file hasSuffix:@".vfxb"])return NO;
            [effects addObject:file];
            if(effects.count>64)return NO;
        }
    }
    return YES;
}
// A split iOS effect still has the semantics of a bundle file. In
// particular it must never acquire an Android .mobile.vfxt sidecar.
// Only open the private directory after bootstrap, never from Documents.
static int miniOriginal55(void){
    static int original=-1;
    static dispatch_once_t once;
    dispatch_once(&once,^{
        int plan=mgOpen(NSBundle.mainBundle.resourcePath.fileSystemRepresentation,
                        "offline-web/resources51.json",0);
        if(plan<0)return;
        close(plan);
        NSString *support=roots().firstObject;
        original=mgOpen(support.fileSystemRepresentation,
                        "MagiaUpdates43/external55/resource/image_native/mini/anime",1);
    });
    return original;
}
static int effectRoot55(int bundle,int original,NSString *file){
    return original>=0&&!mg221has(bundle,file.UTF8String)&&mg221has(original,file.UTF8String)
        ?original:bundle;
}

static NSArray *prepareForm34(int parent,int bundle,NSString *ident,BOOL enemy,BOOL battle,int variant,int *availability){
    NSString *tag=variant==1?@"m_":variant==2?@"d_":@"";
    BOOL mini=ident!=nil;
    int original=mini?miniOriginal55():-1;
    // 430 needs the same atlas set as battle, including pages after r0.
    // A bundle-only install may have no writable anime parent.
    if(availability)*availability=0;
    if(mini){
        NSString *exportName=[NSString stringWithFormat:@"mini_%@_%@%@.ExportJson",ident,tag,enemy?@"l":@"r"];
        int ready=mg54form(parent,effectRoot55(bundle,original,exportName),ident.UTF8String,enemy,variant);
        if(availability)*availability=ready;
        if(ready<0)return nil;
        if(MG_DIAGNOSTICS56||!ready)
            magiaStage(@"resource",battle?(enemy?@"enemy_sd32":@"player_sd32"):@"mini40",ready,[ident stringByAppendingString:tag]);
        if(!ready)return nil;
    }else if(parent<0||!mg22prepare(parent,NULL,bundle)||!mg22backImage(parent))return nil;
    int dir=mg221child(parent,mini?"anime":"gacha"),src=mg221child(parent,mini?"anime_v2":"gacha_v2");
    NSString *prefix=mini?@"resource/image_native/mini/anime/":@"resource/image_native/scene/gacha/";
    NSMutableOrderedSet *effects=[NSMutableOrderedSet orderedSet];
    // Command 430/431 and battle share SPFXArmature::parseConfigFile.
    // An absent numbered mini effect must not discard the entire actor or
    // prevent the remaining real programs from reaching the CN probe.
    NSMutableOrderedSet *deferred=mini?[NSMutableOrderedSet orderedSet]:nil;
    NSMutableArray *paths=[NSMutableArray array];
    NSArray *configs=mini?@[[NSString stringWithFormat:@"mini_%@_%@%@.vfxj",ident,tag,enemy?@"l":@"r"]]:
        @[@"Gacha_ef00.vfxj",@"Gacha_ef01.vfxj",@"Gacha_ef02.vfxj",@"Gacha_ef03.vfxj",
          @"Gacha_ef04.vfxj",@"Gacha_ef05.vfxj",@"Gacha_ef06.vfxj",@"Gacha_ef07.vfxj",@"Gacha_ef10.vfxj"];
    BOOL ok=YES,readable=NO;
    NSString *fallback=nil;
    BOOL localConfig=NO;
    for(NSString *cfg in configs){
        int cfgRoot=effectRoot55(bundle,original,cfg);
        if(mini&&dir>=0){
            // The config can come from a different provider than the
            // skeleton. Inspect the actual file CN will open, including
            // independent imports, not another provider's ef_list.
            const char *key=cfg.UTF8String;
            if(!mg221has(dir,key)&&(mg221has(src,key)||mg221has(cfgRoot,key)))
                mg32part(dir,src,cfgRoot,key);
            localConfig=mg221has(dir,key);
            if(localConfig)cfgRoot=-1;
            else if(mg221has(src,key)||mg221has(cfgRoot,key)){
                magiaStage(@"resource",@"spfx_config_path621",NO,cfg);
                ok=NO;
                break;
            }
        }
        if(!config251(dir,localConfig?-1:src,cfgRoot,cfg,effects,&readable,deferred)){
            // These skeletons declare no SparkGear file in either the pack
            // or CN manifest. Still honor new configs and numbered effects.
            BOOL plain=battle&&([cfg isEqual:@"mini_699999_l.vfxj"]||[cfg isEqual:@"mini_750100_l.vfxj"])&&
                !mg221has(cfgRoot,cfg.UTF8String)&&!mg221has(dir,cfg.UTF8String)&&!mg221has(src,cfg.UTF8String);
            if(!plain&&(MG_DIAGNOSTICS56||!battle))magiaStage(@"resource",@"spfx_config251",NO,cfg);
            if(!battle){ok=NO;break;}
            // When a battle config cannot be parsed (e.g. 710300_l), leave
            // interpretation to CN, but prepare its exact numbered siblings.
            [effects removeAllObjects];
            [deferred removeAllObjects];
            for(int i=0;i<64;i++){
                NSString *file=[NSString stringWithFormat:@"%@_ef%02d.vfxb",cfg.stringByDeletingPathExtension,i];
                if(mg221has(bundle,file.UTF8String)||mg221has(original,file.UTF8String)||mg221has(dir,file.UTF8String)||mg221has(src,file.UTF8String))
                    [effects addObject:file];
            }
            if(plain&&!effects.count)continue;
            ok=effects.count>0;
            fallback=cfg;
        }
    }
    MG261Change changes[64];
    size_t count=0;
    if(ok)for(NSString *file in effects){
        @autoreleasepool {
            if(deferred&&mg68defer(dir,src,bundle,original,file.UTF8String)){
                [deferred addObject:file];
                continue;
            }
            int root=effectRoot55(bundle,original,file);
            if(!effect251(dir,src,root,file,changes,&count,battle)){ok=NO;break;}
            if(localConfig&&!mg621effectSibling(dir,root,file.UTF8String)){
                magiaStage(@"resource",@"spfx_sibling621",NO,file);
                ok=NO;
                break;
            }
            [paths addObject:[prefix stringByAppendingString:file]];
        }
    }
    if(deferred.count)magiaStage(@"resource",@"spfx_fallback68",ok,[NSString stringWithFormat:
        @"config=%@ prepared=%lu deferred=%lu files=%@",configs.firstObject,
        (unsigned long)paths.count,(unsigned long)deferred.count,[deferred.array componentsJoinedByString:@","]]);
    // A list of sibling filenames is not proof that their effects staged.
    // Report the outcome only after each required file has been checked.
    if(fallback)magiaStage(@"resource",@"spfx_siblings34",ok,[NSString stringWithFormat:
        @"%@ config=%@ found=%lu prepared=%lu",fallback,readable?@"unparsed":@"unreadable",
        (unsigned long)effects.count,(unsigned long)paths.count]);
    // Battle owns the live SparkGear lifecycle. Stage files only, without
    // creating temporary renderer instances during /native/get.
    if(ok&&paths.count&&!battle){
        // Only this background queue writes compatibility files. Finish the
        // main-thread engine check before another request can reuse them.
        __block BOOL passed=NO;
        dispatch_sync(dispatch_get_main_queue(),^{passed=magiaProbe251(paths);});
        ok=passed;
    }
    if(!mini)magiaStage(@"resource",@"gacha_fx7111",ok,[NSString stringWithFormat:
        @"programs=%lu prepared=%lu rebuilt=%zu probe=%d",(unsigned long)effects.count,
        (unsigned long)paths.count,count,ok]);
    if(ok)for(size_t i=0;i<count;i++){
        if(!mg485commit(dir,&changes[i]))
            magiaStage(@"resource",@"spfx_cleanup485",NO,[NSString stringWithUTF8String:changes[i].file]);
    }
    if(!ok)while(count){
        MG261Change *change=&changes[--count];
        magiaStage(@"resource",@"spfx_rollback261",mg261restore(dir,src,change),
                   [NSString stringWithUTF8String:change->file]);
    }
    if(dir>=0)close(dir);
    if(src>=0)close(src);
    return ok&&(battle||paths.count)?paths:nil;
}

// Finish each form's rollback boundary independently. One matching root
// cannot short-circuit the other forms, which may live in another pack.
static void prepareBattle54(int parent,int bundle,NSString *ident,BOOL enemy,BOOL reverse,
                            MG54Forms *forms,NSMutableOrderedSet *paths){
    unsigned missing=mg54missing(*forms,reverse);
    for(int form=0;form<3;form++){
        unsigned bit=1u<<form;
        if(!(missing&bit))continue;
        int available=-1;
        NSArray *files=prepareForm34(parent,bundle,ident,reverse?!enemy:enemy,YES,form,&available);
        mg54visit(forms,bit,available,files!=nil,reverse);
        if(files)[paths addObjectsFromArray:files];
    }
}
