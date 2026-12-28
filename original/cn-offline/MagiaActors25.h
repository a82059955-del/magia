// Called on the serial pack queue. Never combine two different skeleton versions.
static id mini25(NSString *ident){
    NSString *stem=[NSString stringWithFormat:@"mini_%@_r",ident];
    NSMutableArray<NSString *> *locations=[NSMutableArray array];
    for(NSString *root in roots()){
        NSString *base=[root stringByAppendingPathComponent:@"madomagi"];
        [locations addObject:base];
        [locations addObject:[base stringByAppendingPathComponent:@"magica"]];
    }
    [locations addObject:NSBundle.mainBundle.resourcePath];
    for(NSString *root in locations)for(NSString *folder in @[@"anime_v2",@"anime"]){
        NSString *base=[NSString stringWithFormat:@"resource/image_native/mini/%@/%@",folder,stem];
        NSData *(^part)(NSString *,off_t)=^NSData *(NSString *suffix,off_t limit){
            NSString *path=[base stringByAppendingString:suffix];
            return read24(mgOpen(root.fileSystemRepresentation,path.UTF8String,0),limit);
        };
        NSData *raw=part(@".ExportJson",8388608), *plist=part(@"0.plist",2097152);
        if(!raw||!plist)continue;
        NSDictionary *model=[NSJSONSerialization JSONObjectWithData:raw options:0 error:NULL];
        NSDictionary *atlas=[NSPropertyListSerialization propertyListWithData:plist options:0 format:NULL error:NULL];
        if(![model isKindOfClass:NSDictionary.class]||![atlas isKindOfClass:NSDictionary.class]||
           ![atlas[@"frames"] isKindOfClass:NSDictionary.class]||![NSJSONSerialization isValidJSONObject:atlas[@"frames"]])continue;
        NSData *png=part(@"0.png",8388608);
        if(png.length<24||memcmp(png.bytes,"\211PNG\r\n\032\n",8))continue;
        magiaStage(@"resource",@"mini25",YES,[ident stringByAppendingString:folder]);
        return @{@"model":model,@"frames":atlas[@"frames"],@"png":[png base64EncodedStringWithOptions:0]};
    }
    magiaStage(@"resource",@"mini25",NO,ident);
    return @0;
}
static id sectionActor25(NSString *key){
    if(![key isKindOfClass:NSString.class]||key.length<1||key.length>12||
       [key rangeOfString:@"[^0-9]" options:NSRegularExpressionSearch].location!=NSNotFound)return @0;
    NSString *path=[NSString stringWithFormat:@"resource/scenario/json/oneShot/%@.json",key];
    NSData *raw=read24(open24(path),1048576);
    NSDictionary *obj=raw?[NSJSONSerialization JSONObjectWithData:raw options:0 error:NULL]:nil;
    NSDictionary *groups=[obj isKindOfClass:NSDictionary.class]?obj[@"story"]:nil;
    NSArray *rows=[groups isKindOfClass:NSDictionary.class]?groups[@"group_1"]:nil;
    if([rows isKindOfClass:NSArray.class])for(NSDictionary *row in rows){
        if(![row isKindOfClass:NSDictionary.class]||![row[@"chara"] isKindOfClass:NSArray.class])continue;
        for(NSDictionary *actor in row[@"chara"]){
            if(![actor isKindOfClass:NSDictionary.class])continue;
            NSString *ident=[actor[@"id"] description];
            if(ident.length==6&&[ident rangeOfString:@"[^0-9]" options:NSRegularExpressionSearch].location==NSNotFound){
                magiaStage(@"resource",@"section25",YES,ident);
                return ident;
            }
        }
    }
    magiaStage(@"resource",@"section25",NO,key);
    return @0;
}
