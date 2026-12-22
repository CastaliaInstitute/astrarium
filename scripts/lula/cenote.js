import * as T from "/vendor/three.module.js";
export async function cenote(pool) {
  const plate=await new T.TextureLoader().loadAsync('/limestone.png');
  plate.colorSpace=T.SRGBColorSpace;
  const clock={value:0},centre={value:new T.Vector2()},wave={value:0};
  const bg=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{photo:{value:plate},clock,centre,wave},
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.9999,1.);}',
    fragmentShader:`uniform sampler2D photo;
    uniform float clock,wave;
    uniform vec2 centre;
    varying vec2 v;
    void main(){
      vec2 uv=vec2(.008+.984*v.x,.84*v.y);
      float water=1.-smoothstep(.31,.345,uv.y);
      vec2 p=(v-centre)*vec2(1.,1.13);
      float d=length(p);
      float a=sin(uv.y*340.+clock*1.7+sin(uv.x*41.+clock))*sin(uv.x*55.+clock*.7);
      float b=sin(uv.y*187.-clock*1.35+uv.x*17.+a);
      float ripple=wave*sin(255.*d-10.*clock)*smoothstep(.0,.025,d)*(1.-smoothstep(.035,.22,d));
      uv+=water*(vec2(.0008*a,.002*b)+.004*ripple*p/max(d,.001));
      vec3 color=texture2D(photo,uv).rgb;
      color+=water*(max(0.,a*b)*.023+pow(max(ripple,0.),4.)*.23);
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`
  }));
  bg.frustumCulled=false;bg.renderOrder=-9999;pool.add(bg);
  return (c,t,amount)=>{
    clock.value=t;wave.value=amount;
    c.updateMatrixWorld();
    const middle=pool.localToWorld(new T.Vector3(0,-.12,1.22)).project(c);
    centre.value.set(.5+.5*middle.x,.5+.5*middle.y);
  };
}
