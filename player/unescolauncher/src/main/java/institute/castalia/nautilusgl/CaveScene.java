package institute.castalia.nautilusgl;

import java.io.IOException;
import java.nio.ByteBuffer;
import static android.opengl.GLES30.*;

/** Static route geometry, lit by the live ship and nearby passage lamps. */
final class CaveScene {
    private int program, transform, view, head, texture, site;
    private final int[] buffers=new int[2];
    private int[] pages,pageOf;
    private boolean[] solid;
    private int[] counts,starts,order,farCounts;
    private float[] distances;
    private int[] nearby;
    private int nearbyCount;
    private float centerX,centerY,centerZ;
    private static final float REFRESH_METRES=10;
    private float distanceSquared(int offset,float x,float y,float z){
        float dx=Math.max(0,Math.abs(bounds[offset]-x)-bounds[offset+3]);
        float dy=Math.max(0,Math.abs(bounds[offset+1]-y)-bounds[offset+4]);
        float dz=Math.max(0,Math.abs(bounds[offset+2]-z)-bounds[offset+5]);
        return dx*dx+dy*dy+dz*dz;
    }
    private void refresh(float x,float y,float z,float horizon){
        float dx=x-centerX,dy=y-centerY,dz=z-centerZ;
        if(nearbyCount>0 && dx*dx+dy*dy+dz*dz<REFRESH_METRES*REFRESH_METRES)return;
        centerX=x;centerY=y;centerZ=z;
        nearbyCount=0;
        // The margin guarantees no cell enters the visible radius between
        // refreshes, including during manual turns and vertical motion.
        float radius=horizon+REFRESH_METRES;
        for(int i=0;i<counts.length;i++){
            if(distanceSquared(i*6,x,y,z)<=radius*radius)nearby[nearbyCount++]=i;
        }
    }
    private float[] bounds;
    private final float[] uniforms=new float[48];

