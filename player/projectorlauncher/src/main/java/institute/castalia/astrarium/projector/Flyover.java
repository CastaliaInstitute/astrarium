package institute.castalia.astrarium.projector;

import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.opengl.GLUtils;
import android.opengl.Matrix;
import java.io.*;
import java.nio.*;
import static android.opengl.GLES30.*;

/** A terrain pass on RealitySurface. Coordinates are metres east, up and south. */
final class Flyover {
    static boolean supported(String id){
        return id!=null && switch(id){
            case "chamonix","yosemite","grand-canyon","everest","stratosphere","isla-nublar" -> true;
            default -> false;
        };
    }
    record Pose(String id,float x,float y,float z,float heading,float speed,float bank,
                float yaw,float pitch,float zoom,int lens,long stamp) {}
    private static final int N=257;
    private final int program,vao,texture,buffer,vpLoc,kindLoc,eyeLoc,modelLoc,spanLoc;
    private final float[] projection=new float[16],view=new float[16],vp=new float[16],model=new float[16];
    private final float[] terrain=new float[N*N];
    private int count;
    private float span;
    private String region;
    private boolean island,heritage;
    boolean photo;
    private static final String VERTEX="""
        #version 300 es
        layout(location=0) in vec3 position;
        layout(location=2) in vec3 color;
        uniform mat4 vp, model;
        uniform highp int kind;
        uniform vec3 eye;
        uniform float span;
        out vec2 uv;
        out vec3 rgb,local;
        out float haze;
        void main(){
          if(kind==0){
            vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
            uv=p; gl_Position=vec4(p*2.-1.,1.,1.);
          }else if(kind==1){
            uv=position.xz/span+.5;
            vec3 point=position-eye;
            point.y-=dot(point.xz,point.xz)/12742000.;
            gl_Position=vp*vec4(point,1.);
            haze=smoothstep(.025,span<2000.?.54:.36,length(point.xz)/span);
          }else{
            local=(model*vec4(position,1.)).xyz;
            rgb=color;
            gl_Position=vp*vec4(local,1.);
          }
        }
        """;
    private static final String FRAGMENT="""
        #version 300 es
        precision highp float;
        uniform highp int kind;
        uniform sampler2D relief;
        uniform float span;
        in vec2 uv;
        in vec3 rgb,local;
        in float haze;
        out vec4 result;
        void main(){
          vec3 horizon=span<2000.?vec3(.13,.48,.60):vec3(.72,.83,.91);
          vec3 sky=span>100000.?vec3(.02,.10,.25):vec3(.16,.47,.79);
          vec3 c;
          if(kind==0){
            c=mix(horizon,sky,smoothstep(.68,1.16,uv.y));
          }else if(kind==1){
            c=mix(texture(relief,uv).rgb,horizon,haze);
          }else{
            vec3 n=normalize(cross(dFdx(local),dFdy(local)));
            vec3 l=normalize(vec3(-.45,.78,.35)),v=normalize(-local);
            c=mix(vec3(.82,.055,.036),rgb,.37)*(.61+.55*max(0.,dot(n,l)));
            c+=vec3(.72,.78,.86)*pow(max(0.,dot(n,normalize(l+v))),36.);
            c=mix(c,sky,.37*pow(1.-max(dot(n,v),0.),3.));
          }
          result=vec4(c,1.);
        }
        """;
    private static int shader(int type,String code){
        int s=glCreateShader(type);
        glShaderSource(s,code);glCompileShader(s);
        int[] ok=new int[1];glGetShaderiv(s,GL_COMPILE_STATUS,ok,0);
        if(ok[0]==0)throw new IllegalStateException(glGetShaderInfoLog(s));
        return s;
    }
    Flyover(){
        program=glCreateProgram();
        for(int s:new int[]{shader(GL_VERTEX_SHADER,VERTEX),shader(GL_FRAGMENT_SHADER,FRAGMENT)}){
            glAttachShader(program,s);glDeleteShader(s);
        }
        glLinkProgram(program);
        int[] ids=new int[2];glGetProgramiv(program,GL_LINK_STATUS,ids,0);
        if(ids[0]==0)throw new IllegalStateException(glGetProgramInfoLog(program));
        glUseProgram(program);glUniform1i(glGetUniformLocation(program,"relief"),15);
        vpLoc=glGetUniformLocation(program,"vp");modelLoc=glGetUniformLocation(program,"model");
        spanLoc=glGetUniformLocation(program,"span");eyeLoc=glGetUniformLocation(program,"eye");
        kindLoc=glGetUniformLocation(program,"kind");
        glGenVertexArrays(1,ids,0);vao=ids[0];glBindVertexArray(vao);
        glGenBuffers(2,ids,0);buffer=ids[0];glBindBuffer(GL_ARRAY_BUFFER,buffer);
        glVertexAttribPointer(0,3,GL_FLOAT,false,12,0);glEnableVertexAttribArray(0);
        IntBuffer ix=ByteBuffer.allocateDirect((N-1)*(2*N+2)*4).order(ByteOrder.nativeOrder()).asIntBuffer();
        for(int j=0;j<N-1;j++){
            if(j!=0)ix.put(j*N);
            for(int i=0;i<N;i++)ix.put(j*N+i).put((j+1)*N+i);
            if(j!=N-2)ix.put((j+2)*N-1);
        }
        count=ix.position();ix.flip();
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER,ids[1]);glBufferData(GL_ELEMENT_ARRAY_BUFFER,count*4,ix,GL_STATIC_DRAW);
        glBindVertexArray(0);glGenTextures(1,ids,0);texture=ids[0];
    }
    void load(AssetManager assets,String id)throws IOException{
        if(id.equals(region))return;
        heritage=id.startsWith("unesco-");
        photo=false;
        String path=heritage?"scene/unesco/"+id.substring(7):"scene/flyovers/"+id;
        island=id.equals("isla-nublar");
        FloatBuffer data=ByteBuffer.allocateDirect(N*N*12).order(ByteOrder.nativeOrder()).asFloatBuffer();
        try(DataInputStream input=new DataInputStream(new BufferedInputStream(assets.open(path+".dem"),65536))){
            span=input.readInt();
            for(int j=0;j<N;j++)for(int i=0;i<N;i++){
                float h=input.readShort()/(island?32f:2f);
                terrain[j*N+i]=h;
                data.put(span*(i/256f-.5f)).put(h).put(span*(j/256f-.5f));
            }
        }
        data.flip();glBindBuffer(GL_ARRAY_BUFFER,buffer);glBufferData(GL_ARRAY_BUFFER,N*N*12,data,GL_STATIC_DRAW);
        // Keep the site's texture bindings intact when changing routes.
        glActiveTexture(GL_TEXTURE15);glBindTexture(GL_TEXTURE_2D,texture);
        try(InputStream in=assets.open(path+".jpg")){
            Bitmap b=BitmapFactory.decodeStream(in);
            if(b==null)throw new IOException(path);
            GLUtils.texImage2D(GL_TEXTURE_2D,0,b,0);b.recycle();
        }
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
        glGenerateMipmap(GL_TEXTURE_2D);
        glActiveTexture(GL_TEXTURE0);
        region=id;
    }
    void replace(Bitmap map){
        glActiveTexture(GL_TEXTURE15);glBindTexture(GL_TEXTURE_2D,texture);
        GLUtils.texImage2D(GL_TEXTURE_2D,0,map,0);
        glGenerateMipmap(GL_TEXTURE_2D);glActiveTexture(GL_TEXTURE0);photo=true;
        android.util.Log.i("RealityGL","Imagery ready "+region);
    }
    private float height(float x,float z){
        float u=Math.max(0,Math.min(255.99f,128+256*x/span)),v=Math.max(0,Math.min(255.99f,128+256*z/span));
        int index=(int)v*N+(int)u;
        u-=(int)u;v-=(int)v;
        return (1-v)*((1-u)*terrain[index]+u*terrain[index+1])+v*((1-u)*terrain[index+N]+u*terrain[index+N+1]);
    }
    private float altitude;
    float clearance;
    float draw(Pose p,int w,int h,int shipVao,int shipCount,long now,boolean reset){
        float delta=Math.max(0,Math.min(.25f,(now-p.stamp)*1e-9f));
        float dx=(float)Math.sin(p.heading),dz=-(float)Math.cos(p.heading);
        float x=p.x+dx*delta*p.speed,z=p.z+dz*delta*p.speed;
        float floor=height(x,z),ahead=height(x+dx*p.speed*2,z+dz*p.speed*2);
        float target=Math.max(p.y,Math.max(floor,ahead)+(island?8:heritage?24:110));
        altitude=reset?target:Math.max(floor+5,altitude+(target-altitude)*.09f);
        clearance=altitude-floor;
        float yaw=p.heading+p.yaw+(heritage?1.31f:island&&p.lens==0?.57f:0),s=(float)Math.sin(yaw),c=(float)Math.cos(yaw);
        boolean cockpit=p.lens==1;
        float distance=cockpit?0:(p.lens==2?(island?310:160):13)*p.zoom;
        float tilt=Math.max(-1.1f,Math.min(1.42f,(heritage?.85f:cockpit?.12f:island?.58f:.36f)+p.pitch));
        float horizontal=distance*(float)Math.cos(tilt);
        float ex=x-s*horizontal,ez=z+c*horizontal;
        float ey=Math.max(height(ex,ez)+2,altitude+1+distance*(float)Math.sin(tilt));
        Matrix.perspectiveM(projection,0,60,(float)w/h,1,span*1.2f);
        Matrix.setLookAtM(view,0,0,0,0,s,-(float)Math.tan(tilt)+(cockpit?0:.095f),-c,0,1,0);
        Matrix.multiplyMM(vp,0,projection,0,view,0);
        glUseProgram(program);glUniformMatrix4fv(vpLoc,1,false,vp,0);
        glUniform1f(spanLoc,span);glUniform3f(eyeLoc,ex,ey,ez);
        glDisable(GL_CULL_FACE);glDisable(GL_BLEND);glEnable(GL_DEPTH_TEST);glDepthFunc(GL_LEQUAL);
        glDepthMask(true);glClear(GL_DEPTH_BUFFER_BIT);
        glBindVertexArray(vao);glUniform1i(kindLoc,1);
        glDrawElements(GL_TRIANGLE_STRIP,count,GL_UNSIGNED_INT,0);
        glBindVertexArray(0);glUniform1i(kindLoc,0);
        glDrawArrays(GL_TRIANGLES,0,3);
        if(!cockpit){
            Matrix.setIdentityM(model,0);Matrix.translateM(model,0,x-ex,altitude-ey,z-ez);
            Matrix.rotateM(model,0,90-p.heading*57.29578f,0,1,0);
            Matrix.rotateM(model,0,p.bank*57.29578f,1,0,0);
            glUniformMatrix4fv(modelLoc,1,false,model,0);glUniform1i(kindLoc,2);
            glBindVertexArray(shipVao);glDrawElements(GL_TRIANGLES,shipCount,GL_UNSIGNED_INT,0);
            glBindVertexArray(0);
        }
        return altitude;
    }
}
