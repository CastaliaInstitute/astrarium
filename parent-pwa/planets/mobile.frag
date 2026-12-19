#version 300 es
precision highp float;
precision highp int;
uniform int pass;
uniform vec4 air;
uniform mat3 rays;
uniform vec3 eye;
uniform float radius;
uniform sampler2D relief;
uniform sampler2D chart;
uniform sampler2D stars;
in vec2 uv;
in vec2 globe;
in vec3 shade;
in vec2 screen;
out vec4 color;
void main(){
  if(pass==0){
    vec3 ray=normalize(rays*vec3(screen,1.));
    float d=length(eye),mu=dot(ray,eye)/d;
    mediump float star=texture(stars,ray.xy/(abs(ray.z)+.45)).r;
    // Outside the atmosphere only the small disc around the limb needs
    // optical depth. Use the squared impact parameter to reject empty sky.
    float limit=radius+air.w*12.;
    float haze=0.;
    if(air.w>0. && (d<limit || (mu<0. && d*d*(1.-mu*mu)<limit*limit))){
      float column=exp(-max(0.,d-radius)/air.w);
      float rim=exp(-max(0.,d*sqrt(max(0.,1.-mu*mu))-radius)/(air.w*1.75));
      haze=min(1.,column*(.97-.42*mu)+rim*.46*(1.-smoothstep(-.08,.12,mu)));
    }
    color=vec4(mix(vec3(.006,.012,.027)+star,air.rgb*(.69-.22*mu),haze),1.);
  }else if(pass==2){
    float r=uv.x;
    float opacity=.79*step(1.21,r)*step(r,2.32)*step(.035,abs(r-1.98));
    color=vec4(vec3(.97,.85,.64)*(.67+.21*sin(170.*r)+.07*sin(430.*r)),opacity);
  }else{
    mediump vec3 base=texture(chart,globe).rgb;
    mediump float light=shade.x;
    if(shade.z>0.){
      mediump float rock=smoothstep(.2,.91,texture(relief,uv).g);
      base=mix(base,mix(vec3(.21,.083,.043),vec3(.92,.56,.32),rock),shade.z);
      light=mix(light,1.,shade.z);
    }
    color=vec4(mix(base*(.29+.87*light),air.rgb*(.56+.44*light),shade.y),1.);
  }
}
