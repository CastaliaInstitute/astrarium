import * as T from '../../vendor/three.module.js'
import { latitude, longitude, columns, rows, cellsPerDegree, elevation } from './great-meteor-grid.js'

export { latitude, longitude }
export const uplift = 400 // Fae metres. The original seabed samples stay negative.
import { seaDrop } from '../../earth-coasts.js'
export { seaDrop }
export const offsets = Object.freeze({reality:0, past:seaDrop, fae:seaDrop+uplift})
const rad = Math.PI / 180, radius = 6371000
const cx = (columns-1)/2, cy = (rows-1)/2
const sample = (x,y) => elevation[y*columns+x]

// Use the same diagonal as PlaneGeometry so flight clearance follows the mesh.
export function islandHeight(lat,lon,mode='fae') {
  const u = cx + (lon-longitude)*cellsPerDegree
  const v = cy + (latitude-lat)*cellsPerDegree
  if (!(u>=0 && v>=0 && u<columns-1 && v<rows-1)) return undefined
  const x=Math.floor(u), y=Math.floor(v), a=u-x, b=v-y
  const side = sample(x+1,y), below = sample(x,y+1)
  const h = a+b<=1 ? (1-a-b)*sample(x,y)+a*side+b*below :
    (a+b-1)*sample(x+1,y+1)+(1-b)*side+(1-a)*below
  return h+offsets[mode]
}

export const cityLevel = islandHeight(latitude,longitude) + 3
const ramp = [
  [-2000,0x173750],[-50,0x26b6b2],[0,0xffdfa3],[28,0xdabe79],
  [55,0x86ab65],[90,0x287664],[110,0x144f48],[145,0x8b996c],[190,0xe7ce98]
].map(([height,color])=>[height,new T.Color(color)])

export const summitDepth = mode => -islandHeight(latitude,longitude,mode)
const depths = [
  [-4800,0x071633],[-2800,0x153768],[-1400,0x13648a],[-600,0x128eaa],
  [-400,0x24b5bc],[-320,0x54d7c6],[-290,0xa2eadd],[-200,0xffedab]
].map(([height,color])=>[height,new T.Color(color)])

// Survey mode draws through the ocean, fading out at the edge of the NOAA crop.
// The globe projects the survey onto sea level. Flight retains true radial depth.
export function surveyMaterial(globe=false,mode='reality') {
  return new T.ShaderMaterial({
    vertexColors:true, transparent:true, depthWrite:false, depthTest:globe,
    vertexShader:`attribute float depth;
      varying vec3 tint; varying float metres; varying vec2 edge;
      void main(){
        tint=color; metres=depth; edge=uv;
        vec3 p=position;
        ${globe ? 'p.y=25.-dot(p.xz,p.xz)/12742000.;' : ''}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 tint; varying float metres; varying vec2 edge;
      void main(){
        vec2 border=min(edge,1.-edge);
        float opacity=smoothstep(0.,.09,min(border.x,border.y));
        float stepSize=500.;
        float width=max(.5,fwidth(metres));
        float line=abs(mod(metres+stepSize*.5,stepSize)-stepSize*.5);
        float contour=(1.-smoothstep(0.,width,line))*(1.-smoothstep(100.,250.,width));
        float coast=1.-smoothstep(0.,width*1.5,abs(metres-${(offsets.fae-offsets[mode]).toFixed(1)}));
        gl_FragColor=vec4(mix(tint*(1.-.32*contour),vec3(1.,.78,.36),coast),opacity);
        #include <colorspace_fragment>
      }`
  })
}

export function islandMesh(globe=false,mode='fae') {
  const fae=mode==='fae'
  const palette=fae ? ramp : depths
  const geometry = new T.PlaneGeometry(1,1,columns-1,rows-1)
  const p=geometry.attributes.position, colors=new Float32Array(p.count*3)
  const c=new T.Color(), phi=latitude*rad
  for(let i=0;i<p.count;i++){
    const x=i%columns, y=Math.floor(i/columns), h=sample(x,y)+offsets[mode]
    const lat=phi+(cy-y)*rad/cellsPerDegree, dl=(x-cx)*rad/cellsPerDegree
    const r=radius+h, horizontal=r*Math.cos(lat), north=r*Math.sin(lat)
    // Earth-centred coordinates projected onto east, up and south at the city.
    p.setXYZ(i,horizontal*Math.sin(dl),
      horizontal*Math.cos(dl)*Math.cos(phi)+north*Math.sin(phi)-radius,
      horizontal*Math.cos(dl)*Math.sin(phi)-north*Math.cos(phi))
    let j=1
    while(j<palette.length-1 && h>palette[j][0]) j++
    const [low,base]=palette[j-1], [high,top]=palette[j]
    c.copy(base).lerp(top,T.MathUtils.clamp((h-low)/(high-low),0,1)).toArray(colors,3*i)
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3))
  if(!fae) geometry.setAttribute('depth',new T.Float32BufferAttribute(elevation.map(h=>-h-offsets[mode]),1))
  geometry.computeVertexNormals()
  // Clip the map at the same interpolated waterline as the flight ocean.
  const material=globe && !fae ? surveyMaterial(true,mode) : globe ? new T.ShaderMaterial({
    vertexColors:true,
    vertexShader:`varying vec3 tint; varying float height;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        tint=color;
        height=position.y+dot(position.xz,position.xz)/12742000.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`varying vec3 tint; varying float height;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        if(height<0.) discard;
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`
  }) : new T.MeshStandardMaterial({vertexColors:true,roughness:.92})
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Great Meteor · NOAA ETOPO 2022'
  return mesh
}
