package institute.castalia.astrarium.projector;

import android.content.Context;
import android.view.*;
import android.widget.*;
import android.graphics.Color;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.opengl.GLSurfaceView;
import android.opengl.GLUtils;
import android.opengl.Matrix;
import android.util.Log;
import java.io.*;
import java.nio.*;
import java.util.*;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;
import static android.opengl.GLES30.*;

import android.webkit.JavascriptInterface;

// A GPU layer under the shared HTML controls. No route or navigation lives here.
final class RealitySurface extends GLSurfaceView {
    private final Layer layer=new Layer();
    private final LulaStage episode;
    private volatile Packet packet;
    void localOnly(boolean enabled){heritage.localOnly=enabled;}
    private final HeritageTour heritage=new HeritageTour(getContext().getAssets());
    private final java.util.concurrent.ExecutorService analysis=HeritageTour.background("AtlasAnalysis");
    @Override protected void onDetachedFromWindow(){heritage.close();super.onDetachedFromWindow();analysis.shutdown();}
    private volatile Flyover.Pose flight;
    private volatile SurveyLeg leg;
    private volatile String drawnRoute="";
    private volatile float flownAltitude,clearance;
    // The SurfaceView retains the last buffer while the WebView handles
    // a drawer. Stop submitting identical frames until we have a new pose.
    private long holdStart;
    private void resumeSurvey(){
        if(holdStart==0)return;
        long elapsed=System.nanoTime()-holdStart;
        holdStart=0;
        queueEvent(()->layer.excludeHold(elapsed));
        setRenderMode(RENDERMODE_CONTINUOUSLY);
    }
    private void endFlyover(){
        leg=null;
        holdStart=0;
        if(flight!=null){heritage.request("");flight=null;ready=false;drawnRoute="";}
    }
    private volatile FlightTrack track;
    private volatile String stats="";
    private volatile boolean ready;
    private volatile FlightHud.State instruments;
    private volatile boolean front;
    private volatile long interactUntil;
    private final FlightHud hud=new FlightHud();
    private boolean dynamicHudSupported(){return android.os.Build.VERSION.SDK_INT>=30;}
    boolean nativeVisible(){return front;}
    String renderStats(){return stats;}
    private volatile long movingFrames, renderedFrames;
    private volatile int curveSubmissions;
    long renderCount(){return renderedFrames;}
    private void refreshHeld(){
        Packet current=packet;
        if(current!=null && current.held)requestRender();
    }
    long motionCount(){return movingFrames;}
    private void revealControls(){
        if(instruments!=null){instruments=null;refreshHeld();}
        if(front)post(()->{
            if(front && instruments==null){setZOrderOnTop(false);front=false;Log.i("RealityGL","Web controls active");}
        });
    }
    void interact(){
        interactUntil=System.nanoTime()+3_000_000_000L;
        revealControls();
    }
    @Override public void onPause(){
        SurveyLeg path=leg;
        if(path!=null)path.pause(System.nanoTime());
        interact();super.onPause();
    }

