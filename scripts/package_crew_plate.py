"""Include the separate layouts and editable files as an alternative."""

from pathlib import Path
import zipfile

root = Path("artifacts/marionettes")
with zipfile.ZipFile(root / "one-plate.zip", "w", zipfile.ZIP_DEFLATED) as dest:
    dest.writestr(
        "READ-FIRST.txt",
        """First Flights | Adult workshop | One plate per character

1. Open guide/START-HERE.html. Print guide/plates/cord-test.stl first.
2. Choose ONE file in combined. Each includes all parts and one handle.
   Skip the separate puppet and handle plates inside guide/plates.
   The pieces have the same dimensions as the guide, with a new bed arrangement.
   Mar's head and paws and Lula's body are rotated on the bed.
3. Slice flat at 100% in millimetres. Check the preview on your own printer.
   Checked in Bambu Studio for the 180 mm A1 mini, 0.4 mm nozzle,
   Generic PLA, 0.2 mm layers. Other materials need their own trials.
4. Use the full-size mat and stringing instructions in guide. These parts
   require thread assembly. Try guide/rehearse.html for the gesture.
   Original separate layouts and individual replacement parts are in guide.
5. Adult-operated prototypes. Physical performance has not been verified.
   Keep small parts, cords and tools away from children.
""",
    )
    with zipfile.ZipFile(root / "first-flights.zip") as src:
        for f in src.namelist():
            dest.writestr("guide/" + f, src.read(f))
    for key in ("pip", "mimo", "bruno", "lula", "mar", "sand", "pied"):
        dest.write(root / "combined" / (key + ".stl"), "combined/" + key + ".stl")
