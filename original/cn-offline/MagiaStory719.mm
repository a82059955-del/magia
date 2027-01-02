// SPDX-License-Identifier: GPL-3.0-only
// CN92 missing-model provider and next-turn ADV voice handling.
// Keep the native node, layering, camera, effects, pause and lifetime rules.
#define GLES_SILENCE_DEPRECATION 1
#import <UIKit/UIKit.h>
#import <JavaScriptCore/JavaScriptCore.h>
#import <OpenGLES/EAGL.h>
#import <OpenGLES/ES2/gl.h>
#import <ImageIO/ImageIO.h>
#import <mach-o/dyld.h>
#include <sys/stat.h>
#include <unistd.h>
#include <algorithm>
#include <cmath>
#include <cstring>
#include <functional>
#include <memory>
#include <queue>
#include <string>
#include <unordered_map>
#include <vector>
#include "MagiaStorySource719.h"
#include "MagiaStoryFrame719.hpp"
#include "MagiaStoryVoices7117.hpp"
#include "MagiaMeshes719.hpp"

extern "C" int magiaResourceOpen(const char *);
extern "C" void magiaStage(NSString *,NSString *,BOOL,NSString *);

namespace mg719 {
static uintptr_t base;
template<class F> static F native(size_t offset) { return reinterpret_cast<F>(base+offset); }
template<class T> static T field(const void *object,size_t offset) {
    T v;
    std::memcpy(&v,static_cast<const uint8_t *>(object)+offset,sizeof v);
    return v;
}
static void trace(int key,NSString *reason,BOOL ok=NO) {
    magiaStage(@"story",@"story_model719",ok,
               [NSString stringWithFormat:@"model=%06d %@",key,reason]);
}

// MagiaInventory serves the installed packs. Both names can occur for a v4
// descriptor. Never substitute a different costume or pass moc3 to the v2 SDK.
static NSData *asset(int key,NSString *name,NSUInteger limit) {
    if(![name isKindOfClass:NSString.class]||!name.length||name.length>180||
       [name hasPrefix:@"/"]||[name containsString:@".."]||[name containsString:@"\\"])return nil;
    for(NSString *folder in @[@"live2d_v4",@"live2d"]){
        NSString *path=[NSString stringWithFormat:@"resource/image_native/%@/%06d/%@",folder,key,name];
        int fd=magiaResourceOpen(path.UTF8String);
        if(fd<0)continue;
        struct stat st={};
        NSMutableData *data=nil;
        if(!fstat(fd,&st)&&S_ISREG(st.st_mode)&&st.st_size>0&&(uint64_t)st.st_size<=limit){
            data=[NSMutableData dataWithLength:(NSUInteger)st.st_size];
            size_t done=0;
            while(done<data.length){
                ssize_t n=read(fd,(char *)data.mutableBytes+done,data.length-done);
                if(n<=0){data=nil;break;}
                done+=n;
            }
        }
        close(fd);
        if(data)return data;
    }
    return nil;
}

// Private GL state. Only the destination texture is shared with Cocos.
// No changes to the director's FBO, shaders, VAO, masks or blend cache.
struct Active {
    EAGLContext *prior=[EAGLContext currentContext];
    bool ok;
    Active(EAGLContext *gl):ok(false){
        if(prior)glFlush();
        ok=gl&&[EAGLContext setCurrentContext:gl];
    }
    ~Active(){
        if(ok){glFlush();[EAGLContext setCurrentContext:prior];}
    }
};

static GLuint loadTexture(NSData *file){
    if(!file)return 0;
    CGImageSourceRef src=CGImageSourceCreateWithData((__bridge CFDataRef)file,nullptr);
    if(!src)return 0;
    CGImageRef img=CGImageSourceCreateImageAtIndex(src,0,nullptr);
    CFRelease(src);
    if(!img)return 0;
    size_t w=CGImageGetWidth(img),h=CGImageGetHeight(img);
    GLuint tex=0;
    if(w&&h&&w<=4096&&h<=4096){
        CGColorSpaceRef space=CGColorSpaceCreateDeviceRGB();
        CGContextRef ctx=CGBitmapContextCreate(nullptr,w,h,8,w*4,space,
            (CGBitmapInfo)kCGImageAlphaPremultipliedLast|(CGBitmapInfo)kCGBitmapByteOrder32Big);
        CGColorSpaceRelease(space);
        if(ctx){
            CGContextDrawImage(ctx,CGRectMake(0,0,w,h),img);
            glGenTextures(1,&tex);
            glBindTexture(GL_TEXTURE_2D,tex);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
            glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA,(GLsizei)w,(GLsizei)h,0,GL_RGBA,GL_UNSIGNED_BYTE,
                         CGBitmapContextGetData(ctx));
            CGContextRelease(ctx);
            if(glGetError()!=GL_NO_ERROR){glDeleteTextures(1,&tex);tex=0;}
        }
    }
    CGImageRelease(img);
    return tex;
}

