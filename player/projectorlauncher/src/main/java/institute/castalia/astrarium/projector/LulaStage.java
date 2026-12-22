package institute.castalia.astrarium.projector;

import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.opengl.GLUtils;
import android.opengl.Matrix;
import android.util.Log;
import android.webkit.JavascriptInterface;
import java.io.*;
import java.nio.*;
import static android.opengl.GLES30.*;

// Geometry and local joint tracks from the puppet director, rendered on the
// existing Reality View GL thread. The cue clock stays with Web Audio.
final class LulaStage {
    private final AssetManager assets;
    private final java.util.function.Consumer<Boolean> activity;
    private volatile float turn,climb,yaw,pitch,seconds,thrust,lead;
    // Some projector remotes deliver an unpressed MOVE without a WebView pointer event.
    private volatile float targetX,targetY;
    private volatile long hoverUntil;
    private float glanceX,glanceY;
    void glance(float x,float y,int width,int height){
        if(width<=0 || height<=0)return;
        targetX=Math.max(-1,Math.min(1,2*x/width-1));
        targetY=Math.max(-1,Math.min(1,1-2*y/height));
        hoverUntil=System.nanoTime()+1050000000L;
    }
    private volatile int cue=-1;
    private volatile long stamp;
    private volatile boolean running;
    private int current=-1,program,vao,model,view,tint,sampler,textureMode;
    private int[] textures,first,count;
    private int solid,solidModel,solidTint,solidView;
    private record Track(int id,float[] values){}
    private volatile Track queued;
    private Track readTrack(int id)throws IOException{
        FloatBuffer data=load("cue"+id+".bin").asFloatBuffer();
        float[] values=new float[data.remaining()];
        data.get(values);
        return new Track(id,values);
    }
    private void prepareNext(int id){
        if(id>=126)return;
        java.util.concurrent.ForkJoinPool.commonPool().execute(()->{
            try{queued=readTrack(id);}
            catch(IOException e){Log.w("AstrariumLula","Could not prefetch cue "+id,e);}
        });
    }
    private float[] scene;
    private final float[] m=new float[16],camera=new float[16],inv=new float[16],proj=new float[16],vp=new float[16];
    private final float[] pose=new float[8],part=new float[16];

