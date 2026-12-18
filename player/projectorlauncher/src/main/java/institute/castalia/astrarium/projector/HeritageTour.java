package institute.castalia.astrarium.projector;

import android.content.res.AssetManager;
import android.graphics.*;
import android.util.Log;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/** Device-local route and live World Imagery for the current view only. */
final class HeritageTour {
    private final Map<String,JSONObject> properties=new HashMap<>();
    private final JSONArray route;
    private final AssetManager assets;
    private volatile SiteStructure structure;
    SiteStructure takeStructure(String id){
        SiteStructure value=structure;
        if(value==null || !id.equals(value.key))return null;
        structure=null;
        return value;
    }
    float modelHeight(String key){
        JSONObject site=properties.get(key);
        return site==null?0:(float)site.optDouble("modelHeight",0);
    }
    private final ExecutorService network=Executors.newSingleThreadExecutor();
    private volatile String requested="";
    private volatile Photo pending;
    private final ExecutorService closeWorker=Executors.newSingleThreadExecutor();
    private final java.util.concurrent.atomic.AtomicReference<Detail> detail=new java.util.concurrent.atomic.AtomicReference<>();
    private volatile String focus="";
    record Detail(String key,Bitmap bitmap,float width,int level) {}
    Detail takeDetail(String key){
        Detail d=detail.get();
        return d!=null && key.equals(d.key) && detail.compareAndSet(d,null)?d:null;
    }
    // Download only the active approach. A smaller, denser texture is
    // registered to the same local origin as the terrain and wide imagery.
    void approach(String key){
        JSONObject site=properties.get(key);
        if(site==null || key.equals(focus) || closeWorker.isShutdown())return;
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
                    if(!key.equals(focus)){b.recycle();return;}
                    Detail old=detail.getAndSet(new Detail(key,b,(float)width,z));
                    if(old!=null)old.bitmap.recycle();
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
    private static Chart thumbnail(String key,Bitmap bitmap,JSONObject item)throws JSONException{
        Bitmap small=Bitmap.createScaledBitmap(bitmap,384,384,true);
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        small.compress(Bitmap.CompressFormat.JPEG,82,bytes);
        if(small!=bitmap)small.recycle();
        return new Chart(key,item.getDouble("latitude")+"|"+item.getDouble("longitude")+"|"+
            item.getDouble("span")+"|"+android.util.Base64.encodeToString(bytes.toByteArray(),android.util.Base64.NO_WRAP));
    }
    record Photo(String id,Bitmap bitmap) {}
    record MapPhoto(Bitmap bitmap,float centerX,float centerY,float scale) {}
    private volatile MapPhoto corridor;
    private volatile String mapKey="";
    MapPhoto takeMap(){
        MapPhoto result=corridor;
        if(result!=null)corridor=null;
        return result;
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
                    corridor=new MapPhoto(b,(float)(lon/360+.5),y,(float)(width/span));
                }
            }catch(Exception ex){Log.i("RealityGL","Using global Earth texture for leg");}
        });
    }
    HeritageTour(AssetManager assets){
        this.assets=assets;
        JSONArray parsed=new JSONArray();
        try(InputStream in=assets.open("scene/unesco/route.json")){
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            byte[] block=new byte[16384];int n;
            while((n=in.read(block))!=-1)out.write(block,0,n);
            parsed=new JSONArray(out.toString(StandardCharsets.UTF_8.name()));
            for(int i=0;i<parsed.length();i++){
                JSONObject site=parsed.getJSONObject(i);
                properties.put("unesco-"+site.getString("id"),site);
            }
        }catch(FileNotFoundException absent){Log.i("RealityGL","No optional UNESCO pack");}
        catch(IOException|JSONException e){Log.w("RealityGL","Invalid route",e);parsed=new JSONArray();properties.clear();}
        route=parsed;
        try{plates=assets.list("scene/unesco/specimens").length>0;}
        catch(IOException missing){plates=false;}
    }
    private boolean plates;
    boolean hasPlates(){return plates;}
    int size(){return route.length();}
    String row(int index){JSONObject item=route.optJSONObject(index);return item==null?"":item.toString();}
    SurveyLeg.Patch patch(String key){
        JSONObject site=properties.get(key);
        return new SurveyLeg.Patch(key,Math.toRadians(site.optDouble("latitude")),
            Math.toRadians(site.optDouble("longitude")),site.optDouble("span"));
    }
    float entryAltitude(String key){
        JSONObject site=properties.get(key);
        return site==null?0:(float)site.optDouble("orbitAltitude",site.optDouble("altitude",0));
    }
    float orbitRadius(String key){
        JSONObject site=properties.get(key);
        return site==null?0:(float)site.optDouble("orbitRadius",65);
    }
    boolean has(String key){return properties.containsKey(key);}
    void close(){requested=focus=mapKey="";network.shutdownNow();closeWorker.shutdownNow();}
    Photo take(){
        Photo pic=pending;
        if(pic!=null)pending=null;
        return pic;
    }
    void request(String key){
        if(key.isEmpty())focus="";
        if(key.equals(requested))return;
        requested=key;
        JSONObject item=properties.get(key);
        if(item==null||network.isShutdown())return;
        network.execute(()->{
            if(!key.equals(requested))return;
            try{
                Bitmap b=imagery(key,item);
                if(b!=null && key.equals(requested)){
                    siteChart=thumbnail(key,b,item);
                    pending=new Photo(key,b);
                }
            }catch(Exception unavailable){Log.i("RealityGL","Relief only "+key+" "+unavailable.getClass().getSimpleName());}
        });
    }
    private Bitmap imagery(String key,JSONObject item)throws Exception{
        int zoom=item.getInt("zoom")+1,n=1<<zoom;
        double lat=Math.toRadians(item.getDouble("latitude"));
        double x=(item.getDouble("longitude")/360+.5)*n;
        double y=(.5-Math.log(Math.tan(Math.PI/4+lat/2))/(2*Math.PI))*n;
        double span=item.getDouble("span")*n/(40030174*Math.cos(lat));
        double left=x-span/2,top=y-span/2;
        boolean close=key.startsWith("close");
        int size=close?1024:512;
        Bitmap map=Bitmap.createBitmap(size,size,Bitmap.Config.ARGB_8888);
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
                    Bitmap tile=BitmapFactory.decodeStream(stream);
                    if(tile==null)return null;
                    float u=(float)(i-left)*scale,v=(float)(j-top)*scale;
                    canvas.drawBitmap(tile,null,new RectF(u,v,u+scale,v+scale),paint);tile.recycle();
                }finally{c.disconnect();}
            }
            complete=true;
            return map;
        }finally{if(!complete)map.recycle();}
    }
}
