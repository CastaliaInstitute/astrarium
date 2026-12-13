import * as THREE from './vendor/three.module.js';

const beamLength = 43;
const beamAngle = .245;
const beamAxis = new THREE.Vector3(0, -1, 0);

export function createDiveLights(scene, lenses) {
  const geometry = new THREE.CylinderGeometry(.035, beamLength * Math.tan(beamAngle),
    beamLength, 32, 1, true).translate(0, -beamLength / 2, 0);
  const strength = { value: 0 };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { strength },
    vertexShader: `
      varying vec3 beamNormal, eye;
      varying float reach;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vec4 point = modelViewMatrix * vec4(position, 1.);
        reach = -position.y / ${beamLength.toFixed(1)};
        beamNormal = normalMatrix * normal;
        eye = -point.xyz;
        gl_Position = projectionMatrix * point;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      uniform float strength;
      varying vec3 beamNormal, eye;
      varying float reach;
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        float facing = smoothstep(.03, .79, abs(dot(normalize(beamNormal), normalize(eye))));
        float falloff = smoothstep(.005, .09, reach) * (1. - smoothstep(.24, 1., reach));
        float haze = exp(-length(eye) * .009);
        vec3 tint = mix(vec3(.72,.88,.78), vec3(.20,.56,.65), smoothstep(0.,1.,reach));
        gl_FragColor = vec4(tint, strength * .19 * facing * falloff * haze);
        #include <colorspace_fragment>
      }
    `
  });
  const fixtures = lenses.map((lens, index) => {
    const beam = new THREE.Mesh(geometry, material);
    beam.name = lens.name + ' underwater beam';
    beam.visible = false;
    const light = new THREE.SpotLight(0xccf8ff, 0, 78, beamAngle, .73, 1.65);
    light.name = lens.name + ' underwater light';
    light.visible = false;
    scene.add(beam, light, light.target);
    const mount = new THREE.Vector3(1, -.109, index === 0 ? -.04 : .04).normalize();
    return { lens, beam, light, mount };
  });
  const direction = new THREE.Vector3();
  return function updateDiveLights(submerged, attitude, dt) {
    strength.value = submerged ? THREE.MathUtils.damp(strength.value, 1, 9, dt) : 0;
    for (const { lens, beam, light, mount } of fixtures) {
      beam.visible = light.visible = submerged;
      lens.material.emissiveIntensity = 1.25 + 1.38 * strength.value;
      if (!submerged) continue;
      direction.copy(mount).applyQuaternion(attitude);
      lens.getWorldPosition(light.position).addScaledVector(direction, .47);
      light.target.position.copy(light.position).addScaledVector(direction, beamLength);
      light.intensity = 900 * strength.value;
      beam.position.copy(light.position);
      beam.quaternion.setFromUnitVectors(beamAxis, direction);
    }
  };
}
