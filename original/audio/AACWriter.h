#import <AVFoundation/AVFoundation.h>
#import "PlainVoice.h"
#include <libavcodec/avcodec.h>
#include <libavutil/mem.h>

// The output URL is a temporary file. Closing AVAudioFile finalizes the M4A.
static BOOL writeVoice(NSData *input,VoiceInfo v,NSURL *url){
 const uint8_t *bytes=input.bytes;
 const AVCodec *codec=avcodec_find_decoder(AV_CODEC_ID_HCA);
 if(!codec)return NO;
 AVCodecContext *ctx=avcodec_alloc_context3(codec);
 AVPacket *pkt=av_packet_alloc();AVFrame *frame=av_frame_alloc();
 BOOL ok=NO;
 @autoreleasepool {
  do{
   if(!ctx||!pkt||!frame)break;
   ctx->sample_rate=v.rate;ctx->block_align=v.block;
   av_channel_layout_default(&ctx->ch_layout,v.channels);
   ctx->extradata=av_mallocz(v.head+AV_INPUT_BUFFER_PADDING_SIZE);
   if(!ctx->extradata)break;
   memcpy(ctx->extradata,bytes,v.head);ctx->extradata_size=v.head;
   if(avcodec_open2(ctx,codec,NULL)<0||av_new_packet(pkt,v.block)<0)break;
   NSDictionary *settings=@{AVFormatIDKey:@(kAudioFormatMPEG4AAC),AVSampleRateKey:@(v.rate),
      AVNumberOfChannelsKey:@(v.channels),AVEncoderBitRateKey:@128000};
   AVAudioFile *out=[[AVAudioFile alloc] initForWriting:url settings:settings
     commonFormat:AVAudioPCMFormatFloat32 interleaved:NO error:NULL];
   if(!out)break;
   AVAudioPCMBuffer *pcm=[[AVAudioPCMBuffer alloc] initWithPCMFormat:out.processingFormat frameCapacity:1024];
   if(!pcm.floatChannelData)break;
   unsigned written=0;
   for(unsigned i=0;i<v.count;i++){
    memcpy(pkt->data,bytes+v.head+i*v.block,v.block);
    if(avcodec_send_packet(ctx,pkt)<0||avcodec_receive_frame(ctx,frame)<0||
       frame->format!=AV_SAMPLE_FMT_FLTP||frame->nb_samples!=1024||
       frame->ch_layout.nb_channels!=v.channels)break;
    unsigned first=MAX(i*1024,v.lead),last=MIN((i+1)*1024,v.count*1024-v.tail);
    if(first<last){
     pcm.frameLength=last-first;
     for(unsigned ch=0;ch<v.channels;ch++)
      memcpy(pcm.floatChannelData[ch],(float*)frame->extended_data[ch]+(first-i*1024),(last-first)*sizeof(float));
     if(![out writeFromBuffer:pcm error:NULL])break;
     written+=pcm.frameLength;
    }
    av_frame_unref(frame);
   }
   ok=written==v.count*1024-v.lead-v.tail;
  }while(0);
 }
 av_frame_free(&frame);av_packet_free(&pkt);avcodec_free_context(&ctx);
 return ok;
}