// Share one interpreter, GL context and mask buffers while a scene is live.
// The model reader block closes over an integer only, never over its JSContext.
struct Runtime {
    JSContext *js=nil;
    EAGLContext *gl=nil;
    std::unique_ptr<Meshes> meshes;
    ~Runtime(){
        if(meshes){
            Active use(gl);
            meshes.reset();
        }
    }
    bool prepare(EAGLContext *owner){
        gl=[[EAGLContext alloc] initWithAPI:owner.API sharegroup:owner.sharegroup];
        if(!gl)return false;
        js=[[JSContext alloc] init];
        [js evaluateScript:[NSString stringWithUTF8String:mgStorySampler]];
        if(js.exception)return false;
        [js evaluateScript:[NSString stringWithUTF8String:mgStoryCore]];
        if(js.exception)return false;
        JSValue *version=[js evaluateScript:@"Live2DCubismCore.Version.csmGetVersion()"];
        if(js.exception||[version toUInt32]!=0x05010000)return false;
        // Make one JS call per update. Keep all model arrays in the VM.
        [js evaluateScript:
            @"function start719(bytes,spec,read,w,h){"
             "const a=mgStoryModel719(Live2DCubismCore,bytes,spec,read,w,h);"
             "try{const pack=mgStoryMeshes719(a),c=a.model.canvasinfo;"
             "return {pages:1+Math.max.apply(null,a.model.drawables.textureIndices),"
             "aspect:c.CanvasWidth/c.CanvasHeight,release:a.release,"
             "frameHeight:c.CanvasHeight*a.frame.scale,frameTop:a.frame.top,"
             "tick:function(dt,cmd){a.step(dt,cmd);return pack()}}"
             "}catch(e){a.release();throw e}}"];
        return !js.exception;
    }
};
static std::weak_ptr<Runtime> shared;
struct Actor;
static std::unordered_map<void *,Actor *> actors;

