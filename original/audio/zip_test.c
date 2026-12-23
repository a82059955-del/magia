#include "VoiceZip.h"
#include <assert.h>
static VEntry hit;
static int hits;
static void receive(void *ctx,const char *s,VEntry e){
 hits++;if(!strcmp(s,"vo_char_1001_00_01"))hit=e;
}
int main(int argc,char**argv){
 FILE*f=fopen(argv[1],"rb");assert(f&&vindex(f,receive,NULL));
 assert(hits==atoi(argv[2]));
 unsigned char audio[256];assert(hit.length==9&&vread(f,hit,audio)&&!memcmp(audio,"unit-test",9));
 hit.crc^=1;assert(!vread(f,hit,audio));fclose(f);printf("archive read + CRC OK %d\n",hits);
}
