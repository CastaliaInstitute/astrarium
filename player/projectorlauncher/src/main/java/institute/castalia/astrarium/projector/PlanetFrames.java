package institute.castalia.astrarium.projector;

// A bounded segment of the shared JS flight, sampled at real-time 30 Hz.
// Only the GL thread writes the scratch frame. Publication replaces the
// entire sequence so an input event never queues behind an old animation.
final class PlanetFrames {
    static final int WIDTH=56, COUNT=8;
    private final float[] data;
    private final long start;
    PlanetFrames(float[] data,long start){
        if(data.length!=WIDTH && data.length!=WIDTH*COUNT)throw new IllegalArgumentException();
        for(float value:data)if(!Float.isFinite(value))throw new IllegalArgumentException();
        for(int i=0;i<data.length;i+=WIDTH){
            if(data[i+53]<1 || data[i+53]>7 || data[i+53]!=data[53]
                || data[i+54]<0 || data[i+54]>2)throw new IllegalArgumentException();
        }
        this.data=data;
        this.start=start;
    }
    boolean sample(long now,float[] frame){
        double offset=Math.max(0,now-start)*30.0/1_000_000_000.0;
        int last=data.length/WIDTH-1;
        int n=Math.min((int)offset,last),base=n*WIDTH;
        System.arraycopy(data,base,frame,0,WIDTH);
        if(n==last)return false;
        // Never blend terrain bounds or IDs across a DEM change.
        if(data[base+54]==data[base+WIDTH+54]){
            float t=(float)(offset-n);
            for(int k=0;k<53;k++)frame[k]+=(data[base+WIDTH+k]-frame[k])*t;
        }
        return true;
    }
}
