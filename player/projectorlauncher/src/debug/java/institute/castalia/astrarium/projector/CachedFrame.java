package institute.castalia.astrarium.projector;

import static android.opengl.GLES30.*;

// Diagnostic only. Replay the current color buffer through the same window,
// compositor and hardware encoder. These copies do not count as scene frames.
final class CachedFrame implements RealitySurface.FrameProbe {
    private int source;
    volatile int copies,error;
    volatile boolean valid;
    public boolean replay(){
        if(!valid)return false;
        glBindFramebuffer(GL_READ_FRAMEBUFFER,source);
        glBlitFramebuffer(0,0,1920,1080,0,0,1920,1080,GL_COLOR_BUFFER_BIT,GL_NEAREST);
        glBindFramebuffer(GL_READ_FRAMEBUFFER,0);
        int e=glGetError();
        if(e!=0)error=e;
        copies++;
        return true;
    }
    public void afterDraw(){
        if(source!=0)return;
        int[] id=new int[1];
        glGenTextures(1,id,0);
        int texture=id[0];
        glActiveTexture(GL_TEXTURE6);
        glBindTexture(GL_TEXTURE_2D,texture);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_NEAREST);
        java.nio.ByteBuffer pixels=java.nio.ByteBuffer.allocateDirect(1920*1080*4);
        glReadPixels(0,0,1920,1080,GL_RGBA,GL_UNSIGNED_BYTE,pixels);
        glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA8,1920,1080,0,GL_RGBA,GL_UNSIGNED_BYTE,pixels);
        glGenFramebuffers(1,id,0);
        source=id[0];
        glBindFramebuffer(GL_FRAMEBUFFER,source);
        glFramebufferTexture2D(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_TEXTURE_2D,texture,0);
        int status=glCheckFramebufferStatus(GL_FRAMEBUFFER);
        glBindFramebuffer(GL_FRAMEBUFFER,0);
        error=glGetError();
        valid=error==0 && status==GL_FRAMEBUFFER_COMPLETE;
    }
}
