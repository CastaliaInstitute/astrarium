import * as THREE from './vendor/three.module.js';

// Main ring radii in units of Saturn's mean radius. The azimuth is schematic.
const ringInner = 1.142;
const ringOuter = 2.352;
const tilt = THREE.MathUtils.degToRad(26.73);

const ringProfile = `
float band(float r, float inner, float outer, float soft) {
  return smoothstep(inner, inner + soft, r) * (1. - smoothstep(outer - soft, outer, r));
}
float ringOpacity(float r) {
  float d = .055 * band(r, 1.142, 1.278, .012);
  float c = .31 * band(r, 1.278, 1.58, .012);
  float b = .84 * band(r, 1.58, 2.023, .006);
  float a = .59 * band(r, 2.106, 2.352, .004);
  float encke = .73 * band(r, 2.283, 2.292, .002);
  return d + c + b + a * (1. - encke) + .044 * band(r, 2.023, 2.106, .009);
}
`;

export function addSaturnRings(body) {
  body.name = 'Saturn';
  body.rotation.z = tilt;
  const sunDirection = body.position.clone().negate().normalize().applyAxisAngle(
    new THREE.Vector3(0, 0, 1), -tilt
  );
  const geometry = new THREE.RingGeometry(ringInner, ringOuter, 384).rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: { sunDirection: { value: sunDirection } },
    vertexShader: `
      varying vec3 ringPoint;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        ringPoint = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      varying vec3 ringPoint;
      uniform vec3 sunDirection;
      #include <logdepthbuf_pars_fragment>
      ${ringProfile}
      void main() {
        #include <logdepthbuf_fragment>
        float radius = length(ringPoint);
        float resolution = max(fwidth(radius), .00001);
        float fine = 1. - smoothstep(.0006, .004, resolution);
        float structure = .89 + .06 * sin(radius * 156.)
          + fine * (.045 * sin(radius * 448.) + .03 * sin(radius * 867.));
        float solarProjection = dot(ringPoint, sunDirection);
        float shadow = solarProjection < 0.
          ? smoothstep(.98, 1.02, length(ringPoint - solarProjection * sunDirection)) : 1.;
        vec3 ice = mix(vec3(.46,.34,.25), vec3(.78,.68,.54),
          .64 + .22 * sin(radius * 27.));
        gl_FragColor = vec4(ice * mix(.045, 1., shadow), ringOpacity(radius) * structure);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const rings = new THREE.Mesh(geometry, material);
  rings.name = 'Saturn rings';
  body.add(rings);

  body.material.onBeforeCompile = shader => {
    shader.uniforms.ringSun = { value: sunDirection };
    shader.vertexShader = 'varying vec3 saturnPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nsaturnPoint = position;');
    shader.fragmentShader = 'varying vec3 saturnPoint;\nuniform vec3 ringSun;\n' + ringProfile +
      shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (abs(ringSun.y) > .001) {
          float toRingPlane = -saturnPoint.y / ringSun.y;
          if (toRingPlane > 0.) {
            float radius = length((saturnPoint + toRingPlane * ringSun).xz);
            float transmitted = 1. - .95 * ringOpacity(radius);
            reflectedLight.directDiffuse *= transmitted;
            reflectedLight.directSpecular *= transmitted;
          }
        }
      `);
  };
}