struct Actor {
    int key;
    void *sprite=nullptr;
    GLuint target=0;
    int width=0,height=0;
    float aspect=0,elapsed=0,frameHeight=0,frameTop=0,stageAspect=0;
    unsigned serial=0;
    bool failed=false,visibleFrame=false;
    NSString *phase=@"descriptor";
    std::shared_ptr<Runtime> runtime;
    std::vector<GLuint> textures;
    JSValue *model=nil;
    NSMutableDictionary *cmd=[NSMutableDictionary dictionary];
    explicit Actor(int id):key(id){}
    ~Actor(){
        auto it=actors.find(sprite);
        if(it!=actors.end()&&it->second==this)actors.erase(it);
        if(model)[model invokeMethod:@"release" withArguments:@[]];
        model=nil;
        if(!textures.empty()){
            Active use(runtime->gl);
            if(use.ok)glDeleteTextures((GLsizei)textures.size(),textures.data());
        }
    }
    bool prepare(NSData *settings,EAGLContext *owner){
        NSDictionary *spec=[NSJSONSerialization JSONObjectWithData:settings options:0 error:nullptr];
        if(![spec isKindOfClass:NSDictionary.class])return false;
        NSDictionary *refs=spec[@"FileReferences"];
        if(![refs isKindOfClass:NSDictionary.class]||![refs[@"Moc"] isEqual:@"model.moc3"])return false;
        NSArray *pages=refs[@"Textures"];
        if(![pages isKindOfClass:NSArray.class]||!pages.count||pages.count>16)return false;
        phase=@"moc3";
        NSData *moc=asset(key,@"model.moc3",16<<20);
        if(!moc)return false;
        phase=@"core";
        runtime=shared.lock();
        if(!runtime||runtime->gl.sharegroup!=owner.sharegroup){
            runtime=std::make_shared<Runtime>();
            if(!runtime->prepare(owner))return false;
            shared=runtime;
        }
        JSContext *js=runtime->js;
        js.exception=nil;
        JSGlobalContextRef ctx=js.JSGlobalContextRef;
        JSObjectRef array=JSObjectMakeTypedArray(ctx,kJSTypedArrayTypeUint8Array,moc.length,nullptr);
        if(!array)return false;
        JSValue *bytes=[JSValue valueWithJSValueRef:array inContext:js];
        void *dst=JSObjectGetTypedArrayBytesPtr(ctx,array,nullptr);
        if(!dst)return false;
        std::memcpy(dst,moc.bytes,moc.length);
        int idKey=key;
        id reader=^NSString *(NSString *path){
            NSData *data=asset(idKey,path,4<<20);
            return data?[[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding]:nil;
        };
        phase=@"load";
        // CN92 Director::getWinSize (0x95347c) returns logical scene units.
        // The render target and a phone's full screen include different margins.
        void *director=native<void *(*)()>(0x9513d4)();
        if(!director)return false;
        float stageW=field<float>(director,0x198),stageH=field<float>(director,0x19c);
        if(!(stageW>0&&stageW<=4096&&stageH>0&&stageH<=4096)){
            stageW=1024;stageH=576;
        }
        stageAspect=stageW/stageH;
        JSValue *obj=[js[@"start719"] callWithArguments:@[bytes,spec,reader,@(stageW),@(stageH)]];
        if(js.exception||!obj.isObject)return false;
        model=obj;
        unsigned count=[model[@"pages"] toUInt32];
        aspect=(float)[model[@"aspect"] toDouble];
        frameHeight=(float)[model[@"frameHeight"] toDouble];
        frameTop=(float)[model[@"frameTop"] toDouble];
        if(!std::isfinite(frameHeight)||!std::isfinite(frameTop)||frameHeight<=0)return false;
        if(!count||count>pages.count||!(aspect>=.2f&&aspect<=3))return false;
        Active use(runtime->gl);
        if(!use.ok)return false;
        phase=@"textures";
        if(!runtime->meshes)runtime->meshes=std::make_unique<Meshes>();
        for(unsigned i=0;i<count;i++){
            @autoreleasepool {
                phase=[NSString stringWithFormat:@"texture=%u",i];
                GLuint tex=loadTexture(asset(key,pages[i],24<<20));
                if(!tex)return false;
                textures.push_back(tex);
            }
        }
        return true;
    }
    bool draw(float dt){
        EAGLContext *owner=[EAGLContext currentContext];
        if(!owner||owner.sharegroup!=runtime->gl.sharegroup)return false;
        JSContext *js=runtime->js;
        js.exception=nil;
        JSValue *packet=[model invokeMethod:@"tick" withArguments:@[@(dt),cmd]];
        if(js.exception||!packet.isObject)return false;
        JSGlobalContextRef ctx=js.JSGlobalContextRef;
        JSObjectRef array=JSValueToObject(ctx,packet.JSValueRef,nullptr);
        if(!array||JSValueGetTypedArrayType(ctx,array,nullptr)!=kJSTypedArrayTypeUint8Array)return false;
        size_t size=JSObjectGetTypedArrayByteLength(ctx,array,nullptr);
        if(!size||size>8*1024*1024)return false;
        {
            Active use(runtime->gl);
            if(!use.ok)return false;
            // No JSC calls until the renderer has consumed the typed array.
            auto p=static_cast<const uint8_t *>(JSObjectGetTypedArrayBytesPtr(ctx,array,nullptr));
            if(!p||!runtime->meshes->render(target,width,height,textures,p,size))return false;
        }
        // Make writes visible to the consuming context without invalidating
        // cocos2d's texture binding cache.
        GLint before=0;
        glGetIntegerv(GL_TEXTURE_BINDING_2D,&before);
        glBindTexture(GL_TEXTURE_2D,target);
        glBindTexture(GL_TEXTURE_2D,(GLuint)before);
        return true;
    }

    void update(float dt){
        if(failed||!native<bool(*)(void *)>(0x960a2c)(sprite))return;
        elapsed+=dt;
        if(elapsed<1.f/30-0.0001f)return;
        @try {
            if(!draw(elapsed)){
                failed=true;
                trace(key,@"frame");
            }else if(!visibleFrame){
                visibleFrame=true;
                trace(key,@"visible",YES);
            }
        } @catch(NSException *exception) {
            failed=true;
            trace(key,@"frameException");
        }
        elapsed=0;
    }

    void align(Point local,Point quest){
        auto anchor=storyAnchor(frameTop,frameHeight,float(width)/height,stageAspect,local,quest);
        if(std::isfinite(anchor.x)&&std::isfinite(anchor.y))
            native<void(*)(void *,const Point&)>(0x960a6c)(sprite,anchor);
    }

    // RenderTexture::create allocates a regular RGBA8888 texture at the
    // director's content scale. A fresh Sprite retains the texture without
    // the vertical flip or the parent of RenderTexture's internal sprite.
    bool makeSprite(){
        void *director=native<void *(*)()>(0x9513d4)();
        float scale=field<float>(director,0x1a0);
        if(!(scale>=0.5f&&scale<=4.f))return false;
        // Keep logical framing independent of the texture resolution.
        const float h=frameHeight;
        const float limit=std::min(2048.f,4096.f/aspect);
        int lines=std::lround(std::min(h,limit)/std::max(scale,1.f));
        int columns=std::lround(lines*aspect);
        void *rt=native<void *(*)(int,int)>(0x9ad0b4)(columns,lines);
        if(!rt)return false;
        auto holder=field<void *>(rt,0x338);
        if(!holder)return false;
        void *texture=native<void *(*)(void *)>(0x9b8b94)(holder);
        if(!texture)return false;
        width=native<int(*)(void *)>(0x9dec4c)(texture);
        height=native<int(*)(void *)>(0x9dec54)(texture);
        target=native<GLuint(*)(void *)>(0x9dec5c)(texture);
        if(!target||width<1||height<1||width>4096||height>2048)return false;
        native<void(*)(void *)>(0x9dffc8)(texture);
        sprite=native<void *(*)(void *)>(0x9b7d60)(texture);
        if(!sprite)return false;
        struct Blend{GLenum src,dst;};
        const Blend blend{GL_ONE,GL_ONE_MINUS_SRC_ALPHA};
        native<void(*)(void *,const Blend&)>(0x9d10f0)(sprite,blend);
        native<void(*)(void *,bool)>(0x9ba990)(sprite,true);
        // StoryCharaLive2DSprite places the node at half stage height.
        // Retain that pivot for native entrance, exit and camera actions.
        align({},{});
        native<void(*)(void *,float)>(0x9607a4)(sprite,h*scale/height);
        return draw(0);
    }
};

// Only the v4 actor gets the alternate animation methods. The class table,
// ordinary v2 actors, effects and the node destructor are unchanged.
// The node's scheduler owns the actor. Commands never retain its scene.
static Actor *find(void *self){
    auto it=actors.find(field<void *>(self,8));
    return it==actors.end()?nullptr:it->second;
}
// Preserve CN92's offset storage. Its LAppSprite cast stops before applying
// the center to a regular v4 Sprite, so update only that sprite's anchor.
template<size_t Method> static void setOffset(void *self,const Point &value){
    native<void(*)(void *,const Point&)>(Method)(self,value);
    if(auto a=find(self))a->align(field<Point>(self,88),field<Point>(self,96));
}
static void motion(void *self,int number){
    if(auto a=find(self)){
        [a->cmd removeObjectForKey:@"motionQueue"];
        a->cmd[@"motion"]=@(number);
        a->cmd[@"motionSerial"]=@(++a->serial);
    }
}
static void sequence(void *self,const std::queue<int>& numbers){
    if(auto a=find(self)){
        std::queue<int> copy=numbers;
        NSMutableArray *list=[NSMutableArray array];
        while(!copy.empty()){
            [list addObject:@(copy.front())];
            copy.pop();
        }
        a->cmd[@"motion"]=@0;
        a->cmd[@"motionQueue"]=list;
        a->cmd[@"motionSerial"]=@(++a->serial);
    }
}
static void face(void *self,const char *value){
    if(auto a=find(self))a->cmd[@"face"]=value?[NSString stringWithUTF8String:value]:@"";
}
static void tear(void *self,float value){if(auto a=find(self))a->cmd[@"tear"]=@(value);}
static void cheek(void *self,float value){if(auto a=find(self))a->cmd[@"cheek"]=@(value);}
static void mouth(void *self,bool value){if(auto a=find(self))a->cmd[@"mouth"]=@(int(value));}
static void gem(void *self,float value){if(auto a=find(self))a->cmd[@"soulGem"]=@(value);}
static void lip(void *self,bool value){if(auto a=find(self))a->cmd[@"lipSynch"]=@(int(value));}
static void eyes(void *self,bool value){if(auto a=find(self))a->cmd[@"eyeClose"]=@(int(value));}
// CN92 routes voice cues nested under chara through the actor, separately
// from top-level StorySoundUnit cues. The original actor calls LAppModel
// only after a successful LAppSprite cast. A v4 node is a regular Sprite.
// Replay those two native SoundManager calls without touching LAppModel.
static bool hasVoice(const std::string& cue){
    auto path="resource/sound_native/"+cue+"_hca.hca";
    int fd=magiaResourceOpen(path.c_str());
    if(fd<0)return false;
    struct stat st={};
    unsigned char h[4]={};
    bool valid=!fstat(fd,&st)&&S_ISREG(st.st_mode)&&st.st_size>24&&read(fd,h,4)==4&&
        (h[0]&127)=='H'&&(h[1]&127)=='C'&&(h[2]&127)=='A'&&!h[3];
    close(fd);
    return valid;
}
static void voice(void *self,const std::string& cue,bool play){
    auto actor=find(self);
    if(!actor)return;
    auto manager=field<void *>(native<const void *>(0x11f9570),0);
    if(manager)storyVoice(actor->key,cue,hasVoice,[=](const std::string& path){
        native<void(*)(void *,const char *)>(play?0x151bd0:0x151d50)(manager,path.c_str());
    });
}
static void playVoice(void *self,const std::string& cue){voice(self,cue,true);}
static void stopVoice(void *self,const std::string& cue){voice(self,cue,false);}

// The native parser's third argument is a caller-owned indirect shared_ptr.
// Reuse it while CN92 is building this turn, before prioritySort. Stops then
// follow the game's own command queue on manual advance and AUTO alike.
static void firstMember(void *parser,const void *member,void *turn,const void *previous){
    auto parse=native<void(*)(void *,const void *,void *)>(0x19be60);
    parse(parser,member,turn);
    storyAutoStops(previous,hasVoice,[=](const StoryStringRef *stop){
        parse(parser,stop,turn);
    });
}
static void param(void *self,const std::string& name,float value){
    if(auto a=find(self)){
        NSString *key=[NSString stringWithUTF8String:name.c_str()];
        if(!key.length)return;
        if(!a->cmd[@"params"])a->cmd[@"params"]=[NSMutableDictionary dictionary];
        a->cmd[@"params"][key]=@(value);
    }
}
static uintptr_t methods[36];
static void *create(void *owner,int key,NSData *data){
    EAGLContext *gl=[EAGLContext currentContext];
    if(!gl){trace(key,@"noGL");return nullptr;}
    auto actor=std::make_shared<Actor>(key);
    if(!actor->prepare(data,gl)){trace(key,actor->phase);return nullptr;}
    if(!actor->makeSprite()){trace(key,@"sprite");return nullptr;}
    void *node=actor->sprite;
    void *scheduler=native<void *(*)(void *)>(0x55e0)(node);
    if(!scheduler)return nullptr;
    actors[node]=actor.get();
    using Tick=std::function<void(float)>;
    Tick tick=[actor](float dt){@autoreleasepool{actor->update(dt);}};
    auto schedule=native<void(*)(void *,const Tick&,void *,float,bool,const std::string&)>(0x93f59c);
    schedule(scheduler,tick,node,0,true,"story719");
    auto table=methods+2;
    std::memcpy(owner,&table,sizeof table);
    trace(key,[NSString stringWithFormat:@"v4 pages=%zu size=%dx%d",actor->textures.size(),
               actor->width,actor->height],YES);
    return node;
}

static void *provide(const std::string& original,void *owner){
    @autoreleasepool {
        int key=field<int>(owner,0x10);
        if(key>0&&key<=999999&&field<uintptr_t>(owner,0)==base+0xf9a0b8){
            NSData *data=asset(key,@"model.model3.json",1<<20);
            if(data){
                @try {
                    if(void *node=create(owner,key,data))return node;
                } @catch(NSException *exception) {
                    trace(key,@"loadException");
                }
            }else trace(key,@"noDescriptor");
        }
        return native<void *(*)(const std::string&)>(0x9b7ea0)(original);
    }
}

__attribute__((constructor))
static void bindStory(){
    auto image=_dyld_get_image_header(0);
    constexpr unsigned char uuid[]={0x57,0xbf,0x2f,0x10,0x9d,0x72,0x3b,0xf1,
                                    0x84,0xc0,0xff,0x87,0x75,0xdf,0x45,0x1d};
    if(!image||std::memcmp((const char *)image+0xc50,uuid,sizeof uuid)||
       field<uint32_t>(image,0x224ad8)!=0x97f7760a||field<uintptr_t>(image,0x1203060))return;
    base=reinterpret_cast<uintptr_t>(image);
    if(field<uint32_t>(image,0x199358)==0x97f9a82a&&
       field<uint32_t>(image,0x19a774)==0x97f9a325&&!field<uintptr_t>(image,0x1203068)){
        auto callback=&firstMember;
        std::memcpy(native<void *>(0x1203068),&callback,sizeof callback);
    }
    std::memcpy(methods,native<const void *>(0xf9a0a8),sizeof methods);
    auto slots=methods+2;
    if(slots[5]!=base+0x2251c8||slots[6]!=base+0x225274||
       slots[14]!=base+0x22530c||slots[21]!=base+0x2258a4||slots[27]!=base+0x225ad0||
       slots[28]!=base+0x225b2c||slots[31]!=base+0x225900)return;
    slots[5]=(uintptr_t)setOffset<0x2251c8>;
    slots[6]=(uintptr_t)setOffset<0x225274>;
    slots[14]=(uintptr_t)motion;
    slots[15]=(uintptr_t)sequence;
    slots[16]=(uintptr_t)face;
    slots[17]=(uintptr_t)tear;
    slots[18]=(uintptr_t)cheek;
    slots[19]=(uintptr_t)mouth;
    slots[20]=(uintptr_t)gem;
    slots[21]=(uintptr_t)lip;
    slots[25]=(uintptr_t)eyes;
    slots[27]=(uintptr_t)playVoice;
    slots[28]=(uintptr_t)stopVoice;
    slots[31]=(uintptr_t)param;
    auto factory=&provide;
    std::memcpy(native<void *>(0x1203060),&factory,sizeof factory);
}
}
