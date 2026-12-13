# Human Reference Atlas

The GLB models and aorta.json are derived from **3D Reference Organ Set for Male, v1.10**, Kristen Browne and Heidi Schlehlein, HuBMAP Human Reference Atlas 3D Reference Object Library. The original reference is based on the Visible Human Male.

- [Dataset DOI](https://doi.org/10.48539/HBM833.WZWN.425)
- [Source GLB](https://cdn.humanatlas.io/digital-objects/ref-organ/united-male/v1.10/assets/3d-vh-m-united.glb)
- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

Changes include splitting the reference mesh into layers, selecting supported organs, mesh simplification, and Meshopt compression. The aorta.json file contains centers and median radii of planar intersections with the source aorta meshes in the original coordinate system, measured in meters. The flight view sweeps a smoothed illustrative lumen through those samples.

With NumPy and gltfpack 1.3 installed, regenerate the assets with:

    python3 scripts/build_voyage_atlas.py /path/to/3d-vh-m-united.glb parent-pwa/voyage/assets
