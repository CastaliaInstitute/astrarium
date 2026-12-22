package institute.castalia.nautilusgl;

import android.content.Context;
import android.graphics.Color;
import android.opengl.GLSurfaceView;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.FrameLayout;
import java.io.IOException;

/** Native world behind a transparent HTML interface. Camera and vehicle matrices arrive together. */
public final class WebSceneView extends FrameLayout implements NautilusRenderer.Scene {
    public interface World {
        void load(NautilusRenderer renderer) throws IOException;
        default void effects(NautilusRenderer renderer,float time,float rain,float immersion,float[] vehicle) {}
        default void prefetch(int id) {}
        default void parts(NautilusRenderer renderer,float[] matrices,int length) {}
        default void actors(NautilusRenderer renderer,float[] instances,int length) {}
        void draw(NautilusRenderer renderer, long timeNs, float[] vehicle);
    }

    private final GLSurfaceView surface;
    private final World world;
    private final float[] camera = new float[16];
    private final float[] pendingVehicle = new float[16];
    private final float[] vehicle = new float[16];
    private final float[] pendingActors=new float[64*11], actors=new float[64*11];
    private int actorLength,partLength,oldPartLength;
    private final float[] nextParts=new float[8*16],oldParts=new float[8*16],parts=new float[8*16];
    private final float[] previousView=new float[16], blendedView=new float[16];
    private final float[] previousShip=new float[16], previousActors=new float[64*11];
    private final int[] priorIndex=new int[64];
    private float sceneTime,rainfall,wetness;
    private long received,interval;
    private boolean ready;
    private boolean showVehicle;

    public WebSceneView(Context context, WebView overlay, World world) {
        super(context);
        this.world = world;
        surface = new GLSurfaceView(context);
        surface.setEGLContextClientVersion(3);
        surface.getHolder().setFixedSize(1920,1080);
        surface.setRenderer(new NautilusRenderer(context.getAssets(),this));
        surface.setRenderMode(GLSurfaceView.RENDERMODE_WHEN_DIRTY);
        addView(surface);
        overlay.setBackgroundColor(Color.TRANSPARENT);
        overlay.addJavascriptInterface(new CameraBridge(), "NautilusGL");
        addView(overlay);
    }

    public final class CameraBridge {
        @JavascriptInterface public void prefetch(int id) {
            if(id>=0 && id<4096)surface.queueEvent(()->world.prefetch(id));
        }
        @JavascriptInterface public void camera(float[] view) {
            submit(view,null);
        }
        @JavascriptInterface public void submit(float[] view,float[] instances) {
            submitParts(view,instances,null);
        }
        @JavascriptInterface public void submitParts(float[] view,float[] instances,float[] matrices) {
            submitScene(view,instances,matrices,0,0,0);
        }
        @JavascriptInterface public void submitScene(float[] view,float[] instances,float[] matrices,
                                                     float time,float rain,float wet) {
            if(Float.isNaN(time)||Float.isInfinite(time)||!(rain>=0&&rain<=1&&wet>=0&&wet<=1))return;
            if(matrices!=null){
                if(matrices.length>nextParts.length||matrices.length%16!=0)return;
                for(float value:matrices)if(Float.isInfinite(value)||Float.isNaN(value))return;
            }
            if(instances!=null){
                if(instances.length>pendingActors.length||instances.length%11!=0)return;
                for(float value:instances)if(Float.isInfinite(value)||Float.isNaN(value))return;
            }
            if (view == null || (view.length != 16 && view.length != 32)) return;
            for (float value : view) if (Float.isNaN(value) || Float.isInfinite(value)) return;
            synchronized (camera) {
                sceneTime=time;
                rainfall=rain;
                wetness=wet;
                long now=System.nanoTime();
                long elapsed=now-received;
                received=now;
                // Do not blend across teleports, long stalls or vehicle changes.
                interval=instances!=null && ready && elapsed<150_000_000L &&
                        showVehicle==(view.length==32) && nearbyView(camera,view) ? elapsed : 0;
                if(interval>0){
                    System.arraycopy(camera,0,previousView,0,16);
                    System.arraycopy(pendingVehicle,0,previousShip,0,16);
                    System.arraycopy(pendingActors,0,previousActors,0,actorLength);
                    for(int i=0;i<instances.length;i+=11){
                        int best=-1;
                        float closest=64;
                        for(int j=0;j<actorLength;j+=11){
                            if(instances[i]!=pendingActors[j])continue;
                            float dx=instances[i+2]-pendingActors[j+2],dz=instances[i+4]-pendingActors[j+4];
                            float d=dx*dx+dz*dz;
                            if(d<closest){best=j;closest=d;}
                        }
                        priorIndex[i/11]=best;
                    }
                }
                oldPartLength=partLength;
                System.arraycopy(nextParts,0,oldParts,0,partLength);
                partLength=matrices==null?0:matrices.length;
                if(partLength>0)System.arraycopy(matrices,0,nextParts,0,partLength);
                System.arraycopy(view,0,camera,0,16);
                showVehicle = view.length == 32;
                if (showVehicle) System.arraycopy(view,16,pendingVehicle,0,16);
                actorLength=instances==null?0:instances.length;
                if(actorLength>0)System.arraycopy(instances,0,pendingActors,0,actorLength);
                ready = true;
            }
            surface.requestRender();
        }
    }

