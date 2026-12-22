"""Encode the existing Astrarium views as baseline JPEGs for the ESP32-S3 ROM decoder."""
from pathlib import Path
import io, struct
from PIL import Image

root = Path(__file__).resolve().parents[2] / "parent-pwa/heritage/story"
with open(Path(__file__).parent / "main/views.bin", "wb") as output:
    for prefix, frames in [("site395", "541"), ("site592", "341"),
                           ("machu274", "531"), ("tikal64", "143")]:
        for frame in frames:
            with Image.open(root / f"{prefix}-{frame}.jpg") as image:
                crop = image.convert("RGB").resize((400, 400), box=((image.width-image.height)//2, 0, (image.width+image.height)//2, image.height))
                data = io.BytesIO()
                crop.save(data, "JPEG", quality=94, progressive=False)
                output.write(struct.pack("<I", data.tell()))
                output.write(data.getvalue())
