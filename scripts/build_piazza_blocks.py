"""Build metric surrounding blocks with courtyard openings. Requires shapely >=2.1.
Source OpenStreetMap contributors, ODbL https://www.openstreetmap.org/copyright
Heights in metres. Roof hips, colours and facade patterns are illustrative.
"""

import json, sys, math, urllib.request
from pathlib import Path
import xml.etree.ElementTree as ET
from shapely import (
    Polygon,
    Point,
    constrained_delaunay_triangles,
    get_parts,
    box,
    union_all,
)
from shapely.ops import polygonize
from shapely.geometry import LineString


def build(site, lat, lon, bounds, exclude, default, supplement=None):
    src = Path(f"/tmp/masonry{site}.osm")
    if not src.exists():
        urllib.request.urlretrieve(
            "https://api.openstreetmap.org/api/0.6/map?bbox=" + bounds, src
        )
    t = ET.parse(src)
    nodes = {
        n.get("id"): (
            (float(n.get("lon")) - lon) * 111195 * math.cos(math.radians(lat)),
            (lat - float(n.get("lat"))) * 111195,
        )
        for n in t.findall("node")
    }
    ways = {
        int(w.get("id")): [nodes[n.get("ref")] for n in w.findall("nd")]
        for w in t.findall("way")
    }

    def tags(e):
        return {a.get("k"): a.get("v") for a in e.findall("tag")}

    if site in (14961,14962,14963,14967):
        import numpy as np
        from shapely import contains_xy
        # Run build_redwood_canopy.py with these IDs first for Cook County first returns.
        project='NY_NewYorkCity' if site==14967 else 'WI_DaneCo_2017' if site==14963 else 'USGS_LPC_IL_4County_Cook_2017_LAS_2019'
        roof_grid=np.load(f'/tmp/ept-{project}/{site}.npy')
    ornaments = []
    buildings = []
    used = set(exclude)
    for r in t.findall("relation"):
        d = tags(r)
        if not d.get("building") or d.get("type") != "multipolygon":
            continue
        members = [
            (int(m.get("ref")), m.get("role"))
            for m in r.findall("member")
            if m.get("type") == "way"
        ]
        if any(i not in ways or i in used for i, _ in members):
            continue

        def rings(inner):
            return union_all(
                list(
                    polygonize(
                        [
                            LineString(ways[i])
                            for i, role in members
                            if (role == "inner") == inner
                        ]
                    )
                )
            )

        p = rings(False).difference(rings(True))
        if not p.is_empty:
            buildings.append((int(r.get("id")), p, d))
            used.update(i for i, _ in members)
    for w in t.findall("way"):
        i = int(w.get("id"))
        d = tags(w)
        p = ways[i]
        if site in (442,4421) and d.get('building:part') and len(p)>3:
            poly = Polygon(p)
            c = poly.centroid
            if site==4421 and i==339366922:
                buildings.append((i,poly,dict(d,height='13',**{'roof:shape':'flat'})))
            if (site==442 and c.distance(Point(74,-191))<23 or site==4421 and c.distance(Point(2,-128))<24):
                kind=d.get('man_made') or d.get('building:part')
                if kind in ('column','chimney'):
                    ornaments.append([kind,round(c.x,2),round(c.y,2),round(math.sqrt(poly.area/math.pi),2)])
        if site==442 and i==96930225:
            # Cut the open porticos away from the house footprint.
            shell=Polygon(p[:10]+p[12:24]+p[28:]).buffer(0).union(Polygon(ways[931459255]))
            buildings.append((i,shell,dict(d,height='7.4',**{'building:levels':'2'})))
            continue
        if site == 1466 and d.get("barrier") == "wall" and 801345582 <= i <= 802003471:
            buildings.append((i, LineString(p).buffer(.4, join_style=2), d))
        hall_part = site == 78 and i in (335689527,335689529,335689531,335689533,335689534,335689535,335689537)
        if i not in used and (hall_part or d.get("building") or i == 164792284) and len(p) > 3 and p[0] == p[-1]:
            buildings.append((i, Polygon(p).buffer(0), d))
    if site == 192:
        shibam = Polygon(ways[205174837])
        wall = LineString(ways[205174843]).buffer(.85, join_style=2)
        buildings.append((205174843, wall, {}))
    if supplement:
        buildings.extend(supplement(buildings))
    out = []
    known = 0
    for i, geometry, d in buildings:
        if (
            d.get("building")
            in ("roof", "no", "ruins", "construction", "bridge", "canopy", "greenhouse")
            or "location" in d
            and d["location"] == "underground"
        ):
            continue
        for p in get_parts(geometry):
            if (
                not isinstance(p, Polygon)
                or p.area < (2 if site == 1466 and d.get("barrier") == "wall" else 20)
                or p.area > 12000
                or p.centroid.distance(Point(0, 0)) > 245
            ):
                continue
            if site == 395 and p.intersects(box(-98, -75, 34, -18)):
                continue
            p = p.simplify(0.19)

            def number(k):
                try:
                    return float(d[k].replace(" m", "").replace(",", "."))
                except (KeyError, ValueError):
                    return 0

            height = number("height")
            floors = number("building:levels")
            if site in (14961,14962,14963,14967) and not height:
                x0,z0,x1,z1=map(math.floor,p.bounds)
                if max(map(abs,(x0,z0,x1,z1)))<310:
                    zz,xx=np.mgrid[z0:z1+1,x0:x1+1]
                    samples=roof_grid[600-zz,600+xx][contains_xy(p.buffer(-1),xx,zz)]
                    valid=samples[samples>2]
                    if len(valid)>max(12,len(samples)*.55):
                        h25,h50,h75=np.percentile(valid,[25,50,75])
                        if h75-h25<4 and (not floors or abs(h50-3.25*floors)<5):
                            height=round(float(h50),2)
            known += bool(height or floors)
            estimate = default if d.get("estimated") or site in (14661,14662,14664,1466, 948, 1223, 479, 502, 1541, 1671, 1324, 450, 1605, 1551) else default + i % 2
            if site == 192 and shibam.covers(p.centroid) and 45 < p.area < 500:
                # UNESCO NHK World Heritage 100, document 9446. Individual
                # storey counts and wall dimensions are illustrative.
                estimate = 5 + i % 4
            small = p.area < (45 if site == 192 else 60)
            h = height or (floors or (1 if small else estimate)) * 3.25
            if site in (124,189,821,993,566,747,959,995) and d.get("building") in ("church","cathedral") and not height and not floors:
                # Single tall nave. Estimate ridge height from the footprint
                # instead of assigning residential storeys to large churches.
                h = min(18, max(7, math.sqrt(p.area) * .54))
                floors = 1
            if site == 1466 and d.get("barrier") == "wall":
                h, floors = 2.4, 1
            if i in (120248909,120248309,130922311,92060042,100052478):
                h, floors = {120248909:10,120248309:5,130922311:6,92060042:7,100052478:4}[i], 1
            if i == 801345583:
                h, floors = 6, 1
            if i == 82291009:
                h, floors = 13, 2
            if i == 40083567:
                h, floors = 10, 2
            if i == 205174843:
                h = 4.5
            h = min(h, 85)
            # Height tags include the crowns. Profiles are illustrative.
            crowns = {
                264048674: [
                    (0, 1),
                    (0.07, 1.14),
                    (0.4, 0.48),
                    (0.52, 0.41),
                    (0.56, 0.5),
                    (1, 0.01),
                ],
                683613329: [
                    (0, 1),
                    (0.22, 1.12),
                    (0.35, 1.12),
                    (0.36, 0.88),
                    (0.86, 0.88),
                    (0.87, 1),
                    (1, 1),
                ],
                932234325: [
                    (0, 1),
                    (0.14, 1.08),
                    (0.22, 0.74),
                    (0.55, 0.75),
                    (0.79, 0.57),
                    (0.92, 0.35),
                    (1, 0.04),
                ],
            }
            crown = crowns.get(i)
            if h < 2:
                continue
            hip = (
                0
                if d.get("roof:shape", "flat" if site in (119,1268,116,14967,14661,14662,14664,14665,1466, 204, 500, 1202, 1055, 942, 498, 1769, 565, 331, 1058, 1401, 188, 1605, 1551, 192, 1437, 1346, 689, 1042, 1096, 1361) else "")
                == "flat"
                else min(2.2, h * 0.19)
            )
            if p.buffer(-hip * 1.8).is_empty:
                hip *= 0.4
            if crown:
                hip = {264048674: 26, 683613329: 7, 932234325: 8}[i]
            if d.get("roof:shape") == "pyramidal" and not p.interiors and p.equals(p.convex_hull):
                hip = min(h * 0.4, number("roof:height") or min(h * 0.2, math.sqrt(p.area)))
                crown = [(0, 1), (1, 0.01)]
            points = []
            lookup = {}
            edges = []
            tris = []

            def index(x, z, y):
                k = (round(x, 2), round(z, 2), round(y, 2))
                if k not in lookup:
                    lookup[k] = len(points)
                    points.append(k)
                return lookup[k]

            for ring in [p.exterior, *p.interiors]:
                edges.append([index(x, z, h - hip) for x, z in list(ring.coords)[:-1]])
            if crown:
                cx, cz = p.centroid.coords[0]
                prev = edges[0]
                for fraction, radius in crown[1:]:
                    ring = [
                        index(
                            cx + (points[j][0] - cx) * radius,
                            cz + (points[j][1] - cz) * radius,
                            h - hip + fraction * hip,
                        )
                        for j in edges[0]
                    ]
                    for j in range(len(ring)):
                        tris.extend(
                            [
                                prev[j - 1],
                                prev[j],
                                ring[j],
                                prev[j - 1],
                                ring[j],
                                ring[j - 1],
                            ]
                        )
                    prev = ring
                tip = index(cx, cz, h)
                for j in range(len(prev)):
                    tris.extend([prev[j - 1], prev[j], tip])
                out.append(
                    [
                        i,
                        {264048674: 5, 683613329: 8, 932234325: 5, 164792284: 6}.get(i, round(floors or max(1, (h - hip) / 3.25))),
                        points,
                        edges,
                        tris,
                    ]
                )
                continue
            ridge = p.buffer(-hip * 1.8, join_style=2) if hip else p
            for patch in [p.difference(ridge), ridge]:
                for tri in get_parts(constrained_delaunay_triangles(patch)):
                    for x, z in list(tri.exterior.coords)[:3]:
                        tris.append(
                            index(
                                x,
                                z,
                                (
                                    h - hip
                                    if p.boundary.distance(Point(x, z)) < 0.01
                                    else h
                                ),
                            )
                        )
            out.append([i, round(floors or max(1, h / 3.25)), points, edges, tris])
    if site in (442,4421):
        main=next(b for b in out if b[0] in (96930225,339366922))
        main.append(ornaments)
        print('parts',ornaments)
    print(site, len(out), "mapped height or levels", known)
    Path(sys.argv[1], f"blocks-{site}.json").write_text(
        json.dumps(out, separators=(",", ":"))
    )


