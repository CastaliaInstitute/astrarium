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
    record Link(float latitude,float longitude,float blend) {}
    record Pose(String id,float x,float y,float z,float heading,float speed,float bank,
                float yaw,float pitch,float zoom,int lens,long stamp,Link link,boolean guided,float turnRate) {}
    private static final int N=257;
    private final int program,vao,buffer,vpLoc,modelLoc,spanLoc;
    private final float[] projection=new float[16],view=new float[16],vp=new float[16],model=new float[16];
    private float[] terrain;
    private final SurveyGrid grid=new SurveyGrid();
    private int indexBuffer;
    private float gridRatio=-1;
    private boolean gridClose;
    private final int sky,skySpan,building,buildingVP,buildingModel,buildingFlight,surfaceChart;
    private int surfaceProgram,surfaceVP,surfaceSpan,surfaceEye,surfaceDetail;
    private float span;
    private String region;
    private boolean island,heritage;
    private int texture,globe,regional,closeMap;
    private final int globeProgram,globeFlight,terrainProgram,terrainFlight,terrainVP,terrainEye,terrainSpan,detailLoc;
    private float detailRatio;
    int detailLevel;
    float structureHeight,entryAltitude;
    private SiteStructure.Mesh structure;
    void setStructure(SiteStructure model){
        if(structure!=null)structure.release();
        structure=new SiteStructure.Mesh(model);
    }
    private float mapX,mapY,mapScale;
    private final int chartLoc,basisLoc,extentLoc;
    private final float[] basis=new float[9];
    boolean photo;
    private static final String VERTEX="""
        #version 300 es
        layout(location=0) in vec3 position;
        layout(location=1) in vec2 texcoord;
        layout(location=2) in vec3 color;
        uniform mat4 vp, model;
        #ifndef FIXED_KIND
        uniform highp int kind;
        #else
        const highp int kind=FIXED_KIND;
        #endif
        uniform vec3 eye;
        uniform float detailRatio;
        uniform vec4 flight;
        uniform mat3 basis;
        uniform vec2 extent;
        uniform vec3 chart;
        out vec2 mapUV;
        uniform float span;
        out vec2 uv;
        out vec3 rgb,local;
        out float haze;

        void main(){
          if(kind==3){
            // Intersect the chase camera rays with a sphere in the local
            // east/up/south frame. Use a mesh so trig is per vertex.
            // 97 pairs per row with a degenerate vertex at either end.
            int row=gl_VertexID/196, v=clamp(gl_VertexID%196-1,0,193);
            vec2 screen=vec2(v/2,row+v%2)/vec2(96.,54.)*2.-1.;
            vec3 dir=normalize(basis*vec3(screen*extent,-1.));
            float height=flight.z/6371000.;
            float b=(1.+height)*dir.y, c=height*(2.+height);
            float root=b*b-c;
            float d=c/max(.0000001,-b+sqrt(max(0.,root)));
            vec3 hit=vec3(0.,height+1.,0.)+dir*min(d,1.8);
            float north=-hit.z,cs=cos(flight.x),sn=sin(flight.x);
            float lat=asin(clamp(hit.y*sn+north*cs,-.999999,.999999));
            float lon=flight.y+atan(hit.x,hit.y*cs-north*sn);
            uv=vec2(.5+lon/6.283185307,.5-lat/3.141592654);
            vec2 merc=vec2(uv.x,.5-log(tan(.785398163+lat*.5))/6.283185307);
            vec2 delta=merc-chart.xy;
            delta.x-=floor(delta.x+.5);
            mapUV=delta*chart.z+.5;
            haze=dir.y+sqrt(c)/(1.+height);
            // Atmospheric color and transmittance vary slowly across the grid.
            float thin=smoothstep(18000.,250000.,flight.z);
            vec3 air=mix(vec3(.64,.81,.94),vec3(.035,.16,.33),thin);
            vec3 above=mix(air,mix(vec3(.18,.46,.74),vec3(.002,.006,.022),thin),smoothstep(0.,.18,haze));
            float fog=.43*smoothstep(-.27,0.,haze),skyMix=smoothstep(-.022,.008,haze);
            rgb=mix(air*fog,above,skyMix);
            haze=(1.-fog)*(1.-skyMix);
            gl_Position=vec4(screen,1.,1.);
          }else if(kind==0){
            vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
            uv=p; gl_Position=vec4(p*2.-1.,1.,1.);
          }else if(kind==4){
            uv=texcoord;rgb=color;
            gl_Position=vp*model*vec4(position,1.);
          }else if(kind==1){
            uv=position.xz/span+.5;
            mapUV=position.xz*(detailRatio/span)+.5;

            vec3 point=position-eye;
            point.y-=dot(point.xz,point.xz)/12742000.;
            gl_Position=vp*vec4(point,1.);
            haze=smoothstep(.18,.51,length(point.xz)/span);
          }else{
            local=(model*vec4(position,1.)).xyz;
            rgb=color;
                // Keep the cabin glazing separate from the hull paint.
                vec2 cabin=vec2(position.x+.04,position.z);
                uv=vec2(position.y,-cabin.x/max(.001,length(cabin)));
                if(length(cabin)>1.8)uv.x=-1.;

            gl_Position=vp*vec4(local,1.);
          }
        }
        """;
    private static final String FRAGMENT="""
        #version 300 es
        precision highp float;
        #ifndef FIXED_KIND
        uniform highp int kind;
        #else
        const highp int kind=FIXED_KIND;
        #endif
        uniform sampler2D relief,earthMap,routeMap,siteMap,building;
        uniform float detailRatio;
        uniform highp vec4 flight;
        uniform highp vec3 chart;
        in vec2 mapUV;
        uniform float span;
        in vec2 uv;
        in vec3 rgb,local;
        in float haze;
        out vec4 result;
        void main(){
          vec3 horizon=vec3(.72,.83,.91);
          vec3 sky=span>100000.?vec3(.02,.10,.25):vec3(.16,.47,.79);
          vec3 c;
          if(kind==3){
            float edge=max(abs(mapUV.x-.5),abs(mapUV.y-.5));
            mediump vec3 land;
            if(chart.z>0. && edge<.39)land=texture(routeMap,mapUV).rgb;
            else{
              land=texture(earthMap,uv).rgb;
              if(chart.z>0. && edge<.5)
                land=mix(land,texture(routeMap,mapUV).rgb,1.-smoothstep(.39,.5,edge));
            }
            c=land*haze+rgb;
          }else if(kind==0){
            c=mix(horizon,sky,smoothstep(.68,1.16,uv.y));
          }else if(kind==4){
            vec4 texel=texture(building,uv);
            result=vec4(texel.rgb*rgb,1.-flight.w);return;
          }else if(kind==1){
            vec2 nearUV=mapUV;
            float border=max(abs(nearUV.x-.5),abs(nearUV.y-.5));
            mediump vec3 ground;
            if(detailRatio>0. && border<.42)ground=texture(siteMap,nearUV).rgb;
            else{
              ground=texture(relief,uv).rgb;
              if(detailRatio>0. && border<.5)
                ground=mix(ground,texture(siteMap,nearUV).rgb,1.-smoothstep(.42,.5,border));
            }
            c=mix(ground,horizon,haze*(1.-flight.w));
            if(flight.w>0.){
              float edge=max(abs(uv.x-.5),abs(uv.y-.5));
              result=vec4(c,(1.-flight.w)*(1.-smoothstep(.38,.5,edge)));return;
            }
          }else{
            vec3 n=normalize(cross(dFdx(local),dFdy(local)));
            vec3 l=normalize(vec3(-.45,.78,.35)),v=normalize(-local);
            c=mix(vec3(.82,.055,.036),rgb,.37)*(.61+.55*max(0.,dot(n,l)));
            if(uv.x>.45 && uv.x<1.28 && uv.y<.73 && (uv.y<-.35 || uv.y>-.235))
                c=mix(vec3(.018,.105,.16),vec3(.095,.63,.71),smoothstep(-.2,1.,n.y));
            c+=vec3(.72,.78,.86)*pow(max(0.,dot(n,normalize(l+v))),36.);
            c=mix(c,sky,.37*pow(1.-max(dot(n,v),0.),3.));
          }
          result=vec4(c,1.);
        }
        """;
    private static final int SINGLE_CHART=5;
    private static final String SURFACE_FRAGMENT="""
        #version 300 es
        precision mediump float;
        uniform sampler2D singleChart;
        in highp vec2 mapUV;
        in highp float haze;
        out vec4 result;
        void main(){
            vec3 ground=texture(singleChart,mapUV).rgb;
            result=vec4(mix(ground,vec3(.72,.83,.91),haze),1.);
        }
        """;
    private static int shader(int type,String code){
        int s=glCreateShader(type);
        glShaderSource(s,code);glCompileShader(s);
        int[] ok=new int[1];glGetShaderiv(s,GL_COMPILE_STATUS,ok,0);
        if(ok[0]==0)throw new IllegalStateException(glGetShaderInfoLog(s));
        return s;
    }
    // During descent both full-screen passes run together. Specialize the
    // shared shader so the driver can discard unused varyings and branches.
    private static int link(int kind){
        String header="#version 300 es";
        String prefix=kind<0?header:header+"\n#define FIXED_KIND "+(kind==SINGLE_CHART?1:kind);
        int program=glCreateProgram();
        for(int s:new int[]{shader(GL_VERTEX_SHADER,VERTEX.replace(header,prefix)),
                shader(GL_FRAGMENT_SHADER,kind==SINGLE_CHART?SURFACE_FRAGMENT:FRAGMENT.replace(header,prefix))}){
            glAttachShader(program,s);glDeleteShader(s);
        }
        glLinkProgram(program);
        int[] ids=new int[2];glGetProgramiv(program,GL_LINK_STATUS,ids,0);
        if(ids[0]==0)throw new IllegalStateException(glGetProgramInfoLog(program));
        glUseProgram(program);
        glUniform1i(glGetUniformLocation(program,"relief"),15);
        glUniform1i(glGetUniformLocation(program,"earthMap"),14);
        glUniform1i(glGetUniformLocation(program,"routeMap"),13);
        glUniform1i(glGetUniformLocation(program,"siteMap"),12);
        glUniform1i(glGetUniformLocation(program,"building"),11);
        return program;
    }
    Flyover(){
        int[] ids=new int[2];
        globeProgram=link(3);
        globeFlight=glGetUniformLocation(globeProgram,"flight");
        chartLoc=glGetUniformLocation(globeProgram,"chart");
        basisLoc=glGetUniformLocation(globeProgram,"basis");
        extentLoc=glGetUniformLocation(globeProgram,"extent");
        sky=link(0);
        skySpan=glGetUniformLocation(sky,"span");
        building=link(4);
        buildingVP=glGetUniformLocation(building,"vp");
        buildingModel=glGetUniformLocation(building,"model");
        buildingFlight=glGetUniformLocation(building,"flight");
        surfaceProgram=link(SINGLE_CHART);
        surfaceChart=glGetUniformLocation(surfaceProgram,"singleChart");
        surfaceVP=glGetUniformLocation(surfaceProgram,"vp");
        surfaceSpan=glGetUniformLocation(surfaceProgram,"span");
        surfaceEye=glGetUniformLocation(surfaceProgram,"eye");
        surfaceDetail=glGetUniformLocation(surfaceProgram,"detailRatio");
        terrainProgram=link(1);
        terrainFlight=glGetUniformLocation(terrainProgram,"flight");
        terrainVP=glGetUniformLocation(terrainProgram,"vp");
        terrainEye=glGetUniformLocation(terrainProgram,"eye");
        terrainSpan=glGetUniformLocation(terrainProgram,"span");
        detailLoc=glGetUniformLocation(terrainProgram,"detailRatio");
        program=link(2);
        vpLoc=glGetUniformLocation(program,"vp");modelLoc=glGetUniformLocation(program,"model");
        spanLoc=glGetUniformLocation(program,"span");
        glGenVertexArrays(1,ids,0);vao=ids[0];glBindVertexArray(vao);
        glGenBuffers(2,ids,0);buffer=ids[0];glBindBuffer(GL_ARRAY_BUFFER,buffer);
        glVertexAttribPointer(0,3,GL_FLOAT,false,12,0);glEnableVertexAttribArray(0);
        indexBuffer=ids[1];
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER,indexBuffer);
        glBindVertexArray(0);glGenTextures(1,ids,0);texture=ids[0];
    }
    private int chartTexture(int unit,Bitmap bitmap,boolean wrap){
        int[] t=new int[1];glGenTextures(1,t,0);
        glActiveTexture(unit);glBindTexture(GL_TEXTURE_2D,t[0]);
        GLUtils.texImage2D(GL_TEXTURE_2D,0,bitmap,0);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,wrap?GL_REPEAT:GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_NEAREST);
        glGenerateMipmap(GL_TEXTURE_2D);glActiveTexture(GL_TEXTURE0);return t[0];
    }
    void setDetail(HeritageTour.Detail patch){
        if(closeMap==0)closeMap=chartTexture(GL_TEXTURE12,patch.bitmap(),false);
        else{
            glActiveTexture(GL_TEXTURE12);glBindTexture(GL_TEXTURE_2D,closeMap);
            GLUtils.texSubImage2D(GL_TEXTURE_2D,0,0,0,patch.bitmap());
            glGenerateMipmap(GL_TEXTURE_2D);glActiveTexture(GL_TEXTURE0);
        }
        detailRatio=span/patch.width();detailLevel=patch.level();
    }
    void setMap(HeritageTour.MapPhoto photo){
        if(regional==0)regional=chartTexture(GL_TEXTURE13,photo.bitmap(),false);
        else{
            glActiveTexture(GL_TEXTURE13);glBindTexture(GL_TEXTURE_2D,regional);
            GLUtils.texSubImage2D(GL_TEXTURE_2D,0,0,0,photo.bitmap());
            glGenerateMipmap(GL_TEXTURE_2D);glActiveTexture(GL_TEXTURE0);
        }
        mapX=photo.centerX();mapY=photo.centerY();mapScale=photo.scale();
    }
    // One pending terrain can be built on the approach worker. The GL
    // thread takes ownership once and returns the scratch arrays on upload.
    static final class Terrain {
        final FloatBuffer mesh=ByteBuffer.allocateDirect(N*N*12).order(ByteOrder.nativeOrder()).asFloatBuffer();
        final float[] row=new float[N*3], heights=new float[N*N];
        final byte[] elevations=new byte[N*N*2];
        String id;
        int span;
        Bitmap fallback;
        void clear(){
            if(fallback!=null){fallback.recycle();fallback=null;}
        }
        void prepare(AssetManager assets,String key)throws IOException{
            clear();
            String path=key.startsWith("unesco-")?"scene/unesco/"+key.substring(7):"scene/flyovers/"+key;
            try(DataInputStream input=new DataInputStream(assets.open(path+".dem"))){
                span=input.readInt();
                input.readFully(elevations);
            }
            float divisor=key.equals("isla-nublar")?32f:2f;
            mesh.clear();
            for(int j=0,k=0;j<N;j++){
                float z=span*(j/256f-.5f);
                for(int i=0;i<N;i++,k++){
                    float h=((elevations[2*k]<<8)|(elevations[2*k+1]&255))/divisor;
                    heights[k]=h;
                    row[3*i]=span*(i/256f-.5f);
                    row[3*i+1]=h;
                    row[3*i+2]=z;
                }
                mesh.put(row);
            }
            mesh.flip();
            try(InputStream in=assets.open(path+".jpg")){
                fallback=BitmapFactory.decodeStream(in);
                if(fallback==null)throw new IOException(path);
            }
            id=key;
        }
    }
    // Keep the ship shader and VAO. The next terrestrial flight reloads
    // its terrain even when returning to the very same site.
    void releaseEarth(){
        glDeleteTextures(3,new int[]{globe,regional,closeMap},0);
        globe=regional=closeMap=0;
        if(structure!=null){structure.release();structure=null;}
        if(active==null)return;
        active.clear();
        active=null;terrain=null;region=null;
        glBindBuffer(GL_ARRAY_BUFFER,buffer);
        glBufferData(GL_ARRAY_BUFFER,0,null,GL_STATIC_DRAW);
        glBindBuffer(GL_ARRAY_BUFFER,0);
        int[] ids={texture};
        glDeleteTextures(1,ids,0);
        glGenTextures(1,ids,0);
        texture=ids[0];
    }
    void prepareGlobe(AssetManager assets)throws IOException{
        if(globe==0)try(InputStream in=assets.open("pwa/sky/planets/earth-blue-marble.jpg")){
            long begin=System.nanoTime();
            Bitmap map=BitmapFactory.decodeStream(in);
            globe=chartTexture(GL_TEXTURE14,map,true);map.recycle();
            android.util.Log.i("RealityGL","Globe ready in "+((System.nanoTime()-begin)/1_000_000)+" ms");
        }
    }
    private Terrain active;
    void load(AssetManager assets,String id,HeritageTour tour)throws IOException{
        if(id.equals(region)){
            if(heritage)prepareGlobe(assets);
            return;
        }
        heritage=id.startsWith("unesco-");
        if(heritage)prepareGlobe(assets);
        if(structure!=null){structure.release();structure=null;}
        photo=false;detailRatio=0;detailLevel=0;
        island=id.equals("isla-nublar");
        Terrain next=tour.takeTerrain(id);
        boolean prepared=next!=null;
        if(!prepared){
            next=new Terrain();
            next.prepare(assets,id);
        }
        if(active!=null)tour.releaseTerrain(active);
        active=next;terrain=active.heights;span=active.span;
        glBindBuffer(GL_ARRAY_BUFFER,buffer);glBufferData(GL_ARRAY_BUFFER,N*N*12,active.mesh,GL_STATIC_DRAW);
        glActiveTexture(GL_TEXTURE15);glBindTexture(GL_TEXTURE_2D,texture);
        HeritageTour.Photo wide=tour.takePhoto(id);
        Bitmap image=wide==null?active.fallback:wide.bitmap();
        GLUtils.texImage2D(GL_TEXTURE_2D,0,image,0);
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_NEAREST);
        if(wide!=null){tour.release(image);photo=true;}
        active.clear();
        android.util.Log.i("RealityGL","Terrain "+id+" prepared="+prepared+" imagery="+photo);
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
    void drawPlanetShip(int width,int height,int hull,int elements,int type){
        Matrix.perspectiveM(projection,0,58,(float)width/height,.3f,200);
        Matrix.setLookAtM(view,0,0,0,0,0,-.17f,-1,0,1,0);
        Matrix.multiplyMM(vp,0,projection,0,view,0);
        Matrix.setIdentityM(model,0);
        Matrix.translateM(model,0,0,-13,-40);
        Matrix.rotateM(model,0,90,0,1,0);
        glClear(GL_DEPTH_BUFFER_BIT);
        glUseProgram(program);
        glUniformMatrix4fv(vpLoc,1,false,vp,0);
        glUniformMatrix4fv(modelLoc,1,false,model,0);

        glBindVertexArray(hull);
        glDrawElements(GL_TRIANGLES,elements,type,0);
        glBindVertexArray(0);
    }
    private float altitude;
    float clearance,drawX,drawZ,orbitRadius;
    // Camera relative to the current vehicle in local east, north, up.
    // Only serialize when the Navigation dial samples the frame.
    private final float[] chartView=new float[7];
    String chartView(){
        synchronized(chartView){
            return java.util.Arrays.toString(chartView);
        }
    }
    private long lastOrbitFrame;
    private float lastOrbitHeading;
    float draw(Pose p,int w,int h,int shipVao,int shipCount,int shipIndexType,long now,boolean reset){
        // Match the signed steering rate between WebView updates. Integrate
        // the arc from the supplied pose, never from the previous prediction.
        boolean orbit=p.guided && orbitRadius>0 && p.speed>0;
        float delta=Math.max(0,Math.min(orbit?2f:.25f,(now-p.stamp)*1e-9f));
        float turn=orbit?p.turnRate*delta:0;
        float heading=p.heading+turn;
        // When a delayed update corrects the predicted arc, keep the hull
        // and chase camera within the controller's 0.30 rad/s turning limit.
        // Never carry the correction into manual flight, holds or other sites.
        if(orbit && !reset && lastOrbitFrame!=0){
            float limit=.30f*Math.max(0,now-lastOrbitFrame)*1e-9f;
            float error=heading-lastOrbitHeading;
            float shortest=(float)Math.atan2(Math.sin(error),Math.cos(error));
            heading=lastOrbitHeading+Math.max(-limit,Math.min(limit,shortest));
        }
        lastOrbitFrame=orbit?now:0;
        lastOrbitHeading=heading;
        float dx=(float)Math.sin(heading),dz=-(float)Math.cos(heading);
        float distanceTravelled=delta*p.speed;
        if(turn!=0)distanceTravelled*=2*(float)Math.sin(turn*.5f)/turn;
        float x=p.x+(float)Math.sin(p.heading+.5f*turn)*distanceTravelled;
        float z=p.z-(float)Math.cos(p.heading+.5f*turn)*distanceTravelled;
        drawX=x;drawZ=z;
        float floor=height(x,z),ahead=height(x+dx*p.speed*2,z+dz*p.speed*2);
        float target=Math.max(p.y,Math.max(floor,ahead)+(island?8:heritage?24:110));
        if(heritage && p.link==null){
            // Keep the target in sight over a ridge, even from downhill.
            if(p.speed>0){
                float offset=p.y-entryAltitude;
                target=Math.max(floor+.88f*orbitRadius+offset,Math.max(floor,ahead)+25);
                float center=height(0,0);
                target=Math.max(target,center+.36f*orbitRadius);
                if(structureHeight>0)target=Math.max(target,center+.51f*structureHeight+Math.max(.42f*orbitRadius,.85f*orbitRadius+offset));
                for(int i=1;i<=4;i++){
                    float t=i*.2f;
                    float ridge=height(x*t,z*t);
                    target=Math.max(target,center+(ridge-center+3)/t);
                }
            }
            else if(!reset)target=altitude;
        }
        altitude=reset?target:Math.max(floor+5,altitude+(target-altitude)*.09f);
        float blend=p.link==null?0:p.link.blend;
        if(p.link!=null)altitude=p.y;
        clearance=altitude-floor;
        float yaw=heading+p.yaw+(heritage?1.31f-(structureHeight>0?.24f:.10f)*(1-blend):island&&p.lens==0?.57f:0),s=(float)Math.sin(yaw),c=(float)Math.cos(yaw);
        boolean cockpit=p.lens==1;
        float distance=cockpit?0:(p.lens==2?(island?310:160):13)*p.zoom;
        float tilt=Math.max(-1.1f,Math.min(1.42f,(heritage?.85f:cockpit?.12f:island?.58f:.36f)+p.pitch));
        if(heritage && !cockpit && blend<1){
            float angle=(float)Math.atan2(altitude-height(0,0)-.51f*structureHeight,Math.max(1,Math.hypot(x,z)));
            tilt+=(1-blend)*(Math.max(.42f,Math.min(1.28f,angle+.09f))-.85f);
        }
        if(structureHeight>0 && !cockpit)tilt-=.075f*(1-blend);
        tilt+=blend*.16f;
        float horizontal=distance*(float)Math.cos(tilt);
        float ex=x-s*horizontal,ez=z+c*horizontal;
        float ey=Math.max(p.link==null?height(ex,ez)+2:altitude,altitude+1+distance*(float)Math.sin(tilt));
        float fov=60+(structureHeight>0?8*(1-blend):0);
        synchronized(chartView){
            chartView[0]=ex-x;chartView[1]=z-ez;chartView[2]=ey-floor;
            chartView[3]=yaw;chartView[4]=(float)Math.atan(Math.tan(tilt)-(cockpit?0:.095));
            chartView[5]=fov;chartView[6]=(float)w/h;
        }
        Matrix.perspectiveM(projection,0,fov,(float)w/h,1,span*1.2f);
        Matrix.setLookAtM(view,0,0,0,0,s,-(float)Math.tan(tilt)+(cockpit?0:.095f),-c,0,1,0);
        Matrix.multiplyMM(vp,0,projection,0,view,0);
        glUseProgram(program);glUniformMatrix4fv(vpLoc,1,false,vp,0);
        glUniform1f(spanLoc,span);
        glDisable(GL_CULL_FACE);glDisable(GL_BLEND);glEnable(GL_DEPTH_TEST);glDepthFunc(GL_LEQUAL);
        glDepthMask(true);glClear(GL_COLOR_BUFFER_BIT|GL_DEPTH_BUFFER_BIT);
        if(p.link!=null){
            glUseProgram(globeProgram);
            glUniform4f(globeFlight,p.link.latitude,p.link.longitude,Math.max(1,ey),blend);
            for(int i=0;i<3;i++)for(int j=0;j<3;j++)basis[i*3+j]=view[j*4+i];
            glUniformMatrix3fv(basisLoc,1,false,basis,0);
            glUniform2f(extentLoc,1/projection[0],1/projection[5]);
            glUniform3f(chartLoc,mapX,mapY,mapScale);
            glDepthMask(false);
            glBindVertexArray(0);glDrawArrays(GL_TRIANGLE_STRIP,0,196*54);
            glDepthMask(true);glEnable(GL_BLEND);glBlendFunc(GL_SRC_ALPHA,GL_ONE_MINUS_SRC_ALPHA);
        }
        if(blend<1){
            glBindVertexArray(vao);
            boolean close=heritage && orbitRadius*3<span;
            if(gridRatio!=detailRatio || gridClose!=close){
                grid.build(detailRatio,close);
                glBufferData(GL_ELEMENT_ARRAY_BUFFER,grid.indices.remaining()*4,grid.indices,GL_STATIC_DRAW);
                gridRatio=detailRatio;
                gridClose=close;
            }
            glEnable(GL_CULL_FACE);
            glCullFace(GL_BACK);
            if(blend==0){
                glUseProgram(surfaceProgram);
                glUniformMatrix4fv(surfaceVP,1,false,vp,0);
                glUniform1f(surfaceSpan,span);
                glUniform3f(surfaceEye,ex,ey,ez);
                for(int k=0;k<2;k++)if(grid.count[k]>0){
                    glUniform1i(surfaceChart,k==0?15:12);
                    glUniform1f(surfaceDetail,k==0?1:detailRatio);
                    glDrawElements(GL_TRIANGLE_STRIP,grid.count[k],GL_UNSIGNED_INT,grid.start[k]);
                }
            }
            if(blend!=0 || grid.count[2]>0){
                glUseProgram(terrainProgram);
                glUniformMatrix4fv(terrainVP,1,false,vp,0);
                glUniform1f(terrainSpan,span);glUniform3f(terrainEye,ex,ey,ez);
                glUniform1f(detailLoc,detailRatio);glUniform4f(terrainFlight,0,0,0,blend);
                for(int k=blend==0?2:0;k<3;k++)if(grid.count[k]>0)
                    glDrawElements(GL_TRIANGLE_STRIP,grid.count[k],GL_UNSIGNED_INT,grid.start[k]);
            }
            glDisable(GL_CULL_FACE);
        }
        if(structure!=null && blend<1){
            glUseProgram(building);
            glUniformMatrix4fv(buildingVP,1,false,vp,0);
            glUniform4f(buildingFlight,0,0,0,blend);
            Matrix.setIdentityM(model,0);
            Matrix.translateM(model,0,-ex,height(0,0)-ey-.35f,-ez);
            glUniformMatrix4fv(buildingModel,1,false,model,0);
            glEnable(GL_CULL_FACE);glCullFace(GL_BACK);structure.draw();glDisable(GL_CULL_FACE);
        }
        glBindVertexArray(0);
        if(p.link==null){
            glUseProgram(sky);
            glUniform1f(skySpan,span);
            glDrawArrays(GL_TRIANGLES,0,3);
        }else glDisable(GL_BLEND);
        glUseProgram(program);
        if(!cockpit){
            Matrix.setIdentityM(model,0);Matrix.translateM(model,0,x-ex,altitude-ey,z-ez);
            Matrix.rotateM(model,0,90-heading*57.29578f,0,1,0);
            Matrix.rotateM(model,0,p.bank*57.29578f,1,0,0);
            glUniformMatrix4fv(modelLoc,1,false,model,0);
            glBindVertexArray(shipVao);glDrawElements(GL_TRIANGLES,shipCount,shipIndexType,0);
            glBindVertexArray(0);
        }
        return altitude;
    }
}
