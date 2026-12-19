package institute.castalia.astrarium.projector;

import static android.opengl.GLES30.*;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Reality View's Earth orbit draw pass. Matrices and attributes come from Three. */
final class OrbitPass {
    static final class Catalog {
        final ByteBuffer[] buffers=new ByteBuffer[6];
        synchronized boolean append(int slot,int offset,int size,String chunk){
            if(slot<0 || slot>=6 || size<12 || size>1024000 || chunk==null || chunk.length()>65536)return false;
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
    private final int[] vao=new int[4],counts=new int[4];
    private final int globe,stars,satellites;
    private static final String POINT_FRAGMENT="""
        #version 300 es
        precision mediump float;
        in vec4 color;
        out vec4 result;
        void main(){result=color;}
        """;
    private static int program(String vertex,String fragment){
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
            in vec2 coord;
            out vec4 result;
            void main(){result=texture(chart,coord);}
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
        glGenVertexArrays(4,vao,0);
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
    private void use(int program,int mesh,float[] matrices,int offset){
        glUseProgram(program);glBindVertexArray(vao[mesh]);
        glUniformMatrix4fv(glGetUniformLocation(program,"vp"),1,false,matrices,offset);
    }
    void draw(Frame frame,float seconds){
        float[] m=frame.matrices();
        glDisable(GL_CULL_FACE);glDisable(GL_BLEND);glDisable(GL_DEPTH_TEST);
        glDepthMask(true);glClearColor(2/255f,5/255f,13/255f,1);
        glClear(GL_COLOR_BUFFER_BIT|GL_DEPTH_BUFFER_BIT);
        use(stars,0,m,32);
        glUniform1f(glGetUniformLocation(stars,"ratio"),m[48]);
        glDrawArrays(GL_POINTS,0,counts[0]);
        glEnable(GL_DEPTH_TEST);glDepthFunc(GL_LESS);
        use(globe,3,m,0);glUniform1i(glGetUniformLocation(globe,"chart"),14);
        glDrawArrays(GL_TRIANGLE_STRIP,0,counts[3]);
        glEnable(GL_BLEND);glBlendFunc(GL_SRC_ALPHA,GL_ONE_MINUS_SRC_ALPHA);glDepthMask(false);
        for(int i=1;i<=2;i++)if((frame.mask()&i)!=0){
            use(satellites,i,m,16);
            glUniform1f(glGetUniformLocation(satellites,"seconds"),seconds);
            glUniform1f(glGetUniformLocation(satellites,"ratio"),m[48]);
            int tint=glGetUniformLocation(satellites,"tint");
            if(i==1)glUniform4f(tint,177/255f,1,239/255f,.52f);
            else glUniform4f(tint,1,178/255f,123/255f,.34f);
            glDrawArrays(GL_POINTS,0,counts[i]);
        }
        glDepthMask(true);glDepthFunc(GL_LEQUAL);glDisable(GL_BLEND);glBindVertexArray(0);
    }
}
