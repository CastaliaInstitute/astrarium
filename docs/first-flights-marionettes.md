# First Flights • Printable marionettes

**Active design goal.** Make Pip, Mimo, Bruno, Lula, Mar and the two rescue dogs easy for an adult to print on a home filament printer, assemble, string, perform and repair. Preserve the silhouettes and signature gestures of the [Nautilus cast](first-flights-world.md). Treat the digital rigs as references. Build separate printable parts around real suspension points and gravity.

## Painted bamboo finish

The design assumes a warm tan bamboo-filled filament with a matte painted front. Leave the backs, edges and pivot caps natural. The Three.js finish previews fine flecks under thin paint. Compare it with a sample from the selected spool before matching colours.

1. Print the two-joint sample with the chosen filament and its recommended nozzle and profile. Record the spool, nozzle, layer height and clearance results. All existing PLA time and mass figures are baseline estimates only.
2. Check swivel and flap movement before painting. Mask the hinge gaps and cord holes. Try thin coats on a fixed area of the sample, starting with a light base under the eyes and pale markings.
3. After the finish cures according to its instructions, repeat both motions. Check for sticking, paint transfer and flaking. Resolve any issues on the sample before printing the cast.

The shoulder pivots are 82 mm apart on Pip, Mimo and Mar and 90 mm apart on Bruno. Keep the shortened collar clear of the two shoulder bridle holes. The head and hip attachment points are unchanged.

## Print-in-place alternative

[Download the captive-joint prototype](../artifacts/marionettes/print-in-place.zip) · [Start with both hinges](../artifacts/marionettes/print-in-place/test.stl) · [Controller and string guide](../artifacts/marionettes/print-in-place/START-HERE.html)

Each body prints as a single articulated object. Keep the multiple shells in their original positions. After release, attach four control lines and the necessary bridles. The printable pivots replace the short joint loops. The original cord kit below remains available for individual limb replacement.

Use the two-joint sample first. It contains a swivel and a transverse flap hinge. Both rely on bridging. Bambu Studio estimated 11.7 minutes and 4.01 g on the A1 mini profile with a 0.4 mm nozzle, 0.2 mm layers, two walls, 15% infill and Generic PLA. No machine job has been sent. Reject a sample that binds, cracks or sheds a pin. Do not force stuck joints. Test any revised profile on a fresh sample.

Run `uv run scripts/print_in_place.py` to regenerate from the original plates. With `--slices PATH`, the script checks slicer warnings, bridge and support features, five layers around each control bore and the two swivel walls at the waist. The numerical motion check samples adjacent rigid parts in isolation. It cannot establish release, simultaneous motion under cord tension or wear. The original rehearsal viewer uses the cord version.

## Rehearsal and assembly

[Open the offline rehearsal](../artifacts/marionettes/first-flights/rehearse.html). Extract the entire ZIP before opening the guide. Select a character and drag the slider to explore a gesture. The dots locate the handle cords, using the colours from the rigging diagrams. The guide links to an actual-size mat for each character. Print at 100% on A4 or US Letter and measure the 50 mm calibration bar before laying out parts.

| Full-size mat | Movement to try | Smallest sampled outline gap |
|---|---|---|
| [Pip](../artifacts/marionettes/first-flights/pip-mat.html) | Ear lift and paw raise | 1.9 mm |
| [Mimo](../artifacts/marionettes/first-flights/mimo-mat.html) | Head tilt and two-paw reach | 3.8 mm |
| [Bruno](../artifacts/marionettes/first-flights/bruno-mat.html) | Raise both paws together | 1.4 mm |
| [Lula](../artifacts/marionettes/first-flights/lula-mat.html) | Raise paired wings in top view | 3.0 mm |
| [Mar](../artifacts/marionettes/first-flights/mar-mat.html) | Wave and point | 3.8 mm |
| [Sandy dog](../artifacts/marionettes/first-flights/sand-mat.html) | Offer one front paw, wait and lower it | 2.5 mm |
| [Pied dog](../artifacts/marionettes/first-flights/pied-mat.html) | Lower the nose, wag and settle | 2.5 mm |

The generator samples 121 poses per character, using STL cross sections at 1.2 mm. It checks distances between outlines and checks each pair of joined holes stays the same distance apart. Lula’s wing motion is a top-view projection. The motion is prescribed. The check cannot establish whether the four strings can produce each pose. Knots, costume bulk, line tension and gravity need a bench trial. Check Bruno’s left foot against the torso first.

## Expedition costumes

[Full-size patterns](../models/marionettes/expedition-costumes.svg) for Bruno’s field hat, Pip’s beret, Mimo’s robot visor and Lula’s wings fit the existing prototype. Print at 100% and check the 50 mm bar. Fit the costume before testing balance. The outlined pieces are optional and intended for adult assembly. Physical fit and string clearance during movement remain to be tested.

