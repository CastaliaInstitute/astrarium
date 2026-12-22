# Atlas wildlife models

The 11 GLBs in models/ are original procedural illustrations, independent of the listings below. Each has a skinned mesh and one looping Walk or Swim clip. Dimensions, markings and motion are stylized. Do not use them for anatomical measurements or species identification.

Rebuild from the repository root with `python3 scripts/build_endangered.py` (NumPy required). Serve parent-pwa over HTTP and visit /endangered/ for the interactive viewer. Direct file opening only supports the map and profiles.

## Earlier marketplace research


Reviewed December 14, 2026. These are seller claims. No files acquired or rigs tested. Treat marketplace links as purchase leads unless marked free. Check current terms for distributing accessible model files in an offline web app before bundling.

| Atlas species | Listing | Evidence and caveats |
| --- | --- | --- |
| Tiger | [sketchfab.com](https://sketchfab.com/3d-models/stylized-bengal-tiger-with-4-animations-d87e750f18aa416dbccdd5ca7b81f751) | Free CC BY. Jungle Jim’s stylized Bengal tiger, tagged rigged, four animations, 50k triangles. Seller marks it AI-generated. |
| Sumatran orangutan | [cgtrader.com](https://www.cgtrader.com/3d-models/animal/mammal/orangutan-animated-fur) | Proxy only. Female orangutan with FK and IK controls. Species unspecified. |
| Whale shark | [turbosquid.com](https://www.turbosquid.com/3d-models/whale-shark-feeding-animated-rigged-for-blender-3d-model-2613585) | Blender feeding rig and animation. |
| Hector’s dolphin | [cgtrader.com](https://www.cgtrader.com/3d-models/animal/mammal/hector-dolphin) | FBX, directional swimming, idle and feeding clips. Listed at $15 under Royalty Free (no AI). |
| Vaquita | [turbosquid.com](https://www.turbosquid.com/3d-models/smallest-cetacean-vaquita-rigged-3d-model-2185888) | Rigged for posing. Included swimming clips unconfirmed. |
| Black-footed ferret | [cgtrader.com](https://www.cgtrader.com/3d-models/animal/mammal/black-footed-ferret-animal) | Low-poly, rigged and animated. |
| Hawksbill turtle | [cgtrader.com](https://www.cgtrader.com/3d-models/animal/reptile/hawksbill-sea-turtle-86bff34c-cb2b-42d3-a70d-cf21a92531d0) | FBX, rigged and animated. |
| Amazon river dolphin | [cgtrader.com](https://www.cgtrader.com/3d-models/animal/mammal/amazon-river-dolphin) | Low-poly, rigged and animated. |
| African forest elephant | [fab.com](https://www.fab.com/listings/0290b78e-39fd-417c-87ef-85f00e1cb2dd?lang=en) | Proxy only. African elephant family with baked clips and GLB. Confirm Loxodonta cyclotis before use. |
| Black rhino | [fab.com](https://www.fab.com/listings/0b688d10-2f6e-480a-9059-e2e0e006f0e6?lang=en) | Nine-model pack includes a female black rhino with skeleton and baked clips. |
| Red panda | [cgtrader.com](https://www.cgtrader.com/3d-models/animal/mammal/red-panda-rigged-animated) | Walk and run cycles. Listed at $199 under Royalty Free. |

## Lightweight alternative

[Whale shark by kenchoo](https://sketchfab.com/3d-models/whale-shark-game-ready-e32a1b2715384935a7f23d1498463339) animates Michael Janes-Villiard’s [original](https://skfb.ly/oPJut). Free CC BY, 1,700 triangles. Check for a skeleton before relying on independent joint control. Credit both artists, link the sources and license, and document changes.

## Acceptance checks

Confirm species identity and usage rights first. Inspect each exported GLB for a skinned mesh, joint weights and playable clips. Test deformation, loop seams, texture loading and frame rate in the offline player.

