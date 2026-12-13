// The source model's baked maps contain the carvings and mouldings. The stone
// finish is sampled in model space, so it follows the building across UV seams.
export function refineTajMarble(material) {
  if (!material.isMeshStandardMaterial || !material.map) return;
  for (const map of [material.map, material.normalMap, material.roughnessMap]) {
    if (map) map.anisotropy = 8;
  }
  material.roughness = .76;
  material.normalScale.multiplyScalar(1.35);
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 tajStonePoint; varying vec3 tajStoneNormal;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        tajStonePoint = position;
        tajStoneNormal = normal;`);
    shader.fragmentShader = `
      varying vec3 tajStonePoint, tajStoneNormal;
      float tajHash(vec3 point) {
        point = fract(point * .3183099 + vec3(.17, .32, .57)) * 17.;
        return fract(point.x * point.y * point.z * (point.x + point.y + point.z));
      }
      float tajNoise(vec3 point) {
        vec3 id = floor(point), f = fract(point);
        f = f*f*(3.-2.*f);
        vec4 a = vec4(tajHash(id), tajHash(id + vec3(1,0,0)),
          tajHash(id + vec3(0,1,0)), tajHash(id + vec3(1,1,0)));
        vec4 b = vec4(tajHash(id + vec3(0,0,1)), tajHash(id + vec3(1,0,1)),
          tajHash(id + vec3(0,1,1)), tajHash(id + vec3(1,1,1)));
        vec4 z = mix(a,b,f.z);
        return mix(mix(z.x,z.y,f.x),mix(z.z,z.w,f.x),f.y);
      }
      float tajLine(float distance, float width) {
        float pixel = max(fwidth(distance), .0001);
        return (1.-smoothstep(width, width + pixel, abs(distance))) * min(1.,width/pixel);
      }
    ` + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 point = tajStonePoint;
      vec3 normalLocal = normalize(tajStoneNormal);
      float luminance = dot(diffuseColor.rgb, vec3(.2126,.7152,.0722));
      float stone = smoothstep(.24,.55,luminance) * (1.-smoothstep(.55,.63,point.y));
      float mass = tajNoise(point * 7.);
      float grain = tajNoise(point * 47.);
      float veinPath = dot(point, vec3(17., -14., 8.)) + 2.6*mass + .47*grain;
      float vein = tajLine(fract(veinPath) - .5, .018) * smoothstep(.32,.63,grain);
      vec3 marble = mix(vec3(.89,.86,.80), vec3(.97,.96,.93), mass) * (1.-.12*vein);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * marble, stone);
      float carving = clamp((luminance-.48)*1.28+.48, 0., 1.);
      diffuseColor.rgb *= mix(1., carving / max(luminance,.16), stone * .76);

      // Restrict panel joints and inlaid bands to the vertical walls of the main mausoleum.
      vec2 wall = abs(normalLocal.x) > abs(normalLocal.z) ? point.zy : point.xy;
      float facade = max(abs(point.x),abs(point.z));
      float masonry = smoothstep(.29,.37,facade) * (1.-smoothstep(.50,.57,facade))
        * smoothstep(.87,.98,max(abs(normalLocal.x),abs(normalLocal.z)))
        * smoothstep(-.58,-.48,wall.y) * (1.-smoothstep(-.018,.027,wall.y));
      float course = wall.y * 32.;
      float row = floor(course);
      float vertical = fract(wall.x * 27. + mod(row,2.)*.5) - .5;
      float joints = max(tajLine(fract(course)-.5,.014), tajLine(vertical,.009));
      diffuseColor.rgb *= 1. - .13 * masonry * joints * stone;
      float band = max(tajLine(wall.y + .438,.0028),tajLine(wall.y + .425,.0017));
      float trim = masonry * band * smoothstep(.135,.164,abs(wall.x)) * stone;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.21,.19,.15), trim * .66);
      float quartz = (grain-.5) * stone * (.022 + vein*.025);
    `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      vec3 s = cross(dy,normal), t = cross(normal,dx);
      float determinant = dot(dx,s);
      if (abs(determinant) > .000001) {
        vec3 slope = sign(determinant) * (dFdx(quartz)*s + dFdy(quartz)*t);
        normal = normalize(abs(determinant)*normal - slope);
      }
    `);
  };
}
