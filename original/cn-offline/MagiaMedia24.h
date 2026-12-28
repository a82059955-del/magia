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
    if(![png isKindOfClass:NSString.class]||!mg221safe(png.UTF8String)||[png containsString:@"/"])return NO;
    return validPart24(dir,png);
}
static int open24(NSString *path){
    int fd=magiaResourceOpen(path.UTF8String);
    return fd>=0?fd:mgOpen(NSBundle.mainBundle.resourcePath.fileSystemRepresentation,path.UTF8String,0);
}
static BOOL shop24(NSString *ident){
    NSString *folder=[NSString stringWithFormat:@"resource/image_native/live2d/%@/",ident];
    NSData *model=read24(open24([folder stringByAppendingString:@"model.json"]),1048576);
    NSDictionary *m=model?[NSJSONSerialization JSONObjectWithData:model options:0 error:NULL]:nil;
    if(![m isKindOfClass:NSDictionary.class]||![m[@"model"] isEqual:@"model.moc"]||
       ![m[@"textures"] isKindOfClass:NSArray.class]||![m[@"textures"] count])return NO;
    NSData *moc=read24(open24([folder stringByAppendingString:@"model.moc"]),8388608);
    if(moc.length<4||memcmp(moc.bytes,"moc",3))return NO;
    for(NSString *file in m[@"textures"]){
        if(![file isKindOfClass:NSString.class]||!mg221safe(file.UTF8String)||![file hasSuffix:@".png"])return NO;
        int fd=open24([folder stringByAppendingString:file]);
        if(fd<0)return NO;
        int valid=mg221valid(fd,file.UTF8String);close(fd);if(!valid)return NO;
    }
    return YES;
}
static NSDictionary *scenario24(NSString *story){
    if(![story isKindOfClass:NSString.class]||story.length>80||
       [story rangeOfString:@"^[0-9][a-zA-Z0-9_-]+$" options:NSRegularExpressionSearch].location==NSNotFound)return @{};
    NSString *base=@"resource/scenario/json/adv/";
    NSString *sub=[NSString stringWithFormat:@"scenario_%@/",[story substringToIndex:1]];
    NSData *data=nil;
    for(NSString *folder in @[sub,@""]){
        NSString *path=[NSString stringWithFormat:@"%@%@%@.json",base,folder,story];
        data=read24(open24(path),8388608);
        if(data)break;
    }
    NSDictionary *raw=data?[NSJSONSerialization JSONObjectWithData:data options:0 error:NULL]:nil;
    NSDictionary *groups=[raw isKindOfClass:NSDictionary.class]?raw[@"story"]:nil;
    NSMutableDictionary *result=[NSMutableDictionary dictionary];
    int voices=0;
    if([groups isKindOfClass:NSDictionary.class])for(NSString *group in groups){
        if(![group hasPrefix:@"group_"]||![groups[group] isKindOfClass:NSArray.class])continue;
        NSMutableArray *rows=[NSMutableArray array];
        for(NSDictionary *row in groups[group]){
            if(![row isKindOfClass:NSDictionary.class])continue;
            NSString *line=nil;
            for(NSString *field in @[@"textLeft",@"textRight",@"textCenter",@"narration",@"text"]){
                if([row[field] isKindOfClass:NSString.class]&&[row[field] length]){line=row[field];break;}
            }
            if(!line)continue;
            NSMutableArray *cues=[NSMutableArray array];
            NSArray *cast=[row[@"chara"] isKindOfClass:NSArray.class]?row[@"chara"]:@[];
            for(NSDictionary *speaker in [@[row] arrayByAddingObjectsFromArray:cast]){
                if(![speaker isKindOfClass:NSDictionary.class])continue;
                NSString *cue=speaker[@"voiceFull"]?:speaker[@"voice"];
                if([cue isKindOfClass:NSString.class]&&cue.length<=140&&
                   [cue rangeOfString:@"^(fullvoice/section_(event_)?[0-9]+/)?vo_[a-zA-Z0-9_-]+$" options:NSRegularExpressionSearch].location!=NSNotFound)
                    [cues addObject:cue];
            }
            if(cues.count)voices++;
            [rows addObject:@[line,cues]];
        }
        if(rows.count)result[group]=rows;
    }
    magiaStage(@"resource",@"story_source24",result.count>0,[NSString stringWithFormat:@"id=%@ groups=%lu voiced=%d",story,(unsigned long)result.count,voices]);
    return result;
}
