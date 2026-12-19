import * as THREE from './vendor/three.module.js'

// Weight each surface by how well the original viewing ray still describes
// it. No elapsed-time blend. A stationary viewer retains the same brushwork.
export const pigmentWeight=`
  uniform float printRange;
  float pigmentWeight(vec3 point,vec3 origin,vec4 clip,vec2 coord){
    vec3 fromEye=point-cameraPosition,fromPrint=point-origin;
    float facing=dot(normalize(fromEye),normalize(fromPrint));
    float scale=length(fromEye)/max(.001,length(fromPrint));
    vec2 edge=min(coord,1.-coord);
    float travel=length(cameraPosition-origin)/printRange;
    float parallax=1.-smoothstep(.0,1.,travel);
    return parallax*step(0.,clip.w)*smoothstep(.0,.018+.085*travel,min(edge.x,edge.y))
      *smoothstep(.64,.999,facing)*smoothstep(.22,.89,scale)
      *(1.-smoothstep(1.2,2.6,scale));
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
