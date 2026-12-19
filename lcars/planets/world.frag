#version 300 es
precision highp float;
precision highp int;
uniform int pass;
uniform int planet;
uniform vec3 eye;
uniform vec3 lightDir;
uniform float radius;
uniform mat3 rays;
uniform vec4 air;
uniform vec4 area;
uniform vec2 heights;
uniform sampler2D relief;
uniform sampler2D chart;
uniform float clockSec;
in vec3 point;
in vec3 radial;
in vec2 screen;
in vec2 uv;
in float elevation;
in float edge;
out vec4 color;
const float pi=3.14159265359;
float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float grain(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
  if(pass==0){
    vec3 dir=normalize(rays*vec3(screen,1.));
    vec3 top=normalize(eye);
    float height=max(0.,length(eye)-radius);
    float tangent=length(cross(dir,eye))-radius;
    float column=exp(-height/max(.001,air.w));
    float rim=exp(-max(0.,tangent)/max(.001,air.w*1.75))*(1.-smoothstep(-.08,.12,dot(top,dir)));
    float lit=.55+.45*max(0.,dot(lightDir,dir));
    vec2 star=dir.xy/(abs(dir.z)+.45)*540.;
    float s=hash(floor(star));
    vec3 space=vec3(.006,.012,.027)+step(.9983,s)*(1.-smoothstep(.04,.42,column))*(1.-smoothstep(.04,.49,length(fract(star)-.5)))*vec3(.86,.92,1.);
    float density=air.w>0.?clamp(column*(.55+.42*(1.-dot(dir,top)))+rim*.46,0.,1.):0.;
    color=vec4(mix(space,air.rgb*lit,density),1.);return;
  }
  if(pass==2){
    float r=uv.x;
    if(r<1.21||r>2.32||(r>1.945&&r<2.015))discard;
    float lines=.67+.21*sin(170.*r)+.07*sin(430.*r)+.05*sin(47.*r);
    color=vec4(mix(vec3(.97,.85,.64),vec3(.61,.53,.44),smoothstep(1.55,2.3,r))*lines,.79);
    return;
  }
  vec3 n=normalize(radial),v=normalize(eye-point);
  vec2 tex=vec2(atan(-n.z,n.x)/(2.*pi)+.5,.5-asin(clamp(n.y,-1.,1.))/pi);
  vec3 base=textureGrad(chart,tex,vec2(fract(dFdx(tex.x)+.5)-.5,dFdx(tex.y)),vec2(fract(dFdy(tex.x)+.5)-.5,dFdy(tex.y))).rgb;
  float range=length(eye-point);
  float horizon=1.-max(0.,dot(n,v));
  float daylight=max(0.,dot(lightDir,n));
  float local=1.-smoothstep(radius*.035,radius*.45,range);
  float blend=edge*(1.-smoothstep(95.,350.,range));
  if(blend>0.){
    // Red is elevation. Green is the hillshade calculated from the
    // original 16-bit DEM, before quantisation of the GPU displacement.
    float reliefLight=texture(relief,uv).g;
    float rough=.12*(grain(point.xy*3.)-.5)+.1*(grain(point.xz*.45)-.5);
    float rock=smoothstep(.2,.91,reliefLight+rough);
    vec3 dust=mix(vec3(.21,.083,.043),vec3(.92,.56,.32),rock);
    dust*=.91+rough+.055*sin(elevation*2.+rough*5.);
    base=mix(base,dust,blend);
    daylight=mix(daylight,1.,blend);
  }else if(local>.0 && planet>=4){
    vec2 p=vec2(tex.x*560.,tex.y*2600.);
    float mist=grain(p+vec2(clockSec*.014,3.*sin(p.x*.12)));
    base*=1.+local*.22*(mist-.5+grain(p*3.+mist)-.5);
  }else if(local>.0 && planet!=0){
    base*=1.+local*.16*(grain(point.xz*.42)+grain(point.zy*1.72)-1.);
  }
  vec3 lit=base*(.29+.87*daylight);
  if(air.w>0.){
    float optical=pow(horizon,3.)*.52+local*(1.-exp(-range/(air.w*7.5)))*.42;
    lit=mix(lit,air.rgb*(.56+.44*daylight),clamp(optical,0.,.84));
  }
  color=vec4(lit,1.);
}
