package institute.castalia.astrarium.projector;
import android.app.Instrumentation;
import android.graphics.*;
import android.opengl.*;
import android.os.Bundle;
import java.io.*;
import java.nio.*;
import static android.opengl.EGL14.*;
import static android.opengl.GLES30.*;

public class SurfaceCheck extends Instrumentation {
    private boolean scan,temple,orbit;
    public void onCreate(Bundle args){orbit=args!=null && "true".equals(args.getString("orbit"));temple=args!=null && "true".equals(args.getString("temple"));scan=args!=null && "true".equals(args.getString("scan"));start();}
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
            if(orbit){
                checkOrbit();
                result.putString("report","Orbit colors and overlay toggles passed on "+glGetString(GL_RENDERER));
                finish(-1,result);
                return;
            }
            RealitySurface surface=new RealitySurface(getTargetContext(),true);
            BufferedReader lines=new BufferedReader(new InputStreamReader(getContext().getAssets().open("poses.txt")));
            FlightTrack track=null;
            if(temple)try(InputStream input=getContext().getAssets().open("scene/flight.bin")){
                track=new FlightTrack(input);
            }
            double[] stops={0,35,45,48,50,53,56,59,63,68,74,80,85,89.66,92.46,93};
            double arrival=temple?track.timeAt(0):0;
            int[] fb=new int[1], rb=new int[1];
            ByteBuffer pixels=ByteBuffer.allocateDirect(64*36*4);
            PrintWriter samples=null;
            if(scan){
                samples=new PrintWriter(getTargetContext().openFileOutput("brightness.csv",0));
                glGenFramebuffers(1,fb,0);
                glBindFramebuffer(GL_FRAMEBUFFER,fb[0]);
                glGenRenderbuffers(1,rb,0);
                glBindRenderbuffer(GL_RENDERBUFFER,rb[0]);
                glRenderbufferStorage(GL_RENDERBUFFER,GL_RGBA8,64,36);
                glFramebufferRenderbuffer(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_RENDERBUFFER,rb[0]);
                if(glCheckFramebufferStatus(GL_FRAMEBUFFER)!=GL_FRAMEBUFFER_COMPLETE)throw new IOException("Luma framebuffer");
                glBindFramebuffer(GL_FRAMEBUFFER,0);
            }
            int i=0;String line=null;long begin=0;
            while(temple?arrival+(i-16)/30.0<track.duration():(line=lines.readLine())!=null){
                if(i==16)begin=System.nanoTime();
                float[] data=new float[13];
                if(temple)track.sample(i<16?track.timeAt(-stops[i]):arrival+(i-16)/30.0,data);
                else{
                    String[] a=line.split(",");
                    for(int j=0;j<13;j++)data[j]=Float.parseFloat(a[j]);
                }
                surface.testPose(data);
                glFlush();
                if(glGetError()!=0)throw new IOException("GLES frame "+i);
                if(scan){
                    glBindFramebuffer(GL_DRAW_FRAMEBUFFER,fb[0]);
                    glBlitFramebuffer(0,0,1920,1080,0,0,64,36,GL_COLOR_BUFFER_BIT,GL_NEAREST);
                    glBindFramebuffer(GL_READ_FRAMEBUFFER,fb[0]);
                    glReadPixels(0,0,64,36,GL_RGBA,GL_UNSIGNED_BYTE,pixels);
                    glBindFramebuffer(GL_FRAMEBUFFER,0);
                    if(glGetError()!=0)throw new IOException("Luma readback "+i);
                    int sum=0;
                    for(int j=0;j<pixels.capacity();j+=4)
                        sum+=54*(pixels.get(j)&255)+183*(pixels.get(j+1)&255)+19*(pixels.get(j+2)&255);
                    samples.println(i+","+sum/(256f*64*36));
                }else if(i<16){
                    ByteBuffer buf=ByteBuffer.allocateDirect(1920*1080*4);
                    glReadPixels(0,0,1920,1080,GL_RGBA,GL_UNSIGNED_BYTE,buf);
                    Bitmap b=Bitmap.createBitmap(1920,1080,Bitmap.Config.ARGB_8888);
                    b.copyPixelsFromBuffer(buf);
                    android.graphics.Matrix m=new android.graphics.Matrix();m.setScale(.5f,-.5f);
                    Bitmap img=Bitmap.createBitmap(b,0,0,1920,1080,m,true);
                    try(OutputStream out=getTargetContext().openFileOutput((temple?"temple":"frame")+i+".jpg",0)){img.compress(Bitmap.CompressFormat.JPEG,91,out);}
                    img.recycle();b.recycle();
                }
                i++;
            }
            glFinish();
            if(scan){
                samples.close();
                result.putString("scan",i+" frames sampled");
            }else result.putString("report",(i-16)+" completed frames at "+(i-16)*1e9/(System.nanoTime()-begin)+" fps");
            finish(-1,result);
        }catch(Throwable e){result.putString("failure",android.util.Log.getStackTraceString(e));finish(0,result);}
    }

    private void checkOrbit() throws IOException {
        OrbitPass.Catalog catalog=new OrbitPass.Catalog();
        for(int i=0;i<8;i++){
            ByteBuffer bytes=ByteBuffer.allocateDirect(i>=6?24:i==3||i==5?16:12).order(ByteOrder.nativeOrder());
            if(i>=6)bytes.asFloatBuffer().put(new float[]{-.5f,0,1,.5f,0,1});
            bytes.position(bytes.capacity());
            catalog.buffers[i]=bytes;
        }
        OrbitPass pass=new OrbitPass(catalog);
        float[] matrices=new float[49];
        for(int i=0;i<48;i+=16){
            android.opengl.Matrix.setIdentityM(matrices,i);
            matrices[i+11]=-.25f;
        }
        matrices[48]=1;
        glViewport(0,0,128,128);
        ByteBuffer pixels=ByteBuffer.allocateDirect(4*4*4);
        for(int mask:new int[]{4,12,20,4}){
            pass.draw(new OrbitPass.Frame(matrices,0,0,mask),0);
            glReadPixels(62,62,4,4,GL_RGBA,GL_UNSIGNED_BYTE,pixels);
            int error=glGetError();
            if(error!=0)throw new IOException("Orbit GL error "+error);
            int green=mask==4?65:mask==12?245:118;
            int matches=0;
            for(int i=1;i<64;i+=4)if(Math.abs((pixels.get(i)&255)-green)<=1)matches++;
            if(matches<(mask==4?16:4))throw new IOException("Unexpected orbit color for mask "+mask);
        }
    }
}
