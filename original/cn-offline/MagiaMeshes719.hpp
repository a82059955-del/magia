// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#if defined(__APPLE__)
#include <OpenGLES/ES2/gl.h>
#else
#include <GLES2/gl2.h>
#endif
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <vector>

namespace mg719 {
// One renderer per private ES2 context. Source and target textures belong to
// the host. Both use premultiplied RGBA with the top row at texture y=0.
class Meshes {
    struct Canvas {
        uint32_t count;
        float width, height, x, y, ppu;
    };
    struct Header {
        uint32_t id, texture, flags;
        float opacity;
        uint32_t masks, vertices, indices, reserved;
    };
    static_assert(sizeof(Canvas)==24 && sizeof(Header)==32, "Unexpected mesh ABI");
    struct Mesh {
        Header h;
        size_t mask, vertex, index;
        int channel;
    };
    std::vector<Mesh> rows;
    std::vector<uint32_t> order;
    GLuint program=0, stream=0, output=0, clipFbo=0, clipTexture=0;
    int clipWidth=0, clipHeight=0;
    GLint transform=-1, atlas=-1, clip=-1, mode=-1, channel=-1, alpha=-1;

    template<typename T> static T read(const uint8_t *p) {
        T v;
        std::memcpy(&v,p,sizeof(v));
        return v;
    }

    // mgStoryMeshes719 packs little-endian words and padded uint16 triangles.
    // Validate all offsets and references before touching the previous frame.
    bool parse(Canvas &c, GLuint target, const std::vector<GLuint> &textures,
               const uint8_t *bytes, size_t n) {
        if(!bytes || n<sizeof(c) || n>64*1024*1024) return false;
        c=read<Canvas>(bytes);
        if(!c.count || c.count>4096 || !(c.width>0 && c.height>0 && c.ppu>0) ||
           !std::isfinite(c.width) || !std::isfinite(c.height) || !std::isfinite(c.ppu) ||
           !std::isfinite(c.x) || !std::isfinite(c.y)) return false;
        rows.resize(c.count);
        order.assign(c.count,c.count);
        size_t at=sizeof(c);
        for(uint32_t i=0;i<c.count;i++) {
            Mesh &m=rows[i];
            if(n-at<sizeof(Header)) return false;
            const Header &h=m.h=read<Header>(bytes+at);
            at+=sizeof(h);
            if(h.id>=c.count || order[h.id]!=c.count || h.texture>=textures.size() ||
               !textures[h.texture] || textures[h.texture]==target || h.reserved ||
               h.flags>15 || (h.flags&3)==3 || !std::isfinite(h.opacity) ||
               h.masks>c.count || h.vertices>65536 || h.indices%3 || h.indices>n/2) return false;
            order[h.id]=i;
            m.mask=at;
            m.vertex=m.mask+4*h.masks;
            m.index=m.vertex+16*h.vertices;
            at=m.index+((h.indices+1)/2)*4;
            if(at>n) return false;
            for(uint32_t j=0;j<h.masks;j++)
                if(read<uint32_t>(bytes+m.mask+4*j)>=c.count) return false;
            for(size_t j=m.vertex;j<m.index;j+=4)
                if(!std::isfinite(read<float>(bytes+j))) return false;
            for(uint32_t j=0;j<h.indices;j++)
                if(read<uint16_t>(bytes+m.index+2*j)>=h.vertices) return false;
        }
        return at==n;
    }

    static GLuint shader(GLenum type, const char *source) {
        GLuint s=glCreateShader(type);
        if(!s) return 0;
        glShaderSource(s,1,&source,nullptr);
        glCompileShader(s);
        GLint ok=0;
        glGetShaderiv(s,GL_COMPILE_STATUS,&ok);
        if(ok) return s;
        glDeleteShader(s);
        return 0;
    }

