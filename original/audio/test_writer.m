#import "AACWriter.h"
int main(int argc,char **argv){
 @autoreleasepool {
  NSData *input=[NSData dataWithContentsOfFile:@"plain.hca"];
  VoiceInfo v;
  if(!input||!plainVoice(input.bytes,input.length,&v))return 1;
  NSURL *url=[NSURL fileURLWithPath:@"test.m4a"];
  if(!writeVoice(input,v,url))return 2;
  AVAudioFile *f=[[AVAudioFile alloc] initForReading:url error:NULL];
  if(!f||f.fileFormat.streamDescription->mFormatID!=kAudioFormatMPEG4AAC||
    f.fileFormat.channelCount!=v.channels||f.fileFormat.sampleRate!=v.rate)return 3;
  AVAudioPCMBuffer *pcm=[[AVAudioPCMBuffer alloc] initWithPCMFormat:f.processingFormat frameCapacity:1024];
  if(![f readIntoBuffer:pcm error:NULL]||!pcm.frameLength)return 4;
  NSLog(@"PASS native plain HCA -> M4A -> PCM: %u frames at %.0f Hz",pcm.frameLength,f.fileFormat.sampleRate);
 }
 return 0;
}
