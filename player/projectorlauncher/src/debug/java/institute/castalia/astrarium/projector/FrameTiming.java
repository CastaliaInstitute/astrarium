package institute.castalia.astrarium.projector;

import android.os.Debug;
import java.util.Arrays;
import java.util.Locale;
import static android.opengl.EGL14.*;

final class FrameTiming implements RealitySurface.FrameProbe {
    private final long[] submit=new long[2048], outside=new long[2048], sleep=new long[2048], cpu=new long[2048];
    private int n;
    private final long[] marks=new long[4];
    private final long[][] sections=new long[5][2048];
    public void mark(int index){marks[index]=System.nanoTime();}
    private long prev,entry,start,threadStart;
    private final int interval;
    private boolean changed;

    FrameTiming(int value){interval=value;}
    public void entered(long time){entry=time;}
    public boolean replay(){
        if(prev==0 && interval>=0)changed=eglSwapInterval(eglGetCurrentDisplay(),interval);
        threadStart=Debug.threadCpuTimeNanos();
        start=System.nanoTime();
        return false;
    }
    public synchronized void afterDraw(){
        long end=System.nanoTime();
        if(prev!=0 && n<submit.length){
            long last=start;
            for(int j=0;j<4;j++){
                sections[j][n]=marks[j]-last;
                last=marks[j];
            }
            sections[4][n]=end-last;
            submit[n]=end-start;
            cpu[n]=Debug.threadCpuTimeNanos()-threadStart;
            outside[n]=entry-prev;
            sleep[n]=start-entry;
            n++;
        }
        prev=end;
    }
    private String stats(long[] values){
        long[] v=Arrays.copyOf(values,n);
        Arrays.sort(v);
        long sum=0;
        for(long t:v)sum+=t;
        return String.format(Locale.US,"%.2f/%.2f/%.2f",sum/1e6/n,v[n/2]/1e6,v[n*95/100]/1e6);
    }
    synchronized String report(){
        if(n<2)throw new IllegalStateException("No moving frames");
        return "interval="+interval+" applied="+changed+" samples="+n+" ms(mean/median/p95) outside="+stats(outside)+
            " pacing="+stats(sleep)+" submit="+stats(submit)+" cpu="+stats(cpu)+
            " clear="+stats(sections[0])+" pose_ship="+stats(sections[1])+
            " site="+stats(sections[2])+" forest="+stats(sections[3])+" sky_end="+stats(sections[4]);
    }
}
