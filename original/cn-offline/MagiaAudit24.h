#ifndef MG_AUDIT24
#define MG_AUDIT24
#include "MagiaPaths221.h"
#include <sqlite3.h>
#include <unistd.h>

// Diagnostic-only database. The live game database is never attached or changed.
typedef struct {sqlite3 *db;sqlite3_stmt *need,*have;int failed;} MG24;
static inline void mg24close(MG24 *a){
    sqlite3_finalize(a->need);sqlite3_finalize(a->have);sqlite3_close(a->db);*a=(MG24){0};
}
static inline int mg24begin(MG24 *a,const char *path){
    if(sqlite3_open_v2(path,&a->db,SQLITE_OPEN_READWRITE|SQLITE_OPEN_CREATE,NULL)||
       sqlite3_exec(a->db,"PRAGMA cache_size=-4096;PRAGMA temp_store=FILE;PRAGMA journal_mode=OFF;"
       "BEGIN;CREATE TABLE required(source TEXT,path TEXT,alternate TEXT,leaf TEXT,PRIMARY KEY(path,source)) WITHOUT ROWID;"
       "CREATE TABLE inventory(root TEXT,path TEXT,logical TEXT,leaf TEXT,bytes INTEGER,links INTEGER);",NULL,NULL,NULL)||
       sqlite3_prepare_v2(a->db,"INSERT OR IGNORE INTO required VALUES(?,?,?,?)",-1,&a->need,NULL)||
       sqlite3_prepare_v2(a->db,"INSERT INTO inventory VALUES(?,?,?,?,?,?)",-1,&a->have,NULL)){
        mg24close(a);return 0;
    }
    return 1;
}
static inline void mg24put(MG24 *a,const char *source,const char *path,long long bytes,int links){
    if(!a->db||a->failed||!path||strlen(path)>1024)return;
    const char *logical=!strncmp(path,"magica/",7)?path+7:path;
    // Download fragments and quality directories describe distribution only.
    char runtime[512];
    if(bytes<0&&(!strcmp(source,"manifest")||!strcmp(source,"registry"))){
        if(!mg221safe(logical))return;
        strcpy(runtime,logical);
        char *ext=strrchr(runtime,'.');
        if(ext&&strlen(ext)==4&&ext[1]=='a'&&ext[2]>='a'&&ext[2]<='z'&&ext[3]>='a'&&ext[3]<='z'){
            *ext=0;
            const char *base=strrchr(runtime,'.');
            if(!base||(!mg221suffix(runtime,".usm")&&!mg221suffix(runtime,".png")&&
              !mg221suffix(runtime,".jpg")&&!mg221suffix(runtime,".plist")&&!mg221suffix(runtime,".hca")&&
              !mg221suffix(runtime,".moc3")&&!mg221suffix(runtime,".json")&&!mg221suffix(runtime,".vfxt")&&
              !mg221suffix(runtime,".vfxb")))*ext='.';
        }
        if(!strncmp(runtime,"resource/movie/",15)){
            if(!mg221suffix(runtime,".usm"))return;
            char *q=strstr(runtime,"/high/");
            if(!q)q=strstr(runtime,"/low/");
            if(q){char *tail=strchr(q+1,'/');memmove(q,tail,strlen(tail)+1);}
        }
        logical=runtime;
    }
    const char *leaf=strrchr(logical,'/');leaf=leaf?leaf+1:logical;
    char alt[512]="";
    if(bytes<0){
        if(strncmp(logical,"resource/",9)||!mg221safe(logical))return;
        path=logical;
        if(mg221map(path,alt)<0&&mg221suffix(path,"/model.moc")&&strstr(path,"/live2d/"))
            snprintf(alt,sizeof alt,"resource/image_native/live2d_v4/%s3",strstr(path,"/live2d/")+8);
    }
    sqlite3_stmt *s=bytes<0?a->need:a->have;
    sqlite3_bind_text(s,1,source,-1,SQLITE_TRANSIENT);
    sqlite3_bind_text(s,2,path,-1,SQLITE_TRANSIENT);
    sqlite3_bind_text(s,3,bytes<0?alt:logical,-1,SQLITE_TRANSIENT);
    sqlite3_bind_text(s,4,leaf,-1,SQLITE_TRANSIENT);
    if(bytes>=0){sqlite3_bind_int64(s,5,bytes);sqlite3_bind_int(s,6,links);}
    if(sqlite3_step(s)!=SQLITE_DONE)a->failed=1;
    sqlite3_reset(s);
}
static inline int mg24finish(MG24 *a){
    return a->db&&!a->failed&&!sqlite3_exec(a->db,
    "CREATE INDEX exact ON inventory(logical,bytes);"
    "CREATE INDEX folded ON inventory(logical COLLATE NOCASE);"
    "CREATE INDEX basename ON inventory(leaf COLLATE NOCASE);"
    "CREATE TEMP TABLE leaves AS SELECT leaf COLLATE NOCASE AS leaf,MIN(path) candidate,COUNT(*) n FROM inventory WHERE bytes>0 GROUP BY leaf COLLATE NOCASE;"
    "CREATE INDEX lookup ON leaves(leaf COLLATE NOCASE);"
    "CREATE TABLE comparison AS SELECT r.path,group_concat(DISTINCT r.source) sources,"
    "CASE WHEN r.path LIKE 'resource/image_native/%' AND EXISTS(SELECT 1 FROM inventory WHERE logical=r.path AND root='web' AND bytes>0) "
    "AND NOT EXISTS(SELECT 1 FROM inventory WHERE logical=r.path AND root!='web' AND bytes>0) THEN 'web_only' "
    "WHEN EXISTS(SELECT 1 FROM inventory WHERE logical=r.path AND bytes>0) THEN 'exact' "
    "WHEN EXISTS(SELECT 1 FROM inventory WHERE logical=r.path) THEN 'empty' "
    "WHEN EXISTS(SELECT 1 FROM inventory WHERE logical=r.path COLLATE NOCASE AND bytes>0) THEN 'case' "
    "WHEN r.alternate!='' AND EXISTS(SELECT 1 FROM inventory WHERE logical=r.alternate AND bytes>0) THEN 'variant' "
    "WHEN EXISTS(SELECT 1 FROM inventory WHERE logical=r.path||'.gz' AND bytes>0) THEN 'compressed' "
    "WHEN l.n=1 THEN 'relocated' WHEN l.n>1 THEN 'ambiguous' ELSE 'unresolved' END status,"
    "r.alternate,CASE WHEN l.n=1 THEN l.candidate END same_name FROM required r "
    "LEFT JOIN leaves l ON r.leaf=l.leaf COLLATE NOCASE GROUP BY r.path;"
    "CREATE INDEX results ON comparison(status);COMMIT;",NULL,NULL,NULL);
}
#endif
