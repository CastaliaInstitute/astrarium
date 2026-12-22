# Local FLiTo objects in Astrarium

On an Apple Silicon Mac with macOS 14 or later, Git and the Xcode command line tools, run from the project root

```sh
bash scripts/flito.sh
```

The first run clones [Apple's demo](https://github.com/apple-aiml-research/ml-flito/tree/8eb704e8fc34c09b86e939cfe105ced95a1cb78c) in ~/.cache/astrarium-flito, runs its Pixi installer and downloads several GB of dependencies and weights. The upstream installer can add ~/.pixi/bin to your shell path. Review the [model license](https://huggingface.co/apple/FLiTo/blob/main/LICENSE) before use. Leave the terminal running until Uvicorn reports startup. Stop with Control-C.

Open [Reality View with FLiTo](http://127.0.0.1:18765/astrarium/saucer-world.html?camera=reality&atlas=earth&flito=1). Choose a PNG, JPEG or WebP showing a single object. Background removal uses U²-Net. For a transparent cutout, turn off background removal. Click **Generate**. Processing runs on the Mac. Apple’s demo stores generated assets in its local workspace.

Move near the ground, then click **Place ahead**. The longest side is scaled to two scene units and the base touches the terrain five units ahead. Click again to reposition. The panel holds one object. Changing the terrain origin detaches it. Use **Save GLB** before generating another object or reloading. Placement is temporary and scale is a preview. The download preserves Apple's original colored SDF mesh.

Run `node scripts/check_flito.cjs` with Playwright and Chromium installed to exercise the panel with simulated responses and an existing GLB.

For a live test, start the server and run `node scripts/check_flito.cjs --live`. This processes parent-pwa/earth.png and checks loading, placement and removal in a browser test scene. Allow several minutes and substantial unified memory. Stop the server after use to release GPU memory.
