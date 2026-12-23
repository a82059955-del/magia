#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <TargetConditionals.h>
#include <cri_adx2le.h>
static void *CRIAPI alloc_work(void *u, CriUint32 n){return malloc(n);}
static void CRIAPI free_work(void *u, void *p){free(p);}
int main(void){
 setbuf(stdout,NULL);
 criAtomEx_SetUserAllocator(alloc_work,free_work,NULL);
#if TARGET_OS_IPHONE
 CriAtomExConfig_IOS cfg={0};
 criAtomEx_SetDefaultConfig_IOS(&cfg);
 criAtomEx_Initialize_IOS(&cfg,NULL,0);
#else
 CriAtomExConfig_MACOSX cfg={0};
 criAtomEx_SetDefaultConfig_MACOSX(&cfg);
 criAtomEx_Initialize_MACOSX(&cfg,NULL,0);
#endif
 if(!criAtomEx_IsInitialized())return 10;
 puts("MAGIA_ATOM initialized");
 CriAtomHcaPlayerConfig hc={0};
 criAtomPlayer_SetDefaultConfigForHcaPlayer(&hc);
 CriAtomPlayerHn h=criAtomPlayer_CreateHcaPlayer(&hc,NULL,0);
 if(!h)return 11;
 criAtomPlayer_Destroy(h);
 puts("MAGIA_ATOM HCA player created and destroyed");
 if(!criAtomEx_RegisterAcfFile(NULL,"ADX2_samples.acf",NULL,0))return 12;
 CriAtomExStandardVoicePoolConfig vc={0};
 criAtomExVoicePool_SetDefaultConfigForStandardVoicePool(&vc);
 vc.num_voices=4;
 vc.player_config.streaming_flag=CRI_FALSE;
 CriAtomExVoicePoolHn pool=criAtomExVoicePool_AllocateStandardVoicePool(&vc,NULL,0);
 if(!pool)return 13;
 CriAtomExAcbHn bank=criAtomExAcb_LoadAcbFile(NULL,"Basic.acb",NULL,"Basic.awb",NULL,0);
 if(!bank)return 14;
 CriAtomExPlayerHn player=criAtomExPlayer_Create(NULL,NULL,0);
 if(!player)return 15;
 criAtomExPlayer_SetVolume(player,0.1f);
 criAtomExPlayer_SetCueId(player,bank,4);
 CriAtomExPlaybackId id=criAtomExPlayer_Start(player);
 long long best=-1;
 for(int i=0;i<300;i++){
  criAtomEx_ExecuteMain();
  long long ms=criAtomExPlayback_GetTime(id);
  if(ms>best)best=ms;
  CriAtomExPlayerStatus s=criAtomExPlayer_GetStatus(player);
  if(s==CRIATOMEXPLAYER_STATUS_ERROR||s==CRIATOMEXPLAYER_STATUS_PLAYEND)break;
  usleep(10000);
 }
 printf("MAGIA_ATOM sample cue 4 clock %lld ms\n",best);
 criAtomExPlayer_Stop(player);
 criAtomExPlayer_Destroy(player);
 criAtomExAcb_Release(bank);
 criAtomExVoicePool_Free(pool);
 criAtomEx_UnregisterAcf();
#if TARGET_OS_IPHONE
 criAtomEx_Finalize_IOS();
#else
 criAtomEx_Finalize_MACOSX();
#endif
 return best>0?0:16;
}
