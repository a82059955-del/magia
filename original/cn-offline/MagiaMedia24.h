#include "MagiaDiagnostics56.h"
// Runs only on the serial resource queue. Read bounded, regular files.
static NSData *read24(int fd,off_t limit){
    if(fd<0)return nil;
    struct stat st;
    NSMutableData *data=nil;
    if(!fstat(fd,&st)&&S_ISREG(st.st_mode)&&st.st_size>0&&st.st_size<=limit){
        data=[NSMutableData dataWithLength:(NSUInteger)st.st_size];
        if(pread(fd,data.mutableBytes,data.length,0)!=st.st_size)data=nil;
    }
    close(fd);
    return data;
}
static BOOL validPart24(int dir,NSString *name){
    int fd=openat(dir,name.UTF8String,O_RDONLY|O_NOFOLLOW|O_NONBLOCK);
    if(fd<0)return NO;
    BOOL ok=mg221valid(fd,name.UTF8String);
    close(fd);return ok;
}
static BOOL validAtlas24(int dir,NSString *part){
    NSData *data=read24(openat(dir,part.UTF8String,O_RDONLY|O_NOFOLLOW|O_NONBLOCK),8388608);
    NSDictionary *p=data?[NSPropertyListSerialization propertyListWithData:data options:0 format:NULL error:NULL]:nil;
    if(![p isKindOfClass:NSDictionary.class])return NO;
    id embedded=p[@"textureImageData"];
    if(([embedded isKindOfClass:NSData.class]&&[embedded length]>0)||
       ([embedded isKindOfClass:NSString.class]&&[embedded length]>0&&
        [[NSData alloc] initWithBase64EncodedString:embedded options:NSDataBase64DecodingIgnoreUnknownCharacters].length>0))return YES;
    NSDictionary *meta=[p[@"metadata"] isKindOfClass:NSDictionary.class]?p[@"metadata"]:nil;
    NSString *png=p[@"textureFileName"]?:meta[@"realTextureFileName"]?:meta[@"textureFileName"]?:
        [part.stringByDeletingPathExtension stringByAppendingString:@".png"];
    if([png isKindOfClass:NSString.class]&&[png hasPrefix:@"./"])png=[png substringFromIndex:2];
    if(![png isKindOfClass:NSString.class]||!mg221safe(png.UTF8String)||[png containsString:@"/"])return NO;
    return validPart24(dir,png);
}
static int open24(NSString *path){
    int fd=magiaResourceOpen(path.UTF8String);
    return fd>=0?fd:mgOpen(NSBundle.mainBundle.resourcePath.fileSystemRepresentation,path.UTF8String,0);
}
// Scene 0 checks availability before spending a ticket. Playback belongs to iOS.
static BOOL story31(id story){
    if(![story isKindOfClass:NSString.class]||[story length]>180||
       [story rangeOfString:@"^[0-9][a-zA-Z0-9_-]+\\z" options:NSRegularExpressionSearch].location==NSNotFound)return NO;
    NSString *sub=[NSString stringWithFormat:@"scenario_%@/",[story substringToIndex:1]];
    BOOL ok=NO;
    for(NSString *folder in @[sub,@""]){
        NSString *path=[NSString stringWithFormat:@"resource/scenario/json/adv/%@%@.json",folder,story];
        NSData *data=read24(open24(path),8388608);
        NSDictionary *raw=data?[NSJSONSerialization JSONObjectWithData:data options:0 error:NULL]:nil;
        NSDictionary *groups=[raw isKindOfClass:NSDictionary.class]?raw[@"story"]:nil;
        NSArray *first=[groups isKindOfClass:NSDictionary.class]?groups[@"group_1"]:nil;
        if([first isKindOfClass:NSArray.class]&&first.count){ok=YES;break;}
    }
    if(MG_DIAGNOSTICS56||!ok)magiaStage(@"resource",@"story_probe31",ok,story);
    return ok;
}
