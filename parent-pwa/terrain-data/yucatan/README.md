# Yucatán surface terrain

Use `saucer-world.html?tour=yucatan` to fly over Chan Hol or `?tour=gliht` for the measured strip. The Explore Yucatán menu connects the flights to `?landmark=chan-hol&camera=reality`.

* **Chan Hol** uses a 193 × 193 sample crop of [Mapzen Skadi N20W088](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N20/N20W088.hgt.gz), one arcsecond spacing. See [terrain attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). This regional elevation grid cannot resolve the opening. The small entrance, water and underground sections are illustrative. The [Open Caves location](https://opencaves.org/caves/-KPZkVGOjIHwy7bURUrt) is approximate.
* **Tulum south** uses a 256 × 256 m crop of the 1 m bare-earth grid OutYuc_GLAS_l1s447, reprojected from UTM 16N to WGS84 with bilinear sampling. Britton, B. (2026). [G-LiHT Yucatan East 2013, Reprocessed Ground Points, DEMs and Visualizations](https://doi.org/10.5069/G9TH8JX9). NASA Goddard Space Flight Center, distributed by OpenTopography under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Surface colors are illustrative.

Run `python3 scripts/build_yucatan.py` from the repository root with numpy, rasterio, pyproj and shapely >=2.1. It checks both OpenTopography raster footprints and builds the two GeoTIFFs. The nearest eastern footprint boundary is about 6.21 km from the catalog location. The displayed square is inside the strip, about 6.6 km east of the cave.

## Chan Hol to El Castillo

Select **El Castillo via Xibalba** in the Chan Hol dive. The slider follows the modeled route, so its fraction does not measure geographic distance. **Skip to Fae** advances to the end of the traced passage. **Arrive beneath El Castillo** skips the rest of the fictional crossing. Leaving the route playing performs both transitions automatically.

1. The north passage follows the hand-traced plan from CE toward the Cha-Ac connection on [AMCS map 1733](https://www.mexicancaves.org/maps/1733.pdf). The transition marks the end of this trace, not the limit of exploration. Depth, passage cross-sections, rock placements and interpolated curves are estimates. This model is unsuitable for dive navigation.
2. Xibalba compresses the geographic gap into a fictional underwater passage. The violet light and luminous particles mark the Fae segment. No surveyed route to Chichén Itzá is implied.
3. The destination reuses Astrarium’s inferred chamber beneath El Castillo. [Chávez et al. (2018)](https://www.geofisica.unam.mx/assets/ch-vez_et_al-2018-scientific_reports-%281%29.pdf) describe the electrical resistivity evidence for the karst cavity. The shape and water level shown here are illustrative.

The [CINDAQ 2025 report](https://www.cindaq.org/wp-content/uploads/2026/02/CINDAQ-Report-2025-EN-LD.pdf#page=25) and [UC San Diego’s Hoyo Negro gallery](https://hoyonegro.ucsd.edu/digital-documentation/) provided visual references for rubble, overhangs and mineral formations. All cave details are procedural. No scans, photos or textures from those collections are distributed with the route.

Run `node scripts/check_chan_hol.mjs` to verify route geometry and the boundary.