if __name__=='__main__':
    build(
        174,
        43.773117,
        11.256171,
        "11.252,43.771,11.258,43.775",
        [43768260, 166821303, 251650632],
        4,
    )
    build(
        395,
        43.7235831,
        10.3953435,
        "10.392,43.721,10.399,43.725",
        [22945162, 22945163, 35667218, 35667219, 35667220],
        2,
    )
    # Mapped centres of the named squares and monuments in inspect.js.
    build(810, 43.516962, 16.2512, "16.247100,43.514100,16.254300,43.519700", [], 2)
    build(809, 45.228544, 13.593554, "13.589730,45.225780,13.596930,45.231380", [], 2)
    build(493, 36.444799, 28.227323, "28.223100,36.441800,28.230300,36.447400", [], 2)
    build(978, 39.62443, 19.923782, "19.919400,39.621900,19.926600,39.627500", [], 3)
    build(902, 46.219963, 24.792584, "24.788600,46.216700,24.795800,46.222300", [], 1)
    build(865, 49.8419, 24.0316, "24.028000,49.838700,24.035200,49.844300", [], 3)
    build(500, -12.045936, -77.030568, "-77.034068,-12.048936,-77.027068,-12.042936", [], 2)
    build(863, -2.8973853, -79.0054055, "-79.007970,-2.900411,-79.000970,-2.894411", [1081353723], 2)
    build(309, -12.973124, -38.509905, "-38.513405,-12.976124,-38.506405,-12.970124", [], 2)
    build(204, 23.141773, -82.355647, "-82.357500,23.138000,-82.350500,23.144000", [], 2)
    build(1202, 22.145992, -80.453073, "-80.455500,22.143000,-80.448500,22.149000", [], 1)
    build(1270, 21.379075, -77.918385, "-77.922100,21.375600,-77.915100,21.381600", [], 1)
    build(460, 21.805129, -79.984566, "-79.987500,21.802000,-79.980500,21.808000", [], 1)
    build(285, 10.42324, -75.551256, "-75.554500,10.420400,-75.547500,10.426400", [], 2)
    build(742, 9.240813, -74.424183, "-74.427500,9.237000,-74.420500,9.243000", [], 1)
    build(
        1308, -23.218047, -44.713034, "-44.714500,-23.221000,-44.707500,-23.215000", [], 1
    )
    build(819, 12.1067, -68.9332, "-68.936700,12.103700,-68.929700,12.109700", [], 2)
    build(940, 5.827, -55.153, "-55.156500,5.824000,-55.149500,5.830000", [], 2)
    build(1376, 13.097, -59.616, "-59.619500,13.094000,-59.612500,13.100000", [], 2)
    build(983, 32.381, -64.678, "-64.681500,32.378000,-64.674500,32.384000", [], 1)
    build(451, 6.027, 80.217, "80.213500,6.024000,80.220500,6.030000", [], 1)
    build(1055, -2.269, 40.902, "40.898500,-2.272000,40.905500,-2.266000", [], 2)
    build(1189, 9.309, 42.1378, "42.134300,9.306000,42.141300,9.312000", [], 1)
    build(95, 42.641, 18.109, "18.105500,42.638000,18.112500,42.644000", [], 2)
    build(97, 43.5084, 16.4403, "16.436800,43.505400,16.443800,43.511400", [], 2)
    build(217, 42.659, 27.736, "27.732500,42.656000,27.739500,42.662000", [], 1)
    build(125, 41.1125, 20.795, "20.791500,41.109500,20.798500,41.115500", [], 2)
    build(733, 44.8365, 11.6194, "11.615900,44.833500,11.622900,44.839500", [], 2)
    build(401, 47.9991, 19.588126, "19.584626,47.996100,19.591626,48.002100", [], 1)
    build(618, 48.4595, 18.893, "18.889500,48.456500,18.896500,48.462500", [], 1)
    build(942, 37.309, 26.5475, "26.544000,37.306000,26.551000,37.312000", [], 1)
    build(569, 40.705, 19.949, "19.945500,40.702000,19.952500,40.708000", [], 1)
    build(1245, 43.9355, 12.447, "12.443500,43.932500,12.450500,43.938500", [], 2)
    build(498, 35.827, 10.638, "10.634500,35.824000,10.641500,35.830000", [], 1)
    build(1769, 36.8705, 10.3478, "10.344300,36.867500,10.351300,36.873500", [], 1)
    build(565, 36.784, 3.059, "3.055500,36.781000,3.062500,36.787000", [], 2)
    build(331, 31.626, -7.989, "-7.992500,31.623000,-7.985500,31.629000", [], 1)
    build(1058, 33.2566, -8.5016, "-8.505100,33.253600,-8.498100,33.259600", [], 1)
    build(1401, 34.0314, -6.8359, "-6.839400,34.028400,-6.832400,34.034400", [], 1)
    build(188, 32.4904, 3.6708, "3.667300,32.487400,3.674300,32.493400", [], 1)
    build(948, 15.8775, 108.328, "108.324500,15.874500,108.331500,15.880500", [], 2)
    build(1223, 5.4163, 100.3377, "100.334200,5.413300,100.341200,5.419300", [], 2)
    build(479, 19.8924, 102.138, "102.134500,19.889400,102.141500,19.895400", [], 1)
    build(502, 17.5724, 120.388, "120.384500,17.569400,120.391500,17.575400", [], 2)
    build(1541, 24.4453, 118.068, "118.064500,24.442300,118.071500,24.448300", [], 2)
    build(1671, -7.805, 110.364, "110.360500,-7.808000,110.367500,-7.802000", [], 1)
    build(1324, 36.5388, 128.518, "128.514500,36.535800,128.521500,36.541800", [], 1)
    build(450, 7.294, 80.641, "80.637500,7.291000,80.644500,7.297000", [], 2)
    build(1605, 26.9238, 75.8267, "75.823200,26.920800,75.830200,26.926800", [], 2)
    build(1551, 23.023, 72.591, "72.587500,23.020000,72.594500,23.026000", [], 2)
    build(192, 15.92668, 48.6261, "48.623100,15.923600,48.630100,15.929600", [], 1)
    build(1437, 36.1912, 44.0094, "44.005900,36.188200,44.012900,36.194200", [], 1)
    build(1346, 38.08, 46.293, "46.289500,38.077000,46.296500,38.083000", [], 1)
    build(689, 32.04, 35.727, "35.723500,32.037000,35.730500,32.043000", [], 2)
    build(1042, 32.9215, 35.069, "35.065500,32.918500,35.072500,32.924500", [], 2)
    build(1096, 32.079, 34.775, "34.771500,32.076000,34.778500,32.082000", [], 3)
    build(1361, 21.485, 39.187, "39.183500,21.482000,39.190500,21.488000", [], 3)
    build(973, 49.293, 21.276, "21.272500,49.290000,21.279500,49.296000", [], 2)
    build(78, 39.9488512, -75.1500409, "-75.153540,39.945850,-75.146540,39.951850", [25271595], 3)
    build(1468, 40.6191752, -75.3808411, "-75.384341,40.616175,-75.377341,40.622175", [], 2)

    build(1466,29.3616706,-98.4800001,"-98.483500,29.358670,-98.476500,29.364670",[368488495],1)
    build(14661,29.3905625,-98.4922304,"-98.4957304,29.3875625,-98.4887304,29.3935625",[],1)
    build(14662,29.317886,-98.450172,"-98.453672,29.314886,-98.446672,29.320886",[],1)
    build(14664,29.3322251,-98.4561201,"-98.4596201,29.3292251,-98.4526201,29.3352251",[],1)
    build(14665,29.4258433,-98.4878179,"-98.4913179,29.4228433,-98.4843179,29.4288433",[],3)
    build(442,38.0086,-78.4532,"-78.45670,38.00560,-78.44970,38.01160",[],1)
    build(4421,38.0345,-78.5034,"-78.5069,38.0315,-78.4999,38.0375",[1042675571],2)
    build(14961,41.7898088,-87.5959819,"-87.5995,41.7868,-87.5925,41.7928",[125667497],3)
    build(14962,41.8884228,-87.7968426,"-87.8004,41.8854,-87.7933,41.8914",[25885395],2)
    build(14963,43.0595292,-89.4417138,"-89.4452,43.0565,-89.4382,43.0625",[411719928],1)
