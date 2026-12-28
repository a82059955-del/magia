// Included only by the V24 diagnostic build, on the inventory serial queue.
#import "MagiaAudit24.h"
#include <zlib.h>
static void need24(MG24 *a,NSString *source,NSString *raw){
    if(![raw isKindOfClass:NSString.class]||raw.length>1024)return;
    NSString *s=[@"/" stringByAppendingString:[raw stringByReplacingOccurrencesOfString:@"\\" withString:@"/"]];
    NSRange r=[s rangeOfString:@"/resource/"];
    if(r.location!=NSNotFound)s=[s substringFromIndex:r.location+1];
    else {
        if(![s hasPrefix:@"/image_native/"]&&![s hasPrefix:@"/sound_native/"]&&![s hasPrefix:@"/image_web/"]&&
           ![s hasPrefix:@"/movie/"]&&![s hasPrefix:@"/scenario/"])return;
        s=[@"resource" stringByAppendingString:s];
    }
    mg24put(a,source.UTF8String,s.UTF8String,-1,0);
}
static void manifest24(MG24 *a,id value,int depth){
    if(depth>16)return;
    if([value isKindOfClass:NSArray.class]){
        for(id v in value)@autoreleasepool{manifest24(a,v,depth+1);}
    }else if([value isKindOfClass:NSDictionary.class]){
        for(NSString *k in value){
            if([k containsString:@"/"])need24(a,@"manifest",k);
            manifest24(a,value[k],depth+1);
        }
    }else if([value isKindOfClass:NSString.class]&&[value containsString:@"/"])need24(a,@"manifest",value);
}
static void record24(MG24 *a,NSString *root,NSString *rel,NSURL *url,unsigned long long bytes,int links){
    if(!a->db)return;
    NSRange range=[[@"/" stringByAppendingString:rel] rangeOfString:@"/resource/"];
    if(range.location!=NSNotFound){
        NSString *path=[rel substringFromIndex:range.location];
        if(mg221safe(path.UTF8String)&&[rel rangeOfCharacterFromSet:NSCharacterSet.controlCharacterSet].location==NSNotFound)mg24put(a,root.UTF8String,rel.UTF8String,bytes,links);
    }
    NSString *file=url.lastPathComponent;
    if([file hasPrefix:@"asset_"]&&[file hasSuffix:@".json"]&&bytes>0&&bytes<67108864){
        NSInputStream *input=[NSInputStream inputStreamWithURL:url];
        [input open];
        id data=[NSJSONSerialization JSONObjectWithStream:input options:0 error:NULL];
        [input close];
        if(data)manifest24(a,data,0);
        magiaStage(@"resource",@"manifest24",data!=nil,file);
    }
}
static void extra24(MG24 *a,NSString *root,NSString *folder,unsigned *errors){
    if(!a->db)return;
    struct stat st;
    if(lstat(folder.fileSystemRepresentation,&st)||!S_ISDIR(st.st_mode))return;
    NSDirectoryEnumerator *e=[NSFileManager.defaultManager enumeratorAtURL:[NSURL fileURLWithPath:folder isDirectory:YES]
        includingPropertiesForKeys:nil options:NSDirectoryEnumerationSkipsHiddenFiles errorHandler:^BOOL(NSURL *u,NSError *err){(*errors)++;return YES;}];
    if(!e)(*errors)++;
    for(NSURL *u in e)@autoreleasepool{
        if(lstat(u.fileSystemRepresentation,&st)){(*errors)++;continue;}
        if(!S_ISREG(st.st_mode))continue;
        NSArray *c=u.path.pathComponents;
        if(e.level<1||c.count<e.level)continue;
        NSString *rel=[NSString pathWithComponents:[c subarrayWithRange:NSMakeRange(c.count-e.level,e.level)]];
        if(![root isEqual:@"documents"])rel=[@"resource/" stringByAppendingString:rel];
        record24(a,root,rel,u,st.st_size,st.st_nlink);
    }
}
static void begin24(MG24 *a,NSString *root,NSString *tmp){
    if(!mg24begin(a,tmp.fileSystemRepresentation))return;
    NSString *bundle=NSBundle.mainBundle.resourcePath;
    NSString *source=[bundle stringByAppendingPathComponent:@"offline-web/required24.tsv"];
    FILE *f=fopen(source.fileSystemRepresentation,"r");
    if(!f){a->failed=1;return;}
    char line[1024];
    while(fgets(line,sizeof line,f)){
        line[strcspn(line,"\r\n")]=0;
        char *sep=strchr(line,'\t');
        if(sep){*sep++=0;mg24put(a,line,sep,-1,0);}
    }
    if(ferror(f))a->failed=1;
    fclose(f);
    NSString *dbPath=[root stringByAppendingPathComponent:@"madomagi.db"];
    struct stat st;
    if(lstat(dbPath.fileSystemRepresentation,&st)||!S_ISREG(st.st_mode))return;
    sqlite3 *db=NULL;
    sqlite3_stmt *s=NULL;
    int count=0;
    NSString *uri=[[[NSURL fileURLWithPath:dbPath] absoluteString] stringByAppendingString:@"?mode=ro&immutable=1"];
    if(!sqlite3_open_v2(uri.UTF8String,&db,SQLITE_OPEN_READONLY|SQLITE_OPEN_URI,NULL)&&
       !sqlite3_prepare_v2(db,"SELECT path FROM download_asset WHERE typeof(path)='text' AND length(path)<=1024",-1,&s,NULL)){
        while(sqlite3_step(s)==SQLITE_ROW)@autoreleasepool{need24(a,@"registry",textAt(s,0));count++;}
    }
    sqlite3_finalize(s);sqlite3_close(db);
    magiaStage(@"resource",@"registry24",count>0,[NSString stringWithFormat:@"rows=%d",count]);
}
static BOOL write24(sqlite3 *db,NSString *out){
    NSString *part=[out stringByAppendingFormat:@".%@.part",NSUUID.UUID.UUIDString];
    int fd=open(part.fileSystemRepresentation,O_CREAT|O_EXCL|O_NOFOLLOW|O_WRONLY,0600);
    if(fd<0)return NO;
    gzFile gz=gzdopen(fd,"wb1");
    if(!gz){close(fd);unlink(part.fileSystemRepresentation);return NO;}
    const char *sql="SELECT 'required',sources,path,status,alternate,coalesce(same_name,'') FROM comparison "
        "UNION ALL SELECT 'actual',root,path,logical,bytes,links FROM inventory";
    sqlite3_stmt *rows=NULL;
    int rc=sqlite3_prepare_v2(db,sql,-1,&rows,NULL);
    if(rc==SQLITE_OK){
        while((rc=sqlite3_step(rows))==SQLITE_ROW){
            if(gzprintf(gz,"%s\t%s\t%s\t%s\t%s\t%s\n",
                sqlite3_column_text(rows,0),sqlite3_column_text(rows,1),sqlite3_column_text(rows,2),
                sqlite3_column_text(rows,3),sqlite3_column_text(rows,4),sqlite3_column_text(rows,5))<=0)break;
        }
    }
    sqlite3_finalize(rows);
    BOOL ok=gzclose(gz)==Z_OK&&rc==SQLITE_DONE&&!rename(part.fileSystemRepresentation,out.fileSystemRepresentation);
    if(!ok)unlink(part.fileSystemRepresentation);
    return ok;
}
static BOOL finish24(MG24 *a,NSString *tmp,NSString *out,NSString *docs,unsigned errors){
    BOOL ok=mg24finish(a);
    NSMutableDictionary *counts=[NSMutableDictionary dictionary];
    NSMutableArray *examples=[NSMutableArray array];
    sqlite3_stmt *s=NULL;
    if(ok){
        ok=!sqlite3_prepare_v2(a->db,"SELECT status,count(*) FROM comparison GROUP BY status",-1,&s,NULL);
        while(ok&&sqlite3_step(s)==SQLITE_ROW)counts[textAt(s,0)]=@(sqlite3_column_int64(s,1));
        sqlite3_finalize(s);s=NULL;
        if(!sqlite3_prepare_v2(a->db,"SELECT path,status,sources,alternate,same_name FROM comparison WHERE status!='exact' ORDER BY sources='registry',status='unresolved',path LIMIT 500",-1,&s,NULL)){
            while(sqlite3_step(s)==SQLITE_ROW)[examples addObject:@[textAt(s,0),textAt(s,1),textAt(s,2),textAt(s,3),textAt(s,4)]];
        }
        sqlite3_finalize(s);
    }
    ok=ok&&counts.count&&write24(a->db,out);
    mg24close(a);
    unlink(tmp.fileSystemRepresentation);
    NSDictionary *report=@{@"build":@MAGIA_BUILD_ID,@"complete":@(ok&&!errors),@"scan_errors":@(errors),
        @"file":out.lastPathComponent,@"counts":counts,@"columns":@[@"path",@"status",@"sources",@"variant",@"same_name"],@"examples":examples};
    NSData *json=[NSJSONSerialization dataWithJSONObject:report options:NSJSONWritingPrettyPrinted error:NULL];
    BOOL saved=[json writeToFile:[docs stringByAppendingPathComponent:@"magia_audit_v24.json"] atomically:YES];
    magiaStage(@"resource",@"audit24_done",saved&&ok&&!errors,[NSString stringWithFormat:@"errors=%u counts=%@",errors,counts]);
    return saved&&ok&&!errors;
}