    bool setup() {
        if(program) return stream && output;
        GLuint vs=shader(GL_VERTEX_SHADER,R"(
            attribute vec4 vertex;
            uniform vec4 transform;
            varying highp vec2 uv;
            varying highp vec2 screen;
            void main() {
                vec2 p=vertex.xy*transform.xy+transform.zw;
                gl_Position=vec4(p,0.0,1.0);
                screen=p*0.5+0.5;
                uv=vec2(vertex.z,1.0-vertex.w);
            })");
        GLuint fs=shader(GL_FRAGMENT_SHADER,R"(
            precision mediump float;
            varying highp vec2 uv;
            varying highp vec2 screen;
            uniform sampler2D atlas, clip;
            uniform vec4 channel;
            uniform float alpha;
            uniform int mode;
            void main() {
                vec4 color=texture2D(atlas,uv);
                if(mode<0) {
                    gl_FragColor=vec4(color.a);
                } else {
                    float a=alpha;
                    if(mode>0) {
                        float mask=dot(channel,texture2D(clip,screen));
                        a*=mode==2 ? 1.0-mask : mask;
                    }
                    gl_FragColor=color*a;
                }
            })");
        if(vs && fs) program=glCreateProgram();
        if(program) {
            glAttachShader(program,vs);
            glAttachShader(program,fs);
            glBindAttribLocation(program,0,"vertex");
            glLinkProgram(program);
        }
        glDeleteShader(vs);
        glDeleteShader(fs);
        if(!program) return false;
        GLint linked=0;
        glGetProgramiv(program,GL_LINK_STATUS,&linked);
        if(!linked) {
            glDeleteProgram(program);
            program=0;
            return false;
        }
        transform=glGetUniformLocation(program,"transform");
        atlas=glGetUniformLocation(program,"atlas");
        clip=glGetUniformLocation(program,"clip");
        mode=glGetUniformLocation(program,"mode");
        channel=glGetUniformLocation(program,"channel");
        alpha=glGetUniformLocation(program,"alpha");
        glGenBuffers(1,&stream);
        glGenFramebuffers(1,&output);
        return stream && output;
    }

    bool beginMasks(int w, int h) {
        if(!clipTexture) {
            glGenFramebuffers(1,&clipFbo);
            glGenTextures(1,&clipTexture);
        }
        if(!clipTexture || !clipFbo) return false;
        glBindFramebuffer(GL_FRAMEBUFFER,clipFbo);
        glActiveTexture(GL_TEXTURE1);
        glBindTexture(GL_TEXTURE_2D,clipTexture);
        if(w!=clipWidth || h!=clipHeight) {
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_NEAREST);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_NEAREST);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
            glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA,w,h,0,GL_RGBA,GL_UNSIGNED_BYTE,nullptr);
            glFramebufferTexture2D(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_TEXTURE_2D,clipTexture,0);
            if(glCheckFramebufferStatus(GL_FRAMEBUFFER)!=GL_FRAMEBUFFER_COMPLETE ||
               glGetError()!=GL_NO_ERROR) return false;
            clipWidth=w;
            clipHeight=h;
        }
        // Do not sample the active attachment. Both samplers use the atlas.
        glBindTexture(GL_TEXTURE_2D,0);
        glActiveTexture(GL_TEXTURE0);
        glUniform1i(clip,0);
        glUniform1i(mode,-1);
        glBlendFunc(GL_ONE,GL_ONE_MINUS_SRC_ALPHA);
        glClear(GL_COLOR_BUFFER_BIT);
        return true;
    }

    static void draw(const Mesh &m, const std::vector<GLuint> &textures) {
        if(m.h.flags&4) glDisable(GL_CULL_FACE);
        else glEnable(GL_CULL_FACE);
        glBindTexture(GL_TEXTURE_2D,textures[m.h.texture]);
        glVertexAttribPointer(0,4,GL_FLOAT,GL_FALSE,16,reinterpret_cast<const void *>(m.vertex));
        glDrawElements(GL_TRIANGLES,m.h.indices,GL_UNSIGNED_SHORT,reinterpret_cast<const void *>(m.index));
    }

