package institute.castalia.astrarium.projector;

import android.app.*;
import android.content.Context;
import android.graphics.*;
import android.hardware.display.*;
import android.media.*;
import android.net.Uri;
import android.os.*;
import android.util.Log;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.util.concurrent.atomic.*;

public class DisplayCheck extends Instrumentation {
    private static final String TAG="DisplayCheck";
    private Presentation dialog;
    private WebView web;
    private RealitySurface surface;
    private VirtualDisplay display;
    private MediaCodec encoder;
    private Surface output;
    private OutputStream video;
    private volatile String error;
    private final HandlerThread collector=new HandlerThread("DisplayFrames");
    private final AtomicInteger frames=new AtomicInteger();
    private volatile boolean ready;

    private volatile String state;
    private boolean control,unrecorded,profile,swapTrials,hint,handoff;
    private boolean flightWindow,buffers,temple,crossing,holdCheck,exitCheck;
    private DisplaySink sink;
    public void onCreate(Bundle args){
        exitCheck=args!=null && "true".equals(args.getString("exitCheck"));
        holdCheck=args!=null && "true".equals(args.getString("holdCheck"));
        crossing=args!=null && "true".equals(args.getString("crossing"));
        temple=args!=null && "true".equals(args.getString("temple"));
        buffers=args!=null && "true".equals(args.getString("buffers"));
        swapTrials=args!=null && "true".equals(args.getString("swapTrials"));
        hint=args!=null && "true".equals(args.getString("hint"));
        profile=args!=null && "true".equals(args.getString("profile"));
        handoff=args!=null && "true".equals(args.getString("handoff"));
        control=args!=null && "true".equals(args.getString("control"));
        unrecorded=args!=null && "true".equals(args.getString("unrecorded"));
        start();
    }
    private void open(){
        Context app=getTargetContext();
        collector.start();
        if(unrecorded || buffers){
            sink=new DisplaySink(new Handler(collector.getLooper()),frames);
            output=buffers?sink.openBuffers():sink.open();
        }else try{
            encoder=MediaCodec.createEncoderByType("video/avc");
            Log.i(TAG,"Encoder "+encoder.getName());
            MediaFormat format=MediaFormat.createVideoFormat("video/avc",1920,1080);
            format.setInteger(MediaFormat.KEY_BIT_RATE,8000000);
            format.setInteger(MediaFormat.KEY_FRAME_RATE,30);
            format.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL,2);
            format.setInteger(MediaFormat.KEY_COLOR_FORMAT,MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
            encoder.configure(format,null,null,MediaCodec.CONFIGURE_FLAG_ENCODE);
            video=new BufferedOutputStream(app.openFileOutput("display.h264",0));
            output=encoder.createInputSurface();
            encoder.start();
            new Handler(collector.getLooper()).post(()->{
                MediaCodec.BufferInfo info=new MediaCodec.BufferInfo();
                try{
                    while(true){
                        int index=encoder.dequeueOutputBuffer(info,1000000);
                        if(index<0)continue;
                        if(info.size>0){
                            java.nio.ByteBuffer data=encoder.getOutputBuffer(index);
                            byte[] bytes=new byte[info.size];
                            data.get(bytes);
                            video.write(bytes);
                            if((info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG)==0) frames.incrementAndGet();
                        }
                        encoder.releaseOutputBuffer(index,false);
                        if((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM)!=0)break;
                    }
                }catch(Exception e){error=e.toString();}
                finally{try{video.close();}catch(IOException ignored){}collector.quitSafely();}
            });
        }catch(IOException e){throw new IllegalStateException(e);}
        display=app.getSystemService(DisplayManager.class).createVirtualDisplay("Reality check",1920,1080,160,output,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY|DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION);
        if(display==null || display.getDisplay().getDisplayId()==Display.DEFAULT_DISPLAY)
            throw new IllegalStateException("Private display unavailable");
        dialog=new Presentation(app,display.getDisplay(),android.R.style.Theme_Material_NoActionBar_Fullscreen);
        dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);
        Context ctx=dialog.getContext();
        FrameLayout root=new FrameLayout(ctx);
        surface=new RealitySurface(ctx);
        web=new WebView(ctx){
            @Override public boolean gatherTransparentRegion(Region region){
                boolean opaque=super.gatherTransparentRegion(region);
                if(flightWindow && region!=null){
                    int w=getWidth(), h=getHeight();
                    region.op(w/5,h/4,4*w/5,3*h/4,Region.Op.UNION);
                    return false;
                }
                return opaque;
            }
        };
        web.setBackgroundColor(0);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.addJavascriptInterface(surface.bridge,"NautilusGL");
        web.setWebChromeClient(new WebChromeClient(){
            public boolean onConsoleMessage(ConsoleMessage m){
                if(m.messageLevel()==ConsoleMessage.MessageLevel.ERROR)Log.w(TAG,m.message().substring(0,Math.min(200,m.message().length())));
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){return req.isForMainFrame();}
            public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest req){
                Uri uri=req.getUrl();
                WebResourceResponse module=ProjectorActivity.bundledModule(ctx,uri);
                if(module!=null){
                    if(uri.getPath().endsWith("el-castillo.glb"))Log.i(TAG,"Bundled El Castillo");
                    return module;
                }
                if("https".equals(uri.getScheme()) && "astrarium.castalia.institute".equals(uri.getHost()) && uri.getPath().startsWith("/lcars/")){
                    String path=uri.getPath().substring(7);
                    String mime=path.endsWith(".html")?"text/html":path.endsWith(".css")?"text/css":"text/javascript";
                    try{return new WebResourceResponse(mime,"UTF-8",ctx.getAssets().open("displayCheck/"+path));}
                    catch(IOException ignored){}
                }
                return null;
            }
        });
        root.addView(surface,-1,-1);
        root.addView(web,-1,-1);
        dialog.setContentView(root);
        dialog.show();
        web.loadUrl("https://astrarium.castalia.institute/lcars/saucer-world.html?camera=reality&landmark=xibalba&dimension=reality&hy320=1&v=gles60");
    }
    private void probe(){
        web.evaluateJavascript("JSON.stringify([innerWidth,innerHeight,document.querySelector('#sceneDock')?.getBoundingClientRect().bottom,document.querySelector('#sceneState')?.textContent,document.querySelector('#renderStats')?.textContent])",
            v->{
                String actual=surface.renderStats();
                state=v+" native="+actual;
                Log.i(TAG,state);
                ready=v!=null && v.contains("Tour") && surface.nativeVisible() && actual.contains("FPS");
            });
    }
    String evaluate(String script)throws Exception {
        java.util.concurrent.CompletableFuture<String> answer=new java.util.concurrent.CompletableFuture<>();
        runOnMainSync(()->web.evaluateJavascript(script,answer::complete));
        return answer.get(exitCheck?45:10,java.util.concurrent.TimeUnit.SECONDS);
    }
    void awaitHud(boolean expected)throws Exception{
        for(int i=0;i<80 && surface.nativeVisible()!=expected;i++)Thread.sleep(100);
        if(surface.nativeVisible()!=expected)throw new IOException("Expected native HUD "+expected);
    }
    private long runStarted;
    private void checkpoint(String phase,Bundle values){
        // ADB can disappear during a run. Keep the last complete snapshot
        // in app-private storage without adding I/O to the timed frame loop.
        android.util.AtomicFile file=new android.util.AtomicFile(
            new File(getTargetContext().getFilesDir(),"display-check.json"));
        FileOutputStream out=null;
        try{
            org.json.JSONObject report=new org.json.JSONObject();
            report.put("started_ms",runStarted);
            report.put("phase",phase);
            for(String key:values.keySet())report.put(key,values.get(key));
            out=file.startWrite();
            out.write(report.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
            file.finishWrite(out);
        }catch(Exception e){
            if(out!=null)file.failWrite(out);
            Log.w(TAG,"Could not save display check",e);
        }
    }
    public void onStart(){
        Bundle result=new Bundle();
        int status=0;
        try{
            runStarted=System.currentTimeMillis();
            checkpoint("launch",result);
            long launch=System.nanoTime();
            runOnMainSync(this::open);
            for(int i=0;i<45 && !ready;i++){Thread.sleep(2000);runOnMainSync(this::probe);}
            result.putDouble("startup_seconds",(System.nanoTime()-launch)*1e-9);
            if(!ready)throw new IOException("No active tour "+state);
            checkpoint("ready",result);
            if(exitCheck){
                long exitStart=System.nanoTime();
                String released=evaluate("(()=>{const ready=!document.getElementById('world').dataset.loadingSite && !document.getElementById('visitLandmark').disabled;document.getElementById('xib-ship').click();return ready})()");
                awaitHud(false);
                result.putDouble("hud_exit_seconds",(System.nanoTime()-exitStart)*1e-9);
                String hidden=evaluate("document.getElementById('xib-flight').hidden");
                result.putDouble("web_response_seconds",(System.nanoTime()-exitStart)*1e-9);
                if(!"true".equals(released)||!"true".equals(hidden))throw new IOException("Exit blocked");
                boolean revealed=false;
                long deadline=exitStart+60_000_000_000L;
                while(System.nanoTime()<deadline){
                    if("true".equals(evaluate("getComputedStyle(document.getElementById('view')).opacity==='1'"))){
                        revealed=true;
                        break;
                    }
                    Thread.sleep(100);
                }
                if(!revealed)throw new IOException("Web canvas still hidden after exit");
                result.putDouble("canvas_reveal_seconds",(System.nanoTime()-exitStart)*1e-9);
                result.putString("exit","Startup gate released, flight controls closed and canvas revealed");
                status=-1;
                return;
            }
            if(hint)runOnMainSync(()->{
                flightWindow=true;
                web.getParent().requestTransparentRegion(web);
                web.requestLayout();
            });
            // Permit first-use text rasterization and shader compilation to
            // finish before timing the steady-state flight. Startup is logged.
            Thread.sleep(4000);
            if(!surface.nativeVisible())throw new IOException("Native HUD exited before timing");
            if(crossing){
                String selected=evaluate("(()=>{const m=document.getElementById('xib-site');const opt=new Option('Approach','176.95');m.add(opt);m.value=opt.value;m.onchange();opt.remove();return true})()");
                if(!"true".equals(selected))throw new IOException("Approach unavailable");
                result.putString("route","El Castillo from 1.05 seconds before entry");
            }else if(temple){
                String selected=evaluate("(()=>{const m=document.getElementById('xib-site');m.value='178';m.onchange();return m.value})()");
                if(!"\"178\"".equals(selected))throw new IOException("Temple route unavailable "+selected);
                result.putString("route","El Castillo passage");
            }
            FrameTiming timing=new FrameTiming(-1);
            if(profile)surface.probe=timing;
            if(sink!=null)sink.begin();
            long moving=surface.motionCount();
            int start=frames.get();long t=System.nanoTime();
            long lastMotion=moving, lastTime=t;
            double minimum=Double.POSITIVE_INFINITY;
            StringBuilder windows=new StringBuilder();
            for(int i=0;i<(temple?12:6);i++){
                Thread.sleep(5000);
                long current=surface.motionCount(), now=System.nanoTime();
                double rate=(current-lastMotion)*1e9/(now-lastTime);
                minimum=Math.min(minimum,rate);
                windows.append(String.format(java.util.Locale.US," %.2f",rate));
                lastMotion=current;
                lastTime=now;
            }
            result.putString("motion_windows","collector="+(buffers?"buffers":sink!=null?"texture":"encoder")+
                    " five_second_fps="+windows+" min="+minimum);
            double interval=(System.nanoTime()-t)/1e9;
            long moved=surface.motionCount()-moving;
            result.putString("display",state+" frames/s="+(frames.get()-start)/interval+
                    " moving="+moved+" moving/s="+moved/interval+" native="+surface.nativeVisible());
            if(!surface.nativeVisible() || moved==0)throw new IOException("No sustained native motion");
            if(sink!=null)result.putString("unrecorded",sink.end());
            if(error!=null || frames.get()<=start)throw new IOException("Display output "+error);
            if(profile){
                result.putString("default_timing",timing.report());
                // Alternate the swap interval while keeping the 30 Hz scene
                // clock and the live dashboard on the same private display.
                for(int round=0;swapTrials && round<4;round++){
                    timing=new FrameTiming(round%2);
                    surface.probe=timing;
                    sink.begin();
                    start=frames.get(); t=System.nanoTime();
                    Thread.sleep(10000);
                    double fps=(frames.get()-start)*1e9/(System.nanoTime()-t);
                    result.putString("trial"+round,"deliveries/s="+fps+" "+sink.end()+" "+timing.report());
                }
                surface.probe=null;
            }
            if(control){
                CachedFrame sample=new CachedFrame();
                surface.probe=sample;
                Thread.sleep(1500);
                if(!sample.valid)throw new IOException("Snapshot unavailable "+sample.error);
                start=frames.get();t=System.nanoTime();
                int before=sample.copies;
                Thread.sleep(10000);
                double seconds=(System.nanoTime()-t)/1e9;
                result.putString("control","cached draws/s="+(sample.copies-before)/seconds+
                    " captured/s="+(frames.get()-start)/seconds+" error="+sample.error);
                if(sample.error!=0)throw new IOException("GL error "+sample.error);
            }
            checkpoint("motion",result);
            if(holdCheck){
                String toggle="document.getElementById('xib-hold').click()";
                evaluate(toggle);
                Thread.sleep(2000);
                long heldPose=surface.motionCount(), heldDraw=surface.renderCount();
                Thread.sleep(6000);
                long updates=surface.renderCount()-heldDraw;
                if(surface.motionCount()!=heldPose || updates>22 || !surface.nativeVisible())
                    throw new IOException("Hold failed, updates="+updates);
                evaluate(toggle);
                Thread.sleep(3000);
                long resumed=surface.motionCount()-heldPose;
                if(resumed<2 || !surface.nativeVisible())throw new IOException("Resume failed");
                result.putString("hold","stationary for 6s, draws="+updates+" resumed poses in 3s="+resumed);
            }
            if(handoff){
                awaitHud(true);
                String open=evaluate("(()=>{const drawer=document.getElementById('navigationDrawer'); drawer.open=true;return drawer.open})()");
                awaitHud(false);
                String closed=evaluate("(()=>{const drawer=document.getElementById('navigationDrawer');drawer.open=false;return !drawer.open})()");
                awaitHud(true);
                if(!"true".equals(open)||!"true".equals(closed))throw new IOException("Drawer state mismatch");
                result.putString("handoff","native -> navigation -> native");
            }
            status=-1;
        }catch(Throwable e){result.putString("failure",Log.getStackTraceString(e));}
        finally{
            runOnMainSync(()->{
                if(dialog!=null)dialog.dismiss();
                if(web!=null)web.destroy();
                if(display!=null)display.release();
                if(output!=null)output.release();
            });
            if(sink!=null)sink.close();
            if(encoder!=null){
                try{encoder.signalEndOfInputStream();collector.join(3000);}catch(Exception ignored){}
                encoder.release();
            }
            collector.quitSafely();
            checkpoint(status==-1?"passed":"failed",result);
            finish(status,result);
        }
    }
}
