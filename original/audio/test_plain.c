#include "PlainVoice.h"
#include "VoiceZip.h"
#include <assert.h>
static VEntry ent;
static void collect(void *unused,const char *name,VEntry e){
 assert(!strcmp(name,"vo_test_01"));ent=e;
}
int main(int argc,char**argv){
 assert(argc==2);
 FILE *f=fopen(argv[1],"rb");
 assert(f&&vindex(f,collect,NULL)&&ent.length==5696);
 unsigned char b[5696];VoiceInfo v;
 assert(vread(f,ent,b));fclose(f);
 assert(plainVoice(b,sizeof b,&v));
 assert(v.channels==1&&v.rate==44100&&v.count==44&&v.block==128&&v.lead==128&&v.tail==128);
 for(unsigned i=0;i<sizeof b;i++)assert(!plainVoice(b,i,&v));
 b[45]=1;assert(!plainVoice(b,sizeof b,&v));b[45]=0;
 b[40]='?';assert(!plainVoice(b,sizeof b,&v));b[40]='c';
 b[12]=0;assert(!plainVoice(b,sizeof b,&v));
 puts("PASS ZIP CRC and plain header, truncated, unsupported and invalid input");
}
