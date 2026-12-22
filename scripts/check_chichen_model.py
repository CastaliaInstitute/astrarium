# /// script
# requires-python = ">=3.11"
# dependencies = ["trimesh>=4.10", "numpy","shapely>=2.1"]
# ///
"""Check the exported GLB's physical dimensions, axes and route clearance."""
import json
from pathlib import Path
import numpy as np
import trimesh as tm
from shapely import LineString, Polygon

out=Path(__file__).resolve().parents[1]/"artifacts/chichen"
scene=tm.load_scene(out/"chichen-itza.glb")
route=json.loads((out/"route.json").read_text())
trail=LineString(route['walk'])
checks={}
for name,obj in scene.geometry.items():
    assert np.isfinite(obj.vertices).all(),name
    if name=="Cenote Sagrado | limestone":
        points=obj.vertices[np.isclose(obj.vertices[:,1],.02)][:,[0,2]]
        rim=Polygon(points)
        assert rim.is_valid
        checks["rim_width_m"]=np.ptp(points[:,0])
        checks["walk_center_clearance_m"]=trail.distance(rim)
    if name=="Cenote Sagrado | water":
        assert np.allclose(obj.vertices[:,1],-22)
        checks["water_level_m"]=obj.bounds[1,1]
    if name=="El Castillo":checks["temple_height_m"]=obj.extents[1]
    if name.startswith('MM74'):
        checks['touchdown_error_m']=np.linalg.norm(obj.bounds.mean(axis=0)[[0,2]]-route['airport'])
checks['walk_length_m']=trail.length
print(json.dumps(checks,indent=2))
assert abs(checks['rim_width_m']-60)<.01
assert checks['water_level_m']==-22
assert checks['walk_center_clearance_m']>2
assert abs(checks['temple_height_m']-30)<.02
assert checks['touchdown_error_m']<.01
assert abs(trail.length-route['distance'])<.01
