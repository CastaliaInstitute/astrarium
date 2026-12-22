package institute.castalia.astrarium.projector;

import android.content.res.AssetManager;
import android.graphics.*;
import android.util.Log;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;
import org.json.*;

/** Device-local route and live World Imagery for the current view only. */
final class HeritageTour {
    private final Map<String,byte[]> properties=new HashMap<>();
    private final List<String> route=new ArrayList<>();
    private final android.util.LruCache<String,JSONObject> decoded=new android.util.LruCache<>(8);
    private JSONObject siteFor(String key){
        if(key==null)return null;
        JSONObject cached=decoded.get(key);
        if(cached!=null)return cached;
        byte[] bytes=properties.get(key);
        if(bytes==null)return null;
        try{
            JSONObject item=new JSONObject(new String(bytes,StandardCharsets.UTF_8));
            decoded.put(key,item);
            return item;
        }catch(JSONException bad){
            Log.w("RealityGL","Invalid site "+key,bad);
            return null;
        }
    }
    private final AssetManager assets;
    private volatile SiteStructure structure;
    SiteStructure takeStructure(String id){
        SiteStructure value=structure;
        if(value==null || !id.equals(value.key))return null;
        structure=null;
        return value;
    }
    float modelHeight(String key){
        JSONObject site=siteFor(key);
        return site==null?0:(float)site.optDouble("modelHeight",0);
    }
    static ExecutorService background(String name){
        return Executors.newSingleThreadExecutor(task->new Thread(()->{
            android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND);
            task.run();
        },name));
    }
    private final ExecutorService network=background("AtlasOverview");
    private volatile String requested="";
    private final AtomicReference<Photo> pending=new AtomicReference<>();
    private final AtomicReference<Flyover.Terrain> terrain=new AtomicReference<>();
    private final AtomicReference<Flyover.Terrain> spare=new AtomicReference<>();
    Flyover.Terrain takeTerrain(String id){
        Flyover.Terrain item=terrain.get();
        return item!=null && id.equals(item.id) && terrain.compareAndSet(item,null)?item:null;
    }
    void releaseTerrain(Flyover.Terrain item){
        item.clear();
        spare.compareAndSet(null,item);
    }
    // A slow imagery request must not block local DEM preparation. The
    // single worker owns its scratch terrain until publication.
    private final ExecutorService terrainWorker=background("AtlasTerrain");
    private volatile String terrainTarget="";
    private volatile Future<?> terrainJob;
    private volatile long terrainStart;
    // The GL thread polls during launch. Keep the current view visible instead
    // of racing the worker with another DEM decode on the GL thread.
    boolean preparingFirst(String key){
        Future<?> job=terrainJob;
        return key.equals(terrainTarget) && job!=null && !job.isDone() && System.nanoTime()-terrainStart<2_000_000_000L;
    }
    void prepareStop(int index){
        if(index>=0 && index<route.size())stageTerrain(route.get(index));
    }
    private void stageTerrain(String key){
        if(key.equals(terrainTarget) || !has(key) || terrainWorker.isShutdown())return;
        terrainTarget=key;
        terrainStart=System.nanoTime();
        long start=terrainStart;
        terrainJob=terrainWorker.submit(()->{
            if(!key.equals(terrainTarget))return;
            prepareTerrain(key);
            Log.i("RealityGL","Terrain worker "+key+" "+((System.nanoTime()-start)/1_000_000)+" ms");
        });
    }
    private void prepareTerrain(String key){
        Flyover.Terrain next=spare.getAndSet(null);
        if(next==null)next=new Flyover.Terrain();
        try{
            next.prepare(assets,key);
            if(!key.equals(terrainTarget)){releaseTerrain(next);return;}
            Flyover.Terrain old=terrain.getAndSet(next);
            if(old!=null)releaseTerrain(old);
        }catch(IOException failed){
            releaseTerrain(next);
            Log.w("RealityGL","Terrain prefetch unavailable for "+key,failed);
        }
    }
    private final ExecutorService closeWorker=background("AtlasDetail");
    private final java.util.concurrent.atomic.AtomicReference<Detail> detail=new java.util.concurrent.atomic.AtomicReference<>();
    private volatile String focus="",loadedDetail="";
    void stageNext(String current,String next){
        stageTerrain(next);
        // Never cancel a close-up that is still loading for the visible site.
        if(current.equals(loadedDetail) && current.equals(focus))approach(next);
    }
    record Detail(String key,Bitmap bitmap,float width,int level) {}
    Detail takeDetail(String key){
        Detail d=detail.get();
        return d!=null && key.equals(d.key) && detail.compareAndSet(d,null)?d:null;
    }
    // Download only the active approach. A smaller, denser texture is
    // registered to the same local origin as the terrain and wide imagery.
    void approach(String key){
        JSONObject site=siteFor(key);
        if(site==null || key.equals(focus) || closeWorker.isShutdown())return;
        stageTerrain(key);
        focus=key;
        closeWorker.execute(()->{
            if(!key.equals(focus))return;
            if(site.has("modelHeight"))try{
                SiteStructure model=SiteStructure.read(assets,key);
                if(key.equals(focus))structure=model;
            }catch(IOException failure){Log.w("RealityGL","Cannot decode "+key,failure);}
            double lat=site.optDouble("latitude");
            double width=orbitRadius(key)*3.8;
            double world=40030174*Math.cos(Math.toRadians(lat));
            int best=Math.min(19,(int)Math.floor(Math.log(5.75*world/width)/Math.log(2)));
            for(int z=best;z>=best-2 && key.equals(focus);z--){
                try{
                    JSONObject area=new JSONObject().put("latitude",lat).put("longitude",site.getDouble("longitude"))
                        .put("zoom",z-1).put("span",width);
                    Bitmap b=imagery("close"+key,area);
                    if(b==null)continue;
                    if(!key.equals(focus)){release(b);return;}
                    Detail old=detail.getAndSet(new Detail(key,b,(float)width,z));
                    if(old!=null)release(old.bitmap);
                    loadedDetail=key;
                    Log.i("RealityGL","Detail "+key+" z"+z+" "+b.getWidth()+"px over "+Math.round(width)+"m");
                    return;
                }catch(Exception unavailable){Log.i("RealityGL","No close tile "+key+" z"+z);}
            }
        });
    }
    // Only keep the current site and the connecting corridor. Encode on the
    // imagery worker before the render thread takes ownership of the bitmap.
    private record Chart(String key,String data) {}
    private volatile Chart siteChart,routeChart;
    String chart(String key){
        Chart c=key.startsWith("path")?routeChart:siteChart;
        return c!=null && c.key.equals(key)?c.data:"";
    }
    // Workers own their individual decoded tiles. Return a finished atlas
    // only after GLUtils has copied its pixels. Retain at most one per size.
    private final AtomicReference<Bitmap> closePixels=new AtomicReference<>(),widePixels=new AtomicReference<>();
    private final ThreadLocal<BitmapFactory.Options> decode=ThreadLocal.withInitial(()->{
        BitmapFactory.Options opts=new BitmapFactory.Options();
        opts.inMutable=true;
        opts.inTempStorage=new byte[16384];
        return opts;
    });
    void release(Bitmap b){
        if(network.isShutdown() || (requested.isEmpty() && focus.isEmpty() && mapKey.isEmpty()) || !(b.getWidth()==1024?closePixels:widePixels).compareAndSet(null,b))b.recycle();
    }
    // The chart is encoded by the single overview worker only.
    private Bitmap small;
    private final ByteArrayOutputStream bytes=new ByteArrayOutputStream(65536);
    private Chart thumbnail(String key,Bitmap bitmap,JSONObject item)throws JSONException{
        if(small==null)small=Bitmap.createBitmap(384,384,Bitmap.Config.ARGB_8888);
        new Canvas(small).drawBitmap(bitmap,null,new Rect(0,0,384,384),new Paint(Paint.FILTER_BITMAP_FLAG));
        bytes.reset();
        small.compress(Bitmap.CompressFormat.JPEG,82,bytes);
        return new Chart(key,item.getDouble("latitude")+"|"+item.getDouble("longitude")+"|"+
            item.getDouble("span")+"|"+android.util.Base64.encodeToString(bytes.toByteArray(),android.util.Base64.NO_WRAP));
    }
    record Photo(String id,Bitmap bitmap) {}
    record MapPhoto(Bitmap bitmap,float centerX,float centerY,float scale) {}
    private final AtomicReference<MapPhoto> corridor=new AtomicReference<>();
    private volatile String mapKey="";
    MapPhoto takeMap(){
        return corridor.getAndSet(null);
    }
    void prepare(String from,String to,double lat,double lon,double metres){
        String key="path"+from+to;
        if(key.equals(mapKey)||network.isShutdown())return;
        mapKey=key;
        if(metres>5500000)return;
        network.execute(()->{
            if(!key.equals(mapKey))return;
            try{
                double rad=Math.toRadians(lat),width=40030174*Math.cos(rad);
                double span=Math.max(2500,metres);
                int zoom=Math.max(1,Math.min(14,(int)(Math.log(width*1.95/span)/Math.log(2))));
                JSONObject bounds=new JSONObject().put("latitude",lat).put("longitude",lon).put("zoom",zoom-1).put("span",span);
                Bitmap b=imagery(key,bounds);
                if(b!=null && key.equals(mapKey)){
                    float y=(float)(.5-Math.log(Math.tan(Math.PI/4+rad/2))/(2*Math.PI));
                    routeChart=thumbnail(key,b,bounds);
                    MapPhoto old=corridor.getAndSet(new MapPhoto(b,(float)(lon/360+.5),y,(float)(width/span)));
                    if(old!=null)release(old.bitmap);
                }else if(b!=null)release(b);
            }catch(Exception ex){Log.i("RealityGL","Using global Earth texture for leg");}
        });
    }
    HeritageTour(AssetManager assets){
        this.assets=assets;
        try(DataInputStream in=new DataInputStream(new BufferedInputStream(
                assets.open("scene/unesco/route.bin",AssetManager.ACCESS_STREAMING)))){
            int count=in.readInt();
            if(count<1||count>100000)throw new IOException("Invalid site count");
            for(int i=0;i<count;i++){
                String key=in.readUTF();
                int size=in.readInt();
                if(size<=0||size>1048576||properties.containsKey(key))throw new IOException("Invalid site record");
                byte[] data=new byte[size];
                in.readFully(data);
                properties.put(key,data);
                route.add(key);
            }
        }catch(FileNotFoundException absent){Log.i("RealityGL","No optional UNESCO pack");}
        catch(IOException e){Log.w("RealityGL","Invalid route",e);route.clear();properties.clear();}
        try{plates=assets.list("scene/unesco/specimens").length>0;}
        catch(IOException missing){plates=false;}
    }
    private boolean plates;
    boolean hasPlates(){return plates;}
    String directory(){
        try(InputStream in=assets.open("scene/unesco/directory.json");
            ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buffer=new byte[8192];
            for(int n;(n=in.read(buffer))!=-1;)out.write(buffer,0,n);
            return out.toString("UTF-8");
        }catch(IOException e){return "[]";}
    }
    String keyAt(int index){return route.get(index);}
    int size(){return route.size();}
    String row(int index){
        if(index<0||index>=route.size())return "";
        return new String(properties.get(route.get(index)),StandardCharsets.UTF_8);
    }
    SurveyLeg.Patch patch(String key){
        JSONObject site=siteFor(key);
        return new SurveyLeg.Patch(key,Math.toRadians(site.optDouble("latitude")),
            Math.toRadians(site.optDouble("longitude")),site.optDouble("span"));
    }
    float entryAltitude(String key){
        JSONObject site=siteFor(key);
        return site==null?0:(float)site.optDouble("orbitAltitude",site.optDouble("altitude",0));
    }
    float orbitRadius(String key){
        JSONObject site=siteFor(key);
        return site==null?0:(float)site.optDouble("orbitRadius",65);
    }
    boolean has(String key){return properties.containsKey(key);}
    // Only take published buffers. A worker still decoding a tile owns
    // its atlas until release(), which drops it when requests are idle.
    void leaveEarth(){
        requested=focus=mapKey=terrainTarget=loadedDetail="";
        structure=null;siteChart=routeChart=null;
        Flyover.Terrain next=terrain.getAndSet(null);
        if(next!=null)next.clear();
        spare.set(null);
        Photo photo=pending.getAndSet(null);
        if(photo!=null)photo.bitmap.recycle();
        Detail local=detail.getAndSet(null);
        if(local!=null)local.bitmap.recycle();
        MapPhoto path=corridor.getAndSet(null);
        if(path!=null)path.bitmap.recycle();
        Bitmap close=closePixels.getAndSet(null),wide=widePixels.getAndSet(null);
        if(close!=null)close.recycle();
        if(wide!=null)wide.recycle();
    }
    void close(){requested=focus=mapKey=terrainTarget="";terrainWorker.shutdownNow();network.shutdownNow();closeWorker.shutdownNow();}
    Photo takePhoto(String key){
        Photo pic=pending.get();
        return pic!=null && key.equals(pic.id) && pending.compareAndSet(pic,null)?pic:null;
    }
    void request(String key){
        if(key.isEmpty())focus=terrainTarget="";
        if(key.equals(requested))return;
        requested=key;
        JSONObject item=siteFor(key);
        if(item==null||network.isShutdown())return;
        network.execute(()->{
            if(!key.equals(requested))return;
            try{
                Bitmap b=imagery(key,item);
                if(b!=null && key.equals(requested)){
                    siteChart=thumbnail(key,b,item);
                    Photo old=pending.getAndSet(new Photo(key,b));
                    if(old!=null)release(old.bitmap);
                }else if(b!=null)release(b);
            }catch(Exception unavailable){Log.i("RealityGL","Relief only "+key+" "+unavailable.getClass().getSimpleName());}
        });
    }
    volatile boolean localOnly;
    private Bitmap imagery(String key,JSONObject item)throws Exception{
        if(localOnly)return null;
        int zoom=item.getInt("zoom")+1,n=1<<zoom;
        double lat=Math.toRadians(item.getDouble("latitude"));
        double x=(item.getDouble("longitude")/360+.5)*n;
        double y=(.5-Math.log(Math.tan(Math.PI/4+lat/2))/(2*Math.PI))*n;
        double span=item.getDouble("span")*n/(40030174*Math.cos(lat));
        double left=x-span/2,top=y-span/2;
        boolean close=key.startsWith("close");
        int size=close?1024:512;
        Bitmap map=(close?closePixels:widePixels).getAndSet(null);
        if(map==null)map=Bitmap.createBitmap(size,size,Bitmap.Config.ARGB_8888);
        else map.eraseColor(Color.TRANSPARENT);
        BitmapFactory.Options options=decode.get();
        boolean complete=false;
        try{
            Canvas canvas=new Canvas(map);
            Paint paint=new Paint(Paint.FILTER_BITMAP_FLAG);
            float scale=(float)(size/span);
            long deadline=System.nanoTime()+9_000_000_000L;
            for(int j=(int)Math.floor(top);j<top+span;j++)for(int i=(int)Math.floor(left);i<left+span;i++){
                if(!key.equals(close?"close"+focus:key.startsWith("path")?mapKey:requested)||System.nanoTime()>deadline)return null;
                URL url=new URL("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/"+zoom+"/"+j+"/"+Math.floorMod(i,n));
                HttpURLConnection c=(HttpURLConnection)url.openConnection();
                c.setReadTimeout(3000);c.setConnectTimeout(3000);c.setUseCaches(false);
                try(InputStream stream=c.getInputStream()){
                    if(c.getContentLength()==2521)return null;
                    Bitmap tile;
                    try{tile=BitmapFactory.decodeStream(stream,null,options);}
                    catch(IllegalArgumentException incompatible){
                        options.inBitmap=null;
                        return null;
                    }
                    if(tile==null || tile.getWidth()!=256 || tile.getHeight()!=256)return null;
                    options.inBitmap=tile;
                    float u=(float)(i-left)*scale,v=(float)(j-top)*scale;
                    canvas.drawBitmap(tile,null,new RectF(u,v,u+scale,v+scale),paint);
                }finally{c.disconnect();}
            }
            complete=true;
            return map;
        }finally{if(!complete)release(map);}
    }
}
