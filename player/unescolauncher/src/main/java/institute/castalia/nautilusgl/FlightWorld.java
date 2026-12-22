package institute.castalia.nautilusgl;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.opengl.GLUtils;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.HashMap;
import java.util.concurrent.ConcurrentHashMap;
import static android.opengl.GLES30.*;

/** Stream the simulator's exact terrain meshes once and update only the camera on flight frames. */
public final class FlightWorld implements WebSceneView.World {
    // Single private, replaceable launch pack. Never copied into device backups.
    private final android.util.AtomicFile home;
    public FlightWorld(java.io.File directory){
        home=new android.util.AtomicFile(new java.io.File(directory,"launch-ground.pack"));
    }
    @JavascriptInterface public synchronized boolean restoreHome(String key){
        if(key==null||!key.matches("[0-9a-f]{64}")||!home.getBaseFile().isFile())return false;
        try(java.io.DataInputStream in=new java.io.DataInputStream(new java.io.BufferedInputStream(home.openRead()))){
            if(!key.equals(in.readUTF()))return false;
            int length=in.readInt();
            if(length<=705904||length>6705904)return false;
            byte[] bytes=new byte[length];
            in.readFully(bytes);
            java.util.zip.CRC32 crc=new java.util.zip.CRC32();
            crc.update(bytes);
            if(crc.getValue()!=in.readLong())return false;
            String body=new String(bytes,java.nio.charset.StandardCharsets.US_ASCII);
            if(!survey(body.substring(0,443760),body.substring(443760,705904),body.substring(705904)))return false;
            android.util.Log.i("TourExit","Home pack restored");
            return true;
        }catch(IOException failure){return false;}
    }
    @JavascriptInterface public synchronized boolean saveHome(String key,String data,String indices,String jpeg){
        if(!survey(data,indices,jpeg))return false;
        if(key==null||!key.matches("[0-9a-f]{64}"))return true;
        java.io.FileOutputStream file=null;
        try{
            file=home.startWrite();
            java.io.DataOutputStream out=new java.io.DataOutputStream(file);
            out.writeUTF(key);
            out.writeInt(data.length()+indices.length()+jpeg.length());
            java.util.zip.CRC32 crc=new java.util.zip.CRC32();
            for(String part:new String[]{data,indices,jpeg}){
                byte[] bytes=part.getBytes(java.nio.charset.StandardCharsets.US_ASCII);
                crc.update(bytes);out.write(bytes);
            }
            out.writeLong(crc.getValue());out.flush();
            home.finishWrite(file);
            android.util.Log.i("TourExit","Home pack saved");
        }catch(IOException failure){if(file!=null)home.failWrite(file);}
        return true;
    }
    private final CelestialWorld earth=new CelestialWorld(CelestialWorld.Layer.EARTH);
    private final ConcurrentHashMap<Integer,Tile> tiles=new ConcurrentHashMap<>();
    private final java.util.concurrent.ConcurrentLinkedQueue<Tile> retired=new java.util.concurrent.ConcurrentLinkedQueue<>();
    private final java.util.concurrent.ConcurrentLinkedQueue<Integer> warming=new java.util.concurrent.ConcurrentLinkedQueue<>();
    private NautilusRenderer.Mesh ship,surveyMesh,south,west,spruce,driveway,parked;
    private int program,transform;
    private CaveScene cave=new CaveScene();
    // Preserve arrival time on each pose. Display one short interval behind the
    // decoder so tile uploads never require extrapolating over unverified terrain.
    // The simulator can spend over a second disposing a site before
    // sending the first departure pose. Buffer the end of the inspection.
    private static final long LIFT_BUFFER=3_500_000_000L;
    private static final long CAVE_BUFFER=1_850_000_000L;
    private static final long BUFFER=3_500_000_000L;
    private final java.util.ArrayDeque<Frame> frames=new java.util.ArrayDeque<>();
    private final java.util.ArrayDeque<Release> deferred=new java.util.ArrayDeque<>();
    private static final class Release {
        final int id;
        final long at=System.nanoTime()+Math.max(LIFT_BUFFER,BUFFER)+300_000_000L;
        Release(int id){this.id=id;}
    }
    private volatile boolean active;
    private Frame submitted;
    private long segmentStart,segment,renderedSegment;
    private long flightStart,flightDelay,localDelay;
    private boolean manual;
    private long report;
    private int movingFrames,staleFrames;
    private final float[] lastCamera=new float[16];
    private Frame prior,current;

