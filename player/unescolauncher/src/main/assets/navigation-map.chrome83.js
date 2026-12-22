import * as THREE from "/lcars/vendor/three.module.js";
const degrees = THREE.MathUtils.radToDeg;
const radians = THREE.MathUtils.degToRad;
const modulo = THREE.MathUtils.euclideanModulo;
function earthPoint({ lat, lon }) {
  const latitude = radians(lat), longitude = radians(lon);
  return new THREE.Vector3(
    Math.cos(latitude) * Math.cos(longitude),
    Math.sin(latitude),
    -Math.cos(latitude) * Math.sin(longitude)
  );
}
function flightArc(from, to) {
  const start = earthPoint(from), end = earthPoint(to);
  const axis = new THREE.Vector3().crossVectors(start, end);
  if (axis.lengthSq() < 1e-12) axis.set(-Math.sin(radians(from.lon)), 0, -Math.cos(radians(from.lon)));
  return { start, axis: axis.normalize(), angle: start.angleTo(end) };
}
function coordinates(point) {
  return {
    lat: degrees(Math.asin(THREE.MathUtils.clamp(point.y, -1, 1))),
    lon: degrees(Math.atan2(-point.z, point.x))
  };
}
function project({ lat, lon }) {
  return [modulo(lon + 180, 360), 90 - lat];
}
function place(marker, coordinate) {
  marker.toggleAttribute("hidden", !coordinate);
  if (coordinate) {
    const [x, y] = project(coordinate);
    marker.setAttribute("cx", x);
    marker.setAttribute("cy", y);
  }
}
function routePath(arcs) {
  let data = "";
  let previous;
  for (const arc of arcs) {
    const samples = Math.max(2, Math.ceil(degrees(arc.angle) / 1.5));
    for (let i = 0; i <= samples; i++) {
      const [x, y] = project(coordinates(arc.start.clone().applyAxisAngle(arc.axis, arc.angle * i / samples)));
      data += (previous === void 0 || Math.abs(x - previous) > 180 ? "M" : "L") + x.toFixed(2) + " " + y.toFixed(2);
      previous = x;
    }
  }
  return data;
}
function createNavigationMap(panel) {
  const marker = panel.querySelector("#map-marker");
  const destination = panel.querySelector("#map-destination");
  const leg = panel.querySelector("#map-leg");
  const status = panel.querySelector("#map-status");
  const label = panel.querySelector("#site-date-label");
  const date = panel.querySelector("#site-date");
  const overview = panel.querySelector("#map-overview");
  const toggle = panel.querySelector("#show-route");
  const distance = panel.querySelector("#route-distance");
  let arc, point, route;
  function drawOverview() {
    if (!route || !toggle.checked) return;
    overview.setAttribute("d", routePath(route.slice(1).map((stop, i) => flightArc(route[i], stop))));
  }
  toggle.addEventListener("change", () => {
    if (toggle.checked) drawOverview();
    overview.toggleAttribute("hidden", !toggle.checked);
  });
  return {
    setRoute(points, kilometres) {
      route = points;
      distance.textContent = "Home departure \xB7 " + (points.length - 1).toLocaleString() + " stops \xB7 " + kilometres.toLocaleString() + " km";
      distance.hidden = false;
      toggle.closest("label").hidden = false;
      drawOverview();
    },
    atStop(stop, location, construction) {
      if (construction) {
        label.textContent = construction.label;
        date.textContent = construction.date;
      } else {
        label.textContent = stop.category === "Natural" ? "Geological age" : "Site period";
        date.textContent = stop.dateEvidence || "Date unavailable";
      }
      if (!arc) place(marker, location);
    },
    depart(from, to, name) {
      arc = flightArc(from, to);
      leg.setAttribute("d", routePath([arc]));
      leg.removeAttribute("hidden");
      place(destination, to);
      place(marker, from);
      status.textContent = "En route to " + name;
      status.hidden = false;
    },
    update(progress) {
      if (!arc || !panel.open) return;
      point || (point = new THREE.Vector3());
      point.copy(arc.start).applyAxisAngle(arc.axis, arc.angle * progress);
      place(marker, coordinates(point));
    },
    arrive(location) {
      arc = null;
      place(marker, location);
      place(destination, null);
      leg.setAttribute("hidden", "");
      status.hidden = true;
    }
  };
}
export {
  coordinates,
  createNavigationMap,
  earthPoint,
  flightArc
};
