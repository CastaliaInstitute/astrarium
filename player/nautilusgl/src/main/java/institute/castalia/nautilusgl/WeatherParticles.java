package institute.castalia.nautilusgl;

import static android.opengl.GLES30.*;

/** Draw rain and a twin bubble wake without another full-screen surface. */
public final class WeatherParticles {
    private final int program, vp, eye, hull, params;
    public WeatherParticles(){
        program=NautilusRenderer.link("""
            #version 300 es
            uniform mat4 vp,view,hull;
            uniform vec3 params;
            out lowp float opacity;
            flat out int bubbles;
            float hash(float n){return fract(sin(n*13.731)*7319.31);}
            void main(){
                float time=params.x;
                bubbles=params.z>0.?1:0;
                if(bubbles==1){
                    float n=float(gl_VertexID);
                    float age=fract(n*.618+time*.88);
                    float side=(gl_VertexID%2==0)?1.:-1.;
                    float spin=hash(n)*6.28+age*side*4.;
                    float spread=.09+age*.35;
                    vec3 p=vec3(-7.11-age*13.,.38+age*.7+sin(spin)*spread,side*2.58+cos(spin)*spread);
                    gl_Position=vp*hull*vec4(p,1.);
                    gl_PointSize=clamp((18.+54.*hash(n+31.))/max(.5,gl_Position.w),1.,10.);
                    opacity=params.z*(.28+.23*hash(n+93.))*(1.-smoothstep(.35,1.,age));
                }else{
                    float n=float(gl_VertexID/2), end=float(gl_VertexID%2);
                    vec3 origin=vec3(hash(n),hash(n+173.),hash(n+769.));
                    vec3 span=vec3(76.,44.,76.);
                    vec3 velocity=vec3(-3.5,-15.-10.*hash(n+302.),1.7);
                    vec3 camera=-transpose(mat3(view))*view[3].xyz;
                    vec3 p=mod(origin*span+velocity*time-camera,span)-span*.5;
                    opacity=params.y*mix(.08,.38,end)*smoothstep(2.,8.,length(p))*(1.-smoothstep(18.,39.,length(p)));
                    gl_Position=vp*vec4(camera+p+velocity*end*.04,1.);
                }
            }
            ""","""
            #version 300 es
            precision mediump float;
            in lowp float opacity;
            flat in highp int bubbles;
            out vec4 pixel;
            void main(){
                float a=opacity;
                if(bubbles==1){
                    float r=length(gl_PointCoord*2.-1.);
                    a*=smoothstep(.22,.7,r)*(1.-smoothstep(.78,1.,r));
                }
                pixel=vec4(.74,.89,.94,a);
            }
            """);
        vp=glGetUniformLocation(program,"vp");
        eye=glGetUniformLocation(program,"view");
        hull=glGetUniformLocation(program,"hull");
        params=glGetUniformLocation(program,"params");
    }
    public void draw(NautilusRenderer renderer,float time,float rain,float wet,float[] vehicle){
        if(wet>0&&vehicle==null)return;
        glUseProgram(program);
        renderer.setViewProjection(vp);
        glUniformMatrix4fv(eye,1,false,renderer.cameraMatrix(),0);
        if(vehicle!=null)glUniformMatrix4fv(hull,1,false,vehicle,0);
        glUniform3f(params,time,rain,wet);
        glBindVertexArray(0);
        glDepthMask(false);
        glEnable(GL_BLEND);
        glBlendFunc(GL_SRC_ALPHA,GL_ONE_MINUS_SRC_ALPHA);
        if(wet>0)glDrawArrays(GL_POINTS,0,144);
        else glDrawArrays(GL_LINES,0,4800);
        glDisable(GL_BLEND);
        glDepthMask(true);
        renderer.restoreProgram();
    }
}
