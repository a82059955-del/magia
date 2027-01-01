// SPDX-License-Identifier: GPL-3.0-only
// c++ -std=c++17 test_cn_meshes719.cpp -lEGL -lGLESv2 -o /tmp/meshes719
// EGL_PLATFORM=surfaceless LIBGL_ALWAYS_SOFTWARE=1 /tmp/meshes719
#include "../original/cn-offline/MagiaMeshes719.hpp"
#include <EGL/egl.h>
#include <array>
#include <cassert>
#include <cstdio>
#include <cstdlib>
#include <initializer_list>
#include <limits>

using Bytes=std::vector<uint8_t>;
using Pixel=std::array<uint8_t,4>;

static GLuint texture(int w,int h,const void *p=nullptr) {
    GLuint tex=0;
    glGenTextures(1,&tex);
    glBindTexture(GL_TEXTURE_2D,tex);
    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE);
    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
    glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA,w,h,0,GL_RGBA,GL_UNSIGNED_BYTE,p);
    return tex;
}

static void expect(int x,int y,Pixel want) {
    Pixel got{};
    glReadPixels(x,y,1,1,GL_RGBA,GL_UNSIGNED_BYTE,got.data());
    assert(glGetError()==GL_NO_ERROR);
    for(size_t i=0;i<4;i++) {
        if(std::abs(int(got[i])-want[i])>1) {
            std::fprintf(stderr,"At %d,%d channel %zu expected %d got %d\n",x,y,i,want[i],got[i]);
            std::abort();
        }
    }
}

template<typename T> static void put(Bytes &b,T value) {
    const auto p=reinterpret_cast<const uint8_t*>(&value);
    b.insert(b.end(),p,p+sizeof(T));
}
static Bytes canvas(uint32_t count) {
    Bytes b;
    put(b,count);
    for(float v:{2.f,2.f,1.f,1.f,1.f}) put(b,v);
    return b;
}
static void quad(Bytes &b,uint32_t id,uint32_t tex,uint32_t flags=4,float opacity=1,
                 std::initializer_list<uint32_t> masks={},float left=-1,float right=1) {
    put(b,id); put(b,tex); put(b,flags); put(b,opacity);
    put(b,uint32_t(masks.size())); put(b,4u); put(b,6u); put(b,0u);
    for(auto m:masks) put(b,m);
    for(float f:{left,-1.f,0.f,0.f, right,-1.f,1.f,0.f,
                right,1.f,1.f,1.f, left,1.f,0.f,1.f}) put(b,f);
    for(int i:{0,1,2,2,3,0}) put(b,uint16_t(i));
}

