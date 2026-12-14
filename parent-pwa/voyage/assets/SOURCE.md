# Human Reference Atlas

The GLB models and aorta.json are derived from **3D Reference Organ Set for Female, v1.10**, Kristen Browne and Heidi Schlehlein, HuBMAP Human Reference Atlas 3D Reference Object Library. The original reference is based on the Visible Human Female.

- [Dataset DOI](https://doi.org/10.48539/HBM637.DWBM.744)
- [Source GLB](https://cdn.humanatlas.io/digital-objects/ref-organ/united-female/v1.10/assets/3d-vh-f-united.glb)
- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

Changes include splitting the reference mesh into layers, selecting supported organs, mesh simplification, and Meshopt compression. The aorta.json file contains centers and median radii of planar intersections with the source aorta meshes in the original coordinate system, measured in meters. The flight view sweeps a smoothed illustrative lumen through those samples.

With NumPy and gltfpack 1.3 installed, regenerate the assets with:

    python3 scripts/build_voyage_atlas.py /path/to/3d-vh-f-united.glb parent-pwa/voyage/assets

## Full skeleton and peripheral vessels

The aligned skeleton and cardiovascular meshes in `limb-bones.glb` and `limb-vessels.glb` are derived from the [Z-Anatomy project](https://github.com/Z-Anatomy/Models-of-human-anatomy) by Gauthier Kervyn and contributors, based in part on BodyParts3D by DBCLS. These adapted meshes are distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes include filtering the anatomy collections, converting curves to meshes, simplification and Meshopt compression. The skeleton and vessels retain the common Z-Anatomy pose.

## Flight and microscopic illustrations

The continuous digestive passage follows the major structures described by [NIDDK](https://www.niddk.nih.gov/health-information/digestive-diseases/digestive-system-how-it-works). Its geometry and travel distances are illustrative. Microbiome scenes depict relative differences in the density of microbes with illustrative particles. See [Microbiota in the Gastrointestinal Tract](https://pmc.ncbi.nlm.nih.gov/articles/PMC6313343/). The digestive route embeds the official Sketchfab viewer for [Realistic Human Stomach](https://sketchfab.com/3d-models/realistic-human-stomach-e0f1952de7204654ba469c3e887a029b) by neshallads on Sketchfab.

## Bacterial cells and matter

The bacterial interiors show generic cell structures described in [OpenStax Microbiology](https://openstax.org/books/microbiology/pages/3-3-unique-characteristics-of-prokaryotic-cells). Specimen colors and relative abundances are illustrative. The molecular close-ups reference [OpenStax molecular geometry](https://openstax.org/books/chemistry-atoms-first-2e/pages/5-2-hybrid-atomic-orbitals), [OpenStax quantum theory](https://openstax.org/books/chemistry-atoms-first-2e/pages/3-3-development-of-quantum-theory), and [CERN subatomic particles](https://home.cern/science/physics/subatomic-particles/). The normalized display scales keep selectable structures visible across changes in magnification.

## Electron micrograph surface textures

The rod material uses surface patches from the [NIAID Rocky Mountain Laboratories E. coli micrograph](https://commons.wikimedia.org/wiki/File:EscherichiaColi_NIAID.jpg) (NIAID, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)). The coccus material uses patches from the [CDC Public Health Image Library micrograph 10046](https://wwwn.cdc.gov/phil/Details.aspx?pid=10046) (CDC / Janice Haney Carr, U.S. public domain). Patches were converted to grayscale, flattened for lighting, tiled with blended seams, and used to derive an illustrative tangent-space normal map. The textures depict representative surface detail. The color, relief depth, and appearances across species are interpreted for the simulator.

The DNA close-up illustrates complementary base pairing using the [NHGRI Base Pair glossary](https://www.genome.gov/genetics-glossary/Base-Pair). The adenine detail shows an isolated base and follows the [PubChem adenine structure](https://pubchem.ncbi.nlm.nih.gov/compound/Adenine).

The illustrative whole chromosome follows the structural features in the [NHGRI Chromosome glossary](https://www.genome.gov/genetics-glossary/Chromosome). The atomic DNA view uses the experimental B-DNA dodecamer from [RCSB PDB 1BNA](https://www.rcsb.org/structure/1BNA). The cell and organelle microrelief is procedural.

## Origins and Earth through time

The illustrated stellar and prebiotic stages follow [NASA Astrobiology’s account of where life’s elements come from](https://science.nasa.gov/astrobiology/learning-resources/alp/where-lifes-building-blocks-come-from/) and its [discussion of the RNA world hypothesis](https://science.nasa.gov/astrobiology/learning-resources/alp/life-competes-and-evolves/). The visualized scales and rates are illustrative. The folded RNA and protocell are conceptual models.

The modern Grand Canyon terrain combines [USGS 3DEP elevation](https://www.usgs.gov/3d-elevation-program) on a 769 × 769 mesh with [USGS National Map aerial imagery](https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer) on the same 18 km grid. The rewind fills the surveyed canyon to illustrate relative incision. It is informed by the [NPS Grand Canyon geology inventory](https://irma.nps.gov/DataStore/FileSource/Get/2279886?filename=GRCA_GRI_Report_2020.pdf#page=20). The camera follows the surveyed river valley in the Grand Canyon and then the Colorado River’s generalized present-day course from [Natural Earth river and lake centerlines](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/). It leaves the river near Grand Junction and descends into a Late Jurassic floodplain reconstruction anchored to Riggs Hill. Regional terrain elevation and surface cover change as the geographic route rewinds. This interpolation illustrates landscape change between eras. A contiguous Colorado Plateau grid covering 113.35°W–107.55°W and 35.20°N–39.93°N connects the two detailed sites using [USGS 3DEP elevation](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer) and [National Map aerial imagery](https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer). Regional and local elevation grids share a common vertical datum. The wide terrain and detailed river corridor share the same reconstructed elevation and surface palette. Vegetation placement and river shape are illustrative. The reconstruction is informed by the [NPS Morrison Formation fossil inventory](https://irma.nps.gov/DataStore/FileSource/Get/2303613?filename=COLM_paleontology_inventory_2024_public.pdf#page=72). Creature meshes are [Brachiosaurus](https://mint.gg/free-3d-models/brachiosaurus) and [Stegosaurus](https://mint.gg/free-3d-models/stegosaurus) from Mint, CC0.

### Chicxulub

[Collins et al. (2020)](https://doi.org/10.1038/s41467-020-15269-x) infer a 45–60° northeast approach. The demonstration uses 60° and a surface-relative impact speed of 20 km/s, adds Earth's rotation, and integrates backward in an Earth-centered inertial frame. At Earth's sphere of influence it switches to solar gravity. An assumed Earth orbital phase produces an example bound orbit that reaches 3.03 AU. [Nesvorný et al. (2021)](https://doi.org/10.1016/j.icarus.2021.114621) estimate a likely source beyond 2.5 AU from a population model. The prototype omits atmosphere drag and lunar and planetary perturbations. It uses modern [NASA Blue Marble imagery](https://visibleearth.nasa.gov/collection/1484/blue-marble) to locate the impact region. Rock shapes, sizes in the belt view, and the flight of Nautilus are illustrative.

### Full human reference chromosome

The model represents human chromosome 21 from the [T2T-CHM13 v2.0 reference assembly](https://www.ncbi.nlm.nih.gov/nuccore/NC_060945.1). The packed sequence in `chr21-chm13.bin` contains all 45,090,682 nucleotide bases and uses the UCSC encoding `T=0 C=1 A=2 G=3`, high bits first. The bytes are extracted from the chr21 record of the [UCSC hs1 twoBit archive](https://hgdownload.soe.ucsc.edu/goldenPath/hs1/bigZips/hs1.2bit). The folded chromosome and bend of an inspected DNA segment are illustrative. The HBB, ACTB, and MT-CO1 alternatives in the base viewer are separate GRCh38 samples from the [UCSC sequence API](https://genome.ucsc.edu/goldenPath/help/api.html).

### Planetary flight sky

Nautilus flight views and the reel's asteroid, Jupiter, and Saturn shots use 40,000 bright Gaia DR3 stars. The catalog file and its archive query are in `sky/gaia-dr3-bright.f32` and `sky/gaia-dr3-bright.json`. The sky uses measured celestial directions. Where the spacecraft can fly through the catalog in three dimensions, distances use the subset with parallax signal-to-noise greater than five. The Whirlpool sequence retains the telescope's observed field. Jupiter's clouds use the [Cassini PIA07782 mosaic](https://science.nasa.gov/photojournal/cassinis-best-maps-of-jupiter-cylindrical-map/) credited to NASA/JPL/Space Science Institute.

### Solar arrival

The solar approach uses the measured Gaia background and a colorized visible-surface disk from [NASA SDO/HMI on 10 May 2024 at 12:00 UTC](https://sdo.gsfc.nasa.gov/assets/img/browse/2024/05/10/20240510_120000_4096_HMIIC.jpg). The image maps the visible hemisphere. The travel timing and transition from the photosphere into the stellar interior are illustrative.

## Primordial pool and digestive flight

The volcanic landscape, water, and descent are an illustrative reconstruction. Damer and Deamer describe a hypothesis in which terrestrial volcanic pools support origin-of-life chemistry. The coastal setting and the transition to the RNA scene are interpretive. [The Hot Spring Hypothesis for an Origin of Life](https://pmc.ncbi.nlm.nih.gov/articles/PMC7133448/)

The digestive lumen is a procedural reconstruction registered to the existing HuBMAP atlas. Tissue relief, the route between organs, and microbe sizes are illustrated for navigation. [NIDDK Digestive System](https://www.niddk.nih.gov/health-information/digestive-diseases/digestive-system-how-it-works)

The gas disk, orbital debris and molten-to-cooled planet form an illustrated deep-time sequence. Timing, impact sizes, planet coastlines and distances are compressed for flight, and the Gaia DR3 starfield is used as a visual reference. [NASA Solar System formation](https://science.nasa.gov/astrobiology/learning-resources/alp/how-did-our-solar-system-form/) · [NASA Early Earth](https://science.nasa.gov/astrobiology/learning-resources/alp/earth-right-after-it-formed/)
