"""Run with a local Depth Anything V2 Small ONNX model. Requires numpy, pillow, onnxruntime."""
from pathlib import Path
import sys

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parent
(root / "depth").mkdir(exist_ok=True)
session = ort.InferenceSession(sys.argv[1], providers=["CPUExecutionProvider"])
for path in sorted((root / "images").glob("*.jpg")):
    image = Image.open(path).convert("RGB").resize((518, 518), Image.Resampling.BICUBIC)
    rgb = np.asarray(image) / 255
    normalized = (rgb - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    tensor = normalized.transpose(2, 0, 1)[None].astype("float32")
    depth = session.run(None, {session.get_inputs()[0].name: tensor})[0].squeeze()
    low, high = np.percentile(depth, [1, 99])
    assert high > low
    pixels = np.clip((depth - low) * 255 / (high - low), 0, 255).astype("uint8")
    result = Image.fromarray(pixels).filter(ImageFilter.GaussianBlur(3))
    result.resize((320, 320)).save(root / "depth" / (path.stem + ".png"))
    print(path.name, low, high, flush=True)