    private static final class Packet {
        final long stamp=System.nanoTime();
        final float[] poses;
        final double offset;
        final boolean held;
        boolean subsurface;
        Packet(float[] data){ poses=data;offset=0;held=false; }
        Packet(double time,boolean hold){ poses=null;offset=time;held=hold; }
        double time(long now){return offset+(held?0:(now-stamp)*1e-9);}
    }
    private final OrbitPass.Catalog skyData=new OrbitPass.Catalog();
    private volatile OrbitPass.Frame orbitFrame;
    private volatile PlanetFrames planetPose;
    private volatile boolean planetFailed;
    private volatile int drawnPlanet;
    private volatile boolean orbitFailed;
    // Copy the composited GLES scene, never the WebView or other app windows.
    // One outstanding readback and one latest image bound preview memory.
    private final java.util.concurrent.atomic.AtomicBoolean copying=new java.util.concurrent.atomic.AtomicBoolean();
    private final java.util.concurrent.atomic.AtomicReference<String> preview=new java.util.concurrent.atomic.AtomicReference<>();
    private void copyOrbit(){
        if(orbitFrame==null || !isAttachedToWindow() || !getHolder().getSurface().isValid()){
            copying.set(false);
            return;
        }
        Bitmap image=Bitmap.createBitmap(320,180,Bitmap.Config.ARGB_8888);
        try{
            PixelCopy.request(this,image,result->{
                if(result==PixelCopy.SUCCESS && !analysis.isShutdown()){
                    try{
                        analysis.execute(()->{
                            try{
                                ByteArrayOutputStream out=new ByteArrayOutputStream();
                                if(image.compress(Bitmap.CompressFormat.JPEG,82,out) && orbitFrame!=null)
                                    preview.set(android.util.Base64.encodeToString(out.toByteArray(),android.util.Base64.NO_WRAP));
                            }finally{image.recycle();copying.set(false);}
                        });
                        return;
                    }catch(java.util.concurrent.RejectedExecutionException stopped){ /* detached */ }
                }
                image.recycle();
                copying.set(false);
            },new android.os.Handler(android.os.Looper.getMainLooper()));
        }catch(IllegalArgumentException unavailable){
            image.recycle();
            copying.set(false);
        }
    }
    final class Bridge {
        @JavascriptInterface public String orbitPreview(){
            if(orbitFrame==null || !"orbit".equals(drawnRoute))return "";
            if(copying.compareAndSet(false,true) && !post(RealitySurface.this::copyOrbit))copying.set(false);
            String image=preview.getAndSet(null);
            return image==null?"":image;
        }
        @JavascriptInterface public boolean planetReady(int body){
            return planetFailed || (ready && drawnPlanet==body && "planets".equals(drawnRoute));
        }
        @JavascriptInterface public String planetSequence(String encoded){
            if(encoded==null || encoded.length()>2400 || planetFailed)return "fallback";
            try{
                byte[] raw=android.util.Base64.decode(encoded,android.util.Base64.NO_WRAP);
                float[] frames=new float[PlanetFrames.WIDTH*PlanetFrames.COUNT];
                if(raw.length!=frames.length*4)return "fallback";
                ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer().get(frames);
                return submitPlanet(new PlanetFrames(frames,System.nanoTime()));
            }catch(IllegalArgumentException bad){return "fallback";}
        }
        @JavascriptInterface public String planetFrame(String csv){
            if(csv==null || csv.length()>2048)return "fallback";
            if(csv.isEmpty()){
                planetPose=null;drawnPlanet=0;ready=false;drawnRoute="";
                setRenderMode(RENDERMODE_WHEN_DIRTY);
                queueEvent(()->{if(layer.planetPass!=null){layer.planetPass.dispose();layer.planetPass=null;}});
                return "";
            }
            if(planetFailed)return "fallback";
            String[] fields=csv.split(",");
            if(fields.length!=56)return "fallback";
            float[] next=new float[56];
            try{
                for(int i=0;i<56;i++){
                    next[i]=Float.parseFloat(fields[i]);
                    if(!Float.isFinite(next[i]))return "fallback";
                }
            }catch(NumberFormatException bad){return "fallback";}
            try{return submitPlanet(new PlanetFrames(next,System.nanoTime()));}
            catch(IllegalArgumentException bad){return "fallback";}
        }
        private String submitPlanet(PlanetFrames next){
            if(planetPose==null){
                endFlyover();heritage.leaveEarth();orbitFrame=null;packet=null;ready=false;drawnRoute="";revealControls();
                setRenderMode(RENDERMODE_WHEN_DIRTY);
            }
            planetPose=next;
            requestRender();
            return ready && drawnRoute.equals("planets")?stats:"";
        }
        @JavascriptInterface public boolean orbitData(int slot,int offset,int size,String bytes){
            return skyData.append(slot,offset,size,bytes);
        }
        @JavascriptInterface public String earthOrbit(String csv,float seconds,int mask){
            if(orbitFailed || csv==null || csv.length()>2048 || !Float.isFinite(seconds) ||
               !skyData.complete())return "fallback";
            String[] values=csv.split(",");
            if(values.length!=49)return "fallback";
            float[] matrices=new float[49];
            try{
                for(int i=0;i<49;i++){
                    matrices[i]=Float.parseFloat(values[i]);
                    if(!Float.isFinite(matrices[i]))return "fallback";
                }
            }catch(NumberFormatException bad){return "fallback";}
            if(orbitFrame==null){
                preview.set(null);
                endFlyover();packet=null;ready=false;drawnRoute="";revealControls();
            }
            orbitFrame=new OrbitPass.Frame(matrices,seconds,System.nanoTime(),mask);
            if(getRenderMode()!=RENDERMODE_CONTINUOUSLY)setRenderMode(RENDERMODE_CONTINUOUSLY);
            return ready && drawnRoute.equals("orbit")?stats:"";
        }
        private double pendingDrift;
        @JavascriptInterface public void holdSurvey(){
            Flyover.Pose pose=flight;
            if(pose==null || holdStart!=0 || !heritage.has(pose.id()))return;
            holdStart=System.nanoTime();
            SurveyLeg path=leg;
            if(path!=null)path.pause(holdStart);
            setRenderMode(RENDERMODE_WHEN_DIRTY);
        }
        @JavascriptInterface public void stageNext(String current,String next){heritage.stageNext(current,next);}
        @JavascriptInterface public void approach(String key){heritage.approach(key);}
        @JavascriptInterface public boolean scienceCache(){return heritage.hasPlates();}
        @JavascriptInterface public void prepareSurvey(int index){
            if(flight==null)heritage.prepareStop(index);
        }
        @JavascriptInterface public String heritageDirectory(){return heritage.directory();}
        @JavascriptInterface public int heritageCount(){return heritage.size();}
        @JavascriptInterface public String heritageStop(int index){return heritage.row(index);}
        @JavascriptInterface public void corridor(String from,String to,double lat,double lon,double metres){
            if(heritage.has(from)&&heritage.has(to)&&Double.isFinite(lat+lon+metres)&&
                Math.abs(lat)<83&&Math.abs(lon)<=180&&metres>0)heritage.prepare(from,to,lat,lon,metres);
        }
        @JavascriptInterface public String cameraFootprint(){
            Flyover current=layer.flyover;
            return current==null?"":current.chartView();
        }
        @JavascriptInterface public String navigationChart(String key){return heritage.chart(key);}
        @JavascriptInterface public void beginLeg(String from,String to,double lat,double lon,
                double start,double finishLat,double finish,double heading,double bank,double yaw,String phrase){
            if(!heritage.has(from)||!heritage.has(to)||!Double.isFinite(lat+lon+start+finishLat+finish+heading+bank+yaw))return;
            heritage.request(to);
            leg=new SurveyLeg(heritage.patch(from),heritage.patch(to),lat,lon,start,finishLat,finish,heading,bank,yaw,System.nanoTime()).coaster(phrase);
        }
        @JavascriptInterface public boolean connectTerrain(String from,String to,double originLat,double originLon,
                double lat,double lon,double start,double destLat,double destLon,double finish,
                double heading,double bank,double yaw,double arrival,String phrase){
            if(!Flyover.supported(from)||!Flyover.supported(to)||flight==null||
               !Double.isFinite(originLat+originLon+lat+lon+start+destLat+destLon+finish+heading+bank+yaw+arrival))return false;
            SurveyLeg.Patch a=new SurveyLeg.Patch(from,originLat,originLon,17000);
            SurveyLeg.Patch b=new SurveyLeg.Patch(to,destLat,destLon,17000);
            leg=new SurveyLeg(a,b,lat,lon,start,destLat,finish,heading,bank,yaw,System.nanoTime())
                .follow(arrival).coaster(phrase);
            return true;
        }
        @JavascriptInterface public String legState(double rate,float zoom,int lens){
            SurveyLeg path=leg;
            if(path==null||!Double.isFinite(rate)||rate<0||!Float.isFinite(zoom))return "";
            long now=System.nanoTime();
            path.controls(now,rate,zoom,lens);
            resumeSurvey();
            SurveyLeg.Fix fix=path.sample(now);
            return fix.u()+"|"+fix.fraction()+"|"+fix.lat()+"|"+fix.lon()+"|"+fix.altitude()+"|"+fix.heading()+"|"+stats;
        }
        @JavascriptInterface public String terrain(String id,float x,float y,float z,float heading,float speed,
                float bank,float yaw,float pitch,float zoom,int lens){
            return submitTerrain(id,x,y,z,heading,speed,bank,yaw,pitch,zoom,lens,false,0);
        }
        @JavascriptInterface public String terrainOrbit(String id,float x,float y,float z,float heading,float speed,
                float bank,float yaw,float pitch,float zoom,int lens){
            // Older cached clients only send the nominal clockwise orbit.
            float rate=Math.min(.30f,speed/Math.max(1,heritage.orbitRadius(id)));
            return submitTerrain(id,x,y,z,heading,speed,bank,yaw,pitch,zoom,lens,true,rate);
        }
        @JavascriptInterface public String terrainCurve(String id,float x,float y,float z,float heading,float speed,
                float bank,float yaw,float pitch,float zoom,int lens,float turnRate){
            if(!Float.isFinite(turnRate))return "";
            curveSubmissions++;
            return submitTerrain(id,x,y,z,heading,speed,bank,yaw,pitch,zoom,lens,true,
                    Math.max(-.30f,Math.min(.30f,turnRate)));
        }
        private String submitTerrain(String id,float x,float y,float z,float heading,float speed,
                float bank,float yaw,float pitch,float zoom,int lens,boolean guided,float rate){
            if((!Flyover.supported(id)&&!heritage.has(id))||!Float.isFinite(x+y+z+heading+speed+bank+yaw+pitch+zoom))return "";
            heritage.request(id);
            if(flight==null){
                revealControls();packet=null;ready=false;
            }
            flight=new Flyover.Pose(id,x,y,z,heading,speed,bank,yaw,pitch,Math.max(.55f,Math.min(5f,zoom)),lens,System.nanoTime(),null,guided && heritage.has(id),rate);
            leg=null;resumeSurvey();
            if(getRenderMode()!=RENDERMODE_CONTINUOUSLY)setRenderMode(RENDERMODE_CONTINUOUSLY);
            return id.equals(drawnRoute)&&ready ? stats+"|"+flownAltitude+"|"+clearance : "";
        }
        @JavascriptInterface public boolean hud(String json){
            if(!dynamicHudSupported() || json==null || json.length()>8192 || json.isEmpty() ||
                    packet==null || System.nanoTime()<interactUntil){revealControls();return false;}
            try{
                FlightHud.State state=new FlightHud.State(json);
                if(!state.data.has("dock")||!state.data.has("stats")){revealControls();return false;}
                instruments=state;
                refreshHeld();
                return true;
            }catch(org.json.JSONException ex){revealControls();return false;}
        }
        @JavascriptInterface public String seek(double remaining,boolean held){
            FlightTrack current=track;
            if(current==null || !Double.isFinite(remaining) || remaining<current.endRemaining()-.00001 || remaining>current.startRemaining())return null;
            endFlyover();
            double offset=current.timeAt(remaining);
            Packet old=packet;
            // Keep the rendering clock continuous across delayed web callbacks.
            boolean reset=old==null || old.poses!=null || old.held!=held;
            double drift=reset?0:offset-old.time(System.nanoTime());
            // A delayed bridge callback can be followed by an on-time one.
            // Require two same-direction samples for small running drift.
            // Holds, route changes and large jumps apply on the first sample.
            boolean adjust=reset || (held ? Math.abs(drift)>.00001 :
                    Math.abs(drift)>.25 || (Math.abs(drift)>.10 && drift*pendingDrift>0));
            pendingDrift=!adjust && Math.abs(drift)>.10?drift:0;
            if(adjust){
                if(probe!=null && old!=null && old.poses==null && !held && !old.held)
                    Log.i("RealityGL","Clock correction seconds="+(offset-old.time(System.nanoTime())));
                packet=new Packet(offset,held);
                if(old==null||old.poses!=null)Log.i("RealityGL","Shared flight table active");
            }
            // While held, only a changed pose or HUD needs a new buffer.
            int mode=held?RENDERMODE_WHEN_DIRTY:RENDERMODE_CONTINUOUSLY;
            if(getRenderMode()!=mode)setRenderMode(mode);
            if(held && adjust)requestRender();
            return ready && drawnRoute.equals("site") ?stats:"";
        }
        @JavascriptInterface public int poseCount(){return 151;}
        @JavascriptInterface public String submit(String csv){return enqueue(csv,false);}
        @JavascriptInterface public String subsurface(String csv){return enqueue(csv,true);}
        private String enqueue(String csv,boolean below){
            orbitFrame=null;
            if(csv==null || csv.length()>32768)return "";
            endFlyover();
            if(csv.isEmpty()){ revealControls();setRenderMode(RENDERMODE_WHEN_DIRTY);packet=null;return ""; }
            String[] a=csv.split(",");
            if(a.length!=13*16 && a.length!=13*91 && a.length!=13*poseCount())return "";
            float[] data=new float[a.length];
            try{
                for(int i=0;i<a.length;i++){
                    data[i]=Float.parseFloat(a[i]);
                    if(!Float.isFinite(data[i]) || Math.abs(data[i])>50000)return "";
                }
            }catch(NumberFormatException e){return "";}
            Packet next=new Packet(data);next.subsurface=below;packet=next;
            if(getRenderMode()!=RENDERMODE_CONTINUOUSLY)setRenderMode(RENDERMODE_CONTINUOUSLY);
            return ready && drawnRoute.equals("site") ?stats:"";
        }
    }
    final Bridge bridge=new Bridge();
    RealitySurface(Context context,boolean test){
        super(context);
        this.episode=null;
        layer.onSurfaceCreated(null,null);
        layer.onSurfaceChanged(null,1920,1080);
    }
    void testPose(float[] pose){
        float[] a=new float[16*13];
        for(int i=0;i<16;i++)System.arraycopy(pose,0,a,i*13,13);
        packet=new Packet(a);layer.onDrawFrame(null);
    }
    RealitySurface(Context context){this(context,null);}
    RealitySurface(Context context,LulaStage episode){
        super(context);
        this.episode=episode;
        setEGLContextClientVersion(3);
        setEGLConfigChooser(8,8,8,0,24,0);
        getHolder().setFixedSize(1920,1080);
        setPreserveEGLContextOnPause(true);
        setRenderer(layer);
        setRenderMode(episode==null?RENDERMODE_WHEN_DIRTY:RENDERMODE_CONTINUOUSLY);
    }
    // Used only by the private-display instrumentation to isolate composition.
    interface FrameProbe {default void entered(long time){} default void mark(int index){} boolean replay();void afterDraw();}
    volatile FrameProbe probe;
    private static final long FRAME_NS=1_000_000_000L/30;
    private long due;
    private volatile boolean uncapped;
    private boolean terrainPass;
    void setUncapped(boolean enabled){
        uncapped=enabled;
        Log.i("RealityGL","Application frame cap "+(enabled?"off":"30 FPS"));
    }
    private static int leInt(DataInputStream in)throws IOException{return Integer.reverseBytes(in.readInt());}
    private DataInputStream open(String name)throws IOException{
        return new DataInputStream(new BufferedInputStream(getContext().getAssets().open("scene/"+name),65536));
    }
    private static ByteBuffer direct(int size){return ByteBuffer.allocateDirect(size).order(ByteOrder.nativeOrder());}
    private static class Part {
        int array, kind, count, offset, farCount, farOffset;
        boolean masonry;
        int chamberMask=-1;
        float x,y,z,r;
    }
    // A localOptimized launch can exercise the actual packaged GLES path
    // without requesting thousands of remote imagery tiles. No web bridge.
    void checkSurveys(int start,int count,int millis,Runnable done){
        queueEvent(()->{
            layer.sweep=new SurveyCheck(start,count,millis,done);
            layer.sweep.begin();
        });
        setRenderMode(RENDERMODE_CONTINUOUSLY);
    }
    private final class SurveyCheck {
        final int end;
        final long duration;
        final Runnable done;
        int index,error;
        long start,frames,motion;
        float minimum;
        SurveyCheck(int first,int count,int millis,Runnable done){
            index=first;
            end=first+Math.min(heritage.size()-first,Math.max(1,count));
            duration=Math.max(250,Math.min(1500,millis))*1_000_000L;
            this.done=done;
        }
        void begin(){
            String id=heritage.keyAt(index);
            float radius=heritage.orbitRadius(id);
            flight=new Flyover.Pose(id,0,heritage.entryAltitude(id),radius,
                    -(float)Math.PI/2,radius*.225f,0,0,0,1,0,System.nanoTime(),null,true,.225f);
            minimum=Float.POSITIVE_INFINITY;
            error=0;start=0;
            if(index+1<end)heritage.prepareStop(index+1);
        }
        void sample(long now,int w,int h){
            int status=glGetError();
            if(status!=GL_NO_ERROR)error=status;
            minimum=Math.min(minimum,clearance);
            if(start==0){
                start=System.nanoTime();frames=renderedFrames;motion=movingFrames;
                return;
            }
            if(now-start<duration)return;
            Log.i("SurveyCheck",index+","+flight.id()+","+start+","+now+","+
                (renderedFrames-frames)+","+(movingFrames-motion)+","+w+","+h+","+minimum+","+error);
            if(++index<end)begin();
            else{
                flight=null;
                setRenderMode(RENDERMODE_WHEN_DIRTY);
                Log.i("SurveyCheck","finished "+end);
                post(done);
            }
        }
    }
    private class Layer implements GLSurfaceView.Renderer {
        SurveyCheck sweep;
        ArrayList<Part> parts=new ArrayList<>();
        // Keep parts in asset order for chamber masks. Only the outdoor
        // vegetation pass uses the smaller draw ranges.
        final ArrayList<Part> vegetation=new ArrayList<>();
        final ArrayList<Part> chambers=new ArrayList<>();
        final ArrayList<Part> plaza=new ArrayList<>();
        Part osario;
        boolean matchedTrack;
        int indoor, indoorVP, indoorEye, indoorKind;
        int groundProgram,groundVP;
        int forestProgram, forestVP, forestEye, forestKind;
        final int[] transientDepth={GL_DEPTH};
        int program, boundTerrain, terrainType, shipVao, shipCount, shipIndexType;
        void drawTerrain(Part part,boolean distant){
            if(boundTerrain!=part.array){
                glBindVertexArray(part.array);
                boundTerrain=part.array;
            }
            glDrawElements(GL_TRIANGLES,distant?part.farCount:part.count,terrainType,
                distant?part.farOffset:part.offset);
        }
        int[] textures=new int[5];
        float[] proj=new float[16],view=new float[16],vp=new float[16],model=new float[16],planes=new float[24];
        int uVP,uModel,uKind,uEye;
        int width,height;
        long start, report, draws, changed;
        float oldX=Float.NaN,oldY,oldZ;

