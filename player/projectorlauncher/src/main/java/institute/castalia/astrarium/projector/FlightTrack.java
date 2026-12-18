package institute.castalia.astrarium.projector;

import java.io.*;
import java.nio.*;

// Immutable, time-indexed samples of the existing Reality View approach.
// The web route remains authoritative for seeks, holds and the interior handoff.
final class FlightTrack {
    private static final int STRIDE=15;
    private final float[] data;
    private final int end;
    FlightTrack(InputStream raw)throws IOException{
        DataInputStream input=new DataInputStream(raw);
        if(input.readInt()!=0x52563031 || Integer.reverseBytes(input.readInt())!=60)
            throw new IOException("Unknown flight table");
        int n=Integer.reverseBytes(input.readInt());
        if(n<2||n>50000)throw new IOException("Flight table size");
        end=(n-1)*STRIDE;
        data=new float[n*STRIDE];
        byte[] bytes=new byte[data.length*4];
        input.readFully(bytes);
        ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer().get(data);
        for(int i=0;i<data.length;i++){
            if(!Float.isFinite(data[i]))throw new IOException("Invalid camera sample");
            if(i>=STRIDE && i%STRIDE==0 &&
                (data[i]<=data[i-STRIDE] || data[i+1]>=data[i+1-STRIDE]))
                throw new IOException("Unordered flight table");
        }
        if(data[0]!=0||data[end+1]>=0)throw new IOException("Incomplete flight table");
    }
    float duration(){return data[end];}
    float startRemaining(){return data[1];}
    float endRemaining(){return data[end+1];}
    double timeAt(double remaining){
        if(remaining>=data[1])return 0;
        if(remaining<=endRemaining())return duration();
        int lo=0,hi=end/STRIDE;
        while(hi-lo>1){
            int mid=(lo+hi)>>>1;
            if(data[mid*STRIDE+1]>remaining)lo=mid;else hi=mid;
        }
        int k=lo*STRIDE;
        double t=(data[k+1]-remaining)/(data[k+1]-data[k+STRIDE+1]);
        return data[k]+t*(data[k+STRIDE]-data[k]);
    }
    void sample(double seconds,float[] out){
        double at=Math.min(duration(),Math.max(0,seconds));
        int lo=0,hi=end/STRIDE;
        while(hi-lo>1){
            int mid=(lo+hi)>>>1;
            if(data[mid*STRIDE]<=at)lo=mid;else hi=mid;
        }
        int k=lo*STRIDE;
        float t=(float)((at-data[k])/(data[k+STRIDE]-data[k]));
        for(int j=0;j<13;j++){
            int i=k+j+2;
            out[j]=data[i]+t*(data[i+STRIDE]-data[i]);
        }
    }
}
