import * as THREE from './vendor/three.module.js';

const radians = Math.PI / 180;
const wrap = THREE.MathUtils.euclideanModulo;
const smooth = THREE.MathUtils.smoothstep;

// Low-order solar ephemeris and sidereal rotation, using UTC and east-positive longitude.
// The returned direction uses the simulator's east/up/south coordinate frame.
export function solarPosition(instant, latitude, longitude) {
  const days = instant.getTime() / 86400000 + 2440587.5 - 2451545;
  const meanLongitude = wrap(280.460 + .9856474 * days, 360);
  const g = wrap(357.528 + .9856003 * days, 360) * radians;
  const ecliptic = (meanLongitude + 1.915 * Math.sin(g) + .020 * Math.sin(2 * g)) * radians;
  const obliquity = (23.439 - .0000004 * days) * radians;
  const ra = Math.atan2(Math.cos(obliquity) * Math.sin(ecliptic), Math.cos(ecliptic));
  const dec = Math.asin(Math.sin(obliquity) * Math.sin(ecliptic));
  const hourAngle = wrap(280.46061837 + 360.98564736629 * days + longitude, 360) * radians - ra;
  const lat = latitude * radians;
  const east = -Math.cos(dec) * Math.sin(hourAngle);
  const north = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(hourAngle);
  const up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle);
  return {
    direction: new THREE.Vector3(east, up, -north),
    elevation: Math.asin(THREE.MathUtils.clamp(up, -1, 1)) / radians,
    azimuth: wrap(Math.atan2(east, north) / radians, 360)
  };
}

function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() },
      sunDirection: { value: new THREE.Vector3() }, glow: { value: new THREE.Color() },
      glowStrength: { value: 0 }, sunStrength: { value: 0 }, starStrength: { value: 0 }
    },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    vertexShader: `
      varying vec3 skyVector;
      void main() {
        skyVector = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      varying vec3 skyVector;
      uniform vec3 zenith, horizon, sunDirection, glow;
      uniform float glowStrength, sunStrength, starStrength;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main() {
        vec3 ray = normalize(skyVector);
        float sky = pow(clamp(ray.y, 0.0, 1.0), 0.47);
        float towardSun = max(0.0, dot(ray, sunDirection));
        vec3 color = mix(horizon, zenith, sky);
        color += glow * (pow(towardSun, 12.0) * glowStrength);
        color += glow * (smoothstep(0.999984, 0.999992, towardSun) * sunStrength);
        vec2 grid = vec2(atan(ray.z,ray.x), asin(ray.y)) * vec2(205.0, 225.0);
        float star = step(0.998, hash(floor(grid))) *
          (1.0 - smoothstep(.10,.28,length(fract(grid)-.5)));
        color += vec3(.73,.84,1.0) * (star * starStrength * smoothstep(0.0,.18,ray.y));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`
  });
}

