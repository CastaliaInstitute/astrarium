package institute.castalia.nautilusgl;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.opengl.GLUtils;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.LinkedHashMap;
import java.util.HashSet;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.Executors;
import java.util.concurrent.Executor;
import static android.opengl.GLES30.*;

/** Interpolated vertex animation with a bounded GPU working set. */
public final class AnimatedMeshes {
    private final LinkedHashMap<Integer,Cycle> cache=new LinkedHashMap<>(24,.75f,true);
    private final int program, vp, origin, orientation, blend, textured;
    private static final Executor decoder=Executors.newSingleThreadExecutor();
    private final NautilusRenderer source;
    private final HashSet<Integer> pending=new HashSet<>(),failed=new HashSet<>();
    private final ConcurrentLinkedQueue<Prepared> ready=new ConcurrentLinkedQueue<>();

    // Only the GL thread touches pending, failed and the GPU cache.
    public void prepare(int id){
        if(cache.containsKey(id)||failed.contains(id)||pending.size()>=12||!pending.add(id))return;
        decoder.execute(()->{
            try{
                ready.add(new Prepared(id,source.read("cycles/"+id+".cycle")));
            }catch(IOException|RuntimeException error){
                android.util.Log.e("NautilusGL","Animation "+id,error);
                ready.add(new Prepared(id));
            }
            source.requestFrame();
        });
    }

    public AnimatedMeshes(NautilusRenderer renderer){
        source=renderer;
        program=NautilusRenderer.link("""
            #version 300 es
            layout(location=0) in vec3 a;
            layout(location=1) in vec3 b;
            layout(location=2) in vec4 tint;
            layout(location=3) in vec2 uv;
            uniform mat4 vp;
            uniform vec4 origin, orientation;
            uniform vec2 blend;
            out lowp vec4 color;
            out vec2 tex;
            void main(){
                vec3 p=mix(a,b,blend.x)*(origin.w/16384.);
                vec3 q=orientation.xyz;
                p+=2.*cross(q,cross(q,p)+orientation.w*p);
                gl_Position=vp*vec4(p+origin.xyz,1.);
                tex=uv;
                color=vec4(tint.rgb,blend.y);
            }
            ""","""
            #version 300 es
            precision mediump float;
            in lowp vec4 color;
            in vec2 tex;
            uniform sampler2D skin;
            uniform bool textured;
            out vec4 pixel;
            void main(){
                if(color.a<1. && fract(dot(gl_FragCoord.xy,vec2(.43,.71)))>color.a)discard;
                vec3 rgb=color.rgb;
                if(textured)rgb*=texture(skin,tex).rgb;
                pixel=vec4(rgb,1.);
            }
            """);
        vp=glGetUniformLocation(program,"vp");
        origin=glGetUniformLocation(program,"origin");
        orientation=glGetUniformLocation(program,"orientation");
        blend=glGetUniformLocation(program,"blend");
        textured=glGetUniformLocation(program,"textured");
    }

    private static final class Prepared {
        final int id;
        ByteBuffer data;
        int indices,frames,stride,colors,vertices;
        float duration;
        Bitmap image;
        Prepared(int id){this.id=id;}
        Prepared(int id,ByteBuffer data)throws IOException{
            this(id);
            this.data=data;
            int count=data.getInt();
            indices=data.getInt();
            frames=data.getInt();
            duration=data.getFloat();
            if(count<1||count>65535||(frames!=12&&frames!=64)||duration<=0||indices<=0)
                throw new IOException("Invalid cycle");
            stride=count*6;
            colors=frames*stride;
            vertices=colors+count*12;
            if(vertices+2L*indices>data.remaining())throw new IOException("Truncated cycle");
            data.position(16+vertices+indices*2);
            if(data.hasRemaining()){
                byte[] bytes=new byte[data.remaining()];
                data.get(bytes);
                image=BitmapFactory.decodeByteArray(bytes,0,bytes.length);
            }
            data.position(16);
        }
    }

