#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 position;
uniform mat4 clip;
uniform mat3 axes;
uniform vec3 eye;
uniform float radius;
uniform float angleMax;
uniform int pass;
uniform vec4 area;
uniform vec2 heights;
uniform sampler2D relief;
#ifdef PROJECTOR
uniform vec4 air;
uniform vec3 lightDir;
out vec3 shade;
out vec2 globe;
#endif
out vec3 radial;
out vec3 point;
out vec2 uv;
out vec2 screen;
out float elevation;
out float edge;
const float pi=3.14159265359;
void main(){
  screen=position.xy;
  if(pass==0){gl_Position=vec4(screen,1.,1.);return;}
  if(pass==2){
    point=position*radius;
    uv=vec2(length(position),0.);
    gl_Position=clip*vec4(point-eye,1.);
    return;
  }
  // Concentric rings give the terrain beneath the flight the finest spacing.
  float q=position.z;
  float a=angleMax*q*(.014+.986*q*q);
  radial=axes*vec3(position.xy*sin(a),cos(a));
  vec2 ll=vec2(atan(-radial.z,radial.x),asin(clamp(radial.y,-1.,1.)))*180./pi;
  uv=(ll-area.xy)/area.zw;
  edge=0.;elevation=0.;
  if(heights.y>0.){
    vec2 e=min(uv,1.-uv);
    edge=smoothstep(0.,.042,min(e.x,e.y));
    elevation=edge*(heights.x+textureLod(relief,uv,0.).r*heights.y);
  }
  point=radial*(radius+elevation);
  gl_Position=clip*vec4(point-eye,1.);
#ifdef PROJECTOR
  float dist=length(eye-point);
  float horizon=1.-max(0.,dot(radial,normalize(eye-point)));
  float local=1.-smoothstep(radius*.035,radius*.45,dist);
  float fog=air.w>0.?horizon*horizon*horizon*.52+local*(1.-exp(-dist/(air.w*7.5)))*.42:0.;
  shade=vec3(max(0.,dot(lightDir,radial)),min(.84,fog),edge*(1.-smoothstep(95.,350.,dist)));
  globe=ll/vec2(360.,-180.)+.5;
  globe.x-=floor(globe.x-atan(-axes[2].z,axes[2].x)/(2.*pi));
#endif
}
