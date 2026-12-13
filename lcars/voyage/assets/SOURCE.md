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

The modern Grand Canyon terrain uses [Mapzen Terrarium elevation data](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). The rewind fills the surveyed canyon to illustrate relative incision. It is informed by the [NPS Grand Canyon geology inventory](https://irma.nps.gov/DataStore/FileSource/Get/2279886?filename=GRCA_GRI_Report_2020.pdf#page=20). The Late Jurassic floodplain is a regional reconstruction informed by the [NPS Morrison Formation fossil inventory](https://irma.nps.gov/DataStore/FileSource/Get/2303613?filename=COLM_paleontology_inventory_2024_public.pdf#page=72). Creature meshes are [Brachiosaurus](https://mint.gg/free-3d-models/brachiosaurus) and [Stegosaurus](https://mint.gg/free-3d-models/stegosaurus) from Mint, CC0.
