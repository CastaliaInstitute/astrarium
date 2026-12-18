package institute.castalia.astrarium.projector;

import android.graphics.*;
import android.opengl.GLUtils;
import java.util.*;
import org.json.*;
import static android.opengl.GLES30.*;

// Draw premultiplied instrument tiles into the scene's existing framebuffer.
// Layout uses the hit rectangles of the shared controls. The web document
// owns input, destinations, drawer contents and tour state.
final class FlightHud {
    static final int WHITE=0xffeef8ff, CYAN=0xff88e8e6, GOLD=0xffffc381, DIM=0xffa5c2d7;
    static final class State {
        final JSONObject data;
        final long stamp=System.nanoTime();
        State(String json) throws JSONException {data=new JSONObject(json);}
    }
    private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.SUBPIXEL_TEXT_FLAG);
    private final Typeface bold=Typeface.create("sans-serif-medium",Typeface.NORMAL);
    private final Typeface regular=Typeface.create("sans-serif",Typeface.NORMAL);
    private int program,rect;
    private final Tile[] tiles=new Tile[7];
    private State previous;
    private int pending;
    private String previousStats="";
    private static int shader(int type,String src){
        int id=glCreateShader(type);
        glShaderSource(id,src);glCompileShader(id);
        int[] ok={0};glGetShaderiv(id,GL_COMPILE_STATUS,ok,0);
        if(ok[0]==0)throw new IllegalStateException(glGetShaderInfoLog(id));
        return id;
    }
    void setup(){
        previous=null;previousStats="";pending=0;
        program=glCreateProgram();
        glAttachShader(program,shader(GL_VERTEX_SHADER,"""
            #version 300 es
            uniform vec4 rect;
            out vec2 uv;
            void main(){
                uv=vec2(gl_VertexID&1,gl_VertexID>>1);
                vec2 p=rect.xy+uv*rect.zw;
                gl_Position=vec4(p*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
            }
            """));
        glAttachShader(program,shader(GL_FRAGMENT_SHADER,"""
            #version 300 es
            precision mediump float;
            uniform sampler2D sprite;
            in highp vec2 uv;
            out vec4 frag;
            void main(){frag=texture(sprite,uv);}
            """));
        glLinkProgram(program);
        int[] ok={0};glGetProgramiv(program,GL_LINK_STATUS,ok,0);
        if(ok[0]==0)throw new IllegalStateException(glGetProgramInfoLog(program));
        glUseProgram(program);
        rect=glGetUniformLocation(program,"rect");
        glUniform1i(glGetUniformLocation(program,"sprite"),6);
        int[] ids=new int[tiles.length];glGenTextures(ids.length,ids,0);
        for(int i=0;i<ids.length;i++)tiles[i]=new Tile(ids[i]);
    }
    private final class Tile {
        final int id;
        float x,y,w,h;
        Bitmap bitmap;
        Canvas c;
        String key;
        Tile(int tex){id=tex;}
        boolean begin(JSONArray bounds,String signature){
            if(bounds==null||bounds.length()!=4){w=0;return false;}
            x=(float)bounds.optDouble(0);y=(float)bounds.optDouble(1);
            w=(float)bounds.optDouble(2);h=(float)bounds.optDouble(3);
            if(!(w>0&&h>0&&w<=960&&h<=540)){w=0;return false;}
            int width=Math.round(2*w),height=Math.round(2*h);
            if(width<2||height<2){w=0;return false;}
            if(bitmap==null||bitmap.getWidth()!=width||bitmap.getHeight()!=height){
                bitmap=Bitmap.createBitmap(width,height,Bitmap.Config.ARGB_8888);
                c=new Canvas(bitmap);c.scale(2,2);
                glBindTexture(GL_TEXTURE_2D,id);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE);
                glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
                glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA,width,height,0,GL_RGBA,GL_UNSIGNED_BYTE,null);
                key=null;
            }
            if(signature.equals(key))return false;
            key=signature;bitmap.eraseColor(0);return true;
        }
        void upload(){glBindTexture(GL_TEXTURE_2D,id);GLUtils.texSubImage2D(GL_TEXTURE_2D,0,0,0,bitmap);}
        void draw(){
            if(w<=0||bitmap==null)return;
            glBindTexture(GL_TEXTURE_2D,id);
            glUniform4f(rect,x/960,y/540,w/960,h/540);
            glDrawArrays(GL_TRIANGLE_STRIP,0,4);
        }
    }
    private void fill(int color){paint.setStyle(Paint.Style.FILL);paint.setColor(color);}
    private void stroke(int color,float width){paint.setStyle(Paint.Style.STROKE);paint.setColor(color);paint.setStrokeWidth(width);}
    private void text(Canvas c,String value,float x,float y,float size,float limit,int color,boolean center){
        if(limit<=0)return;
        fill(color);paint.setTypeface(color==WHITE||color==GOLD?bold:regular);
        paint.setTextAlign(center?Paint.Align.CENTER:Paint.Align.LEFT);
        paint.setTextSize(size);
        float width=paint.measureText(value);
        if(width>limit)paint.setTextSize(Math.max(.8f*size,size*limit/width));
        if(paint.measureText(value)>limit){
            int n=paint.breakText(value,true,Math.max(0,limit-paint.measureText("…")),null);
            value=value.substring(0,n)+"…";
        }
        c.drawText(value,x,y,paint);
    }
    private void panel(Tile t,int color){
        fill(color);t.c.drawRoundRect(.5f,.5f,t.w-.5f,t.h-.5f,11,11,paint);
        stroke(0x668cbed2,.8f);t.c.drawRoundRect(.5f,.5f,t.w-.5f,t.h-.5f,11,11,paint);
    }
    private void dial(Tile t,int i,String value,String unit,int heading){
        Canvas c=t.c;float r=Math.min(t.w,t.h)*.49f,x=t.w/2,y=t.h/2;
        c.save();c.translate(x,y);c.scale(r/64,r/64);
        fill(0xf1081420);c.drawCircle(0,0,64,paint);
        stroke(0xff789cb5,1);c.drawCircle(0,0,63,paint);
        stroke(0xff294659,1);c.drawCircle(0,0,55,paint);
        for(int j=0;j<60;j++){
            stroke(j%5==0?CYAN:0xff496477,j%5==0?1.3f:.65f);
            c.drawLine(0,-60,0,j%5==0?-55:-58,paint);c.rotate(6);
        }
        stroke(i==2?GOLD:CYAN,2);
        c.drawArc(-51,-51,51,51,140,75+i*30,false,paint);
        text(c,new String[]{"FLIGHT","NAVIGATION","WARP","SCIENCE"}[i],0,-30,8,83,CYAN,true);
        if(i==1){
            c.save();c.rotate(heading);fill(GOLD);
            Path p=new Path();p.moveTo(0,-23);p.lineTo(10,0);p.lineTo(0,-5);p.lineTo(-10,0);p.close();
            c.drawPath(p,paint);c.restore();
        }else if(i==3){
            stroke(0x9970bfc9,1);
            c.save();c.translate(0,-9);
            for(int j=0;j<3;j++){c.drawOval(-19,-6,19,6,paint);c.rotate(60);}
            fill(GOLD);c.drawCircle(0,0,3,paint);c.restore();
        }
        text(c,value,0,i==1||i==3?23:6,i==0?24:13,94,WHITE,true);
        text(c,unit,0,i==1||i==3?35:23,8,86,DIM,true);
        c.restore();
    }
    private void update(JSONObject o,String fps,int mask){
        int heading=o.optInt("heading");
        String speed=o.optString("speed"),height=o.optString("height"),route=o.optString("route");
        String[] values={speed,heading+"°",o.optString("mode"),height};
        String[] units={"km/h",route,"Xibalba controls",o.optString("level")};
        for(int i=0;i<4;i++){
            if((mask&(1<<i))==0)continue;
            Tile t=tiles[i];
            if(t.begin(o.optJSONArray("d"+i),values[i]+"|"+units[i])){
                dial(t,i,values[i],units[i],heading);t.upload();
            }
        }
        Tile top=tiles[4];
        if((mask&16)!=0 && top.begin(o.optJSONArray("hud"),speed+":"+height+":"+heading+":"+route+":"+units[3]+":"+values[2])){
            panel(top,0xde061524);
            top.c.save();top.c.scale(1,top.h/59f);
            String[] labels={"SPEED",units[3],"HEADING",values[2]};
            String[] numbers={speed+" km/h",height,heading+"°",route};
            for(int i=0;i<4;i++){
                float x=top.w*(.10f+i*.18f),limit=top.w*.165f;
                if(i==3){x=top.w*.775f;limit=top.w*.41f;}
                text(top.c,labels[i].toUpperCase(Locale.US),x,13,8,limit,CYAN,true);
                text(top.c,numbers[i],x,29,13,limit,WHITE,true);
            }
            float mid=top.w/2;
            for(int h=heading-44;h<=heading+44;h++)if(h%5==0){
                float x=mid+(h-heading)*top.w/96;
                stroke(DIM,.7f);top.c.drawLine(x,36,x,h%15==0?43:39,paint);
                if(h%15==0)text(top.c,String.valueOf((h+360)%360),x,53,8,24,DIM,true);
            }
            stroke(GOLD,2);top.c.drawLine(mid,32,mid,42,paint);
            top.c.restore();top.upload();
        }
        Tile dock=tiles[5];
        String title=o.optString("title"),desc=o.optString("desc"),mode=o.optString("lens");
        JSONArray controls=o.optJSONArray("buttons");
        if((mask&32)!=0 && dock.begin(o.optJSONArray("dock"),title+desc+mode+o.optString("state")+controls)){
            panel(dock,0xad061524);
            float copy=dock.w;
            if(controls!=null)for(int j=0;j<controls.length();j++){
                JSONArray b=controls.optJSONArray(j);
                if(b==null)continue;
                float left=(float)b.optDouble(0)-dock.x,y=(float)b.optDouble(1)-dock.y;
                float w=(float)b.optDouble(2),h=(float)b.optDouble(3);
                String label=b.optString(4);
                copy=Math.min(copy,left);
                boolean selected=!mode.isEmpty()&&mode.equalsIgnoreCase(label);
                fill(selected?GOLD:0x8a193147);dock.c.drawRoundRect(left+1,y,left+w-1,y+h,8,8,paint);
                text(dock.c,label,left+w/2,y+h/2+4,11,w-4,selected?0xff081521:WHITE,true);
            }
            text(dock.c,o.optString("state").toUpperCase(Locale.US),12,16,9,copy-18,CYAN,false);
            text(dock.c,title,12,33,14,copy-18,WHITE,false);
            float width=copy-18;
            if(width>0 && dock.h>=66){
                paint.setTypeface(regular);paint.setTextSize(10);
                int n=paint.breakText(desc,true,width,null);
                if(n<desc.length() && desc.lastIndexOf(' ',n)>0)n=desc.lastIndexOf(' ',n);
                text(dock.c,desc.substring(0,n),12,48,10,width,DIM,false);
                text(dock.c,desc.substring(n).trim(),12,60,10,width,DIM,false);
            }else text(dock.c,desc,12,50,10,width,DIM,false);
            dock.upload();
        }
        Tile counter=tiles[6];
        if((mask&64)!=0 && counter.begin(o.optJSONArray("stats"),fps)){
            panel(counter,0xdc061524);text(counter.c,fps,counter.w/2,counter.h*.67f,10,counter.w-8,CYAN,true);counter.upload();
        }
    }
    void draw(State state,String fps,boolean held){
        glActiveTexture(GL_TEXTURE6);
        // Upload all tiles for the initial composition. During flight budget
        // one changed tile per frame so text rasterization cannot bunch up.
        if(previous==null || held){
            pending=0;
            update(state.data,fps,127);
            previous=state;previousStats=fps;
        }else{
            if(previous!=state){pending|=63;previous=state;}
            if(!fps.equals(previousStats)){pending|=64;previousStats=fps;}
            if(pending!=0){
                int mask=(pending&16)!=0?16:Integer.lowestOneBit(pending);
                update(state.data,fps,mask);pending&=~mask;
            }
        }
        glUseProgram(program);glDisable(GL_DEPTH_TEST);glEnable(GL_BLEND);
        glBlendFunc(GL_ONE,GL_ONE_MINUS_SRC_ALPHA);
        for(Tile t:tiles)t.draw();
        glDisable(GL_BLEND);glEnable(GL_DEPTH_TEST);
    }
}
