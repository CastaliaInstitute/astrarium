"""Load one-metre 3DEP elevation for earthworks or national parks."""
import json, sys, math
from pathlib import Path
import numpy as np
import rasterio
from rasterio.warp import transform, reproject, Resampling
from rasterio.transform import from_origin
from rasterio.windows import Window
from concurrent.futures import ThreadPoolExecutor
out=Path(sys.argv[1])
models=json.loads(Path(__file__).with_name('heritage-models.json').read_text())
anchors=json.loads((out.parent/'anchors.json').read_text())
districts = '--districts' in sys.argv
parks = '--parks' in sys.argv
ohio={str(16890+i):name for i,name in enumerate(('great-circle-earthworks','high-bank-works','hopeton-earthworks','hopewell-mound-group','mound-city','octagon-earthworks','seip-earthworks'),1)}
def build(site):
    missions={'14661':'concepcion','14662':'espada','14664':'san-juan','14665':'valero'}
    if site in ('134','1341'):
        m=next(v for v in models['134'] if v['filename'].startswith('redwood-fern' if site=='134' else 'redwood-tall'))
    elif site=='14967':
        url='https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/NY_CMPG_2013/TIFF/USGS_one_meter_x58y452_NY_CMPG_2013.tif'
        m=dict(filename='guggenheim-usgs-terrain-1m.glb',terrain=dict(raster=url))
        anchors[m['filename']]=dict(lon=-73.959,lat=40.78295,elevationMetres=None)
    elif site in ('14965','14966'):
        m=next(v for v in models['1496'] if v['filename'].startswith('hollyhock-' if site=='14965' else 'taliesin-west-'))
    elif site in ('14963','14964'):
        m=next(v for v in models['1496'] if v['filename'].startswith('herbert-jacobs-' if site=='14963' else 'taliesin-usgs-'))
    elif site in ('14961','14962'):
        m=next(v for v in models['1496'] if v['filename'].startswith('robie-' if site=='14961' else 'unity-'))
    elif site in ('442','4421'):
        m=next(v for v in models['442'] if v['filename'].startswith('monticello-' if site=='442' else 'university-'))
    elif site in ('353','3531'):
        m=next(v for v in models['353'] if v['filename'].startswith('aztec-' if site=='353' else 'chaco-'))
    elif site in ohio:
        m=next(v for v in models['1689'] if v['filename']==ohio[site]+'-usgs-terrain-1m.glb')
    elif site in missions:
        m=next(v for v in models['1466'] if v['filename'].startswith('mission-'+missions[site]+'-'))
    else: m=next((v for v in models[site] if v['filename'].startswith('mission-san-jose-')),models[site][0])
    a=anchors[m['filename']]
    lon,lat=a['lon'],a['lat']
    if site=='442': lon,lat=-78.4532,38.0086
    if site=='4421': lon,lat=-78.5034,38.0345
    if site=='353': lon,lat=-107.99970,36.83512
    if site=='3531': lon,lat=-107.96161073,36.06065167
    if site=="14662" : lon,lat=-98.450172,29.317886
    if parks:
        lon,lat={'134':(-124.06015,41.40328),'1341':(-124.01198,41.20961),'28':(-110.8281464,44.4604641),'354':(-113.54051058,48.68890487),
                 '151':(-123.9260605,47.8592749),'150':(-86.1061,37.1872902)}[site]
    url=m['terrain']['raster']
    sources=[url]
    if site=='14965': sources.append(url.replace('x38y378','x37y378'))
    if site=='14963': sources.append(url.replace('x30y478','x30y477'))
    if site=='14964': sources.append(url.replace('x25y479','x24y479'))
    if site=='14961': sources.append(url.replace('x45y463','x44y463'))
    if site=='442': sources.append(url.replace('y421','y422'))
    if site=='1466': sources.append(url.replace('x55y325','x54y325'))
    if site in ('14661','14665'): sources.extend([url.replace('x54','x55'),url.replace('y326','y325'),url.replace('x54y326','x55y325')])
    if site=='198':
        sources.extend([url.replace('16_x23','15_x75'),url.replace('IL_10CountyNRCS_D23','IL_HicksDome_FluorsparDistrict_2019_D19')])
    grid=np.full((1201,1201),np.nan,dtype='<f4')
    for url in sources:
      with rasterio.open('/vsicurl/'+url) as src:
        x,y=transform('EPSG:4326',src.crs,[lon],[lat])
        row,col=src.index(x[0],y[0])
        window=Window(col-644,row-644,1289,1289)
        data=src.read(1,window=window,masked=True,boundless=site.startswith("1466") or site in ("442","14961","14963","14964","14965"))
        print(site,data.shape,data.mask.sum()); assert data.shape==(1289,1289)
        step=180/(math.pi*6371008.8)
        dx=step/math.cos(math.radians(lat))
        patch=np.empty_like(grid)
        reproject(data.data,patch,src_nodata=src.nodata,src_transform=src.window_transform(window),src_crs=src.crs,
            dst_crs='EPSG:4326',dst_transform=from_origin(lon-600.5*dx,lat+600.5*step,dx,step),
            resampling=Resampling.bilinear,dst_nodata=np.nan)
        np.copyto(grid,patch,where=np.isnan(grid))
        if np.isfinite(grid).all(): break
    print(site,'uncovered',np.isnan(grid).sum())
    assert np.isfinite(grid).all() and 0<grid.min()<grid.max()<3000
    if site=='354':
        # USGS hydro-flattened the entire island. Blend up to the OSM spot
        # elevation inside the shoreline. The interior slope is illustrative.
        import xml.etree.ElementTree as ET
        from urllib.request import urlopen
        from rasterio.features import rasterize
        osm=ET.parse(urlopen('https://api.openstreetmap.org/api/0.6/way/82796236/full'))
        points={n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in osm.findall('node')}
        polygon=[points[n.get('ref')] for n in osm.findall('way/nd')]
        island=rasterize([({'type':'Polygon','coordinates':[polygon]},1)],out_shape=grid.shape,
            transform=from_origin(lon-600.5*dx,lat+600.5*step,dx,step))
        assert island[600,600] and grid[600,600]<1368
        elevation=float(osm.find("way/tag[@k='ele']").get('v'))
        weight=island.astype(float)
        for _ in range(4):
            weight=(weight+sum(np.roll(weight,d,axis) for d in [-1,1] for axis in [0,1]))/5
        grid+=(elevation-grid)*weight
    file=('district-' if districts else 'park-' if parks else 'earthwork-')+site+'.f32'
    grid[::-1].tofile(out/file)
    j,i=np.unravel_index(grid.argmax(),grid.shape)
    print(site,'old',a['elevationMetres'],'min max',grid.min(),grid.max(),'peak',i-600,j-600,'checks',grid[600,600],grid[400,600],grid[600,800],flush=True)
    return dict(lon=lon,lat=lat,url='surfaces/'+file,west=lon-600*dx,south=lat-600*step,lonStep=dx,latStep=step,width=1201,height=1201,blendCells=145,sources=sources[:sources.index(url)+1])
ids=['78','1468','1466','14661','14662','14664','14665','353','3531','442','4421','1496','14961','14962','14963','14964','14965','14966','14967'] if districts else ['28','151','354','150','134','1341'] if parks else ['198','1435','1689',*ohio]
if '--append' in sys.argv:
    assert districts
    ids=sys.argv[sys.argv.index('--append')+1:]
with ThreadPoolExecutor(3) as pool:
    grids=dict(zip(ids,pool.map(build,ids)))
if '--append' in sys.argv:
    grids={**json.loads((out/'districts.js').read_text().split(' = ')[1].strip(';\n')),**grids}
name='districts' if districts else 'parks' if parks else 'earthworks'
(out/(name+'.js')).write_text('export const '+name+' = '+json.dumps(grids,indent=2)+';\n')
