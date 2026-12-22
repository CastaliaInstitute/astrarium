package institute.castalia.astrarium.projector;

import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.opengl.GLUtils;
import java.io.*;
import java.nio.*;
import static android.opengl.GLES30.*;

/** One registered landmark, decoded on the approach worker. */
final class SiteStructure {
    private record Part(ByteBuffer vertices,ByteBuffer indices,Bitmap image,int count) {}
    private final Part[] parts;
    final String key;
    private SiteStructure(String key,int count){this.key=key;parts=new Part[count];}
    static SiteStructure read(AssetManager assets,String key)throws IOException{
        try(DataInputStream in=new DataInputStream(new BufferedInputStream(
                assets.open("scene/unesco/"+key.substring(7)+".structure")))){
            int groups=in.readInt();
            boolean indexed=groups<0;
            if(indexed)groups=-groups;
            if(groups<1||groups>8)throw new IOException("Invalid material count");
            SiteStructure result=new SiteStructure(key,groups);
            for(int i=0;i<groups;i++){
                int count=in.readInt(),size=in.readInt();
                if(count<=0||count>250000||size<=0||size>16000000)throw new IOException("Invalid part");
                int unique=indexed?in.readInt():count;
                if(unique<1 || unique>count || count%3!=0)throw new IOException("Invalid model index");
                ByteBuffer data=ByteBuffer.allocateDirect(unique*32).order(ByteOrder.nativeOrder());
                byte[] chunk=new byte[65536];
                while(data.hasRemaining()){
                    int n=Math.min(data.remaining(),chunk.length);
                    in.readFully(chunk,0,n);data.put(chunk,0,n);
                }
                data.flip();
                ByteBuffer indices=null;
                if(indexed){
                    indices=ByteBuffer.allocateDirect(count*(unique<=65535?2:4)).order(ByteOrder.nativeOrder());
                    while(indices.hasRemaining()){
                        int n=Math.min(indices.remaining(),chunk.length);
                        in.readFully(chunk,0,n);indices.put(chunk,0,n);
                    }
                    indices.flip();
                }
                byte[] encoded=new byte[size];in.readFully(encoded);
                BitmapFactory.Options options=new BitmapFactory.Options();
                options.inJustDecodeBounds=true;
                BitmapFactory.decodeByteArray(encoded,0,size,options);
                options.inJustDecodeBounds=false;
                options.inSampleSize=1;
                while(Math.max(options.outWidth,options.outHeight)/options.inSampleSize>1024)options.inSampleSize*=2;
                Bitmap image=BitmapFactory.decodeByteArray(encoded,0,size,options);
                if(image==null)throw new IOException("Invalid structure texture");
                result.parts[i]=new Part(data,indices,image,count);
            }
            return result;
        }
    }
    static final class Mesh {
        private final int[] arrays,buffers,textures,counts,types;
        Mesh(SiteStructure site){
            int n=site.parts.length;
            arrays=new int[n];types=new int[n];buffers=new int[2*n];textures=new int[n];counts=new int[n];
            glGenVertexArrays(n,arrays,0);glGenBuffers(buffers.length,buffers,0);glGenTextures(n,textures,0);
            glActiveTexture(GL_TEXTURE11);
            for(int i=0;i<n;i++){
                Part p=site.parts[i];counts[i]=p.count;
                glBindVertexArray(arrays[i]);glBindBuffer(GL_ARRAY_BUFFER,buffers[i]);
                glBufferData(GL_ARRAY_BUFFER,p.vertices.remaining(),p.vertices,GL_STATIC_DRAW);
                glVertexAttribPointer(0,3,GL_FLOAT,false,32,0);glEnableVertexAttribArray(0);
                glVertexAttribPointer(1,2,GL_FLOAT,false,32,12);glEnableVertexAttribArray(1);
                glVertexAttribPointer(2,3,GL_FLOAT,false,32,20);glEnableVertexAttribArray(2);
                if(p.indices!=null){
                    types[i]=p.indices.remaining()==2*p.count?GL_UNSIGNED_SHORT:GL_UNSIGNED_INT;
                    glBindBuffer(GL_ELEMENT_ARRAY_BUFFER,buffers[n+i]);
                    glBufferData(GL_ELEMENT_ARRAY_BUFFER,p.indices.remaining(),p.indices,GL_STATIC_DRAW);
                }
                glBindTexture(GL_TEXTURE_2D,textures[i]);GLUtils.texImage2D(GL_TEXTURE_2D,0,p.image,0);
                glGenerateMipmap(GL_TEXTURE_2D);p.image.recycle();
            }
            glBindVertexArray(0);glActiveTexture(GL_TEXTURE0);
        }
        void draw(){
            glActiveTexture(GL_TEXTURE11);
            for(int i=0;i<arrays.length;i++){
                glBindTexture(GL_TEXTURE_2D,textures[i]);glBindVertexArray(arrays[i]);
                if(types[i]==0)glDrawArrays(GL_TRIANGLES,0,counts[i]);
                else glDrawElements(GL_TRIANGLES,counts[i],types[i],0);
            }
            glBindVertexArray(0);glActiveTexture(GL_TEXTURE0);
        }
        void release(){
            glDeleteBuffers(buffers.length,buffers,0);glDeleteVertexArrays(arrays.length,arrays,0);
            glDeleteTextures(textures.length,textures,0);
        }
    }
}
