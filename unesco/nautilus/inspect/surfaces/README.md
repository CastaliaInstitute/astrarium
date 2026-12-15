# Laser survey reconstructions

The Taos and Mesa Verde GLBs are adaptations under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). They preserve metre units and use filtered scan colours. Locations are approximate. Use the original surveys for measurement.

* [Taos Pueblo](https://doi.org/10.26301/yva5-pc90) by Nolte Engineering, URC Ventures and CyArk via Open Heritage 3D. The North House and South House models use separate 20 cm grids. The reconstruction interpolates missing roof areas, filters spikes and tapers the scan perimeter into the terrain. Overhangs and vertical walls have limited fidelity.
* [Mesa Verde](https://doi.org/10.26301/5vwp-yh91) by CyArk, Texas Tech University, University of California at Berkeley and INSIGHT via Open Heritage 3D. The Spruce Tree House model uses screened Poisson reconstruction with distance trimming, component filtering and an illustrative dark backing in the recess. The ground join is estimated visually. This is a partial scan of Spruce Tree House, distinct from Cliff Palace.

## Elephanta Caves

[Realitycapture.in’s scan of the Main Cave panels](https://sketchfab.com/3d-models/elephanta-caves-mumbai-india-b3152003546c44e49b7e0d5bcedd6193) is distributed separately under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The preview averages vertex colours and shading normals over 28 neighbouring samples and uses meshopt compression. It retains the original 1,678,638 triangles. The simulator brightens the material for inspection.

## Westminster

The simulator uses a 600 × 700 sample crop from the [Environment Agency 2022 Lidar Composite via OpenTopography](https://doi.org/10.5069/G99K48GP), under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). The one-metre British National Grid surface is centred at easting 530300, northing 179550. The preview retains the full grid with meshopt compression. The simulator projects aerial imagery onto the surface at runtime.

## Northern Spain

The Bilbao, Vitoria-Gasteiz, Ziortza, San Adrián and Vizcaya previews are derived from [geoEuskadi elevation products](https://www.euskadi.eus/gobierno-vasco/atencion-ciudadania-servicios-digitales/-/servicio-de-informacion-raster-de-pendientes-orientaciones-y-elevaciones-de-la-capv/) by Eusko Jaurlaritza – Gobierno Vasco under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The one-metre surface grids are cropped and meshopt compressed. The simulator adds aerial imagery at runtime. The northern routes include four sample locations. San Adrián shows the mountain approaches only.

For [Vizcaya Bridge](https://whc.unesco.org/en/list/1217/), the deck returns in the terrain grid were removed and the river surface interpolated. The steel reconstruction uses a roughly 160 m span following the two groups of tower returns and the measured deck height. Individual lattice members, cable profiles, colours and the midspan position of the ferry are illustrative. The simulator blends nearby water over the displaced aerial image of the deck.

## Airborne laser survey surfaces

The [survey attribution table](lidar-sources.csv) identifies each source, its licence, creator, original asset checksum, derived file checksum, grid spacing and triangle count. The simulator uses these derived GLBs in place of the raw point previews. The archive originals remain unchanged.

For each grid the highest return in each cell is retained, isolated high and low returns are filtered, small gaps are filled using nearest samples and the resulting field is lightly smoothed. Triangles across longer gaps are omitted. Grid spacing describes the output sampling interval, not the positional accuracy. Survey coordinates and horizontal scale are preserved and the vertical centre is recomputed after filtering. Aerial colour is projected at runtime. These are top surfaces and cannot resolve vertical façades, underground passages, overhangs or the underside of bridges.
