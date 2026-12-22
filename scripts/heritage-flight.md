# UNESCO in Reality View

The projector uses the same RealitySurface, flyover physics, dock and warp transitions as the other tours. Each leg covers one reference point. It uses packaged shaded relief, with current World Imagery overlaid if available. The separate model inventory is for prioritizing upgrades.

## Rebuild the optional pack

Use the project catalog, a local UNESCO DataHub WHC001 snapshot and the existing desktop review folder. Install Pillow and NumPy in the local Python environment. Run these commands from the checkout that contains the local files.

```sh
out="$PWD/artifacts/hy320f/unesco"
source_review="$PWD/artifacts/unesco-review"
mkdir -p "$out"
python3 scripts/heritage_relief.py parent-pwa/heritage/catalog.json "$out/relief" "$source_review/unesco.json"
python3 scripts/review_heritage_frames.py "$source_review" "$out"
python3 scripts/grade_heritage.py "$source_review" "$out"
```

Supply `-PheritageReliefDir="$out/relief"` to the projector Gradle build. The route and relief patches are local build inputs. No desktop inspection frames or third-party model archive go into the APK. The Flyover pass uses a compact local elevation grid with a live texture only for the active stop. See the Mapzen source credits in scene/flyovers/SOURCES.txt. Live World Imagery is provided by Esri, Vantor, Earthstar Geographics and the GIS User Community.

## Flight and review

Open Navigation, then Tours, then UNESCO. The control strip pauses, moves forward and back, toggles destination music and exits to Earth. The current location is saved for Resume. The selected site’s piece plays at the first stop and each subsequent destination’s piece accompanies the flight there. The music catalog pairs subjects with short reductions of local MIDI editions. See parent-pwa/missions/CREDITS.md for edition credits and licenses.

The device appends a local row after the first ten seconds on each site. Each row contains the property ID, elapsed milliseconds, frames drawn, frames with camera motion, width, height and imagery status. Runs on the same installation share this file. The review uses the latest value per property. For a debug build, mirror those counters with the first command below. The optional second command processes a local foreground screenshot on each new UNESCO leg. Use only for the intended projector and tour. Both commands accept the ADB device address and verified hardware serial. The capture process stops after three minutes without a new stop, and both tools have an eight-hour upper bound.

```sh
python3 scripts/heritage_watch.py "$out" "$device" "$serial"
python3 scripts/heritage_capture.py "$out" "$device" "$serial"
```

Open `review.html` locally. Its archive image links assume the paths above. Keep captures and local asset evidence private to the review. The processor measures screen detail and flags candidates for visual verification. A clear screen alone does not establish archaeological accuracy or completeness.
