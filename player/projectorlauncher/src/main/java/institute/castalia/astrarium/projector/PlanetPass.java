package institute.castalia.astrarium.projector;

import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.opengl.GLUtils;
import java.io.*;
import java.nio.*;
import static android.opengl.GLES30.*;

// Same camera packet, Mars height fields and shaders as the browser pass.
final class PlanetPass {
    private static final String[] MAPS={"earth","mars","venus","mercury","jupiter-cassini","saturn","uranus","neptune"};
    private final AssetManager assets;
    private final int program;
    private final int[] vao=new int[3],buffers=new int[3],counts=new int[3],textures=new int[5];
    private int body=-1,area=-1;
    private final int clip,axes,rays,eye,light,radius,angle,air,bounds,heights,clock,planet,pass;
    private String read(String path)throws IOException{
        try(InputStream stream=assets.open("pwa/planets/"+path)){
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();
            byte[] chunk=new byte[8192];
            for(int n;(n=stream.read(chunk))!=-1;)bytes.write(chunk,0,n);
            return bytes.toString("UTF-8");
        }
    }
    private int loc(String name){return glGetUniformLocation(program,name);}
    PlanetPass(AssetManager assets)throws IOException{
        this.assets=assets;
        readStageTimes();
        program=OrbitPass.program(read("world.vert").replace("#version 300 es","#version 300 es\n#define PROJECTOR"),read("mobile.frag"));
        glUseProgram(program);
        clip=loc("clip");axes=loc("axes");rays=loc("rays");eye=loc("eye");light=loc("lightDir");
        radius=loc("radius");angle=loc("angleMax");air=loc("air");bounds=loc("area");heights=loc("heights");
        clock=loc("clockSec");planet=loc("planet");pass=loc("pass");
        glUniform1i(loc("chart"),0);glUniform1i(loc("relief"),1);
        glGenVertexArrays(3,vao,0);glGenBuffers(3,buffers,0);
        mesh(0,new float[]{-1,-1,0,3,-1,0,-1,3,0});
        int cols=192,rows=144;
        float[] grid=new float[rows*(cols+1)*6];
        int k=0;
        for(int j=0;j<rows;j++)for(int i=0;i<=cols;i++){
            double a=Math.PI*2*i/cols;
            for(int m=0;m<2;m++){
                grid[k++]=(float)Math.cos(a);grid[k++]=(float)Math.sin(a);
                grid[k++]=(j+m)/(float)rows;
            }
        }
        mesh(1,grid);
        float[] ring=new float[(cols+1)*6];k=0;
        for(int i=0;i<=cols;i++)for(int m=0;m<2;m++){
            double a=Math.PI*2*i/cols,r=m==0?1.2:2.33;
            ring[k++]=(float)(r*Math.cos(a));ring[k++]=0;ring[k++]=(float)(r*Math.sin(a));
        }
        mesh(2,ring);
        glBindVertexArray(0);glBindBuffer(GL_ARRAY_BUFFER,0);
        glGenTextures(5,textures,0);
        // A single repeatable luminance tile avoids hashing every sky pixel.
        glUniform1i(loc("stars"),2);
        glActiveTexture(GL_TEXTURE2);
        glBindTexture(GL_TEXTURE_2D,textures[2]);
        int size=1024;
        ByteBuffer field=ByteBuffer.allocateDirect(size*size);
        java.util.Random rng=new java.util.Random(1921);
        for(int i=0;i<460;i++){
            int x=1+rng.nextInt(size-2),y=1+rng.nextInt(size-2);
            int flux=80+rng.nextInt(176);
            for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++)
                field.put((y+dy)*size+x+dx,(byte)(flux >> (2*(dx*dx+dy*dy))));
        }
        glTexImage2D(GL_TEXTURE_2D,0,GL_R8,size,size,0,GL_RED,GL_UNSIGNED_BYTE,field);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
        glActiveTexture(GL_TEXTURE0);
    }
    private void mesh(int id,float[] vertices){
        counts[id]=vertices.length/3;
        FloatBuffer data=ByteBuffer.allocateDirect(vertices.length*4).order(ByteOrder.nativeOrder()).asFloatBuffer();
        data.put(vertices).flip();
        glBindVertexArray(vao[id]);glBindBuffer(GL_ARRAY_BUFFER,buffers[id]);
        glBufferData(GL_ARRAY_BUFFER,vertices.length*4,data,GL_STATIC_DRAW);
        glVertexAttribPointer(0,3,GL_FLOAT,false,0,0);glEnableVertexAttribArray(0);
    }
    private Bitmap decode(String path)throws IOException{
        try(InputStream stream=assets.open("pwa/"+path)){
            Bitmap bitmap=BitmapFactory.decodeStream(stream);
            if(bitmap==null)throw new IOException(path);
            return bitmap;
        }
    }
    // Hold the next chart only near departure. At double speed this leaves
    // 30 wall-clock seconds for the asynchronous decode and GPU upload.
    private final float[] stageAfter=new float[MAPS.length];
    private void readStageTimes()throws IOException{
        try{
            org.json.JSONArray score=new org.json.JSONArray(read("suite.json"));
            for(int i=1;i<MAPS.length;i++){
                org.json.JSONArray bars=score.getJSONObject(i-1).getJSONArray("bars");
                stageAfter[i]=(float)Math.max(0,bars.getDouble(bars.length()-1)-60);
            }
        }catch(org.json.JSONException e){throw new IOException("Invalid movement timing",e);}
    }
    private int chartReady=-1;
    private java.util.concurrent.FutureTask<Bitmap> chartTask;
    private String chartPath(int target){
        return "sky/planets/"+MAPS[target]+(target==4?".webp":".jpg");
    }
    private void uploadChart(int texture,Bitmap bitmap){
        glActiveTexture(GL_TEXTURE0);glBindTexture(GL_TEXTURE_2D,texture);
        try{GLUtils.texImage2D(GL_TEXTURE_2D,0,bitmap,0);}finally{bitmap.recycle();}
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_LINEAR);
        glGenerateMipmap(GL_TEXTURE_2D);
    }
    private void stageChart(float seconds){
        if(body+1>=MAPS.length || seconds<stageAfter[body] || chartReady!=-1)return;
        if(chartTask==null){
            String path=chartPath(body+1);
            chartTask=new java.util.concurrent.FutureTask<>(()->{
                android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND);
                return decode(path);
            });
            new Thread(chartTask,"Planet map").start();
        }else if(chartTask.isDone()){
            try{
                uploadChart(textures[4],chartTask.get());
                chartReady=body+1;
                android.util.Log.i("RealityGL","Staged "+MAPS[chartReady]);
            }catch(InterruptedException e){Thread.currentThread().interrupt();}
            catch(java.util.concurrent.ExecutionException e){
                chartReady=-2; // Retry synchronously only if this planet is visited.
                android.util.Log.w("RealityGL","Chart prefetch failed",e.getCause());
            }finally{
                chartTask=null;
                glBindTexture(GL_TEXTURE_2D,textures[0]);
            }
        }
    }

    private static final class Relief implements Closeable {
        final int w,h;
        final DataInputStream source;
        private static final int ROWS=32;
        private byte[] strip;
        private ByteBuffer upload;
        int row;
        Relief(InputStream stream)throws IOException{
            source=new DataInputStream(stream);
            try{
                w=source.readInt();h=source.readInt();
                if(w<=0||h<=0||w>4096||h>4096||w%2!=0)throw new IOException("Invalid Mars map");
                strip=new byte[w*2*ROWS];
                upload=ByteBuffer.allocateDirect(strip.length);
            }catch(IOException error){source.close();throw error;}
        }
        void next()throws IOException{
            int rows=Math.min(ROWS,h-row);
            int bytes=rows*w*2;
            source.readFully(strip,0,bytes);
            upload.clear();upload.put(strip,0,bytes);upload.flip();
            glTexSubImage2D(GL_TEXTURE_2D,0,0,row,w,rows,GL_RG,GL_UNSIGNED_BYTE,upload);
            row+=rows;
            if(row==h)close();
        }
        public void close()throws IOException{
            strip=null;upload=null;source.close();
        }
    }
    private Relief pending;
    private int staged;
    // Keep sampling the current region until the camera crosses Tharsis.
    // Upload the next one into a separate texture before it is needed.
    private void terrain(int zone,float seconds)throws IOException{
        glActiveTexture(GL_TEXTURE1);
        if(area<0){
            glBindTexture(GL_TEXTURE_2D,textures[1]);
            glTexImage2D(GL_TEXTURE_2D,0,GL_R8,1,1,0,GL_RED,GL_UNSIGNED_BYTE,null);
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);
            area=0;
        }
        if(body!=1 && area>0){
            glBindTexture(GL_TEXTURE_2D,textures[1]);
            glTexImage2D(GL_TEXTURE_2D,0,GL_R8,1,1,0,GL_RED,GL_UNSIGNED_BYTE,null);
            area=0;
        }
        if(body==1 && pending==null && area<2 && (zone>area || (area==0 ? seconds>3 : seconds>190))){
            staged=area+1;
            pending=new Relief(assets.open(staged==1?"canyon.rg":"olympus.rg",AssetManager.ACCESS_STREAMING));
        }
        if(pending!=null){
            Relief data=pending;
            if(data.row<data.h){
                glBindTexture(GL_TEXTURE_2D,textures[3]);
                if(data.row==0){
                    glTexImage2D(GL_TEXTURE_2D,0,GL_RG8,data.w,data.h,0,GL_RG,GL_UNSIGNED_BYTE,null);
                    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE);
                    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
                    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);
                }
                do{data.next();}while(zone==staged && data.row<data.h);
                if(data.row==data.h)android.util.Log.i("RealityGL","DEM ready "+staged+" at "+seconds);
            }
            if(zone==staged){
                int old=textures[1];textures[1]=textures[3];textures[3]=old;
                area=zone;pending=null;
                glBindTexture(GL_TEXTURE_2D,old);
                glTexImage2D(GL_TEXTURE_2D,0,GL_R8,1,1,0,GL_RED,GL_UNSIGNED_BYTE,null);
            }
        }
        glBindTexture(GL_TEXTURE_2D,textures[1]);
    }
    void draw(float[] a)throws IOException{
        int target=(int)a[53],zone=(int)a[54];
        if(body!=target){
            if(chartTask!=null){chartTask.cancel(true);chartTask=null;}
            if(chartReady==target){
                // Release all mip levels, including the 3600x1800 Cassini chart.
                glDeleteTextures(1,textures,0);
                textures[0]=textures[4];
                glGenTextures(1,textures,4);
                glActiveTexture(GL_TEXTURE0);glBindTexture(GL_TEXTURE_2D,textures[0]);
            }else uploadChart(textures[0],decode(chartPath(target)));
            chartReady=-1;
            body=target;
            android.util.Log.i("RealityGL","Planet "+MAPS[target]);
        }
        stageChart(a[52]);
        // The first 12 seconds are beyond the visible relief range, even at 2x.
        terrain(zone==1 && a[52]<12 ? 0 : zone,a[52]);
        glActiveTexture(GL_TEXTURE0);glUseProgram(program);
        glDisable(GL_CULL_FACE);glDisable(GL_BLEND);glDepthMask(true);glClear(GL_DEPTH_BUFFER_BIT);
        glUniformMatrix4fv(clip,1,false,a,0);
        glUniformMatrix3fv(axes,1,false,a,16);glUniformMatrix3fv(rays,1,false,a,25);
        glUniform3fv(eye,1,a,34);glUniform3fv(light,1,a,37);
        glUniform1f(radius,a[40]);glUniform1f(angle,a[41]);glUniform4fv(air,1,a,42);
        glUniform4fv(bounds,1,a,46);
        if(area==zone)glUniform2fv(heights,1,a,50);
        else glUniform2f(heights,0,0);
        glUniform1f(clock,a[52]);glUniform1i(planet,body);
        glDepthMask(true);glEnable(GL_DEPTH_TEST);glDepthFunc(GL_LEQUAL);paint(1);
        glDepthMask(false);paint(0);glDepthMask(true);
        if(body==5){
            glEnable(GL_BLEND);glBlendFunc(GL_SRC_ALPHA,GL_ONE_MINUS_SRC_ALPHA);paint(2);glDisable(GL_BLEND);
        }
        glBindVertexArray(0);
    }
    private void paint(int part){
        glUniform1i(pass,part);glBindVertexArray(vao[part]);
        glDrawArrays(GL_TRIANGLE_STRIP,0,counts[part]);
    }
    void dispose(){
        if(chartTask!=null)chartTask.cancel(true);
        if(pending!=null)try{pending.close();}catch(IOException ignored){}
        glDeleteProgram(program);glDeleteTextures(5,textures,0);
        glDeleteBuffers(3,buffers,0);glDeleteVertexArrays(3,vao,0);
    }
}
