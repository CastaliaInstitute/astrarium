# Painted Places

From the repository root, run `python3 landscapes/serve.py` and open
[the local atlas](http://127.0.0.1:8734/landscapes/). Select **Fly into painting**.
The viewer requires WebGL 2 and HTTP for ES modules and texture access.
A static deployment must also serve the two Three.js files in `parent-pwa/vendor`.

Drag to pan, use W/S or scroll to travel, or scrub with the slider on touch screens.
Start flight animates a 24-second approach. Reset restores the original composition.

Each image is projected onto a subdivided surface along camera rays. Bright pixels
in the depth PNG represent nearer surfaces. Depth is relative and inferred from
visual cues. Silhouettes can stretch, and hidden surfaces cannot be recovered.
Geographic pins do not determine the camera pose or geometry.

## Adding a work

Append a feature in collection.js with coordinates in longitude, latitude order.
Save the reproduction as images/ID.jpg and the matching depth as depth/ID.png.
Keep feature order stable for existing flight links. Record artwork and image
sources in the feature properties.

To regenerate all depth maps locally, install numpy, pillow and onnxruntime.
Download the [quantized ONNX weights](https://huggingface.co/onnx-community/depth-anything-v2-small/blob/main/onnx/model_quantized.onnx)
for [Depth Anything V2 Small](https://huggingface.co/depth-anything/Depth-Anything-V2-Small-hf).
Run `python3 landscapes/depth.py /path/to/model_quantized.onnx`. The browser
only needs the resulting PNGs. No model or inference service is needed during flight.

## Reality View

Run `python3 landscapes/build_viewer.py` after changing the collection, artwork,
depth maps or flight code. It copies the static viewer into parent-pwa/landscapes
and creates the module used by the Art tab. Open
`saucer-world.html?camera=reality&atlas=art` on the dashboard to test it.
The Art tab uses the Reality View canvas and render loop. The dashboard loads
painting-flight.js, which saves the active camera and pauses world simulation.
Fly in or press Space for the guided flight. W/S or scroll to change distance,
drag or use the arrow keys to steer. Original rewinds. Escape returns to Art.

The first frame uses the complete sRGB reproduction with tone mapping disabled.
Architectural paintings use parent-pwa/painted-village.js. The renderer
projects the reproduction from the opening eye point onto the whole scene.
As the camera advances, each face reveals its own material. Side and rear
walls, doors, windows, roofs, tree groups, terrain and buildings beyond the
frame are interpretations informed by the painting. The routes table defines
the horizon, focal building and source samples in the study grid.

Fly in follows the guided turn. Select Roam to fly independently. Drag to look,
use W/S or scroll to move, and A/D to strafe. Route returns to the guide.
Roam has an outer distance limit but no wall collision or interior modeling.

Niagara and The Great Wave use relief in painted-terrain.js.
Model switches those works to shaded geometry. Original restores the opening
composition in either view. The standalone fly.html is a single-surface preview.

## Direct Reality View links

Use the dashboard’s Copy link control to copy the selected painting or mission.
The generated URL contains a stable key and omits the current camera movement,
transient settings, location parameters and soundtrack files.

- [View of Delft](https://astrarium.castalia.institute/lcars/saucer-world.html?mission=art-view-of-delft) opens at the beginning of the painting flight.
- [Giza](https://astrarium.castalia.institute/lcars/saucer-world.html?mission=giza) selects the mission and sets the course without starting the soundtrack.
- [Mars](https://astrarium.castalia.institute/lcars/saucer-world.html?mission=place-planet-mars) selects a destination from the navigation catalog.

Custom mission keys resolve in the browser profile where the mission was saved.
For new paintings, add a stable slug to parent-pwa/mission-links.js keyed by image
ID. Keep existing slugs unchanged so shared links survive title edits and reordering.

## Panoramic backgrounds

The seven files in parent-pwa/landscapes/horizons are AI-generated landscape
extensions inspired by their corresponding source paintings. They are WebP
runtime textures. Keep them with the dashboard when deploying. They do not
replace the original reproductions. The village shader projects the original
from the opening viewpoint, then blends the ground into the matching panoramic
skyline. The panorama wraps once with a feathered seam and a separate zenith
projection. To add a scene, use the numeric image ID for the panorama filename
and tune horizonHeight against the painted skyline in painted-village.js.

## Nautilus departure

A mission link opens on the original artwork. Fly in starts a 32-second guided
sequence in Reality View. The camera approaches the shared vehicle on Monument
driveway, follows liftoff, and warps to the painting. After the unobstructed
arrival the ship enters the painted scene. Original rewinds to the preview.

The slider covers the entire guided timeline. If the driveway elevation asset
cannot load, the guide skips to the painting. The launch module temporarily
reparents the existing hull and restores it on return. Roam keeps the ship
in view. Model remains an inspection view for relief scenes.

## Mountain and valley flights

The elevation scenes use modern Mapzen Terrain Tiles resampled into local
square grids. Each value is a signed little-endian 16-bit height in meters.
Rows run north to south, columns west to east. The entries in sites.json
give latitude, longitude, width in kilometers, zoom and sample count per side.
Rebuild with `python3 landscapes/build_terrain.py` after installing NumPy and
Pillow. The script needs curl and network access. Attribution is in
parent-pwa/landscapes/terrain/credits.html.

Fine Wind, Clear Morning, The Heart of the Andes, Dwelling in the Fuchun
Mountains, The Oxbow and Golden Summer use these grids. The elevations are
vertically exaggerated for flight. The camera path, vegetation, snow and water
colors are illustrative. Low-lying terrain approximates water and does not
reconstruct historic shorelines. The opening viewpoint is aligned artistically.

Drag horizontally on the guided route to circle the terrain and vertically to
adjust height. In Roam, drag to look and use Forward or W/S to fly, A/D to
strafe. Route restores the guided view. The ship and camera sample the terrain
mesh for clearance. If the grid fails to load, the original relief mode is used.