    private static final class Cycle {
        final int[] buffers=new int[2],vao=new int[1],texture=new int[1];
        final int indices,frames,stride;
        final float duration;
        Cycle(Prepared prepared){
            ByteBuffer data=prepared.data;
            indices=prepared.indices;
            frames=prepared.frames;
            stride=prepared.stride;
            duration=prepared.duration;
            int vertices=prepared.vertices,colors=prepared.colors;
            glGenVertexArrays(1,vao,0);
            glBindVertexArray(vao[0]);
            glGenBuffers(2,buffers,0);
            glBindBuffer(GL_ARRAY_BUFFER,buffers[0]);
            glBufferData(GL_ARRAY_BUFFER,vertices,data,GL_STATIC_DRAW);
            for(int i=0;i<4;i++)glEnableVertexAttribArray(i);
            glVertexAttribPointer(2,4,GL_UNSIGNED_BYTE,true,12,colors);
            glVertexAttribPointer(3,2,GL_FLOAT,false,12,colors+4);
            data.position(16+vertices);
            glBindBuffer(GL_ELEMENT_ARRAY_BUFFER,buffers[1]);
            glBufferData(GL_ELEMENT_ARRAY_BUFFER,indices*2,data,GL_STATIC_DRAW);
            Bitmap image=prepared.image;
            if(image!=null){
                glGenTextures(1,texture,0);
                glBindTexture(GL_TEXTURE_2D,texture[0]);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);
                GLUtils.texImage2D(GL_TEXTURE_2D,0,image,0);
                image.recycle();
            }
            glBindVertexArray(0);
            glBindTexture(GL_TEXTURE_2D,0);
        }
        void release(){
            glDeleteVertexArrays(1,vao,0);
            glDeleteBuffers(2,buffers,0);
            glDeleteTextures(1,texture,0);
        }
    }

    // Each instance carries id, cycle time, world xyz, scale, quaternion and visibility.
    public void draw(NautilusRenderer renderer,float[] instances,int length){
        // Limit GPU uploads even when several decodes finish together.
        Prepared item=ready.poll();
        if(item!=null){
            pending.remove(item.id);
            if(item.data==null)failed.add(item.id);
            else{
                cache.put(item.id,new Cycle(item));
                if(cache.size()>24)cache.remove(cache.keySet().iterator().next()).release();
            }
            if(!ready.isEmpty())renderer.requestFrame();
        }
        if(length==0)return;
        glUseProgram(program);
        renderer.setViewProjection(vp);
        glActiveTexture(GL_TEXTURE0);
        for(int i=0;i+10<length;i+=11){
            int id=(int)instances[i];
            Cycle mesh=cache.get(id);
            if(mesh==null){
                prepare(id);
                continue;
            }
            float phase=(instances[i+1]%mesh.duration)/mesh.duration*mesh.frames;
            int frame=(int)phase%mesh.frames;
            glBindVertexArray(mesh.vao[0]);
            glBindBuffer(GL_ARRAY_BUFFER,mesh.buffers[0]);
            glVertexAttribPointer(0,3,GL_SHORT,false,6,frame*mesh.stride);
            glVertexAttribPointer(1,3,GL_SHORT,false,6,((frame+1)%mesh.frames)*mesh.stride);
            glUniform4fv(origin,1,instances,i+2);
            glUniform4fv(orientation,1,instances,i+6);
            glUniform2f(blend,phase-(int)phase,instances[i+10]);
            glBindTexture(GL_TEXTURE_2D,mesh.texture[0]);
            glUniform1i(textured,mesh.texture[0]==0?0:1);
            glDrawElements(GL_TRIANGLES,mesh.indices,GL_UNSIGNED_SHORT,0);
        }
        glBindVertexArray(0);
        glBindTexture(GL_TEXTURE_2D,0);
        renderer.restoreProgram();
    }
}