## Workshop prototype 03

[Download the complete kit](../artifacts/marionettes/first-flights.zip) · [Open the illustrated guide](../artifacts/marionettes/first-flights/START-HERE.html)

The kit contains nine plates, 52 replacement part files, a common four-point handle, drawings extracted from the meshes, editable OpenSCAD and a printable bench record. Use the plates inside the kit. Earlier draft plates have different holes.

Bambu Studio 02.08.02.60 sliced all nine layouts on an A1 mini profile without warnings. The checker matched each bore to an outer-wall toolpath on eight layers from 0.8 through 2.2 mm. The figures in the kit are estimates. No printer job has been sent. The current joints allow head tilt with a loose neck. Whether they can repeat a precise nod is an open bench question.

To regenerate, run `uv run scripts/marionette_kit.py --render`. To include fresh estimates, supply `--slices PATH` where each subdirectory is named for its plate and contains Bambu Studio's result.json and plate_1.gcode. The supplied check assumes the original bed positions and 0.42 mm outer walls.

### Airport greeting and causeway rehearsal

| Plate | Parts | Estimated PLA | Estimated time | Rig |
|---|---:|---:|---:|---|
| [Mar](../artifacts/marionettes/first-flights/plates/mar.stl) | 8 | 24.6 g | 53 min | [Wave and point](../artifacts/marionettes/first-flights/mar-rig.svg) |
| [Sandy dog](../artifacts/marionettes/first-flights/plates/sand.stl) | 7 | 15.9 g | 36 min | [Offer a paw](../artifacts/marionettes/first-flights/sand-rig.svg) |
| [Pied dog](../artifacts/marionettes/first-flights/plates/pied.stl) | 7 | 16.3 g | 37 min | [Sniff and wag](../artifacts/marionettes/first-flights/pied-rig.svg) |

These estimates exclude the handle and gauge. Each [handle](../artifacts/marionettes/first-flights/plates/handle.stl) adds about 11 g and 21 minutes. The two dogs share a common body and leg design for easy repairs. Their ears and coat markings differ. The printed dogs use the same size even though the digital pied dog is smaller.

For one operator, introduce Mar first. Let her wave, say “¡Hola!” and wait. Lower her hand and turn toward the path. Rest the puppet on the bench before taking up a dog. Lift one paw, wait for a response, then let the dog look along the path. With two operators, let Mar wait for the dog to settle before continuing. Keep the controllers apart.

Run `node scripts/check_marionette_kit.cjs` to test the packaged guide, its print pagination, the replacement-part inventory, the printed scale bars and all rehearsal frames on phone and desktop layouts. This requires Playwright Chromium, unzip and Poppler. The geometry and slice checks run as part of the kit generator.

## Definition of done

These are design targets. Physical validation is pending.

- Supply editable OpenSCAD, manifold STL files in millimetres for individual replacement parts, a print layout, material list, assembly illustrations, string routing, controller pattern and balancing instructions for each character.
- Start with a 0.4 mm nozzle, 0.2 mm layers, PLA and a 180 × 180 mm bed. Target flat contact faces, no internal supports and no drilling. Use replaceable cord joints and accessible knots. Keep felt clothing removable and clear of moving joints.
- Target a first working rig in 30 minutes of adult assembly after printing, using cord, scissors and a threading needle. Record real print time, filament mass, extra tools, trimming and assembly time before calling a design easy.
- Fit a basic rig with at most four working lines. Keep additional controls optional. Start with adjustable knots and tune the suspension with costume fitted. Test neutral balance, return under gravity, 20 repetitions of the signature gesture and replacement of one worn line without dismantling the body.
- Ask a second adult to build from the guide without coaching. Record confusion, reprints, crossed lines and failed gestures. Revise and retest. Adult-operated theatre props only. Keep strings, tools and loose parts out of children's reach.

## Prototype sequence

| Order | Puppet | First rig to test | Acceptance gesture |
|---|---|---|---|
| 1 | Pip | Shoulder bridle, head pitch, one paw, one ear | Notice Lula, lift an ear, nod and return to rest |
| 2 | Mimo | Body bridle, head pitch, two hands | Reach with both hands and look down toward the satchel |
| 3 | Bruno | Wide shoulder bridle, head pitch, two paws | Slowly lift both paws and settle without tipping |
| 4 | Lula | Fore and aft body lines and paired wing bridles | Hover level, bank, land and spread four wings |
| 5 | Mar | Shoulder bridle, head bridle, two hands | Wave, wait, point and lower the arm without upsetting the hat |
| 6 | Sandy dog | Back bridle, head, tail and front paw | Offer one paw and lower it without rolling |
| 7 | Pied dog | Back bridle, head, tail and front paw | Sniff, wag and settle with all four paws loose |

