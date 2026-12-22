package institute.castalia.astrarium.projector;

import java.io.*;
import static java.lang.Math.*;

/** Standalone JVM check. Optional stdin rows are lat,lon,span,radius in degrees/metres. */
public class SurveyLegCheck {
    static void check(boolean ok){if(!ok)throw new AssertionError();}
    static double angle(double a){return atan2(sin(a),cos(a));}
    static SurveyLeg.Patch patch(String name,double lat,double lon,double span){
        return new SurveyLeg.Patch(name,toRadians(lat),toRadians(lon),span);
    }
    static void verify(SurveyLeg.Patch a,SurveyLeg.Patch b,double r){
        long second=1_000_000_000L;
        double finish=b.lat()-toRadians(r/111195.);
        SurveyLeg path=new SurveyLeg(a,b,a.lat(),a.lon(),32,finish,305,1,.2,.6,0);
        path.controls(0,.125,1,0);
        var first=path.sample(0);
        check(abs(first.x())<.001 && abs(first.z())<.001 && abs(first.heading()-1)<1e-8);
        // No UI callbacks between frames. Check every position against the
        // distance travelled along the arc using the haversine formula.
        double total=distance(a.lat(),a.lon(),finish,b.lon());
        double previous=-1;
        for(int frame=0;frame<=240;frame++){
            var q=path.sample(frame*second/30);
            double travelled=distance(a.lat(),a.lon(),q.lat(),q.lon());
            check(travelled>previous && abs(travelled-total*q.fraction())<.001);
            check(Double.isFinite(q.heading()+q.altitude()+q.blend()) && q.blend()>=0 && q.blend()<=1);
            if(frame==120)check(q.blend()==1);
            previous=travelled;
        }
        var end=path.sample(8*second);
        check(abs(end.x())<.01 && abs(end.z()-r)<.01 && abs(end.altitude()-305)<.001);
        check(abs(angle(end.heading()+PI/2))<1e-7 && end.blend()==0);
        check(path.sample(90*second).u()==1);
    }
    static double distance(double a,double b,double c,double d){
        return 2*SurveyLeg.EARTH*asin(min(1,sqrt(pow(sin((c-a)/2),2)+cos(a)*cos(c)*pow(sin((d-b)/2),2))));
    }
    public static void main(String[] args)throws Exception{
        var a=patch("a",5,179.7,1200);var b=patch("b",6,-179.6,1500);
        verify(a,b,65);
        var leg=new SurveyLeg(a,b,a.lat(),a.lon(),100,b.lat(),100,1,0,0,0);
        var plain=new SurveyLeg(a,b,a.lat(),a.lon(),100,b.lat(),100,1,0,0,0);
        plain.controls(0,.125,1,0);
        leg.coaster("60,64,67,72,67,64,60,67,62,65,69,74,69,65,62,60");
        leg.controls(0,.125,1,0);
        check(leg.sample(0).equals(plain.sample(0)));
        check(leg.sample(8_000_000_000L).equals(plain.sample(8_000_000_000L)));
        for(long t=0;t<8_000_000_000L;t+=25_000_000L){
            var fix=leg.sample(t);
            var ref=plain.sample(t);
            check(fix.lat()==ref.lat() && fix.lon()==ref.lon() && fix.altitude()>=100);
        }
        check(leg.sample(1_500_000_000L).altitude()>plain.sample(1_500_000_000L).altitude());
        check(leg.sample(3_000_000_000L).altitude()<plain.sample(3_000_000_000L).altitude());
        leg.pause(2_000_000_000L);
        check(leg.sample(9_000_000_000L).u()==.25);
        leg.controls(9_000_000_000L,.025,1,0);
        check(abs(leg.sample(10_000_000_000L).u()-.275)<1e-9);
        var alps=patch("chamonix",45.9353,6.9136,17000);
        var valley=patch("yosemite",37.739,-119.5628,17000);
        var phrase=new java.util.StringJoiner(",");
        for(int bar=0;bar<8;bar++){
            int[] ticks={0,3,6,8,10,12,14,15};
            int[] pitches={65,61,60,58,61,63,60,58};
            for(int i=0;i<ticks.length;i++)phrase.add((bar*16+ticks[i])+":"+pitches[i]);
        }
        var transfer=new SurveyLeg(alps,valley,alps.lat(),alps.lon(),3000,valley.lat(),2250,
            toRadians(235),0,0,0).follow(toRadians(255)).coaster(phrase.toString());
        transfer.controls(0,.1,1,0);
        var straight=new SurveyLeg(alps,valley,alps.lat(),alps.lon(),3000,valley.lat(),2250,
            toRadians(235),0,0,0);
        straight.controls(0,.1,1,0);
        check(transfer.sample(2_500_000_000L).altitude()>straight.sample(2_500_000_000L).altitude());
        check(transfer.sample(3_125_000_000L).altitude()<straight.sample(3_125_000_000L).altitude());
        transfer.controls(4_000_000_000L,.2,1,0);
        var target=transfer.sample(7_000_000_000L);
        check(target.u()==1 && abs(target.altitude()-2250)<.001 && abs(target.x())<.001 && abs(target.z())<.001);
        check(abs(angle(target.heading()-toRadians(255)))<1e-7 && target.yaw()==0);
        int count=0;
        var input=new BufferedReader(new InputStreamReader(System.in));
        String line;SurveyLeg.Patch last=null;
        while((line=input.readLine())!=null){
            String[] v=line.split(",");
            var p=patch("site"+count,Double.parseDouble(v[0]),Double.parseDouble(v[1]),Double.parseDouble(v[2]));
            if(last!=null){verify(last,p,Double.parseDouble(v[3]));count++;}
            last=p;
        }
        System.out.println("Passed musical hills, landing, date line, pause, speed change and "+count+" site legs");
    }
}