export function createDaylight({ scene, sun, ambient, status, time, live, fogBaseDensity = .0016 }) {
  const material = skyMaterial();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), material);
  sky.frustumCulled = false;
  sky.renderOrder = -100000;
  scene.add(sky);

  const nightZenith = new THREE.Color(0x050a24), nightHorizon = new THREE.Color(0x111b33);
  const dayZenith = new THREE.Color(0x4c96de), dayHorizon = new THREE.Color(0xc1d9ef);
  const overcast = new THREE.Color(0xadb9c3), twilight = new THREE.Color(0xf3a06c);
  const sunriseSun = new THREE.Color(0xff9d5a), highSun = new THREE.Color(0xfff1d9);
  const water = new THREE.Color(0x0b4059), coolAmbient = new THREE.Color(0x6599de);
  const daylightAmbient = new THREE.Color(0xe8f3ff);
  const nightGround = new THREE.Color(0x91a3ba);
  const dayGround = ambient.groundColor.clone();
  const lighting = material.uniforms;
  const direction = new THREE.Vector3(0, 1, 0);
  const fog = scene.fog;
  if (time) time.value = new Date().toISOString().slice(0, 16);
  if (live) live.onclick = () => { time.value = new Date().toISOString().slice(0, 16); override = null; dirty = true; };
  let override = null, dirty = true, lastUpdate = -Infinity, wasSubmerged;

  if (time) time.addEventListener('change', () => {
    const value = Date.parse(time.value + 'Z');
    override = Number.isFinite(value) ? value : null;
    dirty = true;
  });

  return {
    refresh() { dirty = true; },
    instant() { return new Date(override ?? Date.now()); },
    update(now, latitude, longitude, center, atmosphere = {}, immersion = 0) {
      const submerged = THREE.MathUtils.clamp(Number(immersion), 0, 1);
      if (dirty || now - lastUpdate >= 750 || submerged !== wasSubmerged) {
        const instant = new Date(override ?? Date.now());
        const sunPosition = solarPosition(instant, latitude, longitude);
        const elevation = sunPosition.elevation;
        const day = smooth(elevation, -6, 12);
        const dark = 1 - smooth(elevation, -18, -9);
        const direct = smooth(elevation, -.833, 15);
        const warm = (1 - smooth(Math.abs(elevation), 0, 18)) * smooth(elevation, -14, -1);
        const cover = atmosphere.cover || 0;
        const foggy = atmosphere.fog ? .8 : 0;
        const cloudMix = Math.max(cover * .68, foggy) * day;
        direction.copy(sunPosition.direction);
        lighting.sunDirection.value.copy(direction);
        lighting.zenith.value.copy(nightZenith).lerp(dayZenith, day).lerp(overcast, cloudMix);
        lighting.horizon.value.copy(nightHorizon).lerp(dayHorizon, day).lerp(twilight, warm * (1 - foggy));
        lighting.horizon.value.lerp(overcast, cloudMix * .75);
        lighting.glow.value.copy(sunriseSun).lerp(highSun, direct);
        lighting.glowStrength.value = (.46 * warm + .12 * direct) * (1 - .85 * Math.max(cover, foggy));
        lighting.sunStrength.value = (1 - submerged) * 1.7 * smooth(elevation, -.833, 1) * (1 - Math.max(cover, foggy) ** 2);
        lighting.starStrength.value = .7 * dark * (1 - Math.max(cover, foggy));
        const waterLight = .50 + .50 * day;
        sky.visible = submerged < 1;
        if (submerged) {
          lighting.zenith.value.lerp(water, submerged);
          lighting.horizon.value.lerp(water, submerged);
          lighting.glowStrength.value *= 1 - submerged;
          lighting.starStrength.value *= 1 - submerged;
        }
        scene.background.copy(lighting.horizon.value).multiplyScalar(mixNight(submerged, 1, waterLight));
        fog.color.copy(scene.background);
        const visibility = atmosphere.visibility ?? (atmosphere.fog ? 420 : Infinity);
        fog.density = mixNight(submerged, Math.max(fogBaseDensity, 1 / Math.max(40, visibility * .60)), .012);
        ambient.color.copy(coolAmbient).lerp(daylightAmbient, mixNight(submerged, .35 + .65 * day, day));
        ambient.groundColor.copy(nightGround).lerp(dayGround, mixNight(submerged, day, 1));
        ambient.intensity = mixNight(submerged, mixNight(day, 1.05, 1.65), mixNight(day, .15, .78));
        sun.color.copy(sunriseSun).lerp(highSun, direct);
        sun.intensity = 2.6 * direct * (1 - .9 * Math.max(cover, foggy)) * mixNight(submerged, 1, .25);
        sun.castShadow = submerged < .5 && sun.intensity > .05;
        if (status) {
          const phase = elevation >= -.833 ? 'Daylight' : elevation >= -6 ? 'Civil twilight' :
            elevation >= -12 ? 'Nautical twilight' : elevation >= -18 ? 'Astronomical twilight' : 'Night';
          const utc = instant.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
          status.textContent = `${phase} · Sun ${elevation.toFixed(1)}° high · azimuth ${Math.round(sunPosition.azimuth) % 360}° · ${utc}`;
        }
        wasSubmerged = submerged;
        lastUpdate = now;
        dirty = false;
      }
      sun.target.position.copy(center);
      sun.position.copy(center).addScaledVector(direction, 108);
    }
  };
}

function mixNight(day, night, noon) {
  return night + (noon - night) * day;
}
