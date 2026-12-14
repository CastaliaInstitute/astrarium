import * as THREE from '/lcars/vendor/three.module.js';

const degrees = THREE.MathUtils.radToDeg;
const radians = THREE.MathUtils.degToRad;
const modulo = THREE.MathUtils.euclideanModulo;

export function earthPoint({ lat, lon }) {
  const latitude = radians(lat), longitude = radians(lon);
  return new THREE.Vector3(Math.cos(latitude) * Math.cos(longitude), Math.sin(latitude),
    -Math.cos(latitude) * Math.sin(longitude));
}

export function flightArc(from, to) {
  const start = earthPoint(from), end = earthPoint(to);
  const axis = new THREE.Vector3().crossVectors(start, end);
  if (axis.lengthSq() < 1e-12) axis.set(-Math.sin(radians(from.lon)), 0, -Math.cos(radians(from.lon)));
  return { start, axis: axis.normalize(), angle: start.angleTo(end) };
}

export function coordinates(point) {
  return { lat: degrees(Math.asin(THREE.MathUtils.clamp(point.y, -1, 1))),
    lon: degrees(Math.atan2(-point.z, point.x)) };
}

function project({ lat, lon }) {
  return [modulo(lon + 180, 360), 90 - lat];
}

function place(marker, coordinate) {
  marker.toggleAttribute('hidden', !coordinate);
  if (coordinate) {
    const [x, y] = project(coordinate);
    marker.setAttribute('cx', x);
    marker.setAttribute('cy', y);
  }
}

export function createNavigationMap(panel) {
  const marker = panel.querySelector('#map-marker');
  const destination = panel.querySelector('#map-destination');
  const leg = panel.querySelector('#map-leg');
  const status = panel.querySelector('#map-status');
  const label = panel.querySelector('#site-date-label');
  const date = panel.querySelector('#site-date');
  let arc, point;

  return {
    atStop(stop, location, construction) {
      if (construction) {
        label.textContent = construction.label;
        date.textContent = construction.date;
      } else {
        label.textContent = stop.category === 'Natural' ? 'Geological age' : 'Site period';
        date.textContent = stop.dateEvidence || 'Date unavailable';
      }
      if (!arc) place(marker, location);
    },
    depart(from, to, name) {
      arc = flightArc(from, to);
      let previous;
      let data = '';
      for (let i = 0; i <= 60; i++) {
        const [x, y] = project(coordinates(arc.start.clone().applyAxisAngle(arc.axis, arc.angle * i / 60)));
        data += (previous === undefined || Math.abs(x - previous) > 180 ? 'M' : 'L') +
          x.toFixed(2) + ' ' + y.toFixed(2);
        previous = x;
      }
      leg.setAttribute('d', data);
      leg.removeAttribute('hidden');
      place(destination, to);
      place(marker, from);
      status.textContent = 'En route to ' + name;
      status.hidden = false;
    },
    update(progress) {
      if (!arc || !panel.open) return;
      point ||= new THREE.Vector3();
      point.copy(arc.start).applyAxisAngle(arc.axis, arc.angle * progress);
      place(marker, coordinates(point));
    },
    arrive(location) {
      arc = null;
      place(marker, location);
      place(destination, null);
      leg.setAttribute('hidden', '');
      status.hidden = true;
    },
  };
}
