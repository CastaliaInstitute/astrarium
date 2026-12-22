"""Read diagnostic frames from the board. Stop astrarium_usb first."""
from pathlib import Path
import argparse
import time

from PIL import Image
import serial

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("port")
parser.add_argument("output",type=Path)
args = parser.parse_args()
args.output.mkdir(parents=True,exist_ok=True)
with serial.Serial(args.port,115200,timeout=2,exclusive=True) as board:
    for i in range(8):
        line=board.readline()
        print(line[:100],flush=True)
        if line.startswith(b"ASTRO1 H "):
            break
    else:
        raise RuntimeError("No firmware heartbeat")
    for page,name in enumerate(("explore","fly","drive","map","navigation","science")):
        # Inject a fixed test packet for layout inspection only.
        board.write(f"ASTRO1 1 0 1 59 126 150 -1 0\nPAGE {page}\n".encode())
        time.sleep(.23)
        board.write(b"FRAME\n")
        for i in range(5):
            if board.readline()==b"RGB565 466 466\n":
                break
        else:
            raise RuntimeError("No frame header")
        board.timeout=8
        raw=board.read(466*466*2)
        board.timeout=2
        print(name,len(raw),flush=True)
        image=Image.frombytes('RGB',(466,466),raw,'raw','BGR;16')
        image.save(args.output/f"{name}.png")
    board.write(b"ASTRO1 2 0 0 0 0 150 -1 0\nPAGE 0\n")