Start with Pip’s head, torso and ear before printing the remaining pieces. Test the wrist and ear hinge on the bench. Use findings from Pip for the other two standing characters. Lula needs a separate lightweight flight rig.

## First test print

Print the [cord gauge](../artifacts/marionettes/cord-test.stl) flat at actual size from the [editable model](../models/marionettes/cord-test.scad). The clipped end marks the first bore. Diameters increase from 1.6 through 2.0, 2.4 and 2.8 to 3.2 mm. Thread the intended cord through each hole and try the actual stopper knot. Record the smallest bore that allows the cord to slide freely while retaining the knot under the intended load. Check for fraying. If none fits, edit the diameter list and repeat. This determines bore size only. Joint clearance and balance need separate tests.

## Full-size rod puppets for projection

[Filament kit](https://astrarium.castalia.institute/puppets/nautilus/Astrarium-filament-cast.zip) · [Assembly diagrams](https://astrarium.castalia.institute/puppets/nautilus/Joint-map.pdf) · [Pip joint and stick trial](https://astrarium.castalia.institute/puppets/nautilus/rod-test.stl)

These adult-operated prototypes share the outline, pivot positions and scale of the paper rod cast. The plain flat faces are for painting. Use the smaller captive-joint models for the tabletop ship. The full-size rod cast has 60 separate pieces on 17 plates with replaceable thread pivots. A separate test plate includes a working pair of Pip's arm parts and an attachment coupon. Print the trial before the full kit.

To rebuild, run `node scripts/export_rod_art.cjs`, `uv run scripts/rod_patterns.py` and `uv run scripts/print_rod_cast.py` in order. Slice all STL plates in their supplied positions. Run `python3 scripts/check_rod_slices.py PATH` with a directory containing one folder per plate name with result.json and plate_1.gcode from the A1 mini baseline profile. The script checks sampled outer wall locations around each bore from layer two through nine and packages the results. Record any binding, wear or twisting with the intended filament and paint.

### Full-size boot clearance revision

[Eight replacement shins](https://astrarium.castalia.institute/puppets/nautilus/Astrarium-boots.zip) fit the original full-size thread pivots. For each of Pip, Bruno, Mimo and Mar, replace the pair together. The tabletop print-in-place and cord figures have different geometry.

Run `uv run scripts/check_rod_motion.py` after the profile export. It compares same-layer outer contours at 121 poses per character, using a prescribed sweep of the joints. The test assumes the specified front-to-back assembly order. It excludes the thickness of thread, clothing, glue, control sticks and the effects of gravity. Check these on the bench before performance.

### Optional gravity-assisted head and wing trial

[Balance supplement](https://astrarium.castalia.institute/puppets/nautilus/Astrarium-balance.zip) · [Seven assembly diagrams](https://astrarium.castalia.institute/puppets/nautilus/Balance.pdf)

Keep the full-size torsos. Try the new Mimo head and matching support first. The higher pivot replaces the lower neck connection. Do not tie both holes. The earlier motion check applies to the original pivots. The supplement tests a separate limited movement around the upper suspension and changes the way the dogs' tails attach. Pip's balance estimate holds the ear fixed. Lula uses her existing pieces and four wing threads.

Run `uv run scripts/rod_balance.py` with current rod profiles. Slice the 15 separate STLs flat at their supplied coordinates, using the baseline A1 mini profile. Run `uv run scripts/check_balance_kit.py PATH` with one result directory per STL. The calculated centres of mass assume uniform material. Test gravity return, control effort and wear on the bench before adopting this alternate rig.

### Wood-filled PLA comparison

[Plate estimates](../artifacts/marionettes/wood-comparison.csv) use the installed Bambu PLA Wood A1 mini preset. The 0.4 mm nozzle uses Standard 0.20 mm layers and the 0.6 mm nozzle uses Standard 0.30 mm layers. Each combination was sliced locally. Neither identifies the intended bamboo spool. No physical print is implied.

| Seven characters | 0.4 mm nozzle | 0.6 mm nozzle |
| --- | --- | --- |
| Four-line puppets with handles | 220.1 g, 436.6 min | 248.3 g, 338 min |
| Full-size rod figures | 324.6 g, 530.3 min | 338.8 g, 387.5 min |

These totals exclude the separate gauge, rod joint trial, optional revisions, props, paint and assembly. The two sets serve different stages. The 17 full-size plates and joint trial match the filament archive. The seven controller plates match the one-plate archive.

Run `python3 scripts/wood_cast_check.py OUTPUT` on a Mac with the matching Bambu Studio profiles and an empty output directory, then `uv run scripts/wood_cast_report.py OUTPUT 0.4 0.6`. The latter compares the nominal radius plus half an outer wall width against nearby path coordinates at selected heights. This checks for path presence only. Actual open diameters, sliding friction, knot retention and behaviour after painting need a physical sample. Record the exact spool and hardware, then try the appropriate gauge before a full character.
