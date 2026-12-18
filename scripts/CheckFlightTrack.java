package institute.castalia.astrarium.projector;

import java.io.*;
import java.nio.file.*;

public class CheckFlightTrack {
    public static void main(String[] args)throws Exception{
        FlightTrack track;
        try(InputStream source=Files.newInputStream(Path.of(args[0]))){
            track=new FlightTrack(source);
        }
        if(Math.abs(track.startRemaining()-178)>.001 || track.timeAt(178)!=0 ||
            track.timeAt(0)>=track.duration() || track.timeAt(track.endRemaining())!=track.duration())throw new AssertionError("Bad endpoints");
        float[] q=new float[13];
        double peak=0,prev=-1;
        for(String row:Files.readAllLines(Path.of(args[1]))){
            String[] values=row.split(",");
            double time=track.timeAt(Double.parseDouble(values[0]));
            if(time<=prev)throw new AssertionError("Clock moved backward");
            prev=time;
            track.sample(time,q);
            for(int i=0;i<13;i++){
                double error=Math.abs(q[i]-Double.parseDouble(values[i+1]));
                if(!Double.isFinite(error)||error>.012)throw new AssertionError("Mismatch at "+time+" field "+i+" error="+error);
                peak=Math.max(peak,error);
            }
        }
        if(prev<track.duration()-.1)throw new AssertionError("Missing end of route");
        System.out.println("Shared 3D camera track passed, duration="+track.duration()+"s, max component error="+peak);
    }
}
