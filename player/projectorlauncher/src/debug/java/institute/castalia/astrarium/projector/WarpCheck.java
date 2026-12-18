package institute.castalia.astrarium.projector;
import android.app.Instrumentation;
import android.graphics.*;
import android.opengl.*;
import android.os.Bundle;
import java.io.*;
import java.nio.*;
import static android.opengl.EGL14.*;
import static android.opengl.GLES30.*;

public class WarpCheck extends Instrumentation {
    public void onCreate(Bundle args){start();}
    private static int shader(int type,String source){
        int id=glCreateShader(type);
        glShaderSource(id,source);glCompileShader(id);
        int[] ok=new int[1];glGetShaderiv(id,GL_COMPILE_STATUS,ok,0);
        if(ok[0]==0)throw new IllegalStateException(glGetShaderInfoLog(id));
        return id;
    }
    public void onStart(){
        Bundle result=new Bundle();
        try{
            EGLDisplay d=eglGetDisplay(EGL_DEFAULT_DISPLAY);
            int[] tmp=new int[2];
            eglInitialize(d,tmp,0,tmp,1);
            EGLConfig[] cfg=new EGLConfig[1];
            eglChooseConfig(d,new int[]{EGL_RENDERABLE_TYPE,64,EGL_SURFACE_TYPE,EGL_PBUFFER_BIT,EGL_RED_SIZE,8,EGL_GREEN_SIZE,8,EGL_BLUE_SIZE,8,EGL_DEPTH_SIZE,24,EGL_NONE},0,cfg,0,1,tmp,0);
            EGLContext c=eglCreateContext(d,cfg[0],EGL_NO_CONTEXT,new int[]{EGL_CONTEXT_CLIENT_VERSION,3,EGL_NONE},0);
            EGLSurface surf=eglCreatePbufferSurface(d,cfg[0],new int[]{EGL_WIDTH,1920,EGL_HEIGHT,1080,EGL_NONE},0);
            if(!eglMakeCurrent(d,surf,surf,c))throw new IOException("EGL "+eglGetError());
            int program=glCreateProgram();
            glAttachShader(program,shader(GL_VERTEX_SHADER,"""
                #version 300 es
                uniform vec3 corners[4];
                out vec2 uv;
                void main(){
                    uv=vec2(gl_VertexID&1,gl_VertexID>>1);
                    vec3 p=corners[gl_VertexID];
                    gl_Position=vec4((p.xy/vec2(960.,540.)-1.)*p.z,0.,p.z);
                }
                """));
            glAttachShader(program,shader(GL_FRAGMENT_SHADER,"""
                #version 300 es
                precision highp float;
                in vec2 uv;
                uniform sampler2D src;
                uniform float offset;
                out vec4 frag;
                void main(){frag=texture(src,uv+vec2(offset,0.));}
                """));
            glLinkProgram(program);
            glGetProgramiv(program,GL_LINK_STATUS,tmp,0);
            if(tmp[0]==0)throw new IOException(glGetProgramInfoLog(program));
            glUseProgram(program);
            int[] tex=new int[2];glGenTextures(2,tex,0);
            ByteBuffer data=ByteBuffer.allocateDirect(1920*1080*4);
            java.util.Random rng=new java.util.Random(41);
            while(data.hasRemaining())data.putInt(rng.nextInt()|255);
            data.flip();
            for(int i=1;i>=0;i--){
                glBindTexture(GL_TEXTURE_2D,tex[i]);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
                glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA8,1920,1080,0,GL_RGBA,GL_UNSIGNED_BYTE,i==0?data:null);
            }
            glGenFramebuffers(1,tmp,0);glBindFramebuffer(GL_FRAMEBUFFER,tmp[0]);
            glFramebufferTexture2D(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_TEXTURE_2D,tex[1],0);
            if(glCheckFramebufferStatus(GL_FRAMEBUFFER)!=GL_FRAMEBUFFER_COMPLETE)throw new IOException("FBO");
            glViewport(0,0,1920,1080);
            // Frame coordinates measured in captured output. The last component
            // supplies perspective interpolation for the projected quad.
            float[][] shapes={
              {0,0,1,1920,0,1,0,1080,1,1920,1080,1},
              {180,97,1,1740,97,1,180,983,1,1740,983,1},
              {180,177,1,1727,45,.782f,177,982,.987f,1743,1072,.769f}
            };
            int shape=glGetUniformLocation(program,"corners[0]"),shift=glGetUniformLocation(program,"offset");
            StringBuilder csv=new StringBuilder("round,full_ms,rectangle_ms,trapezoid_ms\n");
            for(int round=-2;round<12;round++){
                double[] times=new double[3];
                for(int j=0;j<3;j++){
                    int k=(j+round+3)%3;
                    glUniform3fv(shape,4,shapes[k],0);
                    glFinish();
                    long start=System.nanoTime();
                    for(int frame=0;frame<20;frame++){
                        glClear(GL_COLOR_BUFFER_BIT);
                        glUniform1f(shift,frame*.0017f);
                        glDrawArrays(GL_TRIANGLE_STRIP,0,4);
                        glFlush();
                    }
                    glFinish();
                    times[k]=(System.nanoTime()-start)/2e7;
                    ByteBuffer pixel=ByteBuffer.allocateDirect(4);
                    glReadPixels(960,540,1,1,GL_RGBA,GL_UNSIGNED_BYTE,pixel);
                    if(pixel.get(3)==0 || glGetError()!=GL_NO_ERROR)throw new IOException("Invalid pass");
                }
                if(round>=0)csv.append(round+","+times[0]+","+times[1]+","+times[2]+"\n");
            }
            try(PrintWriter out=new PrintWriter(getTargetContext().openFileOutput("warp_queued.csv",0))){out.print(csv);}
            result.putString("gpu",glGetString(GL_RENDERER));
            finish(-1,result);
        }catch(Throwable e){result.putString("failure",android.util.Log.getStackTraceString(e));finish(0,result);}
    }
}