    private final float[] matrix=new float[16], caveClip=new float[16];
    private static class Frame {
        final float[] values;
        final long received=System.nanoTime();
        final HashMap<Integer,Integer> offsets=new HashMap<>();
        Frame(float[] values){
            this.values=values;
            for(int i=32;i<values.length;i+=17)offsets.put((int)values[i],i+1);
        }
    }
    static class Tile {
        final int[] ids=new int[4];
        ByteBuffer vertices,indices;
        volatile Bitmap bitmap;
        volatile boolean claimed;
        int count;
        final boolean building;
        Tile(String data,String elements,String photo,int size,boolean building){
            this(data,elements,decode(photo,size,size),building);
        }
        Tile(String data,String elements,Bitmap image,boolean building){
            this.building=building;
            bitmap=image;
            vertices=buffer(data);
            indices=buffer(elements);
            count=indices.remaining()/2;
            if(vertices.remaining()%(building?32:20)!=0 || count%3!=0)throw new IllegalArgumentException();
        }
        static Bitmap decode(String photo,int width,int height){
            byte[] jpeg=Base64.decode(photo,Base64.DEFAULT);
            BitmapFactory.Options options=new BitmapFactory.Options();
            options.inJustDecodeBounds=true;
            BitmapFactory.decodeByteArray(jpeg,0,jpeg.length,options);

            if(options.outWidth!=width||options.outHeight!=height)throw new IllegalArgumentException();
            options.inJustDecodeBounds=false;
            options.inPreferredConfig=Bitmap.Config.RGB_565;
            Bitmap bitmap=BitmapFactory.decodeByteArray(jpeg,0,jpeg.length,options);
            if(bitmap==null)throw new IllegalArgumentException();
            return bitmap;
        }
        static ByteBuffer buffer(String text){
            byte[] b=Base64.decode(text,Base64.DEFAULT);
            ByteBuffer buf=ByteBuffer.allocateDirect(b.length).order(ByteOrder.nativeOrder());buf.put(b);buf.flip();return buf;
        }
        synchronized void upload(){
            if(bitmap==null || bitmap.isRecycled())return;
            claimed=true;
            glGenVertexArrays(1,ids,0);glBindVertexArray(ids[0]);
            glGenBuffers(2,ids,1);
            glBindBuffer(GL_ARRAY_BUFFER,ids[1]);
            glBufferData(GL_ARRAY_BUFFER,vertices.remaining(),vertices,GL_STATIC_DRAW);
            glBindBuffer(GL_ELEMENT_ARRAY_BUFFER,ids[2]);
            glBufferData(GL_ELEMENT_ARRAY_BUFFER,indices.remaining(),indices,GL_STATIC_DRAW);
            int stride=building?32:20;
            if(building){
                glEnableVertexAttribArray(2);glVertexAttribPointer(2,3,GL_FLOAT,false,stride,20);
            }
            glEnableVertexAttribArray(0);glVertexAttribPointer(0,3,GL_FLOAT,false,stride,0);
            glEnableVertexAttribArray(1);glVertexAttribPointer(1,2,GL_FLOAT,false,stride,12);
            glGenTextures(1,ids,3);glBindTexture(GL_TEXTURE_2D,ids[3]);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_NEAREST);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,building?GL_REPEAT:GL_CLAMP_TO_EDGE);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,building?GL_REPEAT:GL_CLAMP_TO_EDGE);
            GLUtils.texImage2D(GL_TEXTURE_2D,0,bitmap,0);
            glGenerateMipmap(GL_TEXTURE_2D);
            bitmap.recycle();bitmap=null;vertices=indices=null;
        }
        void release(){
            if(bitmap!=null)bitmap.recycle();
            glDeleteVertexArrays(1,ids,0);glDeleteBuffers(2,ids,1);glDeleteTextures(1,ids,3);
        }
    }
    private volatile int generation;
    @JavascriptInterface public int generation(){return generation;}
    // Assemble one pending survey on the WebView bridge thread. Publish
    // only after all strips arrive in order for the same GL context.
    private Bitmap staging;
    private int nextRow,stagingToken;
    @JavascriptInterface public boolean strip(int gen,int token,int y,String jpeg){
        if(gen!=generation||jpeg==null||jpeg.length()>900000||y<0||y>=2048||y%128!=0)return false;
        try{
            if(y==0){
                if(staging==null)staging=Bitmap.createBitmap(2048,2048,Bitmap.Config.RGB_565);
                nextRow=0;
                stagingToken=token;
            }
            if(staging==null||stagingToken!=token||nextRow!=y)return false;
            Bitmap row=Tile.decode(jpeg,2048,128);
            new android.graphics.Canvas(staging).drawBitmap(row,null,new android.graphics.Rect(0,y,2048,y+128),null);
            row.recycle();
            nextRow+=128;
            return true;
        }catch(RuntimeException error){return false;}
    }
    @JavascriptInterface public boolean finishSurvey(int gen,int token,String data,String indices){
        if(gen!=generation||staging==null||stagingToken!=token||nextRow!=2048||
            data==null||indices==null||data.length()!=443760||indices.length()!=262144)return false;
        try{
            Tile plane=new Tile(data,indices,staging,false);
            staging=null;
            Tile old=tiles.put(-2,plane);
            warming.add(-2);
            if(old!=null)retired.add(old);
            return true;
        }catch(RuntimeException error){return false;}
    }
    @JavascriptInterface public boolean survey(String data,String indices,String jpeg){
        if(data==null||indices==null||jpeg==null||data.length()!=443760||indices.length()!=262144||jpeg.length()>6000000)return false;
        try{
            Tile plane=new Tile(data,indices,jpeg,2048,false);
            Tile old=tiles.put(-2,plane);
            warming.add(-2);
            if(old!=null)retired.add(old);
            return true;
        }catch(RuntimeException e){return false;}
    }
    @JavascriptInterface public boolean block(int id,String data,String indices,String photo){
        if(id<=0||tiles.size()>260||data==null||indices==null||photo==null||
            data.length()>2560000||indices.length()>160000||photo.length()>350000)return false;
        try{
            Tile old=tiles.put(id,new Tile(data,indices,photo,256,true));
            warming.add(id);
            if(old!=null)retired.add(old);
            return true;
        }catch(RuntimeException err){return false;}
    }
    @JavascriptInterface public boolean tile(int id,String data,String indices,String photo){
        if(id<=0||tiles.size()>260||data.length()>65000||indices.length()>50000||photo.length()>350000)return false;
        try{
            Tile old=tiles.put(id,new Tile(data,indices,photo,256,false));
            if(old!=null)retired.add(old);
            warming.add(id);
            return true;
        }catch(RuntimeException err){return false;}
    }
    @JavascriptInterface public void drop(int id){
        synchronized(frames){
            if(active){deferred.addLast(new Release(id));return;}
            discard(id);
        }
    }
    // Called with frames locked. Never delete GPU resources on the JS
    // bridge thread. Pending bitmaps have no GL handles or outstanding draw.
    private void discard(int id){
        Tile tile=tiles.remove(id);
        if(tile==null)return;
        synchronized(tile){if(tile.bitmap!=null && !tile.claimed){
            warming.remove(Integer.valueOf(id));
            tile.bitmap.recycle();
        }else retired.add(tile);}
    }
    @JavascriptInterface public void flight(float[] values){submit(values,false);}
    @JavascriptInterface public void manual(float[] values){submit(values,true);}
    private void submit(float[] values,boolean manualInput){
        if(values==null||values.length<49||values.length>5000||(values.length-32)%17!=0)return;
        for(float v:values)if(!Float.isFinite(v))return;
        if((values[32]==-7||values[32]==-8)&&values.length!=83)return;
        synchronized(frames){
            if(manual!=manualInput){
                manual=manualInput;
                frames.clear();active=false;submitted=null;
            }
            // During a texture wait the host can repeat the same clip matrix.
            // Interpolate only between distinct, terrain-verified camera samples.
            if(submitted!=null){
                boolean same=true;
                for(int i=0;i<16;i++)if(submitted.values[i]!=values[i]){same=false;break;}
                if(same)return;
            }
            if(submitted!=null && submitted.values[32]==-5 && values[32]==-5 && submitted.received==segmentStart){
                // The first pose is stationary while the departure corridor loads.
                // Give the start of actual motion its own playback clock.
                segmentStart=System.nanoTime();
                android.util.Log.i("TourExit","Native lift started");
            }
            Frame next=submitted=new Frame(values);
            if(!active){
                segmentStart=next.received;
                flightStart=next.received;
                localDelay=flightDelay=100_000_000L;
                segment++;
            }
            frames.addLast(next);
            while(frames.size()>240) frames.removeFirst();
            active=true;
        }
    }
    @JavascriptInterface public void end(){
        synchronized(frames){frames.clear();active=false;submitted=null;
            while(!deferred.isEmpty())discard(deferred.removeFirst().id);}
    }
    @Override public void load(NautilusRenderer renderer)throws IOException{
        cave=new CaveScene();
        earth.load(renderer);
        south=renderer.loadMesh("south.mesh");
        spruce=renderer.loadMesh("spruce.mesh");
        west=renderer.loadMesh("west.mesh");
        surveyMesh=renderer.loadMesh("hla.mesh");
        driveway=renderer.loadMesh("driveway.mesh");
        parked=renderer.loadMesh("parked.mesh");
        ship=renderer.loadMesh("nautilus.mesh");
        tiles.clear();retired.clear();warming.clear();end();current=prior=null;
        program=NautilusRenderer.link("""
            #version 300 es
            layout(location=0) in vec3 p;
            layout(location=1) in vec2 uv;
            uniform mat4 vp;
            layout(location=2) in vec3 tint;
            out lowp vec3 shade;
            out mediump vec2 tex;
            void main(){shade=tint;tex=uv;gl_Position=vp*vec4(p,1.);}
            ""","""
            #version 300 es
            precision mediump float;
            uniform sampler2D photo;
            in lowp vec3 shade;
            in vec2 tex;
            out vec4 pixel;
            void main(){pixel=texture(photo,tex)*vec4(shade,1.);}
            """);
        transform=glGetUniformLocation(program,"vp");
        generation++;
    }
    void blend(int a,int b,float t){
        for(int i=0;i<16;i++)matrix[i]=t>=1?current.values[b+i]:
            prior.values[a+i]*(1-t)+current.values[b+i]*t;
    }
    @Override public void draw(NautilusRenderer renderer,long ns,float[] unused){
        Tile dead;
        while((dead=retired.poll())!=null)dead.release();
        final long target;
        boolean pending;
        synchronized(frames){
            while(!deferred.isEmpty() && deferred.peek().at<=ns){
                Tile tile=tiles.remove(deferred.removeFirst().id);
                if(tile!=null)retired.add(tile);
            }
            // Start close to live time, then build the travel reserve
            // gradually. Never interpolate across local/world coordinate systems.
            if(!active || renderedSegment!=segment){
                current=prior=null;
                renderedSegment=segment;
            }
            if(active && current==null)current=frames.pollFirst();
            long cursor=ns;
            while(current!=null){
                boolean local=current.values[32]<0;
                long age=Math.max(0,ns-(local?segmentStart:flightStart));
                boolean lift=current.values[32]==-5||current.values[32]==-6;
                // Keep the approach reserve through outdoor inspections. Decoding
                // the first world tiles can take longer than a local camera move.
                boolean underground=current.values[32]==-7||current.values[32]==-8;
                long reserve=lift?LIFT_BUFFER:underground?CAVE_BUFFER:BUFFER;
                // Ease excess travel reserve out over the inspection instead of
                // skipping its opening poses when switching coordinate systems.
                long initial=local?localDelay:flightDelay;
                long delay=manual?0:initial>reserve?Math.max(reserve,initial-age/12):
                    Math.min(reserve,initial+(lift?age*2/5:age/6));
                cursor=ns-delay;
                if(frames.isEmpty() || current.received>cursor)break;
                Frame next=frames.removeFirst();
                if(local!=(next.values[32]<0)){
                    // The two views use different coordinate systems. Finish
                    // the exit arc, then play the first buffered world pose.
                    android.util.Log.i("TourExit","handoffMs="+(next.received-current.received)/1000000+
                        " queuedMs="+(ns-next.received)/1000000);
                    prior=null;
                    if(local){
                        flightStart=ns;
                        flightDelay=Math.max(0,ns-next.received);
                    }else{
                        segmentStart=ns;
                        localDelay=Math.max(0,ns-next.received);
                    }
                }else prior=current;
                current=next;
            }
            target=cursor;
            pending=!frames.isEmpty();
        }
        // The GL context belongs to this thread. Stage one future texture
        // per display frame, skipping tiles already uploaded or evicted.
        Integer warmId;
        while((warmId=warming.poll())!=null){
            Tile tile=tiles.get(warmId);
            if(tile!=null && tile.bitmap!=null){tile.upload();break;}
        }
        if(current==null){earth.draw(renderer,ns,null);return;}
        Frame f=current;
        long delta=prior==null?0:f.received-prior.received;
        float t=delta<=0||delta>(f.values[32]>0?BUFFER:2_000_000_000L)?1:
                Math.max(0,Math.min(1f,(target-prior.received)/(float)delta));
        blend(0,0,t);
        boolean changed=false;
        for(int i=0;i<16;i++)if(matrix[i]!=lastCamera[i]){changed=true;break;}
        if(changed)movingFrames++;else staleFrames++;
        System.arraycopy(matrix,0,lastCamera,0,16);
        if(ns-report>=5_000_000_000L){
            if(report!=0)android.util.Log.i("TourFrames","ms="+(ns-report)/1000000+" changed="+movingFrames+" held="+staleFrames);
            movingFrames=staleFrames=0;report=ns;
        }
        renderer.camera(matrix);
        if(f.values[32]==-7||f.values[32]==-8){
            System.arraycopy(matrix,0,caveClip,0,16);
            blend(16,16,t);
            cave.draw(renderer,(int)f.values[32],caveClip,prior==null?null:prior.values,f.values,t,ship,matrix);
            if(t<1||pending)renderer.requestFrame();
            return;
        }
        cave.release();
        // Draw the opaque ship first. Early depth rejection keeps the
        // imagery behind the hull and the far globe out of the fragment path.
        blend(16,16,t);
        renderer.drawClip(f.values[32]==-5?parked:ship,matrix);
        boolean local=f.values[32]<0;
        if(local && f.values[32]!=-2){
            blend(33,33,t);
            renderer.drawClip(f.values[32]==-9?spruce:f.values[32]<=-5?driveway:f.values[32]==-3?south:f.values[32]==-4?west:surveyMesh,matrix);
        }
        glUseProgram(program);
        glVertexAttrib3f(2,1,1,1);
        glDepthFunc(GL_LEQUAL);
        for(int i=32;i<f.values.length;i+=17){
            int id=(int)f.values[i];
            Tile tile=tiles.get(id);
            if(tile==null)continue;
            if(tile.bitmap!=null)tile.upload();
            Integer old=t<1?prior.offsets.get(id):null;
            blend(old==null?0:old,i+1,old==null?1:t);
            glUniformMatrix4fv(transform,1,false,matrix,0);
            glBindTexture(GL_TEXTURE_2D,tile.ids[3]);
            glBindVertexArray(tile.ids[0]);
            glDrawElements(GL_TRIANGLES,tile.count,GL_UNSIGNED_SHORT,0);
        }
        glDepthFunc(GL_LESS);
        if(!local)earth.draw(renderer,ns,null);
        if(t<1||pending)renderer.requestFrame();
    }
}
