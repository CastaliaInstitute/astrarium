package institute.castalia.astrarium.projector;

import android.graphics.SurfaceTexture;
import android.graphics.ImageFormat;
import android.hardware.HardwareBuffer;
import android.media.ImageReader;
import android.media.Image;
import android.opengl.*;
import android.os.Handler;
import android.view.Surface;
import java.util.Arrays;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import static android.opengl.EGL14.*;
import static android.opengl.GLES20.*;

// Drain the composed virtual display without a codec or CPU image readback.
// All EGL calls and SurfaceTexture acquisition run on the collector thread.
final class DisplaySink {
    private final Handler handler;
    private final AtomicInteger delivered;
    private EGLDisplay display;
    private EGLContext context;
    private EGLSurface target;
    private SurfaceTexture input;
    private final long[] gaps=new long[4096];
    private int used;
    private long last;
    private boolean measuring;
    volatile String failure;
    DisplaySink(Handler handler,AtomicInteger frames){
        this.handler=handler;
        delivered=frames;
    }
    private <T> T call(java.util.concurrent.Callable<T> job){
        FutureTask<T> future=new FutureTask<>(job);
        handler.post(future);
        try{return future.get(10,TimeUnit.SECONDS);}
        catch(Exception e){throw new IllegalStateException(e);}
    }
    private ImageReader reader;
    // No CPU mapping, EGL texture import or recording. The private display
    // still composes the complete viewer at the requested resolution.
    Surface openBuffers(){
        return call(()->{
            reader=ImageReader.newInstance(1920,1080,ImageFormat.PRIVATE,4,
                    HardwareBuffer.USAGE_GPU_SAMPLED_IMAGE);
            reader.setOnImageAvailableListener(source->{
                try(Image frame=source.acquireNextImage()){
                    if(frame!=null)record(frame.getTimestamp());
                }catch(RuntimeException ex){failure=ex.toString();}
            },handler);
            return reader.getSurface();
        });
    }
    Surface open(){
        return call(()->{
            display=eglGetDisplay(EGL_DEFAULT_DISPLAY);
            int[] n=new int[1];
            if(!eglInitialize(display,n,0,n,0))throw new IllegalStateException("EGL init");
            EGLConfig[] cfg=new EGLConfig[1];
            int[] attrs={EGL_RENDERABLE_TYPE,EGL_OPENGL_ES2_BIT,EGL_SURFACE_TYPE,EGL_PBUFFER_BIT,EGL_NONE};
            if(!eglChooseConfig(display,attrs,0,cfg,0,1,n,0)||n[0]==0)throw new IllegalStateException("EGL config");
            context=eglCreateContext(display,cfg[0],EGL_NO_CONTEXT,new int[]{EGL_CONTEXT_CLIENT_VERSION,2,EGL_NONE},0);
            // This context only owns the external texture. Its input is full HD.
            target=eglCreatePbufferSurface(display,cfg[0],new int[]{EGL_WIDTH,1,EGL_HEIGHT,1,EGL_NONE},0);
            if(!eglMakeCurrent(display,target,target,context))throw new IllegalStateException("EGL bind "+eglGetError());
            glGenTextures(1,n,0);
            input=new SurfaceTexture(n[0]);
            input.setDefaultBufferSize(1920,1080);
            input.setOnFrameAvailableListener(this::consume,handler);
            return new Surface(input);
        });
    }
    private void consume(SurfaceTexture texture){
        try{
            texture.updateTexImage();
            record(texture.getTimestamp());
        }catch(RuntimeException ex){failure=ex.toString();}
    }
    private void record(long stamp){
            if(stamp<=last)return;
            if(measuring && last>0 && used<gaps.length)gaps[used++]=stamp-last;
            last=stamp;
            delivered.incrementAndGet();
    }
    void begin(){call(()->{used=0;last=0;measuring=true;return null;});}
    String end(){
        return call(()->{
            measuring=false;
            if(failure!=null || used<2)throw new IllegalStateException("Missing frame timestamps "+failure);
            Arrays.sort(gaps,0,used);
            int slow=0;
            for(int i=0;i<used;i++)if(gaps[i]>50000000L)slow++;
            return "intervals="+used+" median_ms="+gaps[used/2]/1e6+" p95_ms="+gaps[used*95/100]/1e6+
                " max_ms="+gaps[used-1]/1e6+" over_50ms="+slow;
        });
    }
    void close(){
        call(()->{
            if(reader!=null){reader.close();return null;}
            if(input==null)return null;
            input.setOnFrameAvailableListener(null);
            input.release();
            eglMakeCurrent(display,EGL_NO_SURFACE,EGL_NO_SURFACE,EGL_NO_CONTEXT);
            eglDestroySurface(display,target);
            eglDestroyContext(display,context);
            eglTerminate(display);
            eglReleaseThread();
            return null;
        });
    }
}