    LulaStage(AssetManager assets,java.util.function.Consumer<Boolean> active){
        this.assets=assets;activity=active;
    }
    @JavascriptInterface public void pilot(float x,float y,float a,float b,float power,float displacement){
        if((power>0)!=(thrust>0))
            Log.i("AstrariumLula","MIDI engine cue="+cue+" thrust="+power);
        thrust=power;lead=displacement;
        turn=x;climb=y;yaw=a;pitch=b;
    }
    @JavascriptInterface public void cue(int index,float elapsed){
        if(index<0||index>=126||!Float.isFinite(elapsed))return;
        seconds=elapsed;stamp=System.nanoTime();cue=index;
    }
    @JavascriptInterface public void playing(boolean active){
        running=active;activity.accept(active);
    }
    private static final String VS="""
        #version 300 es
        layout(location=0) in vec3 xyz;
        layout(location=1) in vec3 normal;
        layout(location=2) in vec2 st;
        layout(location=3) in vec3 pigment;
        uniform mat4 vp, model;
        uniform vec4 tint;
        uniform highp int mode;
        out vec2 uv;
        out vec4 paint;
        void main(){
            uv=st;
            if(mode==2){gl_Position=vec4(xyz.xy*2.,.9999,1.);paint=vec4(1.);return;}
            gl_Position=vp*model*vec4(xyz,1.);
            vec3 n=normalize(mat3(model)*normal);
            float light=.61+.55*max(0.,dot(n,vec3(-.38,.82,.425)));
            paint=vec4(sqrt(max(vec3(0.),tint.rgb*pigment))*(mode==0?light:1.),tint.a);
        }
        """;
    // Without discard, Mali can reject covered fragments before shading scenery.
    private static final String SOLID_FS="""
        #version 300 es
        precision mediump float;
        in vec4 paint;
        out vec4 color;
        void main(){color=paint;}
        """;
    private static final String FS="""
        #version 300 es
        precision mediump float;
        in vec2 uv;
        in vec4 paint;
        uniform sampler2D image;
        uniform vec2 ripple;
        uniform highp int mode;
        out vec4 color;
        void main(){
            if(mode==0){color=paint;return;}
            vec2 p=uv;
            float crest=0.;
            if(mode==2){
                p=vec2(.008+.984*p.x,.16+.84*p.y);
                if(ripple.x<1.4 && uv.y>.65){
                    vec2 d=(uv-vec2(.5,.8))*vec2(1.,1.7);
                    float delta=length(d)-ripple.x*.18;
                    crest=(1.-smoothstep(.0,.014,abs(delta)))*ripple.y;
                    p+=d*crest*.036;
                }
            }
            vec4 texel=texture(image,p);
            if(texel.a<.34)discard;
            color=texel*paint+vec4(vec3(.38,.47,.38)*crest,0.);
        }
        """;
    private static int shader(int type,String source){
        int s=glCreateShader(type);glShaderSource(s,source);glCompileShader(s);
        int[] ok=new int[1];glGetShaderiv(s,GL_COMPILE_STATUS,ok,0);
        if(ok[0]==0)throw new IllegalStateException(glGetShaderInfoLog(s));
        return s;
    }
    private ByteBuffer load(String name)throws IOException{
        try(InputStream stream=assets.open("lula/stage/"+name,AssetManager.ACCESS_STREAMING)){
            ByteBuffer dst=ByteBuffer.allocateDirect(stream.available()).order(ByteOrder.LITTLE_ENDIAN);
            byte[] block=new byte[65536];
            for(int n;(n=stream.read(block))>0;)dst.put(block,0,n);
            dst.flip();return dst;
        }
    }
    float position(){return renderedTime;}
    private int plane,rippleUniform;
    private record Hit(long at,int step,float level,float period){}
    private volatile Hit latest;
    private Hit hit;
    private float age,pulse,anchorX,anchorY;
    @JavascriptInterface public void beat(int step,float level,float period){
        if(step<0 || !Float.isFinite(level) || !Float.isFinite(period))return;
        latest=new Hit(System.nanoTime(),step,Math.max(0,Math.min(1,level)),Math.max(.2f,Math.min(.8f,period)));
    }
    private void animateBeat(long now){
        hit=latest;
        age=hit==null?2f:Math.max(0,(now-hit.at())*1e-9f);
        pulse=0;
        if(age>=1.4f)return;
        float duration=Math.max(.4f,hit.period()*1.55f);
        float t=Math.min(1,age/duration);
        pulse=4*t*(1-t)*hit.level();
    }
    // Move whole objects in world space so the parts of a wing stay joined.
    private void respond(int target,int tex){
        // The director owns the route. Apply the same damped displacement
        // to every hull and pod mesh, including the untextured components.
        if(target==8 || target==9){
            part[9]-=.85f*lead;
            part[10]+=lead*(current==25 || current==118?.74f:.23f);
            if(target==9){
                part[12]+=.54f*thrust;part[13]+=.26f*thrust;part[14]+=.05f*thrust;
            }
            return;
        }
        if(target==1)part[9]-=lead*1.15f;
        if(hit==null || age>=1.4f || target==0)return;
        switch(target){
            case 1 -> part[11]+=pulse*.65f;
            case 2 -> part[10]+=pulse*.57f;
            case 3,4,5 -> {
                if(target==3+hit.step()%3){
                    part[12]+=pulse*.72f;part[13]+=pulse*.4f;part[10]+=pulse*.07f;
                }
            }
            case 6 -> {
                if(tex==22){anchorX=part[9];anchorY=part[10];}
                float scale=1+.29f*pulse;
                for(int j=0;j<9;j++)part[j]*=scale;
                part[9]=anchorX+(part[9]-anchorX)*scale;
                part[10]=anchorY+(part[10]-anchorY)*scale;
            }
            case 7 -> {
                float motion=pulse;
                if(current>=74 && current<=76){
                    float echo=age/.32f;
                    motion=(float)Math.sin(Math.PI*(echo-Math.floor(echo)))*Math.max(0,1-age);
                }
                part[10]+=.21f*motion;
                part[9]+=(hit.step()%2==0?1:-1)*.075f*motion;
            }
        }
    }
    private volatile boolean ready;
    @JavascriptInterface public boolean loaded(){return ready;}
    private boolean steering,looking;
    private float renderedTime;
    void create()throws IOException{
        ready=false;
        current=-1;
        program=glCreateProgram();
        glAttachShader(program,shader(GL_VERTEX_SHADER,VS));glAttachShader(program,shader(GL_FRAGMENT_SHADER,FS));glLinkProgram(program);
        int[] ids=new int[1];glGetProgramiv(program,GL_LINK_STATUS,ids,0);
        if(ids[0]==0)throw new IOException(glGetProgramInfoLog(program));
        solid=glCreateProgram();
        glAttachShader(solid,shader(GL_VERTEX_SHADER,VS));
        glAttachShader(solid,shader(GL_FRAGMENT_SHADER,SOLID_FS));
        glLinkProgram(solid);
        glGetProgramiv(solid,GL_LINK_STATUS,ids,0);
        if(ids[0]==0)throw new IOException(glGetProgramInfoLog(solid));
        solidModel=glGetUniformLocation(solid,"model");
        solidView=glGetUniformLocation(solid,"vp");
        solidTint=glGetUniformLocation(solid,"tint");
        model=glGetUniformLocation(program,"model");view=glGetUniformLocation(program,"vp");
        tint=glGetUniformLocation(program,"tint");sampler=glGetUniformLocation(program,"image");
        rippleUniform=glGetUniformLocation(program,"ripple");
        textureMode=glGetUniformLocation(program,"mode");
        ByteBuffer raw=load("mesh.bin");
        int n=(int)raw.getFloat(),nt=(int)raw.getFloat();
        int vertices=(int)raw.getFloat(),indices=(int)raw.getFloat(),puppets=(int)raw.getFloat();
        if(n<1 || vertices<1 || indices<1 || raw.remaining()!=4L*(n+11L*vertices+indices))
            throw new IOException("Invalid indexed stage. Run native-stage.cjs again.");
        first=new int[n];count=new int[n];textures=new int[nt+2];
        int start=0;
        for(int i=0;i<n;i++){
            count[i]=(int)raw.getFloat();first[i]=4*start;start+=count[i];
        }
        if(start!=indices)throw new IOException("Inconsistent stage index counts");
        glGenVertexArrays(1,ids,0);vao=ids[0];glBindVertexArray(vao);
        glGenBuffers(1,ids,0);glBindBuffer(GL_ARRAY_BUFFER,ids[0]);
        glBufferData(GL_ARRAY_BUFFER,vertices*44,raw,GL_STATIC_DRAW);
        raw.position(raw.position()+vertices*44);
        glGenBuffers(1,ids,0);glBindBuffer(GL_ELEMENT_ARRAY_BUFFER,ids[0]);
        glBufferData(GL_ELEMENT_ARRAY_BUFFER,indices*4,raw,GL_STATIC_DRAW);
        for(int i=0;i<4;i++){
            glEnableVertexAttribArray(i);
            glVertexAttribPointer(i,i==2?2:3,GL_FLOAT,false,44,i==3?32:i*12);
        }
        glGenTextures(nt+1,textures,1);
        for(int i=1;i<=nt+1;i++){
            String file=i>nt?"lula/limestone.png":"lula/stage/t"+(i-1)+".png";
            try(InputStream stream=assets.open(file)){
                Bitmap b=BitmapFactory.decodeStream(stream);
                glBindTexture(GL_TEXTURE_2D,textures[i]);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
                int wrap=i>puppets && i<=nt?GL_REPEAT:GL_CLAMP_TO_EDGE;
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,wrap);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,wrap);
                GLUtils.texImage2D(GL_TEXTURE_2D,0,b,0);b.recycle();
            }
        }
        ready=true;
        Log.i("AstrariumLula","Loaded "+n+" meshes, "+nt+" textures");
    }
    private static void mix(float[] src,int a,int b,float f,float[] out){
        for(int j=0;j<out.length;j++)out[j]=src[a+j]+(src[b+j]-src[a+j])*f;
    }
    private void camera(float aspect,int a,int b,float f){
        boolean hover=System.nanoTime()<hoverUntil;
        glanceX+=.155f*((hover?targetX:this.yaw)-glanceX);
        glanceY+=.155f*((hover?targetY:this.pitch)-glanceY);
        float yaw=glanceX,pitch=glanceY;
        mix(scene,a,b,f,pose);
        float dot=0;
        for(int i=3;i<7;i++)dot+=scene[a+i]*scene[b+i];
        if(dot<0)for(int i=3;i<7;i++)pose[i]=(1-f)*scene[a+i]-f*scene[b+i];
        float x=pose[3],y=pose[4],z=pose[5],w=pose[6],s=2/(x*x+y*y+z*z+w*w);
        Matrix.setIdentityM(camera,0);
        camera[0]=1-s*(y*y+z*z);camera[1]=s*(x*y+w*z);camera[2]=s*(x*z-w*y);
        camera[4]=s*(x*y-w*z);camera[5]=1-s*(x*x+z*z);camera[6]=s*(y*z+w*x);
        camera[8]=s*(x*z+w*y);camera[9]=s*(y*z-w*x);camera[10]=1-s*(x*x+y*y);
        camera[12]=pose[0];camera[13]=pose[1];camera[14]=pose[2];
        // Fly around the tracked route, retaining a clear view of the speaker.
        Matrix.translateM(camera,0,turn*.95f,climb*.65f,.16f*Math.abs(turn));
        Matrix.rotateM(camera,0,10*turn-9*yaw,0,1,0);
        Matrix.rotateM(camera,0,6*pitch-7*climb,1,0,0);
        Matrix.rotateM(camera,0,-4*turn,0,0,1);
        boolean bank=Math.abs(turn)+Math.abs(climb)>.12f;
        boolean glance=Math.abs(yaw)+Math.abs(pitch)>.12f;
        if(bank!=steering || glance!=looking){
            steering=bank;looking=glance;
            Log.i("AstrariumLula","Camera cue="+current+" steering="+bank+" looking="+glance);
        }
        Matrix.invertM(inv,0,camera,0);
        Matrix.perspectiveM(proj,0,pose[7]+5*(Math.abs(yaw)+Math.abs(pitch)),aspect,.025f,550);
        Matrix.multiplyMM(vp,0,proj,0,inv,0);
    }
    void draw(long now,int width,int height)throws IOException{
        if(!ready){glClearColor(0,0,0,1);glClear(GL_COLOR_BUFFER_BIT);return;}
        int id=cue;
        if(id<0)return;
        if(current!=id){
            Track next=queued;
            scene=(next!=null && next.id()==id ? next : readTrack(id)).values();
            queued=null;
            current=id;
            prepareNext(id+1);
        }
        int frames=(int)scene[0],objects=(int)scene[1];
        float time=seconds+(running?Math.max(0,Math.min(.13f,(now-stamp)*1e-9f)):0);
        animateBeat(now);
        renderedTime=time;
        float frame=Math.min(frames-1,time*4);
        int a=(int)frame,b=Math.min(frames-1,a+1);
        float f=frame-a;
        camera((float)width/height,6+8*a,6+8*b,f);
        glViewport(0,0,width,height);glClearColor((float)Math.sqrt(scene[2]),(float)Math.sqrt(scene[3]),(float)Math.sqrt(scene[4]),1);
        glClear(GL_COLOR_BUFFER_BIT|GL_DEPTH_BUFFER_BIT);
        glUseProgram(program);glBindVertexArray(vao);glDisable(GL_CULL_FACE);
        glUniformMatrix4fv(view,1,false,vp,0);glUniform1i(sampler,0);glActiveTexture(GL_TEXTURE0);
        glDisable(GL_BLEND);
        if(scene[5]!=0){
            int ptr=6+frames*8;
            for(int i=0;i<objects;i++){
                if(scene[ptr+1]==1){plane=(int)scene[ptr];break;}
                ptr+=4+(int)scene[ptr+2]*16;
            }
            glDisable(GL_DEPTH_TEST);glUniform1i(textureMode,2);
            glUniform2f(rippleUniform,age,hit==null?0:hit.level()*Math.max(0,1-age/1.4f));
            glBindTexture(GL_TEXTURE_2D,textures[textures.length-1]);
            glDrawElements(GL_TRIANGLES,count[plane],GL_UNSIGNED_INT,first[plane]);
        }
        glEnable(GL_DEPTH_TEST);glDepthFunc(GL_LEQUAL);
        glUseProgram(solid);
        glUniformMatrix4fv(solidView,1,false,vp,0);
        drawParts(frames,objects,a,b,f,false,false,solidModel,solidTint);
        glUseProgram(program);
        glUniform1i(textureMode,1);
        drawParts(frames,objects,a,b,f,true,false,model,tint);
        // The stage beam and contact shadows must blend over the completed set.
        glUseProgram(solid);
        glEnable(GL_BLEND);
        glBlendFunc(GL_SRC_ALPHA,GL_ONE_MINUS_SRC_ALPHA);
        glDepthMask(false);
        drawParts(frames,objects,a,b,f,false,true,solidModel,solidTint);
        glDepthMask(true);
        glDisable(GL_BLEND);
    }
    private void drawParts(int frames,int objects,int a,int b,float f,boolean mapped,boolean translucent,int model,int tint){
        int offset=6+frames*8,last=-1;
        for(int h=0;h<objects;h++){
            int shape=(int)scene[offset++],tex=(int)scene[offset++],keys=(int)scene[offset++];
            int target=(int)scene[offset++];
            int left=offset+(keys==1?0:a*16),right=offset+(keys==1?0:b*16);
            offset+=keys*16;
            if((tex!=0)!=mapped)continue;
            if(scene[left+15]==0||scene[right+15]==0){
                left=right=f<.5f?left:right;
                if(scene[left+15]==0)continue;
            }
            if(!mapped && (scene[left+15]<.999f || scene[right+15]<.999f)!=translucent)continue;
            mix(scene,left,right,f,part);
            respond(target,tex);
            if(tex!=last){
                if(tex>0)glBindTexture(GL_TEXTURE_2D,textures[tex]);
                last=tex;
            }
            for(int j=0;j<4;j++)System.arraycopy(part,3*j,m,4*j,3);
            m[15]=1;
            glUniformMatrix4fv(model,1,false,m,0);glUniform4fv(tint,1,part,12);
            glDrawElements(GL_TRIANGLES,count[shape],GL_UNSIGNED_INT,first[shape]);
        }
    }
}
