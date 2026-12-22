"""OSM historic centres. Coordinates at mapped features, bounds in WGS84."""
from build_piazza_blocks import build

# site, focus, fallback storeys, extract centre
centres = [
    (124,-20.385414,-43.503625,2,-20.3854,-43.5036),
    (189,-8.013827,-34.849104,1,-8.0137,-34.8509),
    (821,-2.529471,-44.305913,2,-2.52945,-44.3062),
    (993,-15.934308,-50.14051,1,-15.934,-50.14),
    (566,-19.0479,-65.25952,2,-19.04799,-65.25959),
    (747,-34.471424,-57.850953,1,-34.4712,-57.851),
    (959,-33.038283,-71.628326,3,-33.0387,-71.6282),
    (995,-31.418284,-64.187135,2,-31.4184,-64.18725),
]
if __name__ == '__main__':
    for site,lat,lon,floors,y,x in centres:
        bounds = ','.join(f'{n:.6f}' for n in (x-.0048,y-.0044,x+.0048,y+.0044))
        build(site,lat,lon,bounds,[],floors)
