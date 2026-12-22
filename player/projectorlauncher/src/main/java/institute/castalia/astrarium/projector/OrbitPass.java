package institute.castalia.astrarium.projector;

import static android.opengl.GLES30.*;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Reality View's Earth orbit draw pass. Matrices and attributes come from Three. */
final class OrbitPass {
    static final class Catalog {
        final ByteBuffer[] buffers=new ByteBuffer[8];
        synchronized boolean append(int slot,int offset,int size,String chunk){
            if(slot<0 || slot>=8 || size<12 || size>(slot<6?1024000:3145728) || (slot>=6 && size%24!=0) || chunk==null || chunk.length()>65536)return false;
            if(offset==0)buffers[slot]=ByteBuffer.allocateDirect(size).order(ByteOrder.nativeOrder());
            ByteBuffer buffer=buffers[slot];
            if(buffer==null || buffer.position()!=offset || buffer.capacity()!=size)return false;
            try{
                byte[] data=android.util.Base64.decode(chunk,android.util.Base64.NO_WRAP);
                if(data.length>buffer.remaining())return false;
                buffer.put(data);
                return true;
            }catch(IllegalArgumentException e){return false;}
        }
        synchronized ByteBuffer lines(int layer){
            ByteBuffer b=buffers[6+layer];
            return b!=null && !b.hasRemaining()?b:null;
        }
        synchronized boolean complete(){
            for(int i=0;i<6;i+=2){
                ByteBuffer a=buffers[i],b=buffers[i+1];
                if(a==null || b==null || a.hasRemaining() || b.hasRemaining() || a.capacity()%12!=0 ||
                   a.capacity()/12*(i==0?12:16)!=b.capacity())return false;
            }
            return true;
        }
    }
    record Frame(float[] matrices,float seconds,long stamp,int mask){}
    private final int[] vao=new int[6],counts=new int[6];
    private final int globe,stars,satellites,lines;
    private final int globeVP,plainLocation,starsVP,starRatio,lineVP,lineTint;
    private final int satelliteVP,satelliteTime,satelliteRatio,satelliteTint;
    private final Catalog catalog;
    private final int[] lineBuffers=new int[2];
    private final ByteBuffer[] uploaded=new ByteBuffer[2];
    private static final String POINT_FRAGMENT="""
        #version 300 es
        precision mediump float;
        in vec4 color;
        out vec4 result;
        void main(){result=color;}
        """;
    static int program(String vertex,String fragment){
        int p=glCreateProgram();
        for(int type:new int[]{GL_VERTEX_SHADER,GL_FRAGMENT_SHADER}){
            int shader=glCreateShader(type);
            glShaderSource(shader,type==GL_VERTEX_SHADER?vertex:fragment);
            glCompileShader(shader);
            int[] ok=new int[1];glGetShaderiv(shader,GL_COMPILE_STATUS,ok,0);
            if(ok[0]==0)throw new IllegalStateException(glGetShaderInfoLog(shader));
            glAttachShader(p,shader);glDeleteShader(shader);
        }
        glLinkProgram(p);
        int[] ok=new int[1];glGetProgramiv(p,GL_LINK_STATUS,ok,0);
        if(ok[0]==0)throw new IllegalStateException(glGetProgramInfoLog(p));
        return p;
    }
    private static void attribute(int slot,int size,ByteBuffer data){
        int[] id=new int[1];glGenBuffers(1,id,0);glBindBuffer(GL_ARRAY_BUFFER,id[0]);
        glBufferData(GL_ARRAY_BUFFER,data.capacity(),data.duplicate().rewind(),GL_STATIC_DRAW);
        glEnableVertexAttribArray(slot);glVertexAttribPointer(slot,size,GL_FLOAT,false,0,0);
    }
    OrbitPass(Catalog catalog){
        globe=program("""
            #version 300 es
            uniform mat4 vp;
            layout(location=0) in vec3 position;
            layout(location=1) in vec2 uv;
            out vec2 coord;
            void main(){
                gl_Position=vp*vec4(position,1.);
                gl_Position.z=gl_Position.w-.01;
                coord=uv;
            }
            ""","""
            #version 300 es
            precision highp float;
            uniform sampler2D chart;
            uniform bool plain;
            in vec2 coord;
            out vec4 result;
            void main(){result=plain?vec4(35.,65.,91.,255.)/255.:texture(chart,coord);}
            """);
        stars=program("""
            #version 300 es
            uniform mat4 vp;
            uniform float ratio;
            layout(location=0) in vec3 position;
            layout(location=1) in vec3 rgb;
            out vec4 color;
            void main(){
                gl_Position=vp*vec4(position,1.);
                gl_Position.z=.99999*gl_Position.w;
                gl_PointSize=1.25*ratio;
                color=vec4(1.055*pow(rgb,vec3(1./2.4))-.055,1.);
            }
            """,POINT_FRAGMENT);
        satellites=program("""
            #version 300 es
            uniform mat4 vp;
            uniform float seconds,ratio;
            uniform vec4 tint;
            layout(location=0) in vec3 position;
            layout(location=1) in vec4 elements;
            out vec4 color;
            void main(){
                float ecc=position.y;
                float mean=mod(elements.z+elements.w*seconds,6.28318530718);
                float a=mean;
                for(int j=0;j<5;j++)a-=(a-ecc*sin(a)-mean)/(1.-ecc*cos(a));
                float angle=atan(sqrt(1.-ecc*ecc)*sin(a),cos(a)-ecc)+elements.y;
                float r=max(1.001,position.x*(1.-ecc*cos(a)));
                float node=elements.x-seconds*7.292115e-5;
                float east=sin(angle)*cos(position.z),north=cos(angle);
                vec3 p=r*vec3(north*sin(node)+east*cos(node),sin(position.z)*sin(angle),
                               north*cos(node)-east*sin(node));
                gl_Position=vp*vec4(p,1.);
                gl_Position.z=gl_Position.w-.01;
                gl_PointSize=1.15*ratio;
                color=tint;
            }
            """,POINT_FRAGMENT);
        this.catalog=catalog;
        lines=program("""
            #version 300 es
            uniform mat4 vp;
            layout(location=0) in vec3 position;
            void main(){
                gl_Position=vp*vec4(position,1.);
                gl_Position.z=gl_Position.w-.01;
            }
            ""","""
            #version 300 es
            precision mediump float;
            uniform vec3 tint;
            out vec4 result;
            void main(){result=vec4(tint,1.);}
            """);
        globeVP=glGetUniformLocation(globe,"vp");
        plainLocation=glGetUniformLocation(globe,"plain");
        glUseProgram(globe);
        glUniform1i(glGetUniformLocation(globe,"chart"),14);
        starsVP=glGetUniformLocation(stars,"vp");
        starRatio=glGetUniformLocation(stars,"ratio");
        lineVP=glGetUniformLocation(lines,"vp");
        lineTint=glGetUniformLocation(lines,"tint");
        satelliteVP=glGetUniformLocation(satellites,"vp");
        satelliteTime=glGetUniformLocation(satellites,"seconds");
        satelliteRatio=glGetUniformLocation(satellites,"ratio");
        satelliteTint=glGetUniformLocation(satellites,"tint");
        glGenBuffers(2,lineBuffers,0);
        glGenVertexArrays(6,vao,0);
        for(int i=0;i<3;i++){
            glBindVertexArray(vao[i]);
            counts[i]=catalog.buffers[i*2].capacity()/12;
            attribute(0,3,catalog.buffers[i*2]);
            attribute(1,i==0?3:4,catalog.buffers[i*2+1]);
        }
        glBindVertexArray(vao[3]);
        int stride=2*193+2;
        counts[3]=128*stride;
        ByteBuffer xyz=ByteBuffer.allocateDirect(counts[3]*12).order(ByteOrder.nativeOrder());
        ByteBuffer uv=ByteBuffer.allocateDirect(counts[3]*8).order(ByteOrder.nativeOrder());
        for(int y=0;y<128;y++)for(int j=0;j<stride;j++){
            int k=Math.max(0,Math.min(stride-3,j-1));
            double u=(k/2)/192.,v=(y+k%2)/128.,phi=u*2*Math.PI,t=v*Math.PI;
            xyz.putFloat((float)(-Math.cos(phi)*Math.sin(t))).putFloat((float)Math.cos(t))
               .putFloat((float)(Math.sin(phi)*Math.sin(t)));
            uv.putFloat((float)u).putFloat((float)v);
        }
        attribute(0,3,xyz);attribute(1,2,uv);
        glBindVertexArray(0);glBindBuffer(GL_ARRAY_BUFFER,0);
    }
    private void use(int program,int vp,int mesh,float[] matrices,int offset){
        glUseProgram(program);glBindVertexArray(vao[mesh]);
        glUniformMatrix4fv(vp,1,false,matrices,offset);
    }
    void draw(Frame frame,float seconds){
        float[] m=frame.matrices();
        glDisable(GL_CULL_FACE);glDisable(GL_BLEND);glDisable(GL_DEPTH_TEST);
        glDepthMask(true);glClearColor(2/255f,5/255f,13/255f,1);
        glClear(GL_COLOR_BUFFER_BIT|GL_DEPTH_BUFFER_BIT);
        use(stars,starsVP,0,m,32);
        glUniform1f(starRatio,m[48]);
        glDrawArrays(GL_POINTS,0,counts[0]);
        glEnable(GL_DEPTH_TEST);glDepthFunc(GL_LESS);
        use(globe,globeVP,3,m,0);
        glUniform1i(plainLocation,(frame.mask()&4)!=0?1:0);
        // The latitude strips wind clockwise on the outside. Only the
        // near hemisphere can contribute while the camera is in orbit.
        glEnable(GL_CULL_FACE);
        glCullFace(GL_FRONT);
        glDrawArrays(GL_TRIANGLE_STRIP,0,counts[3]);
        glCullFace(GL_BACK);
        glDisable(GL_CULL_FACE);
        // Atlas line segments use the globe's own transform and depth convention.
        for(int i=0;i<2;i++)if((frame.mask()&(8<<i))!=0){
            ByteBuffer data=catalog.lines(i);
            if(data==null)continue;
            use(lines,lineVP,4+i,m,0);
            if(uploaded[i]!=data){
                glBindBuffer(GL_ARRAY_BUFFER,lineBuffers[i]);
                glBufferData(GL_ARRAY_BUFFER,data.capacity(),data.duplicate().rewind(),GL_STATIC_DRAW);
                glEnableVertexAttribArray(0);
                glVertexAttribPointer(0,3,GL_FLOAT,false,0,0);
                glBindBuffer(GL_ARRAY_BUFFER,0);
                uploaded[i]=data;
            }
            glUniform3f(lineTint,1f,(i==0?245:118)/255f,(i==0?177:82)/255f);
            glDrawArrays(GL_LINES,0,data.capacity()/12);
        }
        glEnable(GL_BLEND);glBlendFunc(GL_SRC_ALPHA,GL_ONE_MINUS_SRC_ALPHA);glDepthMask(false);
        for(int i=1;i<=2;i++)if((frame.mask()&i)!=0){
            use(satellites,satelliteVP,i,m,16);
            glUniform1f(satelliteTime,seconds);
            glUniform1f(satelliteRatio,m[48]);
            int tint=satelliteTint;
            if(i==1)glUniform4f(tint,177/255f,1,239/255f,.52f);
            else glUniform4f(tint,1,178/255f,123/255f,.34f);
            glDrawArrays(GL_POINTS,0,counts[i]);
        }
        glDepthMask(true);glDepthFunc(GL_LEQUAL);glDisable(GL_BLEND);glBindVertexArray(0);
    }
}