static void check() {
    const Pixel red{255,0,0,255}, green{0,255,0,255}, blue{0,0,255,255}, clear{};
    const Pixel semi{128,0,0,128}, grey{96,96,96,255}, white{255,255,255,255};
    const Pixel atlas[]={red,green,blue,clear};
    std::vector<GLuint> src={texture(2,2,atlas),texture(1,1,&red),texture(1,1,&green),
        texture(1,1,&blue),texture(1,1,&semi),texture(1,1,&grey),texture(1,1,&white)};
    GLuint square=texture(32,32), wide=texture(64,32);
    {
        mg719::Meshes painter;
        auto paint=[&](const Bytes &b, bool wideFrame=false) {
            return painter.render(wideFrame ? wide : square,wideFrame ? 64 : 32,32,src,b.data(),b.size());
        };
        Bytes b=canvas(1);
        quad(b,0,0,0);
        assert(paint(b,true));
        expect(8,8,clear); expect(24,8,red); expect(40,8,green);
        expect(24,24,blue); expect(40,24,clear); expect(56,24,clear);

        // Render order differs from ids. Input and output are premultiplied.
        b=canvas(2);
        quad(b,1,2);
        quad(b,0,4,4,.5f);
        assert(paint(b));
        expect(4,5,{64,191,0,255});
        b=canvas(3);
        quad(b,0,5);
        quad(b,1,4,5,.5f);
        quad(b,2,4,6);
        assert(paint(b));
        expect(15,13,{160,48,48,255});

        // Different source ids may appear later, even hidden. A fifth group
        // starts another pass without clearing pixels painted by the first.
        b=canvas(10);
        for(uint32_t i=0;i<5;i++) quad(b,i,i%2+1,4,1,{9-i});
        for(uint32_t i=0;i<5;i++) quad(b,9-i,6,4,0,{},-1+i*.4f,-.6f+i*.4f);
        assert(paint(b));
        for(int i=0;i<5;i++) expect(i*6+3,9,i%2 ? green : red);

        // Multiple semi-transparent sources form a union, inverted masks
        // select its complement, and masks are cleared on resize and reuse.
        b=canvas(4);
        quad(b,0,4,4,0,{},-1,0);
        quad(b,1,4,4,0,{},-1,0);
        quad(b,2,3,4,1,{0,1});
        quad(b,3,2,12,1,{0,1},0,1);
        for(bool resize:{false,true,false}) {
            assert(paint(b,resize));
            expect(resize ? 24 : 8,12,{0,0,192,192});
            expect(resize ? 40 : 24,12,green);
        }

        for(size_t n=0;n<b.size();n++) assert(!painter.render(square,32,32,src,b.data(),n));
        Bytes bad=b;
        bad.back()=1;
        assert(!paint(bad)); // out-of-bounds vertex
        bad=b;
        bad.push_back(0);
        assert(!paint(bad));
        bad=canvas(1); quad(bad,0,1,4,1,{1}); assert(!paint(bad));
        bad=canvas(2); quad(bad,1,1); quad(bad,1,1); assert(!paint(bad));
        bad=canvas(1); quad(bad,0,99); assert(!paint(bad));
        bad=canvas(1); quad(bad,0,1,4,std::numeric_limits<float>::quiet_NaN()); assert(!paint(bad));
        assert(!painter.render(src[4],32,32,src,b.data(),b.size()));
        expect(24,12,green);
    }
    glDeleteTextures(GLsizei(src.size()),src.data());
    glDeleteTextures(1,&square);
    glDeleteTextures(1,&wide);
    assert(glGetError()==GL_NO_ERROR);
}

int main() {
    EGLDisplay display=eglGetDisplay(EGL_DEFAULT_DISPLAY);
    assert(display!=EGL_NO_DISPLAY && eglInitialize(display,nullptr,nullptr));
    const EGLint select[]={EGL_SURFACE_TYPE,EGL_PBUFFER_BIT,EGL_RENDERABLE_TYPE,EGL_OPENGL_ES2_BIT,EGL_NONE};
    const EGLint dimensions[]={EGL_WIDTH,1,EGL_HEIGHT,1,EGL_NONE};
    const EGLint attributes[]={EGL_CONTEXT_CLIENT_VERSION,2,EGL_NONE};
    EGLConfig config;
    EGLint count=0;
    assert(eglChooseConfig(display,select,&config,1,&count) && count==1);
    EGLSurface surface=eglCreatePbufferSurface(display,config,dimensions);
    EGLContext context=eglCreateContext(display,config,EGL_NO_CONTEXT,attributes);
    assert(surface!=EGL_NO_SURFACE && context!=EGL_NO_CONTEXT);
    assert(eglMakeCurrent(display,surface,surface,context));
    std::printf("Testing on %s, %s\n",glGetString(GL_RENDERER),glGetString(GL_VERSION));
    check();
    eglMakeCurrent(display,EGL_NO_SURFACE,EGL_NO_SURFACE,EGL_NO_CONTEXT);
    eglDestroyContext(display,context);
    eglDestroySurface(display,surface);
    eglTerminate(display);
    std::puts("V71.9 mesh tests passed");
}
