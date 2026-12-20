import * as THREE from './vendor/three.module.js'

// Weight each surface by how well the original viewing ray still describes
// it. No elapsed-time blend. A stationary viewer retains the same brushwork.
export const pigmentWeight=`
  uniform float printRange;
  float pigmentWeight(vec3 point,vec3 origin,vec4 clip,vec2 coord){
    vec3 fromEye=point-cameraPosition,fromPrint=point-origin;
    // The angle and fractional change in viewing distance are local to
    // each fragment. Receding hills keep their pigment longer than railings.
    float d=max(.001,length(fromPrint));
    float scale=length(fromEye)/d;
    float cosine=dot(fromEye,fromPrint)/max(.000001,d*length(fromEye));
    float baseline=length(cameraPosition-origin);
    float drift=baseline/min(d,printRange*2.8);
    float alignment=smoothstep(.72,.9999,cosine);
    vec2 edge=min(coord,1.-coord);
    float border=smoothstep(0.,.001+.16*smoothstep(0.,.42,drift),min(edge.x,edge.y));
    return step(.001,clip.w)*border*alignment
      *smoothstep(.19,.97,scale)*(1.-smoothstep(1.,1.98,scale))
      /(1.+3.2*drift*drift);
  }
`

export function registerPaint(scene,texture,range){
  const opening=new THREE.Matrix4(),origin=new THREE.Vector3(),seen=new Set()
  scene.traverse(obj=>{
    if(!obj.isMesh||seen.has(obj.material))return
    seen.add(obj.material)
    obj.material.onBeforeCompile=shader=>{
      shader.uniforms.printRange={value:range}
      shader.uniforms.opening={value:opening}
      shader.uniforms.paintEye={value:origin}
      shader.uniforms.printMap={value:texture}
      shader.vertexShader='uniform mat4 opening; varying vec4 projected; varying vec3 printPoint;\n'+shader.vertexShader.replace(/void main\s*\(\s*\)\s*\{/,
        '$& printPoint=(modelMatrix*vec4(position,1.)).xyz;projected=opening*vec4(printPoint,1.);')
      shader.fragmentShader='uniform sampler2D printMap; uniform vec3 paintEye; varying vec4 projected; varying vec3 printPoint;\n'+pigmentWeight+shader.fragmentShader.replace('#include <colorspace_fragment>',`
        vec2 coord=.5+.5*projected.xy/max(.001,projected.w);
        float weight=pigmentWeight(printPoint,paintEye,projected,coord);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,texture2D(printMap,coord).rgb,weight);
        #include <colorspace_fragment>
      `)
    }
  })
  return {opening,origin}
}
