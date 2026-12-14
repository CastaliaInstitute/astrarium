import * as THREE from '../vendor/three.module.js';

const sampleCount = 961;
const grid = 481;
const canyonLatitude = 36.10, canyonLongitude = -112.013;
const referenceCos = Math.cos(THREE.MathUtils.degToRad(37.6));
const metresPerDegree = Math.PI * 6371000 / 180;
const west = -113.35, south = 35.20, east = -107.55, north = 39.93;
export const coloradoPosition = (lat, lon) => new THREE.Vector3(
  (lon - canyonLongitude) * metresPerDegree * referenceCos, 0, (canyonLatitude - lat) * metresPerDegree
);
export const canyonScale = referenceCos / Math.cos(THREE.MathUtils.degToRad(canyonLatitude));
export const riggsScale = referenceCos / Math.cos(THREE.MathUtils.degToRad(39.076));
export const riggsOffset = coloradoPosition(39.076, -108.648);
const northwest = coloradoPosition(north,west), southeast = coloradoPosition(south,east);
const canyonHalf = 9000, riggsHalf = 4500;
const url = file => new URL('./assets/earth-time/' + file,import.meta.url);

export const plateauColorGLSL = `
  uniform sampler2D plateauPhoto;
  uniform vec4 plateauBounds;

  float plateauNoise(vec2 point) {
    vec2 cell = floor(point);
    vec2 f = fract(point);
    f = f*f*(3.-2.*f);
    vec4 phase = dot(cell,vec2(127.1,311.7)) + vec4(0.,127.1,311.7,438.8);
    vec4 seeds = fract(sin(mod(phase, 6.2831853))*43758.5453);
    return mix(mix(seeds.x,seeds.y,f.x),mix(seeds.z,seeds.w,f.x),f.y);
  }

  vec3 plateauColor(vec2 point, float age) {
    vec2 uv = (point - plateauBounds.xy) / (plateauBounds.zw - plateauBounds.xy);
    vec3 aerial = texture2D(plateauPhoto, vec2(uv.x,1.-uv.y)).rgb;
    float broad = plateauNoise(point*.00024);
    float patches = plateauNoise(point*.00195);
    float fine = plateauNoise(point*.010);
    float cover = smoothstep(.33,.71,.57*broad + .32*patches + .11*fine);
    vec3 sediment = mix(vec3(.24,.128,.068),vec3(.39,.278,.152),patches);
    vec3 vegetation = mix(vec3(.111,.145,.069),vec3(.232,.251,.110),broad);
    vec3 oldLand = mix(sediment,vegetation,cover*smoothstep(.25,.8,age));
    oldLand *= .89+.23*fine;
    return mix(aerial, oldLand, smoothstep(.015,.48,age));
  }

`;
export function plateauAncientHeight(x,z,modern) {
  const colorado = THREE.MathUtils.smoothstep(Math.hypot(x-riggsOffset.x,z-riggsOffset.z),11000,63000);
  const grandCanyon = 1-THREE.MathUtils.smoothstep(Math.hypot(x,z),14500,125000);
  return THREE.MathUtils.lerp(1620,2178,colorado*grandCanyon) * .54 + modern * .46;
}

export async function loadColoradoPlateau(textures) {
  const [elevation, aerial] = await Promise.all([
    fetch(url('colorado-plateau.i16')), textures.loadAsync(url('colorado-plateau.webp').href)
  ]);
  if (!elevation.ok) throw new Error('Colorado Plateau elevation unavailable.');
  const data = await elevation.arrayBuffer();
  if (data.byteLength !== sampleCount*sampleCount*2) throw new Error('Incomplete Colorado Plateau survey.');
  aerial.colorSpace = THREE.SRGBColorSpace;
  aerial.anisotropy = 8;
  const values = new Int16Array(data);
  const width = southeast.x-northwest.x, length = southeast.z-northwest.z;
  const at = (x,z) => values[2*(z*sampleCount+x)];
  function heightAt(x,z) {
    const gridX=THREE.MathUtils.clamp((x-northwest.x)/width*(grid-1),0,grid-1.000001);
    const gridZ=THREE.MathUtils.clamp((z-northwest.z)/length*(grid-1),0,grid-1.000001);
    const xi=Math.floor(gridX), zi=Math.floor(gridZ), dx=gridX-xi, dz=gridZ-zi;
    const a=at(xi,zi), b=at(xi+1,zi), c=at(xi,zi+1), d=at(xi+1,zi+1);
    return dx+dz<=1 ? a*(1-dx-dz)+b*dx+c*dz : b*(1-dz)+c*(1-dx)+d*(dx+dz-1);
  }

  const photo = { value: aerial };
  const bounds = { value: new THREE.Vector4(northwest.x,northwest.z,southeast.x,southeast.z) };
  const canyonAge = { value: 0 }, regionalAge = { value: 0 };
  const geometry = new THREE.PlaneGeometry(width,length,grid-1,grid-1).rotateX(-Math.PI/2)
    .translate(northwest.x+width/2,0,northwest.z+length/2);
  const positions = geometry.attributes.position;
  const old = new Float32Array(positions.count);
  for (let i=0;i<positions.count;i++) {
    const x=positions.getX(i), z=positions.getZ(i), modern=at(i%grid,Math.floor(i/grid));
    positions.setY(i,modern);
    old[i]=plateauAncientHeight(x,z,modern);
  }
  geometry.setAttribute('plateauPast',new THREE.BufferAttribute(old,1));
  geometry.computeVertexNormals();
  const terrain = new THREE.MeshStandardMaterial({roughness:.96});
  terrain.onBeforeCompile = shader => {
    shader.uniforms.plateauPhoto=photo;
    shader.uniforms.plateauBounds=bounds;
    shader.uniforms.canyonAge=canyonAge;
    shader.uniforms.regionalAge=regionalAge;
    shader.vertexShader=`
      attribute float plateauPast;
      uniform float canyonAge, regionalAge;
      varying vec2 plateauPoint;
      varying float plateauAge;
    `+shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      plateauPoint=position.xz;
      plateauAge=mix(regionalAge,canyonAge,1.-smoothstep(13000.,89000.,length(plateauPoint)));
      transformed.y=mix(position.y,plateauPast,plateauAge);
    `);
    shader.fragmentShader=`
      varying vec2 plateauPoint;
      varying float plateauAge;
    `+plateauColorGLSL+shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 p=plateauPoint;
      vec2 riggs=p-vec2(${riggsOffset.x.toFixed(3)},${riggsOffset.z.toFixed(3)});
      if (abs(p.x)<${(canyonHalf*canyonScale-.45).toFixed(3)} && abs(p.y)<8999.55) discard;
      if (abs(riggs.x)<${(riggsHalf*riggsScale-.45).toFixed(3)} && abs(riggs.y)<4499.55) discard;
      diffuseColor.rgb=plateauColor(p,plateauAge);
    `);
  };
  const mesh = new THREE.Mesh(geometry,terrain);
  mesh.name='Colorado Plateau · continuous regional terrain';
  mesh.frustumCulled=false;
  return {mesh,photo,bounds,heightAt,rewind(canyon,region) {
    canyonAge.value=canyon;
    regionalAge.value=region;
  }};
}