        final String vertex="""
            #version 300 es
            layout(location=0) in vec3 pos;
            layout(location=1) in vec3 norm;
            layout(location=2) in vec3 color;
            uniform mat4 vp,model;
            uniform highp int kind;
            uniform vec3 eye;
            out vec2 uv;
            #ifdef INDOOR
            out vec4 shadowPoint;
            out mediump vec3 lampOffset;
            flat out mediump float lampStrength;
            #else
            out vec3 worldP;
            #endif
            out lowp vec4 shade;
            void main(){
              vec3 p=(model*vec4(pos,1.)).xyz;
              #ifdef INDOOR
              // Project before interpolation. Retain per-fragment falloff
              // across the large wall faces and the sculpted surfaces.
              vec2 st=(p.xz+vec2(.49,-.38)*p.y+vec2(0.,132.))*(.5/800.)+.5;
              shadowPoint=vec4(st,.5-(p.y+.68)/110.,p.y);
              lampOffset=p-eye;
              lampStrength=1.-smoothstep(26.,32.,length(eye.xz));
              #else
              worldP=p;
              #endif
              vec3 n=normalize(mat3(model)*norm);
              float sun=.58+.46*abs(dot(n,vec3(-.4,.85,.33)));
              vec3 rgb=color*sun;
              uv=p.xz;
              if(kind==1){
                uv=.5+vec2(p.x+.922,p.z-27.529)/16000.;
                rgb=vec3(1.04,1.06,1.03);
              }else if(kind==2 || kind==5 || kind==10){
                vec3 a=abs(n);
                uv=(a.y>max(a.x,a.z)?p.xz:a.x>a.z?p.zy:p.xy)*.317;
                rgb=vec3(1.15,1.1,.96)*sun;
              }else if(kind==13){
                uv=vec2(p.x+p.z*.43,p.y+p.z*.51)*1.8;
                rgb=color*(.65+.45*max(0.,dot(n,normalize(eye-p))));
              }else if(kind==9)rgb=vec3(.81,.74,.60);
              else if(kind==4)rgb=vec3(.065,.37,.34);
              else if(kind==8){
                rgb=mix(vec3(.68,.035,.025),color,.35);

                // Keep the cabin glazing separate from the hull paint.
                vec2 cabin=vec2(pos.x+.04,pos.z);
                uv=vec2(pos.y,-cabin.x/max(.001,length(cabin)));
                if(length(cabin)>1.8)uv.x=-1.;

              }
              shade=vec4(rgb,min(.82,distance(p,eye)*.00029));
              gl_Position=vp*vec4(p,1.);
            }
            """;
        final String fragment="""
            #version 300 es
            precision mediump float;
            uniform sampler2D rock, stone, grass, forest, groundLight;
            uniform samplerCube daylight;
            uniform highp sampler2DShadow sunDepth;
            uniform bool shadows;
            uniform highp int kind;
            in highp vec2 uv;
            #ifdef INDOOR
            in highp vec4 shadowPoint;
            in mediump vec3 lampOffset;
            flat in mediump float lampStrength;
            #else
            in highp vec3 worldP;
            #endif
            uniform highp vec3 eye;
            in lowp vec4 shade;
            out vec4 frag;
            void main(){
              vec3 c=shade.rgb;
              #ifndef INDOOR
              if(kind==10){
                highp vec3 d=worldP-eye;
                float light=.28+.82/(1.+.23*dot(d,d));
                c*=mix(vec3(1.07,1.05,1.06)*light,vec3(1.),smoothstep(5.,10.,worldP.y));
              }
              if(kind==1)c*=texture(grass,uv*246.).rgb*vec3(.94,1.2,.91);
              else if(kind==9)c*=.7+texture(stone,uv*.15).rgb*.4;
              else if(kind==4){
                vec3 V=normalize(eye-worldP);
                vec2 ripple=vec2(texture(rock,uv*.073).g,texture(rock,uv.yx*.27).r)-vec2(.42,.5);
                vec3 N=normalize(vec3(.28*ripple.x,1.,.25*ripple.y));
                vec3 R=reflect(-V,N);
                float glancing=1.-clamp(dot(V,N),0.,1.);
                float shadeRim=1.;
                if(worldP.z< -400.){
                  vec2 q=(worldP.xz-vec2(94.8,-526.2))/vec2(31.,28.);
                  shadeRim=.45+.55*(1.-smoothstep(.65,1.05,length(q+vec2(-.28,.21))+.08*ripple.x));
                }
                vec3 water=mix(vec3(.023,.17,.16),vec3(.09,.43,.37),clamp(.45+ripple.x+.35*ripple.y,0.,1.));
                c=mix(water*shadeRim,texture(daylight,R).rgb,.075+.76*pow(glancing,4.));
                c+=vec3(.79,.72,.56)*pow(max(dot(R,normalize(vec3(-.4,.85,.33))),0.),95.);
              }
              if(kind==10)c*=vec3(.88,.95,1.1);
              if(kind==5){
                // Damp limestone, deeper shadow near the waterline, and
                // vegetation hanging over the uneven lip of each cenote.
                vec3 face=texture(rock,uv*.36).rgb;
                vec3 fissure=texture(rock,uv.yx*vec2(.09,.14)).rgb;
                vec3 moss=texture(forest,uv*.058).rgb;
                float depth=worldP.z < -400.?22.:worldP.x>1000.?11.:worldP.x< -1000.?21.:8.;
                float height=clamp(1.+worldP.y/depth,0.,1.);
                float edge=smoothstep(-.8,.5,worldP.y+4.3*fissure.r+6.*moss.g-1.27);
                float stain=1.-smoothstep(.04,.38,height+.17*(fissure.g-.45));
                vec3 dry=mix(face,vec3(dot(face,vec3(.32,.52,.16))),.67)*vec3(1.,1.02,.96);
                vec3 wall=dry*(.44+.86*fissure.g)*mix(vec3(1.),vec3(.41,.58,.56),stain);
                c=mix(wall,moss*.87,edge)*(.56+.57*height);
              }
              else if(kind==10 && worldP.y < -1.55)c*=texture(rock,uv*.6).rgb;
              else if(kind==10)c*=mix(texture(stone,uv).rgb,texture(rock,uv*1.73).rgb,.51);
              else
              #endif
              if(kind==2)c*=texture(stone,uv).rgb;
              else if(kind==13)c*=.83+.36*texture(rock,uv).rgb;
              #ifdef INDOOR
              if(shadows && shadowPoint.w>=-.1){
                highp float lit=texture(sunDepth,shadowPoint.xyz);
              #else
              if(shadows && kind!=8 && worldP.y>=-.1){
                highp vec2 st=(worldP.xz+vec2(.49,-.38)*worldP.y+vec2(0.,132.))*(.5/800.)+.5;
                highp float lit=texture(sunDepth,vec3(st,.5-(worldP.y+.68)/110.));
              #endif
                c*=mix(vec3(.64,.71,.8),vec3(1.),lit);
              }
              if(kind==2 || kind==13){
                // Lamp falloff as the chase camera enters the enclosed passage.
                #ifdef INDOOR
                vec3 delta=lampOffset;
                float chamber=lampStrength;
                #else
                highp vec3 delta=worldP-eye;
                float chamber=1.-smoothstep(26.,32.,length(eye.xz));
                #endif
                vec3 lamp=vec3(1.12,1.01,.89)*(.42+1.68/(1.+.18*dot(delta,delta)));
                c*=mix(vec3(1.),lamp,chamber);
              }
              #ifndef INDOOR
              if(kind==1 || kind==9){
                highp vec2 mapUV=(worldP.xz+vec2(800.,932.))/1600.;
                c*=mix(1.,texture(groundLight,mapUV).r,.72*smoothstep(.002,.005,gl_FragCoord.w));
              }
              if(kind==8){
                vec3 N=normalize(cross(dFdx(worldP),dFdy(worldP)));
                vec3 V=normalize(eye-worldP);
                vec3 L=vec3(-.4,.85,.33);
                c*=.58+.53*max(0.,dot(N,L));
                if(uv.x>.45 && uv.x<1.28 && uv.y<.73 && (uv.y<-.35 || uv.y>-.235))
                c=mix(vec3(.018,.105,.16),vec3(.095,.63,.71),smoothstep(-.2,1.,N.y));
            c+=vec3(.58,.61,.72)*pow(max(0.,dot(N,normalize(V+L))),30.);
                vec3 R=reflect(-V,N);
                vec3 reflection=mix(vec3(.12,.18,.10),textureLod(daylight,R,2.).rgb,smoothstep(-.06,.07,R.y));
                float fresnel=pow(1.-clamp(dot(V,N),0.,1.),3.);
                c=mix(c,reflection,(.10+.54*fresnel)*smoothstep(-2.,8.,worldP.y));
              }
              #endif
              frag=vec4(mix(c,vec3(.74,.82,.89),shade.a),1.);
            }
            """;
        // The forest fills most pixels on the approach. Keep lighting and
        // texture coordinates in the vertex stage and avoid building a
        // full material shader for these prelit tiles.
        void initForest(){
            groundProgram=glCreateProgram();
            glAttachShader(groundProgram,compile(GL_VERTEX_SHADER,"""
                #version 300 es
                layout(location=0) in vec3 pos;
                uniform mat4 vp;
                out vec2 siteUV,soilUV,lightUV;
                void main(){
                    gl_Position=vp*vec4(pos,1.);
                    siteUV=.5+(pos.xz+vec2(.922,-27.529))/16000.;
                    soilUV=siteUV*246.;
                    lightUV=(pos.xz+vec2(800.,932.))/1600.;
                }
                """));
            glAttachShader(groundProgram,compile(GL_FRAGMENT_SHADER,"""
                #version 300 es
                precision mediump float;
                uniform sampler2D forest,satellite,soil,groundLight;
                in highp vec2 siteUV,soilUV,lightUV;
                out vec4 frag;
                void main(){
                    vec3 albedo=texture(satellite,siteUV).rgb*vec3(1.82,1.54,1.14);
                    albedo*=.46/max(.46,max(max(albedo.r,albedo.g),albedo.b));
                    vec3 ground=texture(soil,soilUV).rgb*vec3(.84,1.06,.8);
                    vec3 c=mix(albedo,ground,.52);
                    float light=texture(groundLight,lightUV).r;
                    // Only the outer 56 metres blend into distant canopy.
                    // Compute gradients before the nonuniform edge branch.
                    highp vec2 uv=siteUV*96.;
                    highp vec2 dx=dFdx(uv),dy=dFdy(uv);
                    highp vec2 border=vec2(650.,750.)-abs((siteUV-.5)*16000.+vec2(0.,160.));
                    float edge=min(border.x,border.y);
                    if(edge<56.){
                        vec3 detail=textureGrad(forest,uv,dx,dy).rgb;
                        vec3 outer=albedo*clamp(.48+detail.g*1.74,.55,1.38)
                              +.14*max(vec3(0.),detail-vec3(.2,.27,.11));
                        c=mix(outer,c,smoothstep(0.,56.,edge));
                    }
                    c*=mix(1.,light,.72*smoothstep(.002,.005,gl_FragCoord.w));
                    frag=vec4(mix(c,vec3(.74,.82,.89),smoothstep(.18,2.3,.001/gl_FragCoord.w)),1.);
                }
                """));
            glLinkProgram(groundProgram);
            int[] linked=new int[1];glGetProgramiv(groundProgram,GL_LINK_STATUS,linked,0);
            if(linked[0]==0)throw new IllegalStateException(glGetProgramInfoLog(groundProgram));
            glUseProgram(groundProgram);
            groundVP=glGetUniformLocation(groundProgram,"vp");
            glUniform1i(glGetUniformLocation(groundProgram,"forest"),2);
            glUniform1i(glGetUniformLocation(groundProgram,"satellite"),4);
            glUniform1i(glGetUniformLocation(groundProgram,"soil"),3);
            glUniform1i(glGetUniformLocation(groundProgram,"groundLight"),8);
            forestProgram=glCreateProgram();
            glAttachShader(forestProgram,compile(GL_VERTEX_SHADER,"""
                #version 300 es
                layout(location=0) in vec3 pos;
                layout(location=1) in vec3 normal;
                layout(location=2) in vec3 color;
                uniform highp int kind;
                uniform mat4 vp;
                uniform vec3 eye;
                out vec3 tex;
                out lowp vec4 tint;
                out mediump vec3 weights;
                void main(){
                    gl_Position=vp*vec4(pos,1.);
                    weights=normal*normal;
                    float fog=min(.82,distance(pos,eye)*.00029);
                    if(kind==7){
                        tex=vec3(.5+(pos.xz+vec2(.922,-27.529))/16000.,0.);
                        tint=vec4(1.);
                    }else if(kind==12){
                        tex=pos*.017;
                        tint=vec4(color*vec3(1.07,1.04,1.02),fog);
                    }else{
                        tex=vec3(pos.xz*.006,0.);
                        tint=vec4(color*vec3(.81,.88,.83),fog);
                    }
                }
                """));
            glAttachShader(forestProgram,compile(GL_FRAGMENT_SHADER,"""
                #version 300 es
                precision mediump float;
                uniform highp int kind;
                uniform sampler2D forest, satellite;
                in highp vec3 tex;
                in lowp vec4 tint;
                in mediump vec3 weights;
                out vec4 frag;
                void main(){
                    float fog=tint.a;
                    vec3 leaves;
                    if(kind==7){
                        // Same 16 km Sentinel-2 footprint as the web viewer.
                        // Android uploads bitmap rows north first. The GLES
                        // survey frame increases toward the south.
                        vec3 site=texture(satellite,tex.xy).rgb;
                        // The satellite already contains highlights on open
                        // ground. Use soil detail there, without doubling them.
                        vec3 detail=texture(forest,tex.xy*96.).rgb;
                        vec3 albedo=site*vec3(1.82,1.54,1.14);
                        float peak=max(max(albedo.r,albedo.g),albedo.b);
                        albedo*=.46/max(.46,peak);
                        leaves=albedo*clamp(.48+detail.g*1.74,.55,1.38)
                              +.14*max(vec3(0.),detail-vec3(.2,.27,.11));
                        fog=smoothstep(.18,2.3,.001/gl_FragCoord.w);
                    }else if(kind==12){
                        vec3 w=weights/max(.01,dot(weights,vec3(1.)));
                        leaves=texture(forest,tex.zy).rgb*w.x+texture(forest,tex.xz).rgb*w.y+texture(forest,tex.xy).rgb*w.z;
                    }else leaves=texture(forest,tex.xy).rgb;
                    frag=vec4(mix(leaves*tint.rgb,vec3(.74,.82,.89),fog),1.);
                }
                """));
            glLinkProgram(forestProgram);
            int[] ok=new int[1];glGetProgramiv(forestProgram,GL_LINK_STATUS,ok,0);
            if(ok[0]==0)throw new IllegalStateException(glGetProgramInfoLog(forestProgram));
            glUseProgram(forestProgram);
            forestVP=glGetUniformLocation(forestProgram,"vp");
            forestEye=glGetUniformLocation(forestProgram,"eye");
            forestKind=glGetUniformLocation(forestProgram,"kind");
            glUniform1i(glGetUniformLocation(forestProgram,"forest"),2);
            glUniform1i(glGetUniformLocation(forestProgram,"satellite"),4);
        }
        private int skyProgram,skyView,skyExtent;
        void initDaylight() throws IOException {
            int[] id=new int[1];
            glGenTextures(1,id,0);
            glActiveTexture(GL_TEXTURE7);
            glBindTexture(GL_TEXTURE_CUBE_MAP,id[0]);
            final int side=512;
            byte[] pixels=new byte[side*side*4];
            ByteBuffer face=direct(pixels.length);
            try(DataInputStream input=open("daylight.rgba")){
                for(int i=0;i<6;i++){
                    input.readFully(pixels);
                    face.clear();face.put(pixels);face.flip();
                    glTexImage2D(GL_TEXTURE_CUBE_MAP_POSITIVE_X+i,0,GL_RGBA8,side,side,0,GL_RGBA,GL_UNSIGNED_BYTE,face);
                }
            }
            glTexParameteri(GL_TEXTURE_CUBE_MAP,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
            glTexParameteri(GL_TEXTURE_CUBE_MAP,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_LINEAR);
            glGenerateMipmap(GL_TEXTURE_CUBE_MAP);
            glUseProgram(program);
            glUniform1i(loc("daylight"),7);
            skyProgram=glCreateProgram();
            glAttachShader(skyProgram,compile(GL_VERTEX_SHADER,"""
                #version 300 es
                uniform mat4 view;
                uniform vec2 extent;
                out vec3 ray;
                void main(){
                    vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
                    ray=transpose(mat3(view))*vec3(p*extent,-1.);
                    gl_Position=vec4(p,1.,1.);
                }
                """));
            glAttachShader(skyProgram,compile(GL_FRAGMENT_SHADER,"""
                #version 300 es
                precision mediump float;
                uniform samplerCube daylight;
                in highp vec3 ray;
                out vec4 frag;
                void main(){frag=texture(daylight,ray);}
                """));
            glLinkProgram(skyProgram);
            glGetProgramiv(skyProgram,GL_LINK_STATUS,id,0);
            if(id[0]==0)throw new IOException(glGetProgramInfoLog(skyProgram));
            glUseProgram(skyProgram);
            glUniform1i(glGetUniformLocation(skyProgram,"daylight"),7);
            skyView=glGetUniformLocation(skyProgram,"view");
            skyExtent=glGetUniformLocation(skyProgram,"extent");
        }
        int compile(int type,String source){
            int s=glCreateShader(type);glShaderSource(s,source);glCompileShader(s);
            int[] ok=new int[1];glGetShaderiv(s,GL_COMPILE_STATUS,ok,0);
            if(ok[0]==0)throw new IllegalStateException(glGetShaderInfoLog(s));return s;
        }
        // Each GPU-compressed texture includes its complete mip pyramid.
        // Keep the original JPEG path for devices without ASTC support.
        boolean uploadBlocks(String filename){
            try(DataInputStream in=open(filename.replace(".jpg",".astcmips"))){
                if(in.readInt()!=0x41535431)throw new IOException("ASTC header");
                int w=leInt(in),h=leInt(in),block=leInt(in);
                if(w<1||h<1||w>4096||h>4096||(block!=4&&block!=5))throw new IOException("ASTC size");
                int format=block==4?0x93b0:0x93b2; // GL_COMPRESSED_RGBA_ASTC_4x4/5x5_KHR
                int size=16*((w+block-1)/block)*((h+block-1)/block);
                ByteBuffer bytes=direct(size);
                byte[] chunk=new byte[65536];
                for(int level=0;;level++){
                    size=16*((w+block-1)/block)*((h+block-1)/block);
                    bytes.clear();
                    while(bytes.position()<size){
                        int count=Math.min(chunk.length,size-bytes.position());
                        in.readFully(chunk,0,count);
                        bytes.put(chunk,0,count);
                    }
                    bytes.flip();
                    glCompressedTexImage2D(GL_TEXTURE_2D,level,format,w,h,0,size,bytes);
                    int error=glGetError();
                    if(error!=GL_NO_ERROR)throw new IOException("ASTC upload "+error);
                    if(w==1&&h==1)break;
                    w=Math.max(1,w/2);h=Math.max(1,h/2);
                }
                return true;
            }catch(IOException failed){
                Log.w("RealityGL","Using source image "+filename,failed);
                return false;
            }
        }
        private boolean presentTimed;
        @Override public void onSurfaceCreated(GL10 unused,EGLConfig config){
            String extensions=android.opengl.EGL14.eglQueryString(android.opengl.EGL14.eglGetCurrentDisplay(),android.opengl.EGL14.EGL_EXTENSIONS);
            presentTimed=extensions!=null && extensions.contains("EGL_ANDROID_presentation_time");
            Log.i("RealityGL","Timed presentation "+presentTimed);
            Log.i("RealityGL","GL "+glGetString(GL_VERSION)+" renderer "+glGetString(GL_RENDERER));
            if(episode!=null){
                try {episode.create();}catch(Exception e){Log.e("AstrariumLula","Stage load failed",e);}
                return;
            }
            if(track==null)try(DataInputStream input=open("flight.bin")){
                track=new FlightTrack(input);
            }catch(IOException unavailable){Log.w("RealityGL","Using queued flight samples",unavailable);}
            planetPass=null;orbitPass=null;
            sceneLoaded=false;
            sampleBuffer=0;sampleFence=0;flyover=stagedFlyover=null;shipVao=0;caveProgram=0;drawnRoute="";
            ready=false;
        }
        private boolean sceneLoaded;
        private void loadScene(){
            if(dynamicHudSupported())hud.setup();
            initForest();
            program=glCreateProgram();glAttachShader(program,compile(GL_VERTEX_SHADER,vertex));
            glAttachShader(program,compile(GL_FRAGMENT_SHADER,fragment));glLinkProgram(program);
            int[] ok=new int[1];glGetProgramiv(program,GL_LINK_STATUS,ok,0);
            if(ok[0]==0)throw new IllegalStateException(glGetProgramInfoLog(program));
            uVP=loc("vp");uModel=loc("model");uKind=loc("kind");uEye=loc("eye");
            glUseProgram(program);
            glGenTextures(textures.length,textures,0);
            String[] files={"rock.jpg","ashlar.jpg","canopy.jpg","aerial_grass_rock.jpg","satellite.jpg"};
            String[] uniforms={"rock","stone","forest","grass",null};
            boolean astc=glGetString(GL_EXTENSIONS).contains("GL_KHR_texture_compression_astc_ldr");
            int compressed=0;
            for(int i=0;i<textures.length;i++){
                glActiveTexture(GL_TEXTURE0+i);glBindTexture(GL_TEXTURE_2D,textures[i]);
                boolean packed=astc && uploadBlocks(files[i]);
                if(packed)compressed++;
                else try(InputStream in=getContext().getAssets().open("scene/"+files[i])){
                    Bitmap b=BitmapFactory.decodeStream(in);
                    if(b==null)throw new IOException("Decode "+files[i]);
                    GLUtils.texImage2D(GL_TEXTURE_2D,0,b,0);b.recycle();
                }catch(IOException e){throw new IllegalStateException(e);}
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_NEAREST);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_REPEAT);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_REPEAT);
                if(!packed)glGenerateMipmap(GL_TEXTURE_2D);
                if(uniforms[i]!=null)glUniform1i(loc(uniforms[i]),i);
            }
            Log.i("RealityGL","ASTC textures "+compressed+"/"+textures.length);
            try {loadSite();if(shipVao==0)loadShip();initDaylight();prepareCenote();}catch(IOException e){throw new IllegalStateException(e);}
            glEnable(GL_DEPTH_TEST);glDepthFunc(GL_LEQUAL);glDisable(GL_CULL_FACE);
            sunlight();
            glViewport(0,0,width,height);
            sceneLoaded=true;
            Log.i("RealityGL","Flight resources ready");
            start=System.nanoTime();report=start;draws=changed=0;
        }
        // Orthographic depth from the sun. The survey is static, so draw once
        // at surface creation and use hardware depth comparisons during flight.
        void sunlight(){
            int[] id=new int[1];
            glGenFramebuffers(1,id,0);
            glBindFramebuffer(GL_FRAMEBUFFER,id[0]);
            glGenTextures(1,id,0);
            glActiveTexture(GL_TEXTURE5);
            glBindTexture(GL_TEXTURE_2D,id[0]);
            glTexStorage2D(GL_TEXTURE_2D,1,GL_DEPTH_COMPONENT16,2048,2048);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_COMPARE_MODE,GL_COMPARE_REF_TO_TEXTURE);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_COMPARE_FUNC,GL_LEQUAL);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
            glFramebufferTexture2D(GL_FRAMEBUFFER,GL_DEPTH_ATTACHMENT,GL_TEXTURE_2D,id[0],0);
            glDrawBuffers(1,new int[]{GL_NONE},0);
            glReadBuffer(GL_NONE);
            boolean complete=glCheckFramebufferStatus(GL_FRAMEBUFFER)==GL_FRAMEBUFFER_COMPLETE;
            if(complete){
                int sun=glCreateProgram();
                glAttachShader(sun,compile(GL_VERTEX_SHADER,"#version 300 es\nlayout(location=0) in vec3 p;void main(){gl_Position=vec4((p.xz+vec2(.49,-.38)*p.y+vec2(0.,132.))/800.,-p.y/55.,1.);}"));
                glAttachShader(sun,compile(GL_FRAGMENT_SHADER,"#version 300 es\nprecision mediump float;void main(){}"));
                glLinkProgram(sun);
                glUseProgram(sun);
                glViewport(0,0,2048,2048);
                glClear(GL_DEPTH_BUFFER_BIT);
                boundTerrain=0;
                for(Part part:parts)if(part.kind==2||part.kind==3||part.kind==10)
                    drawTerrain(part,false);
                glBindVertexArray(0);
                glDeleteProgram(sun);
            }
            glBindFramebuffer(GL_FRAMEBUFFER,0);
            glUseProgram(program);
            glUniform1i(loc("sunDepth"),5);
            glUniform1i(loc("shadows"),complete?1:0);
            initChambers(complete);
            initShaft(complete);
        }
        // The axial approach fills the screen with masonry. Interpolate
        // the lamp and shadow coordinates on the individual courses.
        int shaftProgram,shaftVP,shaftEye;
        void initShaft(boolean shadows){
            shaftProgram=glCreateProgram();
            glAttachShader(shaftProgram,compile(GL_VERTEX_SHADER,"""
                #version 300 es
                layout(location=0) in vec3 p;
                layout(location=1) in vec3 norm;
                uniform mat4 vp;
                uniform vec3 eye;
                out highp vec2 st;
                out highp vec3 sunCoord;
                out lowp vec4 tint;
                void main(){
                    gl_Position=vp*vec4(p,1.);
                    vec3 n=normalize(norm), a=abs(n);
                    st=(a.y>max(a.x,a.z)?p.xz:a.x>a.z?p.zy:p.xy)*.317;
                    vec3 d=p-eye;
                    float lamp=.28+.82/(1.+.23*dot(d,d));
                    float sun=.58+.46*abs(dot(n,vec3(-.4,.85,.33)));
                    vec3 lit=mix(vec3(1.07,1.05,1.06)*lamp,vec3(1.),smoothstep(5.,10.,p.y));
                    tint=vec4(vec3(1.15,1.1,.96)*sun*lit*vec3(.88,.95,1.1),min(.82,length(d)*.00029));
                    sunCoord=vec3((p.xz+vec2(.49,-.38)*p.y+vec2(0.,132.))*(.5/800.)+.5,
                                 .5-(p.y+.68)/110.);
                }
                """));
            glAttachShader(shaftProgram,compile(GL_FRAGMENT_SHADER,"""
                #version 300 es
                precision mediump float;
                uniform highp sampler2DShadow sunDepth;
                uniform sampler2D rock,stone;
                uniform bool shadows;
                in highp vec2 st;
                in highp vec3 sunCoord;
                in lowp vec4 tint;
                out vec4 frag;
                void main(){
                    vec3 c=tint.rgb;
                    if(sunCoord.z>.5+.87/110.)c*=texture(rock,st*.6).rgb;
                    else c*=mix(texture(stone,st).rgb,texture(rock,st*1.73).rgb,.51);
                    if(shadows && sunCoord.z<=.5-.58/110.)
                        c*=mix(vec3(.64,.71,.8),vec3(1.),texture(sunDepth,sunCoord));
                    frag=vec4(mix(c,vec3(.74,.82,.89),tint.a),1.);
                }
                """));
            glLinkProgram(shaftProgram);
            int[] ok=new int[1];glGetProgramiv(shaftProgram,GL_LINK_STATUS,ok,0);
            if(ok[0]==0)throw new IllegalStateException(glGetProgramInfoLog(shaftProgram));
            glUseProgram(shaftProgram);
            shaftVP=glGetUniformLocation(shaftProgram,"vp");
            shaftEye=glGetUniformLocation(shaftProgram,"eye");
            glUniform1i(glGetUniformLocation(shaftProgram,"stone"),1);
            glUniform1i(glGetUniformLocation(shaftProgram,"rock"),0);
            glUniform1i(glGetUniformLocation(shaftProgram,"sunDepth"),5);
            glUniform1i(glGetUniformLocation(shaftProgram,"shadows"),shadows?1:0);
        }
        int plazaProgram,plazaVP,plazaEye,plazaKind;
        // Outside the 32 m lamp radius only sunlight contributes. The
        // projections are affine, so interpolate them across each triangle.
        void initPlaza(boolean shadows){
            plazaProgram=glCreateProgram();
            glAttachShader(plazaProgram,compile(GL_VERTEX_SHADER,"""
                #version 300 es
                layout(location=0) in vec3 p;
                layout(location=1) in vec3 norm;
                uniform mat4 vp;
                uniform vec3 eye;
                uniform highp int kind;
                out vec2 uv,lightUV;
                out vec4 sunCoord;
                out lowp vec4 shade;
                void main(){
                    gl_Position=vp*vec4(p,1.);
                    vec3 rgb;
                    if(kind==2){
                        vec3 n=normalize(norm),a=abs(n);
                        uv=(a.y>max(a.x,a.z)?p.xz:a.x>a.z?p.zy:p.xy)*.317;
                        rgb=vec3(1.15,1.1,.96)*(.58+.46*abs(dot(n,vec3(-.4,.85,.33))));
                    }else if(kind==1){
                        uv=(.5+vec2(p.x+.922,p.z-27.529)/16000.)*246.;
                        rgb=vec3(1.04,1.06,1.03);
                    }else{
                        uv=p.xz*.15;
                        rgb=vec3(.81,.74,.60);
                    }
                    shade=vec4(rgb,min(.82,distance(p,eye)*.00029));
                    lightUV=(p.xz+vec2(800.,932.))/1600.;
                    vec2 st=(p.xz+vec2(.49,-.38)*p.y+vec2(0.,132.))*(.5/800.)+.5;
                    sunCoord=vec4(st,.5-(p.y+.68)/110.,p.y);
                }
                """));
            glAttachShader(plazaProgram,compile(GL_FRAGMENT_SHADER,"""
                #version 300 es
                precision mediump float;
                uniform highp int kind;
                uniform sampler2D stone,grass,groundLight;
                uniform highp sampler2DShadow sunDepth;
                uniform bool shadows;
                in highp vec2 uv,lightUV;
                in highp vec4 sunCoord;
                in lowp vec4 shade;
                out vec4 frag;
                void main(){
                    vec3 c=shade.rgb;
                    if(kind==1)c*=texture(grass,uv).rgb*vec3(.94,1.2,.91);
                    else if(kind==9)c*=.7+texture(stone,uv).rgb*.4;
                    else c*=texture(stone,uv).rgb;
                    if(shadows && sunCoord.w>=-.1)
                        c*=mix(vec3(.64,.71,.8),vec3(1.),texture(sunDepth,sunCoord.xyz));
                    if(kind!=2)c*=mix(1.,texture(groundLight,lightUV).r,.72*smoothstep(.002,.005,gl_FragCoord.w));
                    frag=vec4(mix(c,vec3(.74,.82,.89),shade.a),1.);
                }
                """));
            glLinkProgram(plazaProgram);
            int[] ok=new int[1];glGetProgramiv(plazaProgram,GL_LINK_STATUS,ok,0);
            if(ok[0]==0)throw new IllegalStateException(glGetProgramInfoLog(plazaProgram));
            glUseProgram(plazaProgram);
            plazaVP=glGetUniformLocation(plazaProgram,"vp");
            plazaEye=glGetUniformLocation(plazaProgram,"eye");
            plazaKind=glGetUniformLocation(plazaProgram,"kind");
            glUniform1i(glGetUniformLocation(plazaProgram,"stone"),1);
            glUniform1i(glGetUniformLocation(plazaProgram,"grass"),3);
            glUniform1i(glGetUniformLocation(plazaProgram,"sunDepth"),5);
            glUniform1i(glGetUniformLocation(plazaProgram,"groundLight"),8);
            glUniform1i(glGetUniformLocation(plazaProgram,"shadows"),shadows?1:0);
        }
        void initChambers(boolean shadows){
            initPlaza(shadows);
            indoor=glCreateProgram();
            glAttachShader(indoor,compile(GL_VERTEX_SHADER,
                vertex.replace("#version 300 es","#version 300 es\n#define INDOOR")));
            glAttachShader(indoor,compile(GL_FRAGMENT_SHADER,
                fragment.replace("#version 300 es","#version 300 es\n#define INDOOR")));
            glLinkProgram(indoor);
            int[] linked=new int[1];
            glGetProgramiv(indoor,GL_LINK_STATUS,linked,0);
            if(linked[0]==0)throw new IllegalStateException(glGetProgramInfoLog(indoor));
            glUseProgram(indoor);
            indoorVP=glGetUniformLocation(indoor,"vp");
            indoorEye=glGetUniformLocation(indoor,"eye");
            indoorKind=glGetUniformLocation(indoor,"kind");
            Matrix.setIdentityM(model,0);
            glUniformMatrix4fv(glGetUniformLocation(indoor,"model"),1,false,model,0);
            glUniform1i(glGetUniformLocation(indoor,"rock"),0);
            glUniform1i(glGetUniformLocation(indoor,"stone"),1);
            glUniform1i(glGetUniformLocation(indoor,"sunDepth"),5);
            glUniform1i(glGetUniformLocation(indoor,"shadows"),shadows?1:0);
            // Narrow passage and sanctuary meshes before the large outer
            // shells. Depth testing keeps the same occlusion at the doorway.
            loadChamberMasks();
            chambers.clear();
            for(Part p:parts)if(p.kind==2 || p.kind==13)chambers.add(p);
            chambers.sort((a,b)->Float.compare(a.r,b.r));
            // Stonework and paths cover portions of the lower grass mesh.
            plaza.clear();
            for(Part p:parts)if(p.kind!=2 && p.kind!=1)plaza.add(p);
            for(Part p:parts)if(p.kind==1)plaza.add(p);
        }
        int loc(String s){return glGetUniformLocation(program,s);}
        void loadGroundLight()throws IOException{
            final int side=1536;
            byte[] map=new byte[side*side];
            try(DataInputStream in=open("ground.r8")){in.readFully(map);}
            int[] id=new int[1];glGenTextures(1,id,0);
            glActiveTexture(GL_TEXTURE8);glBindTexture(GL_TEXTURE_2D,id[0]);
            ByteBuffer data=direct(map.length);data.put(map).flip();
            glTexImage2D(GL_TEXTURE_2D,0,GL_R8,side,side,0,GL_RED,GL_UNSIGNED_BYTE,data);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_NEAREST);
            glGenerateMipmap(GL_TEXTURE_2D);
            glUseProgram(program);glUniform1i(loc("groundLight"),8);
        }
        // The mask is only valid for this exact camera table and mesh order.
        // Split APKs or a changed survey can always use ordinary frustum culling.
        void loadChamberMasks(){
            matchedTrack=false;
            try(java.util.zip.ZipFile apk=new java.util.zip.ZipFile(getContext().getPackageCodePath());
                DataInputStream input=open("chambers.bin")){
                for(String name:new String[]{"terrain.bin","flight.bin"}){
                    java.util.zip.ZipEntry entry=apk.getEntry("assets/scene/"+name);
                    if(entry==null || (int)entry.getCrc()!=leInt(input))return;
                }
                if(leInt(input)!=parts.size())return;
                int[] masks=new int[parts.size()];
                for(int i=0;i<masks.length;i++)masks[i]=leInt(input);
                for(int i=0;i<masks.length;i++)parts.get(i).chamberMask=masks[i];
                matchedTrack=true;
                Log.i("RealityGL","Chamber visibility active");
            }catch(IOException unavailable){
                Log.w("RealityGL","Using frustum culling only",unavailable);
            }
        }
        void addVegetation(TerrainData.Mesh mesh,Part tile,int bytes){
            if(tile.kind!=12 || tile.farCount==0){
                if(tile.kind==3 || tile.kind==7 || tile.kind==11 || tile.kind==12)vegetation.add(tile);
                return;
            }
            // The exporter stores 22 vertices and 105 indices per crown.
            // Fall back to the original bounds if a future mesh shares vertices.
            for(int i=0;i<mesh.count;i++){
                int v=mesh.indices.get(i);
                if(v<0 || v/22!=i/105){vegetation.add(tile);return;}
            }
            int trees=mesh.vertices/22;
            for(int first=0;first<trees;first+=16){
                int n=Math.min(16,trees-first);
                Part group=new Part();
                group.array=tile.array;group.kind=tile.kind;
                group.count=n*105;group.offset=tile.offset+first*105*bytes;
                group.farCount=n*63;group.farOffset=tile.farOffset+first*63*bytes;
                float x0=Float.MAX_VALUE,y0=x0,z0=x0,x1=-x0,y1=x1,z1=x1;
                for(int i=first*22;i<(first+n)*22;i++){
                    int at=i*TerrainData.STRIDE;
                    float x=mesh.points.getFloat(at),y=mesh.points.getFloat(at+4),z=mesh.points.getFloat(at+8);
                    x0=Math.min(x0,x);y0=Math.min(y0,y);z0=Math.min(z0,z);
                    x1=Math.max(x1,x);y1=Math.max(y1,y);z1=Math.max(z1,z);
                }
                group.x=(x0+x1)/2;group.y=(y0+y1)/2;group.z=(z0+z1)/2;
                float dx=x1-x0,dy=y1-y0,dz=z1-z0;
                group.r=.5f*(float)Math.sqrt(dx*dx+dy*dy+dz*dz)+.01f;
                vegetation.add(group);
            }
        }
        void loadSite()throws IOException{
            loadGroundLight();
            TerrainData terrain;
            try(android.content.res.AssetFileDescriptor asset=getContext().getAssets().openFd("scene/terrain.bin");
                FileInputStream stream=new FileInputStream(asset.getFileDescriptor())){
                terrain=new TerrainData(stream.getChannel().map(java.nio.channels.FileChannel.MapMode.READ_ONLY,
                    asset.getStartOffset(),asset.getLength()));
            }
            int vertices=terrain.vertices,indices=terrain.indices;
            int bytes=terrain.indexBytes,stride=TerrainData.STRIDE;
            terrainType=bytes==2?GL_UNSIGNED_SHORT:GL_UNSIGNED_INT;
            int[] ids=new int[2], va=new int[1];
            glGenBuffers(2,ids,0);glBindBuffer(GL_ARRAY_BUFFER,ids[0]);
            glBufferData(GL_ARRAY_BUFFER,vertices*stride,null,GL_STATIC_DRAW);
            parts.clear();
            vegetation.clear();
            osario=null;
            ByteBuffer elements;
            try(android.content.res.AssetFileDescriptor asset=getContext().getAssets().openFd("scene/terrain.idx");
                FileInputStream stream=new FileInputStream(asset.getFileDescriptor())){
                if(asset.getLength()!=(long)indices*bytes)throw new IOException("Wrong terrain index length");
                elements=stream.getChannel().map(java.nio.channels.FileChannel.MapMode.READ_ONLY,
                    asset.getStartOffset(),asset.getLength());
            }
            int origin=-1;
            for(TerrainData.Mesh m:terrain.meshes){
                if(origin!=m.groupBase){
                    origin=m.groupBase;
                    glGenVertexArrays(1,va,0);
                    glBindVertexArray(va[0]);
                    for(int i=0;i<3;i++){
                        glEnableVertexAttribArray(i);
                        int offset=i==0?0:i==1?12:18;
                        glVertexAttribPointer(i,3,i==0?GL_FLOAT:GL_HALF_FLOAT,false,stride,origin*stride+offset);
                    }
                    glBindBuffer(GL_ELEMENT_ARRAY_BUFFER,ids[1]);
                    if(parts.isEmpty())glBufferData(GL_ELEMENT_ARRAY_BUFFER,indices*bytes,elements,GL_STATIC_DRAW);
                }
                Part p=new Part();
                p.array=va[0];
                p.masonry=m.castleMasonry();
                p.kind=m.kind;p.count=m.count;p.x=m.x;p.y=m.y;p.z=m.z;p.r=m.r;
                p.offset=m.indexBase*bytes;
                p.farCount=m.farCount;p.farOffset=p.offset+p.count*bytes;
                glBufferSubData(GL_ARRAY_BUFFER,m.vertexBase*stride,m.points.remaining(),m.points);
                addVegetation(m,p,bytes);
                if(p.kind==10)osario=p;
                parts.add(p);
            }
            glBindVertexArray(0);
            Log.i("RealityGL","Loaded "+parts.size()+" meshes, "+vertices+" vertices");
        }
        void loadShip()throws IOException{
            byte[] raw;
            try(InputStream in=getContext().getAssets().open("scene/ship.mesh")){
                ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] buf=new byte[8192];int n;
                while((n=in.read(buf))!=-1)out.write(buf,0,n);raw=out.toByteArray();
            }
            ByteBuffer src=ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN);
            int vertices=src.getInt(),count=src.getInt(),ranges=src.getInt();
            src.position(12+ranges*28);
            int indexSize=vertices<=65535?2:4;
            // The bundled hull already contains float XYZ and normalized
            // RGBA8. Both ship shaders derive surface normals per fragment.
            // Upload packed buffers directly instead of expanding each field.
            int vertexBytes=vertices*16,indexBytes=count*indexSize;
            if(vertices<=0||count<=0||src.remaining()!=vertexBytes+indexBytes)
                throw new IOException("Invalid ship buffer lengths");
            ByteBuffer vb=direct(vertexBytes),ib=direct(indexBytes);
            vb.put(raw,src.position(),vertexBytes).flip();
            ib.put(raw,src.position()+vertexBytes,indexBytes).flip();
            int[] ids=new int[2],va=new int[1];glGenVertexArrays(1,va,0);shipVao=va[0];
            glBindVertexArray(shipVao);glGenBuffers(2,ids,0);
            glBindBuffer(GL_ARRAY_BUFFER,ids[0]);glBufferData(GL_ARRAY_BUFFER,vertexBytes,vb,GL_STATIC_DRAW);
            glEnableVertexAttribArray(0);glVertexAttribPointer(0,3,GL_FLOAT,false,16,0);
            glEnableVertexAttribArray(2);glVertexAttribPointer(2,3,GL_UNSIGNED_BYTE,true,16,12);
            glBindBuffer(GL_ELEMENT_ARRAY_BUFFER,ids[1]);glBufferData(GL_ELEMENT_ARRAY_BUFFER,indexBytes,ib,GL_STATIC_DRAW);
            shipIndexType=indexSize==2?GL_UNSIGNED_SHORT:GL_UNSIGNED_INT;
            shipCount=count;glBindVertexArray(0);
        }
        @Override public void onSurfaceChanged(GL10 gl,int w,int h){
            width=w;height=h;glViewport(0,0,w,h);Log.i("RealityGL","Surface "+w+"x"+h);
        }
        void frustum(){
            for(int i=0;i<6;i++){
                int axis=i/2;float sign=i%2==0?1:-1;
                for(int j=0;j<4;j++)planes[i*4+j]=vp[j*4+3]+sign*vp[j*4+axis];
                float d=(float)Math.sqrt(planes[i*4]*planes[i*4]+planes[i*4+1]*planes[i*4+1]+planes[i*4+2]*planes[i*4+2]);
                for(int j=0;j<4;j++)planes[i*4+j]/=d;
            }
        }
        boolean visible(Part p){
            for(int i=0;i<24;i+=4)if(planes[i]*p.x+planes[i+1]*p.y+planes[i+2]*p.z+planes[i+3]<-p.r)return false;
            return true;
        }
        // Positions, water and scan samples are baked from the same
        // interpretive geometry as createCenote() and createScan().
        int caveProgram,caveKind,caveEye,caveVP,caveAlpha;
        final int[] caveArrays=new int[4],caveCount=new int[4];
        void prepareCenote()throws IOException{
            caveProgram=glCreateProgram();
            glAttachShader(caveProgram,compile(GL_VERTEX_SHADER,"""
                #version 300 es
                layout(location=0) in vec3 p;
                layout(location=1) in vec3 color;
                layout(location=2) in vec3 endPoint;
                layout(location=3) in vec3 endColor;
                uniform mat4 vp;
                uniform vec3 eye;
                out vec3 rgb;
                uniform int kind;
                uniform float strength;
                out float alpha;
                void main(){
                    if(kind==3){
                        float t=float(gl_VertexID)/16.;
                        gl_Position=vp*vec4(mix(p,endPoint,t),1.);
                        rgb=mix(color,endColor,t);
                        vec2 d=vec2(distance(eye,p),distance(eye,endPoint));
                        vec2 fade=1.-smoothstep(5.,14.,d);
                        alpha=.24*strength*mix(fade.x,fade.y,t);
                        return;
                    }
                    float dist=distance(eye,p);
                    gl_PointSize=clamp(14./max(.1,dist),1.,5.);
                    gl_Position=vp*vec4(p,1.);
                    alpha=1.;
                    if(kind>=2){
                        alpha=(kind==2?.77:.24)*strength*(1.-smoothstep(5.,14.,dist));
                        rgb=color;
                    }else if(kind==1){
                        alpha=.65;
                        rgb=vec3(.045,.38,.42)+.7*(p.y+12.);
                    }else{
                        rgb=color*(.35+.85/(1.+.03*dist*dist));
                        vec3 a=p-vec3(-5.,-9.,-5.), b=p-vec3(5.,-7.,3.);
                        rgb+=vec3(.05,.41,.43)/(1.+.08*dot(a,a));
                        rgb+=vec3(.5,.32,.19)/(1.+.10*dot(b,b));
                        if(eye.y < -12.)rgb=mix(rgb*vec3(.52,1.,1.08),vec3(.012,.14,.18),smoothstep(1.,20.,dist));
                    }
                }
                """));
            glAttachShader(caveProgram,compile(GL_FRAGMENT_SHADER,"""
                #version 300 es
                precision mediump float;
                in highp vec3 rgb;
                in highp float alpha;
                out vec4 frag;
                void main(){frag=vec4(rgb,alpha);}
                """));
            glLinkProgram(caveProgram);
            int[] ids=new int[4];glGetProgramiv(caveProgram,GL_LINK_STATUS,ids,0);
            if(ids[0]==0)throw new IOException(glGetProgramInfoLog(caveProgram));
            caveKind=glGetUniformLocation(caveProgram,"kind");
            caveEye=glGetUniformLocation(caveProgram,"eye");
            caveVP=glGetUniformLocation(caveProgram,"vp");
            caveAlpha=glGetUniformLocation(caveProgram,"strength");
            glGenVertexArrays(4,caveArrays,0);glGenBuffers(4,ids,0);
            // Map the uncompressed APK asset once per GL context. Upload each
            // batch directly before the flight starts, outside the scan handoff.
            try(android.content.res.AssetFileDescriptor asset=getContext().getAssets().openFd("scene/cenote.bin");
                FileInputStream stream=new FileInputStream(asset.getFileDescriptor())){
                ByteBuffer data=stream.getChannel().map(java.nio.channels.FileChannel.MapMode.READ_ONLY,
                    asset.getStartOffset(),asset.getLength()).order(ByteOrder.LITTLE_ENDIAN);
                for(int i=0;i<4;i++){
                    if(data.remaining()<4)throw new IOException("Missing cenote batch");
                    caveCount[i]=data.getInt();
                    if(caveCount[i]<0 || caveCount[i]>data.remaining()/16)throw new IOException("Invalid cenote batch");
                    glBindVertexArray(caveArrays[i]);glBindBuffer(GL_ARRAY_BUFFER,ids[i]);
                    int size=caveCount[i]*16;
                    glBufferData(GL_ARRAY_BUFFER,size,data,GL_STATIC_DRAW);
                    data.position(data.position()+size);
                    // Short segments bound the tile coverage of diagonal scan lines.
                    // Each instance reads one pair of the original colored endpoints.
                    if(i==3){
                        if(caveCount[i]%2!=0)throw new IOException("Incomplete scan line");
                        for(int j=0;j<4;j++){
                            boolean color=(j&1)!=0;
                            glVertexAttribPointer(j,3,color?GL_UNSIGNED_BYTE:GL_FLOAT,color,32,(j/2)*16+(color?12:0));
                            glEnableVertexAttribArray(j);
                            glVertexAttribDivisor(j,1);
                        }
                        continue;
                    }
                    glVertexAttribPointer(0,3,GL_FLOAT,false,16,0);glEnableVertexAttribArray(0);
                    glVertexAttribPointer(1,3,GL_UNSIGNED_BYTE,true,16,12);glEnableVertexAttribArray(1);
                }
            }
            glBindVertexArray(0);glBindBuffer(GL_ARRAY_BUFFER,0);
            Log.i("RealityGL","Native cenote and scan ready");
        }
        void drawCenote(float distance,float x,float y,float z){
            glUseProgram(caveProgram);
            glUniformMatrix4fv(caveVP,1,false,vp,0);
            glUniform3f(caveEye,x,y,z);
            glUniform1f(caveAlpha,Math.min(1,Math.max(0,-distance/3)));
            glBlendFunc(GL_SRC_ALPHA,GL_ONE_MINUS_SRC_ALPHA);
            for(int i=0;i<4;i++){
                if((i<2 && distance < -3) || (i>=2 && distance>=0))continue;
                if(i>0){glEnable(GL_BLEND);glDepthMask(false);}
                glUniform1i(caveKind,i);glBindVertexArray(caveArrays[i]);
                if(i==3)glDrawArraysInstanced(GL_LINE_STRIP,0,17,caveCount[i]/2);
                else glDrawArrays(i<2?GL_TRIANGLES:GL_POINTS,0,i==2?caveCount[i]/3:caveCount[i]);
            }
            glBindVertexArray(0);glDepthMask(true);glDisable(GL_BLEND);
        }
        // Sample only two small patches of native terrain beside the hull.
        // Never capture the HUD, the device screen or other applications.
        private static final int PATCH_BYTES=128*128*4;
        private int sampleBuffer;
        private long sampleFence;
        private String sampleId,sampleEvidence;
        private void captureRelief(String id,String evidence){
            if(sampleBuffer==0){
                int[] names=new int[1];
                glGenBuffers(1,names,0);sampleBuffer=names[0];
                glBindBuffer(GL_PIXEL_PACK_BUFFER,sampleBuffer);
                glBufferData(GL_PIXEL_PACK_BUFFER,2*PATCH_BYTES,null,GL_STREAM_READ);
            }else glBindBuffer(GL_PIXEL_PACK_BUFFER,sampleBuffer);
            for(int side=0;side<2;side++){
                glReadPixels(width*(side==0?3:7)/10-64,height/2-64,128,128,GL_RGBA,GL_UNSIGNED_BYTE,side*PATCH_BYTES);
            }
            glBindBuffer(GL_PIXEL_PACK_BUFFER,0);
            sampleId=id;sampleEvidence=evidence;
            sampleFence=glFenceSync(GL_SYNC_GPU_COMMANDS_COMPLETE,0);
        }
        private void collectRelief(){
            int status=glClientWaitSync(sampleFence,0,0);
            if(status==GL_TIMEOUT_EXPIRED)return;
            glDeleteSync(sampleFence);sampleFence=0;
            if(status==GL_WAIT_FAILED){Log.w("RealityGL","Sample fence failed");return;}
            glBindBuffer(GL_PIXEL_PACK_BUFFER,sampleBuffer);
            ByteBuffer mapped=(ByteBuffer)glMapBufferRange(GL_PIXEL_PACK_BUFFER,0,2*PATCH_BYTES,GL_MAP_READ_BIT);
            byte[] pixels=new byte[2*PATCH_BYTES];
            if(mapped!=null)mapped.get(pixels);
            boolean valid=mapped!=null && glUnmapBuffer(GL_PIXEL_PACK_BUFFER);
            glBindBuffer(GL_PIXEL_PACK_BUFFER,0);
            if(!valid){Log.w("RealityGL","Sample mapping failed");return;}
            String id=sampleId,evidence=sampleEvidence;
            analysis.execute(()->{
                String summary=inspectRelief(pixels);
                try(FileOutputStream out=getContext().openFileOutput("heritage-flights.csv",Context.MODE_APPEND);
                    FileOutputStream screen=getContext().openFileOutput("heritage-metrics.csv",Context.MODE_APPEND)){
                    out.write(evidence.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                    screen.write((id+","+summary+"\n").getBytes(java.nio.charset.StandardCharsets.UTF_8));
                }catch(IOException failure){Log.w("RealityGL","Flight log",failure);}
            });
        }
        String inspectRelief(byte[] pixels){
            long sum=0,squared=0;
            int dark=0,bright=0,edges=0;
            for(int side=0;side<2;side++){
                int base=side*PATCH_BYTES;
                int last=0;
                for(int i=0;i<128*128;i++){
                    int value=((pixels[base+i*4]&255)*77+(pixels[base+i*4+1]&255)*150+
                            (pixels[base+i*4+2]&255)*29)>>8;
                    sum+=value;squared+=value*value;
                    if(value<15)dark++;if(value>245)bright++;
                    if((i&127)!=0&&Math.abs(value-last)>12)edges++;
                    last=value;
                }
            }
            double mean=sum/32768.;
            return String.format(Locale.US,"%.4f,%.4f,%.1f,%.5f",dark/32768.,bright/32768.,
                    Math.sqrt(Math.max(0,squared/32768.-mean*mean)),edges/32512.);
        }
        private long flightStart,flightBase,changeBase;
        private void excludeHold(long nanos){
            // Elapsed survey time and reported FPS only include active flight.
            if(flightStart!=0)flightStart=Math.min(System.nanoTime(),flightStart+nanos);
            due=0;report=System.nanoTime();draws=changed=0;
        }
        private boolean sampled,inTransit;
        private volatile Flyover flyover;
        // The WebView is still loading when the first empty GL frame arrives.
        // Keep the staged renderer private until it has a real route to draw.
        private Flyover stagedFlyover;
        private Flyover prepareFlyover(){
            long begin=System.nanoTime();
            Flyover renderer=new Flyover();
            Log.i("RealityGL","Flyover programs and grid ready in "+((System.nanoTime()-begin)/1_000_000)+" ms");
            return renderer;
        }
        private void renderFlight(){
            long now=pace();
            final boolean cold=flyover==null;
            // terrain() publishes the destination pose before clearing leg.
            // Read the volatile fields in reverse order after pacing so an
            // arrival during the wait cannot pair a stale origin with no leg.
            SurveyLeg path=leg;
            Flyover.Pose pose=flight;
            if(pose==null)return;
            if(path!=null){
                SurveyLeg.Fix q=path.sample(now);
                pose=new Flyover.Pose(q.key(),(float)q.x(),(float)q.altitude(),(float)q.z(),(float)q.heading(),0,
                    (float)q.bank(),(float)q.yaw(),0,q.zoom(),q.lens(),now,
                    new Flyover.Link((float)q.lat(),(float)q.lon(),(float)q.blend()),false,0);
            }
            boolean change=!pose.id().equals(drawnRoute);
            try{
                if(cold){
                    if(stagedFlyover==null)stagedFlyover=prepareFlyover();
                    if(heritage.has(pose.id())){
                        stagedFlyover.prepareGlobe(getContext().getAssets());
                        if(heritage.preparingFirst(pose.id()))return;
                    }
                    flyover=stagedFlyover;
                    stagedFlyover=null;
                }
                if(shipVao==0)loadShip();
                if(change || path!=null)flyover.prepareGlobe(getContext().getAssets());
                flyover.load(getContext().getAssets(),pose.id(),heritage);
                if(sweep!=null && change && heritage.modelHeight(pose.id())>0){
                    flyover.setStructure(SiteStructure.read(getContext().getAssets(),pose.id()));
                    Log.i("RealityGL","3D structure "+pose.id());
                }
            }catch(IOException e){throw new IllegalStateException("Missing flyover asset",e);}
            if(change){
                Log.i("RealityGL","Patch upload "+pose.id()+" "+((System.nanoTime()-now)/1_000_000)+" ms");
                flyover.orbitRadius=heritage.orbitRadius(pose.id());
                flyover.entryAltitude=heritage.entryAltitude(pose.id());
                flyover.structureHeight=heritage.modelHeight(pose.id());
                Log.i("RealityGL","Native flyover "+pose.id());
                ready=false;drawnRoute=pose.id();
                flightStart=System.nanoTime();flightBase=renderedFrames;changeBase=movingFrames;sampled=false;
            }
            HeritageTour.MapPhoto map=heritage.takeMap();
            if(map!=null){flyover.setMap(map);heritage.release(map.bitmap());}
            if(inTransit && pose.link()==null){
                Log.i("RealityGL","Arrived "+pose.id());
                flightStart=System.nanoTime();flightBase=renderedFrames;changeBase=movingFrames;sampled=false;
            }
            inTransit=pose.link()!=null;
            // During cruise the local terrain is invisible. Stage at most
            // one more high-bandwidth upload per frame after switching patches.
            if(!change){
                SiteStructure model=heritage.takeStructure(pose.id());
                if(model!=null){
                    flyover.setStructure(model);
                    Log.i("RealityGL","3D structure "+pose.id());
                }else{
                    HeritageTour.Detail detail=heritage.takeDetail(pose.id());
                    if(detail!=null){flyover.setDetail(detail);heritage.release(detail.bitmap());}
                    else{
                        HeritageTour.Photo photo=heritage.takePhoto(pose.id());
                        if(photo!=null){flyover.replace(photo.bitmap());heritage.release(photo.bitmap());}
                    }
                }
            }
            if(cold){
                long initialized=System.nanoTime();
                Log.i("RealityGL","Flight assets ready in "+((initialized-now)/1_000_000)+" ms");
                now=initialized;due=now+FRAME_NS;
            }
            flownAltitude=flyover.draw(pose,width,height,shipVao,shipCount,shipIndexType,now,change);
            glInvalidateFramebuffer(GL_FRAMEBUFFER,1,transientDepth,0);
            if(sampleFence==0 && !inTransit && !sampled && pose.id().startsWith("unesco-") && now-flightStart>10_000_000_000L){
                sampled=true;
                String evidence=pose.id()+","+((now-flightStart)/1_000_000)+","+(renderedFrames-flightBase)+","+
                    (movingFrames-changeBase)+","+width+","+height+","+(flyover.detailLevel>0?"imagery-z"+flyover.detailLevel:flyover.photo?"imagery":"relief")+"\n";
                captureRelief(pose.id(),evidence);
            }
            clearance=flyover.clearance;
            // Give the compositor a stable target during guided flight.
            // Allow part of a refresh for GPU jitter without buffering input.
            if(!uncapped && !terrainPass && presentTimed && (path!=null || pose.guided()) && now>=interactUntil && due>System.nanoTime()){
                presentTimed=android.opengl.EGLExt.eglPresentationTimeANDROID(
                    android.opengl.EGL14.eglGetCurrentDisplay(),
                    android.opengl.EGL14.eglGetCurrentSurface(android.opengl.EGL14.EGL_DRAW),due+FRAME_NS*3/8);
            }
            recordFrame(now,flyover.drawX,flownAltitude,flyover.drawZ);
            if(sweep!=null)sweep.sample(now,width,height);
        }
        private void presentGuidedFrame(long now){
            if(!uncapped && !terrainPass && presentTimed && now>=interactUntil && due>System.nanoTime()){
                presentTimed=android.opengl.EGLExt.eglPresentationTimeANDROID(
                    android.opengl.EGL14.eglGetCurrentDisplay(),
                    android.opengl.EGL14.eglGetCurrentSurface(android.opengl.EGL14.EGL_DRAW),due+FRAME_NS*3/8);
            }
        }
        private PlanetPass planetPass;
        private final float[] planetSample=new float[PlanetFrames.WIDTH];
        private void renderPlanet(){
            try{
                if(planetPass==null){
                    if(flyover!=null)flyover.releaseEarth();
                    if(stagedFlyover!=null)stagedFlyover.releaseEarth();
                    planetPass=new PlanetPass(getContext().getAssets());
                    if(flyover==null && stagedFlyover==null)stagedFlyover=prepareFlyover();
                    if(shipVao==0)loadShip();
                }
                long now=pace();
                PlanetFrames active=planetPose;
                if(active==null)return;
                float[] pose=planetSample;
                boolean more=active.sample(now,pose);
                planetPass.draw(pose);
                if(pose[55]>0)(flyover!=null?flyover:stagedFlyover).drawPlanetShip(width,height,shipVao,shipCount,shipIndexType);
                glInvalidateFramebuffer(GL_FRAMEBUFFER,1,transientDepth,0);
                presentGuidedFrame(now);
                drawnPlanet=(int)pose[53];
                recordFrame(now,pose[52],pose[53],pose[54]);drawnRoute="planets";
                if(more && active==planetPose)requestRender();
            }catch(IOException|RuntimeException e){
                Log.w("RealityGL","Planet pass failed",e);planetFailed=true;planetPose=null;
            }
        }
        private OrbitPass orbitPass;
        private void renderOrbit(OrbitPass.Frame frame){
            try{
                if(flyover==null && stagedFlyover==null)stagedFlyover=prepareFlyover();
                (flyover!=null?flyover:stagedFlyover).prepareGlobe(getContext().getAssets());
                if(orbitPass==null){
                    orbitPass=new OrbitPass(skyData);
                    Log.i("RealityGL","Earth orbit ready");
                }
                long now=pace();
                float time=frame.seconds()+(now-frame.stamp())*2.5e-8f;
                orbitPass.draw(frame,time);
                // Orbit clears depth on every draw. Avoid a full 1080p depth store.
                glInvalidateFramebuffer(GL_FRAMEBUFFER,1,transientDepth,0);
                presentGuidedFrame(now);
                recordFrame(now,(frame.mask()&3)==0?0:time,frame.matrices()[0],frame.matrices()[1]);
                drawnRoute="orbit";
            }catch(IOException|RuntimeException e){
                orbitFailed=true;orbitFrame=null;Log.w("RealityGL","Orbit unavailable",e);
            }
        }
        @Override public void onDrawFrame(GL10 gl){

            if(episode!=null){
                long now=pace();
                try {episode.draw(now,width,height);}
                catch(Exception e){Log.e("AstrariumLula","Cue draw failed",e);return;}
                recordFrame(now,episode.position(),0,0);
                return;
            }
            if(sampleFence!=0)collectRelief();
            Packet scenePacket=packet;
            terrainPass=planetPose==null && orbitFrame==null &&
                (flight!=null || (scenePacket!=null && !scenePacket.held && !scenePacket.subsurface));
            if(planetPose!=null && width>0 && height>0){renderPlanet();return;}
            if(flight!=null && width>0 && height>0){renderFlight();return;}
            Packet batch=packet;
            if(width==0 || height==0)return;
            OrbitPass.Frame orbit=orbitFrame;
            if(orbit!=null){renderOrbit(orbit);return;}
            if(batch==null){
                if(!sceneLoaded && flyover==null && stagedFlyover==null && gl!=null){
                    stagedFlyover=prepareFlyover();
                    try{if(shipVao==0)loadShip();}
                    catch(IOException e){Log.w("RealityGL","Ship preload unavailable",e);}
                }
                return;
            }
            if(!sceneLoaded)loadScene();
            if(!drawnRoute.equals("site"))ready=false;
            FrameProbe test=probe;
            if(test!=null)test.entered(System.nanoTime());
            long now=pace();
            if(test!=null && test.replay())return;
            // Android can wait for a writable window buffer at the first
            // framebuffer operation. Sample motion after that wait.
            if(batch.subsurface)glClearColor(.012f,.07f,.14f,1);else glClearColor(.74f,.82f,.89f,1);
            glClear(GL_COLOR_BUFFER_BIT|GL_DEPTH_BUFFER_BIT);
            if(test!=null)test.mark(0);
            Packet latest=packet;
            if(latest!=null)batch=latest;
            long poseTime=System.nanoTime();
            if(batch.poses==null){
                track.sample(batch.time(poseTime),q);
            }else{
                int last=batch.poses.length/13-1;
                double frame=Math.min(last,(poseTime-batch.stamp)*1e-9*15);
                int i=Math.min(last-1,(int)frame)*13;
                float t=(float)frame-i/13;
                float[] a=batch.poses;
                for(int j=0;j<13;j++)q[j]=a[i+j]+t*(a[i+j+13]-a[i+j]);
            }
            float sx=q[0],sy=q[1],sz=q[2],ex=q[3],ey=q[4],ez=q[5],tx=q[6],ty=q[7],tz=q[8];
            float dx=q[9],dy=q[10],dz=q[11],scale=batch.subsurface?1:q[12];
            // Camera in survey coordinates of the north stair. Only discard
            // the plaza once the eye has cleared the entrance lintel.
            float along=.406737f*ex-.913545f*ez, across=-.913545f*ex-.406737f*ez;
            boolean enclosed=along>0 && along<27 && ey>0 && ey<20 &&
                (Math.abs(across)<.9f || (along>22 && across>0 && across<6.6f)) &&
                (batch.poses==null ? batch.time(poseTime)>track.timeAt(0) : !isAttachedToWindow());
            // On the packed 16:9 route the stair and entrance already cover
            // the frame before crossing the lintel. The chamber bitset itself
            // only covers the original interior, so retain all entrance blocks.
            boolean approach=matchedTrack && batch.poses==null && width*9==height*16 &&
                batch.time(poseTime)>=track.timeAt(0) && along>=27 && along<80;
            boolean doorway=approach && along<33 && across>5 && across<6.6f && ey>0 && ey<4;
            enclosed|=doorway;
            Matrix.perspectiveM(proj,0,68,(float)width/height,ey>20?1f:.035f,enclosed?36:5000);
            float fx=tx-ex,fy=ty-ey,fz=tz-ez;
            float fl=(float)Math.sqrt(fx*fx+fy*fy+fz*fz);
            fx/=fl;fy/=fl;fz/=fl;
            float rxCam=-fz,rzCam=fx;
            float hl=(float)Math.sqrt(rxCam*rxCam+rzCam*rzCam);
            if(hl<.015f){rxCam=-dz;rzCam=dx;hl=(float)Math.sqrt(rxCam*rxCam+rzCam*rzCam);}
            if(hl<.0001f){rxCam=1;rzCam=0;hl=1;}
            rxCam/=hl;rzCam/=hl;
            float ux=-rzCam*fy,uy=rzCam*fx-rxCam*fz,uz=rxCam*fy;
            Matrix.setLookAtM(view,0,ex,ey,ez,tx,ty,tz,ux,uy,uz);
            Matrix.multiplyMM(vp,0,proj,0,view,0);frustum();
            glUseProgram(program);glUniformMatrix4fv(uVP,1,false,vp,0);
            Matrix.setIdentityM(model,0);glUniformMatrix4fv(uModel,1,false,model,0);
            glUniform3f(uEye,ex,ey,ez);

            boundTerrain=0;
            boolean insideShaft=ey<9.1f && Math.abs(ex+226.765f)<.5f && Math.abs(ez-175.04f)<.5f;
            // Ship local +X points along the flight direction.
            float len=(float)Math.sqrt(dx*dx+dy*dy+dz*dz);
            if(len>0){dx/=len;dy/=len;dz/=len;}
            float rx=-dz,rz=dx,rl=(float)Math.sqrt(rx*rx+rz*rz);
            if(rl<.001f){rx=rxCam;rz=rzCam;}else{rx/=rl;rz/=rl;}
            // +X nose, +Z starboard. Up is starboard cross forward.
            float vx=-dy*rz,vy=dx*rz-dz*rx,vz=dy*rx;
            float s=scale*.25f;
            model[0]=dx*s;model[1]=dy*s;model[2]=dz*s;
            model[4]=vx*s;model[5]=vy*s;model[6]=vz*s;
            model[8]=rx*s;model[9]=0;model[10]=rz*s;
            model[12]=sx;model[13]=sy;model[14]=sz;
            glUniformMatrix4fv(uModel,1,false,model,0);glUniform1i(uKind,8);
            glBindVertexArray(shipVao);glDrawElements(GL_TRIANGLES,shipCount,shipIndexType,0);
            if(batch.subsurface){
                drawCenote(q[12],ex,ey,ez);
                glInvalidateFramebuffer(GL_FRAMEBUFFER,1,transientDepth,0);
                recordFrame(now,ex,ey,ez);drawnRoute="site";
                return;
            }
            if(test!=null)test.mark(1);
            boundTerrain=0;
            Matrix.setIdentityM(model,0);
            glUniformMatrix4fv(uModel,1,false,model,0);
            if(enclosed){
                glUseProgram(indoor);
                glUniformMatrix4fv(indoorVP,1,false,vp,0);
                glUniform3f(indoorEye,ex,ey,ez);
            }
            if(approach && !doorway){
                // Establish foreground depth before drawing the plaza.
                glEnable(GL_CULL_FACE);
                glUseProgram(plazaProgram);
                glUniformMatrix4fv(plazaVP,1,false,vp,0);
                glUniform3f(plazaEye,ex,ey,ez);
                glUniform1i(plazaKind,2);
                for(Part p:chambers)if(p.masonry && visible(p))drawTerrain(p,false);
                glDisable(GL_CULL_FACE);
                for(Part p:chambers){
                    if(p.kind!=2 || p.masonry || !visible(p))continue;
                    float ax=p.x-ex,az=p.z-ez,limit=p.r+850;
                    if(ax*ax+az*az<=limit*limit)drawTerrain(p,false);
                }
                for(Part p:plaza){
                    if((p.kind!=1 && p.kind!=9) || !visible(p))continue;
                    float ax=p.x-ex,az=p.z-ez,limit=p.r+850;
                    if(ax*ax+az*az>limit*limit)continue;
                    glUniform1i(plazaKind,p.kind);
                    drawTerrain(p,false);
                }
                glUseProgram(program);
            }
            int chamberBit=enclosed && !doorway && width*9==height*16?1<<(int)along:0;
            // Let depth rejection cover the plaza under the pyramid before
            // submitting the ground, forest and distant site geometry.
            boolean overhead=!enclosed && osario!=null && fy<-.78f &&
                Math.abs(ex-osario.x)<18 && Math.abs(ez-osario.z)<18 && visible(osario);
            if(overhead){
                glUseProgram(shaftProgram);
                glUniformMatrix4fv(shaftVP,1,false,vp,0);
                glUniform3f(shaftEye,ex,ey,ez);
                // Cull only the outward-wound solid blocks. Below the
                // lining the camera sees the interior of a two-sided shell.
                glBindVertexArray(osario.array);
                boundTerrain=osario.array;
                int blocks=TerrainData.OSARIO_BLOCK_INDICES;
                glEnable(GL_CULL_FACE);
                glCullFace(GL_BACK);
                glDrawElements(GL_TRIANGLES,blocks,terrainType,osario.offset);
                glDisable(GL_CULL_FACE);
                int indexBytes=terrainType==GL_UNSIGNED_SHORT?2:4;
                glDrawElements(GL_TRIANGLES,osario.count-blocks,terrainType,osario.offset+blocks*indexBytes);
                glUseProgram(program);
            }
            boolean culling=false;
            for(Part p:enclosed?chambers:approach?plaza:parts){
                if(approach && !doorway && (p.kind==1 || p.kind==9))continue;
                if(overhead && p==osario)continue;
                if(chamberBit!=0 && (p.chamberMask&chamberBit)==0)continue;
                if(p.kind==3||p.kind==7||p.kind==11||p.kind==12)continue;
                if(insideShaft && p.kind!=10)continue;
                float ax=p.x-ex,az=p.z-ez,limit=p.r+(p.kind==13?12:850);
                if(ax*ax+az*az>limit*limit||!visible(p))continue;
                if(culling!=p.masonry){
                    culling=p.masonry;
                    if(culling)glEnable(GL_CULL_FACE);else glDisable(GL_CULL_FACE);
                }
                glUniform1i(enclosed?indoorKind:uKind,p.kind);drawTerrain(p,false);
            }
            if(culling)glDisable(GL_CULL_FACE);
            if(test!=null)test.mark(2);
            if(!insideShaft && !enclosed){
                glUseProgram(forestProgram);
                glUniformMatrix4fv(forestVP,1,false,vp,0);
                glUniform3f(forestEye,ex,ey,ez);
                int current=-1;
                for(Part p:vegetation){
                    float ax=p.x-ex,az=p.z-ez,limit=p.r+(p.kind==12?175:p.kind==3?420:850);
                    if((p.kind!=7&&ax*ax+az*az>limit*limit)||!visible(p))continue;
                    if(p.kind==11){
                        glUseProgram(groundProgram);
                        glUniformMatrix4fv(groundVP,1,false,vp,0);
                        drawTerrain(p,false);
                        glUseProgram(forestProgram);
                        continue;
                    }
                    if(current!=p.kind){current=p.kind;glUniform1i(forestKind,current);}
                    float ay=p.y-ey;
                    boolean distant=p.farCount>0 && ax*ax+ay*ay+az*az>(p.r+100)*(p.r+100);
                    drawTerrain(p,distant);
                }
            }
            glBindVertexArray(0);
            if(test!=null)test.mark(3);
            // Draw at far depth after opaque geometry. Skip the pass entirely
            // when the upper edge of the camera is pointed into the ground.
            if(!insideShaft && !enclosed && fy+uy/proj[5]>-.05f){
                glUseProgram(skyProgram);
                glUniformMatrix4fv(skyView,1,false,view,0);
                glUniform2f(skyExtent,1f/proj[0],1f/proj[5]);
                glDrawArrays(GL_TRIANGLES,0,3);
            }
            FlightHud.State overlay=instruments;
            if(overlay!=null && now-overlay.stamp<11_000_000_000L){
                hud.draw(overlay,stats,batch.held);
                if(!front)post(()->{
                    if(!front && instruments!=null && isAttachedToWindow()){
                        setZOrderOnTop(true);front=true;Log.i("RealityGL","Native instruments active");
                    }
                });
            }else if(front)revealControls();
            glInvalidateFramebuffer(GL_FRAMEBUFFER,1,transientDepth,0);
            if(test!=null)test.afterDraw();
            recordFrame(now,ex,ey,ez);drawnRoute="site";
        }
        private long pace(){
            long entry=System.nanoTime();
            // Leave swap and display synchronization intact during profiling.
            if(uncapped || terrainPass){due=0;return entry;}
            long wait=due-entry;
            if(wait>0)java.util.concurrent.locks.LockSupport.parkNanos(wait);
            long now=System.nanoTime();
            // Keep a stable 30 Hz phase through normal jitter. After a long
            // compositor stall, skip missed ticks instead of scheduling a burst.
            long late=now-due;
            due=(due==0 || late>=FRAME_NS)?now+FRAME_NS:Math.max(now+FRAME_NS/2,due+FRAME_NS);
            return now;
        }
        private int previousSubmissions;
        private void recordFrame(long now,float ex,float ey,float ez){
            draws++;renderedFrames++;
            if(ex!=oldX||ey!=oldY||ez!=oldZ){changed++;movingFrames++;oldX=ex;oldY=ey;oldZ=ez;}

            if(!ready){report=now;stats=width+"×"+height+" · GLES";draws=changed=0;ready=true;}
            if(now-report>=1_000_000_000L){
                float fps=draws*1e9f/(now-report);
                stats=String.format(Locale.US,"%d×%d · %.1f FPS",width,height,fps);
                int submitted=curveSubmissions;
                Log.i("RealityGL",stats+" draws="+draws+" changed="+changed+" curves="+(submitted-previousSubmissions));
                previousSubmissions=submitted;
                report=now;draws=changed=0;
            }
        }
        private final float[] q=new float[13];
    }
}
