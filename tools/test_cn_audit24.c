#include "../original/cn-offline/MagiaAudit24.h"
#include <assert.h>
int main(void){
 MG24 a={0};assert(mg24begin(&a,":memory:"));
 const char *cases[]={"x","Y","z","f","g","h","i","image_native/live2d/101799/model.moc","image_native/bg/web/web_0002.jpg"};
 const char *want[]={"exact","case","empty","compressed","relocated","ambiguous","unresolved","variant","web_only"};
 const char *have[]={"magica/resource/x","resource/y","resource/z","resource/f.gz","resource/q/g","resource/q/h","resource/w/h","resource/image_native/live2d_v4/101799/model.moc3","resource/image_native/bg/web/web_0002.jpg"};
 for(int i=0;i<9;i++){
  char p[256];snprintf(p,sizeof p,"resource/%s",cases[i]);
  mg24put(&a,"web",p,-1,0);mg24put(&a,"db",p,-1,0);
  mg24put(&a,i==8?"web":"bundle",have[i],i==2?0:5,1);
 }
 mg24put(&a,"manifest","resource/movie/char/high/movie_1.usm.aaa",-1,0);
 mg24put(&a,"manifest","resource/movie/char/low/movie_1.usm.aaz",-1,0);
 mg24put(&a,"manifest","resource/movie/char/foo.zip",-1,0);
 mg24put(&a,"manifest","resource/image_native/bg/a.png.aab",-1,0);
 mg24put(&a,"manifest","resource/sound_native/foo.aac",-1,0);
 mg24put(&a,"support","resource/movie/char/movie_1.usm",42,1);
 mg24put(&a,"support","resource/image_native/bg/a.png",42,1);
 assert(mg24finish(&a));
 for(int i=0;i<9;i++){
  sqlite3_stmt *s=NULL;assert(!sqlite3_prepare_v2(a.db,"SELECT status FROM comparison WHERE path='resource/'||?",-1,&s,NULL));
  sqlite3_bind_text(s,1,cases[i],-1,SQLITE_STATIC);
  assert(sqlite3_step(s)==SQLITE_ROW&&!strcmp(want[i],(const char*)sqlite3_column_text(s,0)));
  sqlite3_finalize(s);
 }
 sqlite3_stmt *check=NULL;
 assert(!sqlite3_prepare_v2(a.db,"SELECT count(*),sum(status='exact'),sum(path LIKE '%.aac') FROM comparison",-1,&check,NULL));
 assert(sqlite3_step(check)==SQLITE_ROW&&sqlite3_column_int(check,0)==12&&sqlite3_column_int(check,1)==3&&sqlite3_column_int(check,2)==1);
 sqlite3_finalize(check);
 mg24close(&a);puts("V24 audit: all nine classifications passed");
}
