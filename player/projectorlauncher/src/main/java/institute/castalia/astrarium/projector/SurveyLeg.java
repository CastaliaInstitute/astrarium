package institute.castalia.astrarium.projector;

/** Great-circle path evaluated by the renderer and the instrument display
 * from one monotonic clock. Angles are radians and distances are metres. */
final class SurveyLeg {
    static final double EARTH=6371000;
    record Patch(String key,double lat,double lon,double span) {}
    record Fix(String key,double u,double fraction,double lat,double lon,double x,double z,
               double altitude,double heading,double blend,double yaw,double bank,float zoom,int lens) {}
    private final Patch from,to;
    private final double lat,lon,initial,finish,heading,bank,yaw,bearing,angle,climb;
    private double progress,rate;
    private long epoch;
    private float zoom=1;
    private int lens;
    SurveyLeg(Patch from,Patch to,double lat,double lon,double initial,double finishLat,double finish,
              double heading,double bank,double yaw,long now){
        this.from=from;this.to=to;this.lat=lat;this.lon=lon;this.initial=initial;this.finish=finish;
        this.heading=heading;this.bank=bank;this.yaw=yaw;epoch=now;
        double east=Math.cos(finishLat)*Math.sin(to.lon-lon);
        double north=Math.cos(lat)*Math.sin(finishLat)-Math.sin(lat)*Math.cos(finishLat)*Math.cos(to.lon-lon);
        double dot=Math.sin(lat)*Math.sin(finishLat)+Math.cos(lat)*Math.cos(finishLat)*Math.cos(to.lon-lon);
        angle=Math.atan2(Math.hypot(east,north),dot);
        bearing=Math.atan2(east,north);
        climb=Math.min(1500000,EARTH*angle*.25);
    }
    private double arrival=-Math.PI/2, cruiseYaw=-1.31;
    SurveyLeg follow(double heading){
        arrival=heading;
        cruiseYaw=0;
        return this;
    }
    private int[] melody,onsets;
    private double centre;
    SurveyLeg coaster(String phrase){
        if(phrase==null || phrase.length()>512)return this;
        String[] notes=phrase.split(",");
        if(notes.length!=16 && notes.length!=64)return this;
        int[] ticks=new int[notes.length];
        int low=127,high=0;
        int[] line=new int[notes.length];
        try {
            for(int i=0;i<line.length;i++){
                // Destination themes encode each onset in sixteenths of a bar.
                int split=notes[i].indexOf(':');
                if(notes.length==64 && split<1)return this;
                ticks[i]=split<0?i*8:Integer.parseInt(notes[i].substring(0,split));
                if(ticks[i]>=128 || (i==0?ticks[i]!=0:ticks[i]<=ticks[i-1]))return this;
                line[i]=Integer.parseInt(notes[i].substring(split+1));
                if(line[i]<36 || line[i]>96)return this;
                low=Math.min(low,line[i]);high=Math.max(high,line[i]);
            }
            centre=(low+high)*.5;
            onsets=ticks;
            melody=line;
        }catch(NumberFormatException ignored){}
        return this;
    }
    private double at(long now){
        return Math.min(1,progress+Math.max(0,now-epoch)*1e-9*rate);
    }
    synchronized void controls(long now,double nextRate,float zoom,int lens){
        // A rate change affects only future time. Holding never accumulates debt.
        if(rate!=nextRate){
            progress=at(now);epoch=now;rate=nextRate;
        }
        this.zoom=zoom;this.lens=lens;
    }
    synchronized void pause(long now){controls(now,0,zoom,lens);}
    private static double smooth(double v){
        v=Math.min(1,Math.max(0,v));return v*v*(3-2*v);
    }
    private static double wrap(double a){return Math.atan2(Math.sin(a),Math.cos(a));}
    synchronized Fix sample(long now){
        double u=at(now),p=smooth(u),rise=smooth(u/.23),fall=smooth((1-u)/.23);
        double arc=angle*p,c=Math.cos(arc),s=Math.sin(arc);
        double north=Math.cos(bearing),east=Math.sin(bearing);
        double sc=Math.sin(lat),cc=Math.cos(lat);
        double up=c*cc-s*north*sc,side=s*east,y=c*sc+s*north*cc;
        double latitude=Math.atan2(y,Math.hypot(up,side)),longitude=wrap(lon+Math.atan2(side,up));
        // Project the path tangent onto the local east/north axes.
        double course=Math.atan2(east*cc,c*north*cc-s*sc);
        double launch=heading+wrap(course-heading)*rise;
        double direction=launch+wrap(arrival-launch)*(1-fall);
        double altitude=initial+(finish-initial)*p+climb*Math.sin(Math.PI*p);
        double roll=0;
        if(melody!=null){
            // The same normalized clock drives the staff, music and renderer.
            // Taper the hills into the existing departure and landing tangents.
            double tick=u*128;
            int i=0;
            while(i+1<onsets.length && onsets[i+1]<=tick)i++;
            double pitch=melody[i];
            if(i+1<onsets.length){
                double phase=(tick-onsets[i])/(onsets[i+1]-onsets[i]);
                pitch+=(melody[i+1]-pitch)*smooth(phase);
            }
            double envelope=rise*fall;
            altitude+=climb*Math.sin(Math.PI*p)*envelope*Math.max(-.34,Math.min(.34,(pitch-centre)*.035));
            roll=envelope*.22*Math.sin(2*Math.PI*u*2);
        }
        Patch patch=u<.5?from:to;
        double x=wrap(longitude-patch.lon)*EARTH*Math.cos(patch.lat);
        double z=(patch.lat-latitude)*EARTH;
        double blend=Math.max(rise*fall,smooth(Math.min(p,1-p)*angle*EARTH/(.34*patch.span)));
        return new Fix(patch.key,u,p,latitude,longitude,x,z,altitude,direction,blend,
            yaw*(1-rise)+cruiseYaw*rise*fall,bank*(1-rise)+roll,zoom,lens);
    }
}
