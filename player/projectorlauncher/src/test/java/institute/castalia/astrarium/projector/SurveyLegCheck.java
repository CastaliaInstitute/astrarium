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
        leg.controls(0,.125,1,0);
        leg.pause(2_000_000_000L);
        check(leg.sample(9_000_000_000L).u()==.25);
        leg.controls(9_000_000_000L,.025,1,0);
        check(abs(leg.sample(10_000_000_000L).u()-.275)<1e-9);
        int count=0;
        var input=new BufferedReader(new InputStreamReader(System.in));
        String line;SurveyLeg.Patch last=null;
        while((line=input.readLine())!=null){
            String[] v=line.split(",");
            var p=patch("site"+count,Double.parseDouble(v[0]),Double.parseDouble(v[1]),Double.parseDouble(v[2]));
            if(last!=null){verify(last,p,Double.parseDouble(v[3]));count++;}
            last=p;
        }
        System.out.println("Passed date line, pause, speed change and "+count+" site legs");
    }
}
