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
    private final int[] vao=new int[3],buffers=new int[3],counts=new int[3],textures=new int[3];
    private int body=-1,area=-1;
    private final int clip,axes,rays,eye,light,radius,angle,air,bounds,heights,clock,planet,pass;
    private String read(String path)throws IOException{
        try(InputStream stream=assets.open("pwa/planets/"+path)){
            return new String(stream.readAllBytes(),java.nio.charset.StandardCharsets.UTF_8);
        }
    }
    private int loc(String name){return glGetUniformLocation(program,name);}
    PlanetPass(AssetManager assets)throws IOException{
        this.assets=assets;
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
        glGenTextures(3,textures,0);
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
    private void map(int slot,String path)throws IOException{
        glActiveTexture(GL_TEXTURE0+slot);glBindTexture(GL_TEXTURE_2D,textures[slot]);
        try(InputStream stream=assets.open("pwa/"+path)){
            Bitmap bitmap=BitmapFactory.decodeStream(stream);
            if(bitmap==null)throw new IOException(path);
            if(slot==1){
                // Pack elevation and hillshade into the two GPU channels.
                int w=bitmap.getWidth(),h=bitmap.getHeight();
                ByteBuffer samples=ByteBuffer.allocateDirect(w*h*2);
                int[] row=new int[w];
                for(int y=0;y<h;y++){
                    bitmap.getPixels(row,0,w,0,y,w,1);
                    for(int pixel:row)samples.put((byte)(pixel >> 16)).put((byte)(pixel >> 8));
                }
                samples.flip();glTexImage2D(GL_TEXTURE_2D,0,GL_RG8,w,h,0,GL_RG,GL_UNSIGNED_BYTE,samples);
            }else GLUtils.texImage2D(GL_TEXTURE_2D,0,bitmap,0);
            bitmap.recycle();
        }
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,slot==1?GL_CLAMP_TO_EDGE:GL_REPEAT);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,slot==0?GL_LINEAR_MIPMAP_LINEAR:GL_LINEAR);
        if(slot==0)glGenerateMipmap(GL_TEXTURE_2D);
    }
    void draw(float[] a)throws IOException{
        int target=(int)a[53],zone=(int)a[54];
        if(body!=target){
            map(0,"sky/planets/"+MAPS[target]+(target==4?".webp":".jpg"));
            body=target;
            android.util.Log.i("RealityGL","Planet "+MAPS[target]);
        }
        if(area!=zone){
            if(zone!=0)map(1,"planets/"+(zone==1?"canyon":"olympus")+".png");
            else{
                glActiveTexture(GL_TEXTURE1);glBindTexture(GL_TEXTURE_2D,textures[1]);
                glTexImage2D(GL_TEXTURE_2D,0,GL_R8,1,1,0,GL_RED,GL_UNSIGNED_BYTE,null);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);
            }
            area=zone;
        }
        glActiveTexture(GL_TEXTURE0);glUseProgram(program);
        glDisable(GL_CULL_FACE);glDisable(GL_BLEND);glDepthMask(true);glClear(GL_DEPTH_BUFFER_BIT);
        glUniformMatrix4fv(clip,1,false,a,0);
        glUniformMatrix3fv(axes,1,false,a,16);glUniformMatrix3fv(rays,1,false,a,25);
        glUniform3fv(eye,1,a,34);glUniform3fv(light,1,a,37);
        glUniform1f(radius,a[40]);glUniform1f(angle,a[41]);glUniform4fv(air,1,a,42);
        glUniform4fv(bounds,1,a,46);glUniform2fv(heights,1,a,50);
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
        glDeleteProgram(program);glDeleteTextures(3,textures,0);
        glDeleteBuffers(3,buffers,0);glDeleteVertexArrays(3,vao,0);
    }
}