    private void load(NautilusRenderer renderer,int id) throws IOException {
        release();
        ByteBuffer data=renderer.read(id==-7?"mammoth.cave":"carlsbad.cave");
        int n=data.getInt(),indices=data.getInt(),cells=data.getInt();
        if(cells<=0 || data.remaining()!=cells*36L+n*20L+2L*indices)throw new IOException("Invalid cave mesh");
        bounds=new float[6*cells];counts=new int[cells];farCounts=new int[cells];
        nearby=new int[cells];nearbyCount=0;
        starts=new int[cells];order=new int[cells];distances=new float[cells];
        int[] bases=new int[cells];
        pageOf=new int[cells];solid=new boolean[cells];
        int pageCount=0;
        for(int i=0;i<cells;i++){
            counts[i]=data.getInt();farCounts[i]=data.getInt();
            int flags=data.getInt(),base=flags&0x7fffffff;solid[i]=flags<0;
            if(i==0||bases[pageCount-1]!=base)bases[pageCount++]=base;
            pageOf[i]=pageCount-1;
            if(i!=0)starts[i]=starts[i-1]+counts[i-1]+farCounts[i-1];
            for(int j=0;j<6;j++)bounds[i*6+j]=data.getFloat();
        }
        int[] handle=new int[1];
        pages=new int[pageCount];glGenVertexArrays(pageCount,pages,0);glBindVertexArray(pages[0]);
        glGenBuffers(2,buffers,0);
        glBindBuffer(GL_ARRAY_BUFFER,buffers[0]);
        glBufferData(GL_ARRAY_BUFFER,n*20,data,GL_STATIC_DRAW);
        data.position(data.position()+n*20);
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER,buffers[1]);
        glBufferData(GL_ELEMENT_ARRAY_BUFFER,indices*2,data,GL_STATIC_DRAW);
        for(int i=0;i<pageCount;i++){
            glBindVertexArray(pages[i]);
            glBindBuffer(GL_ELEMENT_ARRAY_BUFFER,buffers[1]);
            int start=bases[i]*20;
            glEnableVertexAttribArray(0);glVertexAttribPointer(0,3,GL_FLOAT,false,20,start);
            glEnableVertexAttribArray(1);glVertexAttribPointer(1,3,GL_BYTE,true,20,start+12);
            glEnableVertexAttribArray(2);glVertexAttribPointer(2,4,GL_UNSIGNED_BYTE,true,20,start+16);
        }
        glGenTextures(1,handle,0);texture=handle[0];glBindTexture(GL_TEXTURE_2D,texture);
        glTexImage2D(GL_TEXTURE_2D,0,GL_RGB,512,512,0,GL_RGB,GL_UNSIGNED_SHORT_5_6_5,renderer.read("limestone.rgb565"));
        glGenerateMipmap(GL_TEXTURE_2D);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_NEAREST);
        program=NautilusRenderer.link("""
            #version 300 es
            layout(location=0) in vec3 p;
            layout(location=1) in vec3 n;
            layout(location=2) in vec4 color;
            uniform mat4 vp;
            uniform vec4 eye;

            uniform vec4 beam[2];
            out mediump vec2 uv;
            out mediump vec3 tint;

            void main(){
                gl_Position=vp*vec4(p,1.);
                vec3 d=eye.xyz-p;
                float range2=dot(d,d);
                vec3 normal=faceforward(n,-d,n);
                float fill=.22+.38*eye.w+.24*max(0.,normal.y);
                fill+=beam[1].w*(.13+.16*smoothstep(1.,18.,-d.y));
                fill+=.42/(1.+.012*range2);
                vec3 ray=p-beam[0].xyz;
                float spot=smoothstep(.78,.99,dot(normalize(ray),beam[1].xyz));
                fill+=spot*beam[0].w/(1.+.004*range2);
                float haze=1.-exp(-range2*mix(.00051-.00020*beam[1].w,.000065,eye.w));
                vec3 lit=color.rgb*(fill+vec3(1.,.74,.46)*color.a);
                // Compress the brightest overlapping pools of light before
                // applying the stone grain, preserving colour ratios.
                float peak=max(lit.r,max(lit.g,lit.b));
                lit/=1.+1.05*max(0.,peak-.54);
                tint=1.25*mix(lit,vec3(.045,.037,.03),haze);
                uv=vec2(p.x+p.z*.67,p.y+p.z*.39-p.x*.22)*.22;

            }
            ""","""
            #version 300 es
            precision mediump float;
            uniform sampler2D rock;
            in vec2 uv;
            in mediump vec3 tint;

            out vec4 pixel;
            void main(){
                pixel=vec4(tint*texture(rock,uv).rgb,1.);
            }
            """);
        transform=glGetUniformLocation(program,"vp");view=glGetUniformLocation(program,"eye");
        head=glGetUniformLocation(program,"beam[0]");
        site=id;
    }
    void release(){
        if(site==0)return;
        glDeleteBuffers(2,buffers,0);glDeleteVertexArrays(pages.length,pages,0);
        glDeleteTextures(1,new int[]{texture},0);glDeleteProgram(program);site=0;
    }
    void draw(NautilusRenderer renderer,int id,float[] vp,float[] previous,float[] current,float t,NautilusRenderer.Mesh ship,float[] shipClip){
        if(site!=id)try{load(renderer,id);}catch(IOException e){throw new IllegalStateException(e);}
        for(int i=0;i<48;i++){
            int j=33+i+i/16;
            uniforms[i]=t>=1?current[j]:previous[j]*(1-t)+current[j]*t;
        }
        uniforms[35]=id==-8?1:0; // Big Room indirect light
        float day=uniforms[3];
        glClearColor(.04f+.54f*day,.035f+.70f*day,.025f+.82f*day,1);
        glClear(GL_COLOR_BUFFER_BIT|GL_DEPTH_BUFFER_BIT);
        renderer.drawClip(ship,shipClip);
        glUseProgram(program);glBindTexture(GL_TEXTURE_2D,texture);
        glUniformMatrix4fv(transform,1,false,vp,0);
        glUniform4fv(view,1,uniforms,0);glUniform4fv(head,2,uniforms,28);
        int visible=0;
        float horizon=id==-7?64:72;
        float x=uniforms[0],y=uniforms[1],z=uniforms[2];
        refresh(x,y,z,horizon);
        for(int candidate=0;candidate<nearbyCount;candidate++){
            int i=nearby[candidate], offset=i*6;
            float d=distanceSquared(offset,x,y,z);
            if(d<horizon*horizon && NautilusRenderer.intersectsClipVolume(bounds,offset,vp)){
                int at=visible++;
                while(at>0 && distances[at-1]>d){
                    order[at]=order[at-1];distances[at]=distances[at-1];at--;
                }
                order[at]=i;distances[at]=d;
            }
        }
        int page=-1;
        boolean culling=false;
        for(int i=0;i<visible;i++){
            int cell=order[i];
            if(solid[cell]!=culling){
                culling=solid[cell];
                if(culling)glEnable(GL_CULL_FACE);else glDisable(GL_CULL_FACE);
            }
            if(page!=pageOf[cell]){page=pageOf[cell];glBindVertexArray(pages[page]);}
            boolean far=distances[i]>12*12 && farCounts[cell]>0;
            glDrawElements(GL_TRIANGLES,far?farCounts[cell]:counts[cell],GL_UNSIGNED_SHORT,
                (starts[cell]+(far?counts[cell]:0))*2);
        }
        if(culling)glDisable(GL_CULL_FACE);
    }
}
