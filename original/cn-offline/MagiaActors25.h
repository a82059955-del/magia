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