    private static boolean nearbyView(float[] a,float[] b){
        // Recover eye position from the inverse rigid transform.
        float distance=0;
        for(int i=0;i<12;i+=4){
            float delta=0;
            for(int j=0;j<3;j++)delta+=a[i+j]*a[12+j]-b[i+j]*b[12+j];
            distance+=delta*delta;
        }
        return distance<64 && a[2]*b[2]+a[6]*b[6]+a[10]*b[10]>.998f;
    }

    private static void mix(float[] out,float[] a,float[] b,float t){
        for(int i=0;i<16;i++)out[i]=a[i]+t*(b[i]-a[i]);
    }

    @Override public void requestFrame(){ surface.requestRender(); }

    @Override public void load(NautilusRenderer renderer) throws IOException {
        world.load(renderer);
    }

    @Override public void render(NautilusRenderer renderer, long timeNs) {
        boolean visible;
        int count,length;
        float time,rain,wet;
        synchronized (camera) {
            if (!ready) return;
            time=sceneTime;
            rain=rainfall;
            wet=wetness;
            float t=interval==0?1:Math.max(0,Math.min(1,(timeNs-received)/(float)interval));
            if(t<1){
                mix(blendedView,previousView,camera,t);
                renderer.camera(blendedView);
                surface.requestRender();
            }else renderer.camera(camera);
            length=partLength;
            for(int i=0;i<length;i++)parts[i]=i<oldPartLength&&t<1
                ?oldParts[i]+t*(nextParts[i]-oldParts[i]):nextParts[i];
            count=actorLength;
            System.arraycopy(pendingActors,0,actors,0,count);
            visible = showVehicle;
            if (visible) {
                if(t<1)mix(vehicle,previousShip,pendingVehicle,t);
                else System.arraycopy(pendingVehicle,0,vehicle,0,16);
            }
            if(t<1)for(int i=0;i<count;i+=11){
                int j=priorIndex[i/11];
                if(j<0)continue;
                for(int k=1;k<6;k++)
                    actors[i+k]=previousActors[j+k]*(1-t)+actors[i+k]*t;
                float dot=0,norm=0;
                for(int k=6;k<10;k++)dot+=previousActors[j+k]*actors[i+k];
                for(int k=6;k<10;k++){
                    float v=previousActors[j+k]*(dot<0?t-1:1-t)+actors[i+k]*t;
                    actors[i+k]=v;
                    norm+=v*v;
                }
                float inv=1/(float)Math.sqrt(Math.max(norm,.0001f));
                for(int k=6;k<10;k++)actors[i+k]*=inv;
            }
        }
        renderer.immersion(wet);
        world.draw(renderer,timeNs,visible ? vehicle : null);
        world.parts(renderer,parts,length);
        world.actors(renderer,actors,count);
        if(rain>0||wet>0)world.effects(renderer,time,rain,wet,visible?vehicle:null);
    }

    public void pause() { surface.onPause(); }
    public void resume() { surface.onResume(); surface.requestRender(); }
}