public:
    Meshes()=default;
    Meshes(const Meshes &)=delete;
    Meshes &operator=(const Meshes &)=delete;
    ~Meshes() {
        if(program) glDeleteProgram(program);
        if(stream) glDeleteBuffers(1,&stream);
        if(output) glDeleteFramebuffers(1,&output);
        if(clipFbo) glDeleteFramebuffers(1,&clipFbo);
        if(clipTexture) glDeleteTextures(1,&clipTexture);
    }

    bool render(GLuint target, int width, int height, const std::vector<GLuint> &textures,
                const uint8_t *bytes, size_t n) {
        Canvas c;
        if(!target || width<=0 || height<=0 || !parse(c,target,textures,bytes,n)) return false;
        float scale=std::min(width/c.width,height/c.height);
        float sx=2*c.ppu*scale/width, sy=-2*c.ppu*scale/height;
        float tx=(2*c.x-c.width)*scale/width, ty=(2*c.y-c.height)*scale/height;
        if(!std::isfinite(sx) || !std::isfinite(sy) || !std::isfinite(tx) ||
           !std::isfinite(ty) || !setup()) return false;
        glBindFramebuffer(GL_FRAMEBUFFER,output);
        glFramebufferTexture2D(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_TEXTURE_2D,target,0);
        if(glCheckFramebufferStatus(GL_FRAMEBUFFER)!=GL_FRAMEBUFFER_COMPLETE) return false;
        glViewport(0,0,width,height);
        glDisable(GL_DEPTH_TEST);
        glDisable(GL_STENCIL_TEST);
        glDisable(GL_SCISSOR_TEST);
        glEnable(GL_BLEND);
        glBlendEquation(GL_FUNC_ADD);
        glFrontFace(GL_CW); // vertical flip for top-first output
        glCullFace(GL_BACK);
        glColorMask(GL_TRUE,GL_TRUE,GL_TRUE,GL_TRUE);
        glClearColor(0,0,0,0);
        glClear(GL_COLOR_BUFFER_BIT);
        glUseProgram(program);
        glUniform4f(transform,sx,sy,tx,ty);
        glUniform1i(atlas,0);
        glUniform1i(clip,0);
        glActiveTexture(GL_TEXTURE0);
        glBindBuffer(GL_ARRAY_BUFFER,stream);
        glBufferData(GL_ARRAY_BUFFER,static_cast<GLsizeiptr>(n),bytes,GL_STREAM_DRAW);
        if(glGetError()!=GL_NO_ERROR) {
            glUseProgram(0);
            return false;
        }
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER,stream);
        glEnableVertexAttribArray(0);

        // One full-resolution mask per RGBA channel. Reuse a group within
        // the batch and only split at the fifth distinct group, in order.
        for(size_t first=0;first<rows.size();) {
            const Mesh *groups[4]={};
            int count=0;
            size_t end=first;
            for(;end<rows.size();end++) {
                Mesh &m=rows[end];
                m.channel=-1;
                if(!m.h.indices || m.h.opacity<=0 || !m.h.masks) continue;
                int ch=0;
                while(ch<count && (groups[ch]->h.masks!=m.h.masks ||
                      std::memcmp(bytes+groups[ch]->mask,bytes+m.mask,4*m.h.masks))) ++ch;
                if(ch==4) break;
                if(ch==count) groups[count++]=&m;
                m.channel=ch;
            }
            if(count) {
                if(!beginMasks(width,height)) {
                    glUseProgram(0);
                    return false;
                }
                for(int ch=0;ch<count;ch++) {
                    glColorMask(ch==0,ch==1,ch==2,ch==3);
                    const Mesh &group=*groups[ch];
                    // Hidden source meshes still define eye masks. Use their
                    // texture coverage independently of display opacity.
                    for(uint32_t j=0;j<group.h.masks;j++) {
                        auto id=read<uint32_t>(bytes+group.mask+4*j);
                        const Mesh &source=rows[order[id]];
                        if(source.h.indices) draw(source,textures);
                    }
                }
                glColorMask(GL_TRUE,GL_TRUE,GL_TRUE,GL_TRUE);
                glBindFramebuffer(GL_FRAMEBUFFER,output);
                glActiveTexture(GL_TEXTURE1);
                glBindTexture(GL_TEXTURE_2D,clipTexture);
                glActiveTexture(GL_TEXTURE0);
                glUniform1i(clip,1);
            }
            for(;first<end;first++) {
                const Mesh &m=rows[first];
                if(m.h.opacity<=0 || !m.h.indices) continue;
                int ch=m.channel;
                glUniform1i(mode,ch<0 ? 0 : (m.h.flags&8 ? 2 : 1));
                if(ch>=0) glUniform4f(channel,ch==0,ch==1,ch==2,ch==3);
                glUniform1f(alpha,std::min(m.h.opacity,1.f));
                if(m.h.flags&1) glBlendFuncSeparate(GL_ONE,GL_ONE,GL_ZERO,GL_ONE);
                else if(m.h.flags&2) glBlendFuncSeparate(GL_DST_COLOR,GL_ONE_MINUS_SRC_ALPHA,GL_ZERO,GL_ONE);
                else glBlendFunc(GL_ONE,GL_ONE_MINUS_SRC_ALPHA);
                draw(m,textures);
            }
        }
        glUseProgram(0);
        return glGetError()==GL_NO_ERROR;
    }
};
} // namespace mg719
