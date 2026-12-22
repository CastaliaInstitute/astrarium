# Gettysburg in Atlas

On the [Nautilus globe](http://127.0.0.1:8764/saucer-world.html?camera=reality&atlas=battles), select the gold Gettysburg pin. To find it from another view, choose **Layers → Locate Gettysburg**. Use the **Military Battles** checkbox to show or hide the pin. **Explore** also lists Gettysburg and accepts searches for individual sites such as Culp’s Hill and Little Round Top. Choosing a site opens its modern aerial with the featured battle day ready for descent. The plotted Gettysburg flight course uses the same Cemetery Ridge coordinates.

In **Explore**, search for **March to Cemetery Ridge** or **Moving formation map**. Compare **Approaching the Union line** and **Behind the Union line** to see the same moment from both sides. Search for **Wall advance** to follow the July 3 crossing. Search **Gettysburg 3D** to see the nine models, or try **Gettysburg soldier**, **Gettysburg weapons**, **Gettysburg canteen**, **Gettysburg vehicles** or **Gettysburg trenches**. A model result opens the 3D viewer. Choose **See in scene** to visit its location.

The [Atlas arrival](http://127.0.0.1:8764/battles/?arrival=atlas) starts above the modern landscape. Choose **Travel to July 3, 1863** to descend to Cemetery Ridge. Teal markers on the aerial show nearby stops and the day each visit opens. Select a marker to descend there instead. When labels would overlap controls, use **Map** to access all seven locations. The scene clock starts on landing. Choose **2024** and travel again to replay from the opening frame. With reduced motion enabled, the view changes immediately and playback waits for **Play**.

At Gettysburg, select **Map → Choose viewpoint → Use my location**. On HTTPS or localhost the browser can provide a single reading after permission. The teal circle shows reported accuracy on the map. Check the yellow arrow and choose a July date and time for the nearest scene. **Travel here** descends from the 2024 aerial to that viewpoint in 1863. **Walk here** skips the descent. You can also place and aim the arrow manually without sharing your location. You can move the arrow to open ground if a building or tree blocks the virtual camera. The reconstruction is for historical viewing and cannot guide real-world travel.

**Aim with compass** works independently of the location button. Hold the device flat with the top edge of the screen pointing toward the intended view. Atlas samples a short series of headings, then stops. The arrow stays fixed as you move the device. Check it against the map and drag to correct it if needed. A browser without an absolute heading falls back to manual aiming. The angle conversion follows the [W3C flat-device example](https://www.w3.org/TR/orientation-event/#examples). A device may report magnetic north and nearby metal can distort its reading.

On a touch device with orientation support, enter **Walk**, aim the virtual view and choose **Motion** with the phone upright. Turning or tilting changes the view relative to that starting direction. It works with **Full view** and does not use the camera or GPS. **Stop motion**, dragging, opening a dialog, leaving Walk or hiding the tab stops the sensor listener. The rotation follows the [W3C device orientation convention](https://www.w3.org/TR/orientation-event/). The first valid reading sets a reference, so restarting Motion lets you re-center.

For an on-site comparison, use **Walk** with the era slider at 1863 and select **Live camera**. On supported touch devices with HTTPS or localhost this requests only the rear camera. Stay in place, drag the scene to line up landmarks, pinch to match scale, then use the **Live – 1863** slider. For **Align**, tap two distinct, widely spaced features that are visible in both views, such as corners of a surviving building. Choose them first in 1863 and then in Live, in the same order. Hold the phone still for the two live taps. Atlas uses only the four taps to estimate direction, roll and field of view from your current virtual position. It pauses Motion during alignment. Check an independent third feature and choose **Undo** if the result looks wrong. The fit is approximate. It cannot correct a misplaced viewpoint, changed structures or inaccuracies in the reconstruction. Atlas displays the preview locally, with no recording or upload. Select **Stop camera** to restore the original field of view. Changing the era, opening a dialog or hiding the page also stops the preview.

Atlas does not request a continuous location feed. After using a location or compass reading to enter the scene, links retain the nearest named stop and date but omit camera coordinates until the page reloads. Denying access or being outside the model leaves manual placement available.

For field visits, open **Sources & controls** and select **Save Gettysburg offline** on HTTPS or localhost. Wait for the saved confirmation and bookmark your preferred link. The download is about 42 MB and covers the reconstruction, tour, maps and reference images. It excludes external websites and the rest of Atlas. The browser can evict site data, so check the saved status before leaving coverage. Choose **Refresh offline copy** while online for the latest files.

Serve the parent PWA from the repository root.

```sh
python3 -m http.server 8764 --bind 127.0.0.1 --directory parent-pwa
```

Open [Military battles](http://127.0.0.1:8764/battles/) in a WebGL 2 browser. Start with the map, select a place and use the date control to compare the modern aerial with July 1–3, 1863. The overhead comparison keeps the location fixed. Ground and Walk bring the camera down to the reconstructed landscape.

Inspect the [rifle barrel](http://127.0.0.1:8764/battles/?model=rifle&inspect=barrel) to see the worn rim and iron finish. The shallow recess is a visual detail. Open a [horse mid-stride](http://127.0.0.1:8764/battles/?model=horse&inspect=0.65), [uncovered wagon](http://127.0.0.1:8764/battles/?model=wagon&inspect=cargo), [infantryman’s pack](http://127.0.0.1:8764/battles/?model=soldier&inspect=pack), [rifle stock](http://127.0.0.1:8764/battles/?model=rifle&inspect=stock), [artillery in recoil](http://127.0.0.1:8764/battles/?model=carriage&inspect=0.42) or [earthworks in section](http://127.0.0.1:8764/battles/?model=trench&inspect=stand&section=side). **Copy link** saves the model, inspection settings, rotation and zoom. The link opens over the model’s associated battlefield scene. It excludes the original visitor’s map pin, walking position and story bookmark.

Choose **Scenes → 3D models** to inspect the wagon, horse, artillery, limber, horse team, rifle, soldier, canteen and earthworks. Choose [Bridle](http://127.0.0.1:8764/battles/?model=horse&inspect=0.65&section=bridle) to follow the moving head and inspect the cheek straps, buckles and rings. Under **Horse**, drag **Stride** or use the arrow keys to follow one 1.36-second cycle of the harnessed horse. The viewer holds the team in frame over a level surface. Choose **See in scene** to follow the moving wagon and handler on the farm road. Under **Artillery**, drag **Recoil** or use the arrow keys on the slider to examine the wheel rotation on a level surface. **Reset** returns the carriage to its starting point. The battlefield clock stays paused. Under **Rifle**, select **Stock detail** to inspect the wood grain, iron and leather. Choose **Full rifle** to restore the complete view. Under **Soldier**, choose **Portrait** for a closer view of the face and uniform or **Pack** to examine the rolled blanket, straps and buckles. Choose **Full length** to return. The soldier uses the battlefield wardrobe and pose system with a separate, fixed appearance. **See in scene** opens the Union soldier view at Oak Ridge, where the figure may look different. Drag or use arrow keys over the focused model to rotate it. Pinch, scroll or use + and − to zoom. Choose **Remove cover** to see the five wooden bows and six bound rolls of fabric. Rotate toward the end of the wagon to inspect the crate handles. **Restore cover** puts the canvas and its ten ties back in place. The load and fastenings are illustrative. Close both panels to keep your place or choose **See in scene** to visit the corresponding battlefield view. The models are illustrative and share geometry with the field figures and equipment. They are not scans of surviving artifacts.

Open **Sources & controls** for a note on the current view. It identifies the evidence, explains the limits of the reconstruction and links to the corresponding records. Notes work offline. Opening external records requires an internet connection.

Choose **Scenes** for 36 illustrated entry points. Filter by date or place, then choose a preview to open the corresponding 3D view paused. If you open a scene during the story, **Back to story** returns to the prior chapter and time. Choose **Over the breastworks** to stand between the defenders, then **Crouch** to compare the sightlines. Choose **Wall advance · 24 s** to watch both halves of the crossing. Choose **Follow a soldier** for the overhead formation map or **At eye level** for a view from the advancing ranks. **Confederate gun line** opens Seminary Ridge, and **The bombardment** opens the Union battery facing it. Filter by **Emmitsburg Road** to compare the fence openings from two angles, or search Atlas for **Emmitsburg Road** to start five seconds into the crossing. The previews come from the actual reconstruction. Rebuild them with `node scripts/build_gettysburg_scenes.cjs` while the local server is running.

## Follow the three days

Choose **Explore here** in the [July 3 approach](http://127.0.0.1:8764/battles/?chapter=across-fields&at=8.25) or any other story chapter. The camera is released at the current frame. Walk, look around or change dates, then use **Back to story** to restore the original chapter and time, paused. The return point travels in the URL and survives a reload. Starting a new story replaces it.

In **Three days**, select **Story map** to follow the camera on the north-up Warren survey. The gold wedge shows the direction of the shot. The teal ring marks the preceding chapter’s stop when the place changes. Distances are straight-line estimates between named stops. The inset stays open as you scrub or enter Full view. Select its heading to close it.

The [guided story](http://127.0.0.1:8764/battles/?chapter=farm-morning) visits seven places in 26 chapters lasting 12 seconds each. Select Resume or drag the timeline to pause at a specific frame. The same timeline is available in Full view. Examples include [a wagon below Oak Ridge](http://127.0.0.1:8764/battles/?chapter=farm-road&at=6.25), [the descent into the fields](http://127.0.0.1:8764/battles/?chapter=across-fields&at=8.25), [the approach to the wall](http://127.0.0.1:8764/battles/?chapter=at-the-wall&at=10) and [the firing line](http://127.0.0.1:8764/battles/?chapter=wall-fire&at=4.75).

The [Emmitsburg Road chapter](http://127.0.0.1:8764/battles/?chapter=emmitsburg-road&at=5) tracks the first group between the two fence openings. Choose **Explore here** to leave the camera path and inspect the crossing. The gaps and routes are illustrative.

[Over the wall](http://127.0.0.1:8764/battles/?chapter=over-the-wall&at=4.5) follows the crossing from west to east between the approach and the visit to Brian Farm. The timeline spans five minutes and 12 seconds. A paused address stores the chapter name and seconds within that chapter. Older numeric links retain their original mapping. Scene time illustrates motion within a short passage. It cannot establish the actual duration between events.

## Compare a specific viewpoint

Open the [march at eye level](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=fences&detail=formations&figure=53&march=1&at=63&eyes=0,-0.07,1). Select **Full view → Compare** to pause the march. Choose **2024** for aerial imagery draped over terrain or **1863** for the reconstruction. Drag the slider to blend them. The translucent figures indicate a partial blend. Choose **1863 → Done → Resume** to continue with the same soldier.

With keyboard focus on **Compare**, press Enter to focus the slider and use the arrow keys to adjust the blend. Escape closes the panel when the browser passes the key to Atlas. Some browsers exit full screen directly. During a guided visit, choose **Explore here** first. Live camera mode uses its own opacity control.

Open the [McClean house overhead](http://127.0.0.1:8764/battles/?place=oak-ridge&day=1&view=plan&pin=-46.24401,-2892.82773,44). **North up** preserves the current target when selected from a detail view. Drag or use WASD to pan, then zoom with the wheel, pinch or + and −. The scale bar estimates distances at the center elevation. Copy the address to save the point, scale and era blend. **Compare side by side** uses the same camera for both dates.

**Ground** looks toward the center. **Walk** starts at the center when clear. For a pin on a building, the viewer tries to leave 3.5 metres beyond the nearest clear point for a view of the facade. The building footprints and grove trunk checks are illustrative.

## Review itinerary

- **Oak Ridge** — Start on July 1. Choose [Wagon wheel](http://127.0.0.1:8764/battles/?place=oak-ridge&day=1&detail=wheel&at=6) to inspect the spokes and iron tire. Press Play to follow the front wheel down the road. Each axle tilts with the ground under its pair of wheels. The wagon bed follows the average tilt. On July 1 or 2, follow the [covered wagon](http://127.0.0.1:8764/battles/?place=oak-ridge&day=1&detail=wagon&at=6). Wheel tracks and hoofprints darken the surface as the team passes. Four narrow mesh strips follow the survey surface. The rear wheels settle into the front wheel tracks, and hoofprints deepen after each foot lifts. The depths are artistic estimates. Seeking restores the soil from the original elevations. Compare the foreground figures with people farther across the landscape.
- **Town square** — Select Late afternoon and Through town. Follow the people across the square and rewind to check that their footprints follow the same clock.
- **Railroad station** — Open the [street entrance](http://127.0.0.1:8764/battles/?place=town-square&day=1&detail=depot) or the [hospital platform](http://127.0.0.1:8764/battles/?place=town-square&day=1&detail=platform). Choose **Walk** and follow the center aisle toward the ticket office. On the 1858 map, the teal outline shows the modeled building within the depot lot.
- **Culp’s Hill** — Open the [earthwork view](http://127.0.0.1:8764/battles/?place=culps-hill&day=2&detail=earth&at=3) and select **1863 photo**. Compare the woodland and earthworks across July 2 and 3.
- **Leister house** — Inspect the survey drawings, then compare the historical print and model from the matched viewpoint.
- **Brian farm** — Compare the [house before damage](http://127.0.0.1:8764/battles/?place=brian-farm&day=1&detail=brianPhoto) and [July 3 reconstruction](http://127.0.0.1:8764/battles/?place=brian-farm&day=3&detail=brianPhoto) with the 1863 photograph. The small roof at left is modeled as a detached wooden structure. Its function, dimensions and location are uncertain. The four yard trees, porch framing and door hardware are estimates. On July 3, Brian Farm, the Leister house and Cemetery Ridge share a continuous scene. Walking, panning, selecting a place, or using a map pin between these stops keeps the time of day and playback position. Choose another period under Explore events to change the time. Visit Ziegler’s Grove through Field details.
- **Cemetery Ridge** — Open [Across the fields at 4.25 seconds](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=crowd&at=4.25). Compare with Ridge panorama to judge scale. Play [Field descent](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=descent&at=0) to follow one walker from above the field to eye level. Scrub to move through the shot or drag to take manual control.

## Evidence and limits

The source notes in [the viewer](../parent-pwa/battles/index.html) link to the records, photographs, maps and asset credits. Keep those notes in sync with changes to the scene.

The [Gettysburg Foundation](https://www.gettysburgfoundation.org/exhibits-tours-events/historic-sites/gettysburg-lincoln-railroad-station) describes the railroad station’s use as a field hospital. [Photographs of the station model](https://www.gettysburgdaily.com/940/) inform the exterior. The building dimensions, finishes, canopy and railway alignment are estimates. The litters, supplies and trees beyond the tracks illustrate the setting. Their exact locations are unknown.

USGS elevation and modern aerial imagery establish the geographic reference. The [Warren survey](https://www.loc.gov/item/99448794/) postdates the battle. The [1858 county map](https://www.loc.gov/item/2004629149/) predates it. Neither establishes the location of individual people during an event. Compare persistent features such as roads and ridgelines before judging small differences in alignment.

The historical accounts guide the sequence. People, formations, movement, smoke, vegetation, weather and damage are illustrative. Playback seconds describe animation time. Scrubbing does not recover an exact historical instant. The scene does not establish individual identities or troop counts. Foreground faces, clothing silhouettes and repeated poses remain visibly stylized.

### Oak Ridge and the McClean farm

Compare the [northern parcels from above](http://127.0.0.1:8764/battles/?place=oak-ridge&day=1&view=plan&pin=-390.13,-2839.49,600) with [the same field at eye level](http://127.0.0.1:8764/battles/?place=oak-ridge&day=1&view=walk&pose=-390.13,-2839.49,0.58,-0.02). Selected field boundaries, woodland edges, orchard symbols and roads follow the [Warren survey](https://www.loc.gov/item/99448794/). The trees and grass are generated examples. The reconstruction estimates crop colors, spacing, heights and visibility. The map registration is approximate, and the northern survey coverage is partial.

Choose [McClean house](http://127.0.0.1:8764/battles/?place=oak-ridge&day=1&detail=farm) or [McClean barn](http://127.0.0.1:8764/battles/?place=oak-ridge&day=1&detail=redBarn). The two generic houses formerly beside the visitor stop have been removed. The map, exterior walking boundaries and model use the same rotated footprints from `mcclean.js`.

The [NPS historical report](https://irma.nps.gov/DataStore/Reference/Profile/2268139) describes a white house facing south, a later brick addition and a red wooden barn. The model uses the reported 25 × 20 ft house core and 40 × 55 ft barn as estimates. The family account follows [Stone Sentinels](https://gettysburg.stonesentinels.com/battlefield-farms/mclean-farm/). Approximate modern roof centers are (747,143) and (704,229) in the first 1024 px aerial inset. Their separation is about 60 m. The modeled trees, lane, doorways, roof pitches, shutters and apron are illustrative. The aerial cannot establish the precise 1863 layout.

### Low-light viewing

The [predawn defense at 6.10 seconds](http://127.0.0.1:8764/battles/?place=culps-hill&day=3&moment=predawn&detail=defense&at=6.1) illustrates the light cast by a single shot. Clear **Show firing flashes** under **Sources & controls** to remove brief illumination from the hill and bombardment scenes while retaining movement and drifting smoke. The lighting and cue times are illustrative.

### Culp’s Hill photograph

The [Library of Congress record](https://www.loc.gov/resource/cwpb.01643/) dates the photograph to 1863. The local file `culps-1863.jpg` is the complete [1024 × 955 service image](https://tile.loc.gov/storage-services/service/pnp/cwpb/01600/01643v.jpg) from the Prints and Photographs Division, Civil War photographs, 1861–1865. The catalog lists no known publication restrictions.

Open [Trench view](http://127.0.0.1:8764/battles/?place=culps-hill&day=2&detail=trench&at=3) and choose **Face slope**. Slide along ten metres of the cut and choose **Stand** or **Crouch** to compare sightlines at 1.68 m and 1.04 m above the modeled floor. During the [July 3 defense](http://127.0.0.1:8764/battles/?place=culps-hill&day=3&moment=morning&detail=trench&at=3), the slider stops at eight viewpoints clear of the soldiers. Using a trench control after a free orbit returns you to the selected spot. The dimensions and viewpoints are illustrative.

Rotate the [Model 1858 canteen](http://127.0.0.1:8764/battles/?model=canteen) to inspect the folded seam, spout and three brackets. The [Smithsonian collection record](https://americanhistory.si.edu/collections/object/nmah_310924) describes the form and materials. The proportions, wear and [placement inside the trench](http://127.0.0.1:8764/battles/?place=culps-hill&day=2&detail=canteen&at=3) are illustrative.

Open **Scenes → 3D models → Trench** to rotate a 2.8 m section across the hollow. Choose **Crouching** or **Standing** to compare the height of the same soldier with the bank and logs. His boots stay on the floor as the hips and knees move. **Empty** hides the figure without moving the camera. **Side view** traces the estimated ground before digging with a dashed line. The cutaway uses the same earthwork profile as the battlefield and trims the timbers to expose their ends. The slope, cut depth, soil colors, roots and boot marks are illustrative. **See in scene** opens the [ground-level view on July 2](http://127.0.0.1:8764/battles/?place=culps-hill&day=2&moment=featured&detail=trench&at=3).

The geographic reference is the [Culp’s Hill observation tower parking area](https://www.nps.gov/gett/planyourvisit/directions.htm). [East slope](http://127.0.0.1:8764/battles/?place=culps-hill&day=3&moment=morning&detail=defense&at=6) looks along the breastworks during the morning fighting. The [park history](https://www.nps.gov/gett/learn/historyculture/culps-hill.htm) describes the fighting and the eastern slope. The model turns the line to face east over the falling terrain. The precise location, trench profile, woodland density and timing are illustrative. The same local coordinates drive the cut, log cover, woodland, soldiers and camera. The first rank appears on the evening of July 2 and in the predawn and morning periods on July 3.

[Wooded slope](http://127.0.0.1:8764/battles/?place=culps-hill&day=2&moment=evening&detail=woodedClimb&at=6) follows the evening attack described by the [American Battlefield Trust](https://www.battlefields.org/learn/maps/gettysburg-culps-hill-july-2-1863). The view looks downhill from the upper position. The 25 figures and their paths are illustrative. The route solver checks the modeled boulders, tree trunks and neighboring paths. The walking camera uses the same obstacles. The lower hill is outside this reconstruction. The photograph has no verified camera coordinates. Atlas uses the visitor’s current viewing direction and widens the lens for comparison. The seated figures in the photograph are not identified with anyone in the reconstruction.

### Regimental colors

[Follow a Confederate color bearer](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=colors&at=0) during the advance. After 12 seconds, select **Wall crossing** to keep following him as the next rank approaches the wall. The [Minnesota Historical Society](https://www.mnhs.org/mnopedia/search/index/thing/twenty-eighth-virginia-infantry-regimental-battle-flag) records the capture of the 28th Virginia Infantry’s flag by the 1st Minnesota on July 3. The reconstruction uses the flag’s documented dimensions and design. The anonymous figure and path are estimates. The capture itself is outside this sequence.

### Union guidon

[Inspect the marker on July 3](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=guidon&at=3.5). The [New York State Military Museum catalog](https://museum.dmna.ny.gov/flags/infantry/125th-regiment-ny-volunteer-infantry/125th-regiment-ny-volunteer-infantry-guidon-civil) describes accession 1995.3689, a swallowtail silk guidon with 34 gold stars. The procedural model uses its 29¾-inch hoist and 40-inch fly. The star layout, fabric shading, bearer and location near the Angle are illustrative. The model does not identify this figure as a particular member of the 125th New York.

### Troop maps

[Compare the July 3 troop map with the reconstruction](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&view=plan&pin=-135,635,550&compare=troops). In **North up**, select **Compare side by side → Troop map**. The left image projects the selected sheet onto the elevation triangles using the same camera as the 1863 view. Drag the divider or use the arrow keys. Copy the URL to reopen the comparison at that place and scale. Close it and zoom out if labels look enlarged. Areas outside the sheet remain dark.

Choose **Map → Troop map**. Use **Explore events** to change days and preview a scene. The gold ring marks the subject of the 3D view on the approximately aligned map. Choose **Visit** to open that view, or **All stops** to restore the full map. Use **Stop names** to show the labels, or **Choose viewpoint** to zoom and place a walking view. The three sheets depict multiple times on each day. The blue and red markings are the mapmaker’s interpretation of Union and Confederate positions. The moving figures in Atlas are illustrative.

Source and credit go to the Library of Congress, Geography and Map Division, [Bachelder, 1876](https://www.loc.gov/item/lva0000067/), sheets [1](https://www.loc.gov/resource/glva01.lva00067a/), [2](https://www.loc.gov/resource/glva01.lva00067b/) and [3](https://www.loc.gov/resource/glva01.lva00067c/). Rebuild with `python3 scripts/build_gettysburg_positions.py /tmp/atlas-sheets` using OpenJPEG, OpenCV and NumPy. The build matches the engraved topography to Warren, fits a quadratic transformation and exports a 5.26 × 7.01 km strip extending south past Little Round Top. The median residuals on held-out matches were 1.95, 1.60 and 2.04 pixels respectively at half the original scan resolution. These compare scans only. They do not measure geographic or historical accuracy.

### Oak Ridge on July 1

[Look west from the wall](http://127.0.0.1:8764/battles/?place=oak-ridge&day=1&detail=oakLine&at=6) or [watch the advance](http://127.0.0.1:8764/battles/?place=oak-ridge&day=1&detail=oakApproach&at=6). The [U.S. Army history](https://history.army.mil/portals/143/Images/Publications/catalog/75-10.pdf#page=24) describes Baxter’s use of a stone wall against Iverson. The [park landscape inventory](https://irma.nps.gov/DataStore/FileSource/Get/2288417?filename=GETT_First+Day-Union+1st+Corps_CLI+Park+Report_2021.pdf#page=53) places the afternoon approach from the north and west. The estimated segment stands west of the [12th Massachusetts](https://gettysburg.stonesentinels.com/union-monuments/massachusetts/12th-massachusetts/) and [88th Pennsylvania](https://gettysburg.stonesentinels.com/union-monuments/pennsylvania/pennsylvania-infantry/88th-pennsylvania/) monuments. The 40 defenders and 216 approaching soldiers represent a portion of the action. A staggered volley illustrates the exchange at the wall. Here and in the [Culp’s Hill defense](http://127.0.0.1:8764/battles/?place=culps-hill&day=3&moment=morning&detail=defense&at=3), watch for blinks and brief glances toward nearby shots. The reconstruction groups shots close together in time and varies each defender’s reaction. These gestures are illustrative. The smoke and optional sound use the position of each rifle at its cue. The figures’ routes, rank spacing and timing are estimates. The scene omits casualties.

### Little Round Top

[View the valley from above](http://127.0.0.1:8764/battles/?place=little-round-top&day=2&moment=morning&view=plan&pin=-443,3000,600). Compare the 1863 interpretation with the Warren survey using **Map**. The valley layer traces 33 approximate field outlines, woodland, orchard symbols and two road segments on the later survey. Tree spacing, individual trees, crop colors and planting patterns are illustrative. The working crop starts at pixel (1200, 3020) on the 3840 × 4258 sheet. The overlapping central and valley outlines share a single tree population along their boundary.

[Look west from the summit](http://127.0.0.1:8764/battles/?place=little-round-top&day=2&detail=summit). Select Morning, Late afternoon and Evening, then July 3 to compare the exposed position with the stone breastworks. The anchor follows the [Warren monument coordinates](https://gettysburg.stonesentinels.com/monuments-to-individuals/gouverneur-warren/). The [park landscape inventory](https://irma.nps.gov/DataStore/FileSource/Get/2288635?filename=GETT_Little+Round+Top_CLI+Update+Park+Report_2026.pdf.pdf#page=54) describes the rough slopes and construction overnight. The terrain uses the regional elevation model and aerial photography. The forest edges follow a rough trace of Warren. Individual outcrops, figures, smoke and wall placement are illustrative. The same rock positions determine patches of exposed soil and grass on all three days. Nearby boulders use continuous stone textures across their faces. [Uphill advance](http://127.0.0.1:8764/battles/?place=little-round-top&day=2&detail=ascent&at=6) shows an illustrative group below the crest. The [American Battlefield Trust account](https://www.battlefields.org/sites/default/files/atoms/files/jplp-articles.pdf#page=12) describes the attack by the 4th and 5th Texas and the arrival of the 140th New York. The short movement illustrates one part of the climb. It does not reproduce regiment strengths or exact paths. [Follow a soldier](http://127.0.0.1:8764/battles/?place=little-round-top&day=2&detail=climber&at=4) tracks one anonymous figure. Both wrist targets follow the same moving rifle, while other figures retain shoulder slings. The model checks each route against the large boulders, samples foot elevations along the terrain and adjusts upper-body lean for the grade.

The [Little Round Top chapter](http://127.0.0.1:8764/battles/?chapter=little-round-top&at=6) rises over the defenders and looks down the western face. [Lower slope](http://127.0.0.1:8764/battles/?place=little-round-top&day=2&detail=lowerSlope&at=6) shows 108 additional figures in broken groups below the foreground climbers. The [National Park Service landscape study](https://parkplanning.nps.gov/showFile.cfm?projectID=50904&sfid=278513#page=14) describes a largely cleared, rocky western slope and regiments from Texas and Alabama in the fighting. The model uses the terrain and outcrop footprints to position the groups. Their numbers, timing and routes are illustrative.

[Pause at the first shot](http://127.0.0.1:8764/battles/?place=little-round-top&day=2&detail=summit&at=2.51) or replay from the start. Defenders crouch and look over the rocks at different times. Six raise their rifles and fire. Smoke leaves each muzzle and nearby troops react after a short delay. Sound is opt-in and includes travel time. Turning off firing flashes leaves the smoke visible. Individual firing positions, reactions and shot times are illustrative.

### The July 3 bombardment

[Seminary Ridge](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=westernBattery&at=1.4) looks east during the July 3 bombardment. Pause and switch between **Seminary Ridge** and **Ridge panorama** in Field details to compare the same instant. With sound enabled, a shot travels about 1.16 km to the other ridge in roughly 3.4 seconds. During playback, turn toward a gun as its report fades. Stereo direction tracks the camera. The simulated sound loses high frequencies with distance and softens where the terrain grid rises above the line to the listener. Buildings, trees and atmospheric conditions are omitted from this approximation. The [National Park Service landscape report](https://irma.nps.gov/DataStore/FileSource/Get/2257218?filename=GETT_CLR_Record_of_Treatment_v1_508.pdf#page=163) describes the cannonade. The [present Virginia monument](https://gettysburg.stonesentinels.com/confederate-monuments/virginia/) provides a geographic reference. The nine guns near that landmark, 27 anonymous crew members, firing sequence and smoke are illustrative. The clip omits loading and the larger battery line.

[Gun line](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=gunLine&at=3.7) looks north along 111 metres of the clearing. The crews react to their own gun and nearby shots. The condensed sequence shows one shot per piece.

[Beside the western carriage](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=westernBattery&at=1.55&orbit=-844.7724,679.75,2.65,.12,4.6,.8), drag the timeline from 1.35 to 2.3 seconds. Watch the wheels roll, the rear of the carriage scrape the slope, and the smoke thin as it moves away from the muzzle. The soil disturbance and smoke are illustrative.

[Artillery horse team](http://127.0.0.1:8764/battles/?model=team) shows three pairs hitched to a two-wheeled limber. Choose **See in scene** and press Play to [watch the horses behind Cemetery Ridge](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=team&at=3.7). The [National Park Service account of Cushing’s battery](https://www.nps.gov/gett/learn/historyculture/cushing-at-gettysburg.htm) describes horses remaining hitched on the Union side. The [park’s artillery guide](https://www.nps.gov/gett/learn/education/artillery-and-teamwork-student-program-pre-visit-lesson.htm) describes a six-horse team. The stationary model illustrates the vehicle and harness. The horses, placement, trampled grain and harness geometry are estimates. The studio shows the equipment alone. The field scene includes three anonymous drivers and does not identify this team with a particular battery.

[Water carrier](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=water&at=7.5) follows one driver approaching the team from the front. Two others hold leads that hang between their hands and the moving bridles. The illustrated route covers about nine metres. At [11 seconds](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=water&at=11), the driver steadies the pail and the lead horse lowers its muzzle into the water. The drivers’ positions and gestures are estimates.

[Artillery limber](http://127.0.0.1:8764/battles/?model=limber) opens a rotatable vehicle model. Choose **See in scene** to visit [four detached limbers on Seminary Ridge](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=limber&at=3.7). The [Gettysburg National Military Park guide](https://www.nps.gov/gett/learn/education/artillery-and-teamwork-student-program-pre-visit-lesson.htm) describes the two-wheeled vehicle and its horse team. The chest and copper lid draw on the [Park Service’s illustrated equipment reference](https://npshistory.com/publications/battlefield/hwp/19th-century-artillery-manual-2018.pdf#page=10). The four examples share the artillery wheel model and rest on their wheels and pole shoes. The chest is closed and the team is omitted. Placement, count, dimensions and finish are estimates.

[Western wheel tracks](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=westernBattery&at=2.6&orbit=-844.7724,681.21,1.05,.69,3.3,.13) shows the marks after the first central gun fires. Scrub back to 1.2 seconds and forward again. Each tire leaves a narrow line and the wooden trail makes a wider scrape. The compressed grass and soil marks follow the illustrated recoil distance.

[Crew close-up](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=westernBattery&at=1.4&orbit=-844.7724,679.75,.49,.02,1.23,1.43) frames a gunner as the nearest piece fires. Scrub from 0 to 2.6 seconds to see the hands rise, track the ears as the head dips, then lower. The gestures are illustrative. The crew motion test checks the palm targets in the animation rig, fingertip motion and replay. It does not measure skin contact on the rendered meshes.

[Inspect the carriage during recoil](http://127.0.0.1:8764/battles/?model=carriage&inspect=0.42). Rotate toward the side and move the slider to see the wheels roll and the iron shoe at the end of the wooden trail move over the ground. The fittings are illustrative. The display uses a level floor, while the battlefield carriage follows the local slope.

[Artillery carriage](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=carriage&at=2.5) opens shortly before the nearest gun moves. Compare the [flash at 3.15 seconds](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=carriage&at=3.15) with the [tracks after recoil](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=carriage&at=4.2). The wheels and the carriage share an axle that banks with the terrain. The trail pivots about it as the ground rises or falls. Local light, wheel impressions and the scrape beneath the wooden trail follow each shot on the same clock. These effects are illustrative. The [American Battlefield Trust map and account](https://www.battlefields.org/learn/maps/gettysburg-artillery-placements-july-3-1863) describe Union artillery returning fire. Three field pieces and nine anonymous figures illustrate a small portion of that exchange. Their positions, equipment, timing and movements are estimates. Each piece fires once in this clip. The model omits the rest of the crews and the loading sequence.

### Direction of the July 3 advance

[North-up field comparison](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&at=5&view=plan&pin=311.54760,777.21000,600.00000) shows the cultivated ground around Cemetery Ridge. The twenty broad parcels use planting bands oriented along their longest traced edge. The direction, growth patterns, track widths and road wear are illustrative. Field texture is generated from fixed seeds in survey coordinates so zooming, changing dates and reloading preserve the same layout. Use **Compare side by side** to see the 2024 aerial or Bachelder map at the same scale.

[Formation shift](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=formations&at=6) opens facing north on the map. The [American Battlefield Trust account](https://www.battlefields.org/learn/maps/gettysburg-picketts-charge-july-3-1863) contrasts Pickett’s leftward shift with the straight advance of Pettigrew and Trimble. Atlas angles six southern groups northward while the other groups continue east. The simulation illustrates those directions in a small part of the field. Its groups do not correspond one-to-one to historical units. Amber dots follow the modeled Confederate soldiers and blue dots follow the Union line, including the figures at the wall. The diagram fades away as the view drops to ground level. The arrows project each group’s direction from a walker in its middle rank. The arrow lengths have no distance or speed scale.

Choose **Follow a wall crossing** on the formation map to start two seconds before the scene changes. [Open the approach](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=formations&at=10&figure=1919&orbit=309.20171,777.51183,2.2907963,.57,4.35,1) and press Play, or [inspect the step onto the stones](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=crossing&detail=formations&at=5&figure=1919). The follow view combines the advance and crossing into a 24-second sequence. The slider passes into Wall crossing at 0:12. Links store seconds within each clip, so 0:17 on the slider is five seconds into Wall crossing. These are animation times. Returning to the map restores the current clip’s 12-second controls.

**Eye level** places the camera at the simulated eye position. [Look toward the stone wall](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=formations&at=10&figure=1919&eyes=0,-.07,1) or [look west from the Union line](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=formations&at=6&figure=1720&eyes=0,-.07,1). The camera follows the body’s heading with a level horizon so animated glances do not force the visitor to turn. Drag or use the arrow keys to look around and scroll or pinch to zoom. Toggle Eye level again to restore the outside view. Nearby surfaces within 22.5 cm are clipped to keep the selected figure’s face and hat out of view.

Select an amber or blue dot to pause at that instant and follow an individual. With the canvas focused, Enter selects the soldier nearest the center. Play or scrub to follow their movement, then choose **Formation map** or press Escape to return. A paused link can reopen a [marcher](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=formations&at=6&figure=756) or a [defender](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=formations&at=6&figure=1720). The figure number is a model index for that scene. These soldiers are anonymous. The camera chooses a clear angle at selection and visitors can rotate it as the ranks move.

[Union line](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=defenders&at=3) follows the eastern side of the wall. Switch between Early afternoon, Late afternoon and Wall crossing to compare the same ground. The [National Park Service landscape study](https://irma.nps.gov/DataStore/FileSource/Get/2188403?filename=Campbell_2004_TreatmentPhilosophy-The1863Landscape.pdf#page=13) describes how the wall and slope sheltered Union troops. The model adds 257 illustrative figures beyond the central scene during the bombardment and assault. Numbers, spacing and poses are estimates.

[Fire at the wall](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=ridgeVolley&at=3) shows the same advance from behind the Union line. Play from three seconds to see five soldiers fire, then choose Wall crossing. The smoke remains in the air as the rifles lower. Sound is optional. The timing, positions, reactions and [parked supply wagon](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=wagon) are illustrative. The model omits casualties.

### Cemetery Ridge registration

[The Angle](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=angle) frames the eastward turn of the wall. The previous center was the [Pennsylvania Memorial parking lot](https://www.nps.gov/gett/planyourvisit/directions.htm). The new center is 39.81300° N, 77.23636° W, about 615 m northwest. Old links with explicit world coordinates retain their saved position. Links using the place name alone follow the new stop.

The [park account](https://www.nps.gov/places/the-angle.htm) and [monument coordinates](https://gettysburg.stonesentinels.com/union-monuments/pennsylvania/pennsylvania-infantry/71st-pennsylvania/) locate the area. The 2024 aerial provides a visible boundary. The central gap, endpoints, rail connections and individual stones are estimates. Open the [Copse of Trees](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=copse), then select **North up → Compare side by side**. The [park description](https://www.nps.gov/places/high-water-mark-monument-and-copse-of-trees.htm) places bushes and small trees above shallow granite. The 2024 aerial centers the patch approximately 51 metres south and 37 metres east of the ridge stop. Tree heights, stems and exposed rock faces are illustrative. None of these observations establishes precise troop positions.

Compare Morning, Early afternoon, Late afternoon and Evening without leaving The Angle. The corner stays in frame. Only Late afternoon shows the arriving group. The [wall view at 12 seconds](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=wall&at=12) shows the stretch farther south near the monument. These scenes illustrate different moments in the day. The 12-second movement is a short excerpt and the figures do not represent recorded identities or counts.

[Beyond the wall](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=breach&at=12) projects two modern memorials onto the late-afternoon scene. Stone Sentinels lists the [71st Pennsylvania monument](https://gettysburg.stonesentinels.com/union-monuments/pennsylvania/pennsylvania-infantry/71st-Pennsylvania/) at 39°48′46.8″ N, 77°14′10.6″ W and the [Armistead marker](https://gettysburg.stonesentinels.com/monuments-to-individuals/lewis-armistead/) at 39°48′47.5″ N, 77°14′09.0″ W. The former plots about 7 m east of the scene origin. Both use the same projection as the terrain. The [National Park Service account](https://www.nps.gov/places/the-angle.htm) describes the subsequent crossing and identifies the latter spot as approximate. The labels give context for the approach. No individual track is inferred between the two memorials.

[Emmitsburg Road](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday&detail=road&at=3) follows a roughly 288 m stretch of the existing Warren survey trace. Compare Early afternoon and Late afternoon, then [look across the road](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=roadEast&at=3) toward the advancing ranks. The [NPS landscape study](https://irma.nps.gov/DataStore/FileSource/Get/2188403?filename=Campbell_2004_TreatmentPhilosophy-The1863Landscape.pdf#page=71) documents the obstacle posed by post-and-rail and plank fences. The reconstruction estimates widths, panel spacing, which side had which style, and the timing and location of openings. [Road crossing](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=fences&detail=road&at=0) illustrates 36 soldiers passing through three pairs of openings. Watch from [behind the files](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=fences&detail=roadEast&at=4). The later advance starts with the marchers already east of the road.

**[Road ranks](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=fences&detail=formations&at=5)** shows three groups of twelve crossing the fences. Use **Gap** to switch openings, then choose an amber dot or press Enter on the map to follow the figure nearest the center. Choose **Eye level** and drag to look around. [Start inside the middle group](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=fences&detail=formations&figure=16&eyes=0,-0.07,1&at=5.5). Choose **March to ridge** after selecting a soldier to extend the 12-second crossing. The camera follows the same person across the fields until the group stops short of the stone wall. Beyond the fences, 432 additional figures move across the field in two waves. These groups illustrate the scale of the advance. Their size, pace and placement do not represent a count or tracked regiments. Use [Other ranks](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=fences&detail=formations&figure=305&march=1&ranks=1&at=63) to explore six sections from south to north, each with a front and rear wave. Select an amber dot to follow any of the 468 marchers. The original road figures retain their saved numbers, 0 through 35. The additional figures use 36 through 467. The three walks take roughly 1 minute 45 seconds to 2 minutes 40 seconds. [Watch the last stretch](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=fences&detail=formations&figure=4&eyes=0,-0.07,1&at=151&march=1). Switch to [Union line](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=fences&detail=formations&figure=4&eyes=0,-0.07,1&at=151&march=1&line=0,0,1) to watch the same group from behind the wall. Drag to look around and use **Back to march** to resume the previous viewpoint without changing the clock. The observer locations are estimates. Eight Union figures fire at staggered intervals across the three approaches. The approaching figures duck and settle short of the wall. These individual encounters are illustrative. [Join the march after one minute](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=fences&detail=formations&figure=4&eyes=0,-0.07,1&at=60&march=1). [Formation map](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=fences&detail=formations&figure=4&march=1&ranks=1&at=67) keeps the same time and follows the soldier marked by a white ring. The dashed line and distance show how far that soldier has left to walk. Use **Group** to compare the three approaches at the same instant. Groups with shorter routes remain in place after their arrival. **Follow at eye level** returns to the marked soldier. **Back to road** restores the 12-second crossing. **Wall advance** follows a different group at the wall. The routes and the timing of the crossing are illustrative.

At the end of the 12-second Emmitsburg Road scene, choose **Wall advance →**. After the standalone July 3 approach, choose **Over the wall →** to continue directly to the crossing. Both buttons work in full view and open paused when reduced motion is enabled. **Replay** repeats the current scene.

[Wall advance](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=passage&at=0) follows the center of eight illustrated routes through both halves of the assault. Press **Play** or drag the 24-second timeline. The camera sweeps from behind the approaching group to a side view of the wall. Drag the scene to choose your own angle. The [crossing at 17 seconds](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=crossing&detail=passage&at=5) uses the second scene’s local clock in the link.

[Wall crossing](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=crossing&detail=crossing&at=4.2) follows the approach as a separate 12-second illustration. The [park account](https://www.nps.gov/places/the-angle.htm) describes about 200 men following Armistead over the wall. Eight anonymous figures illustrate that event in the model. Each uses two footholds sampled from the reconstructed stones. The background formation and smoke resume from the last frame of the approach. The two chapters share a 24-second clock for breathing, head turns, weapons and flag movement. The defenders start their turn with their weight on the same feet as the preceding shot. The same 76 advancing foreground figures remain on the field as the Union group near the crossing moves east. The cuts compress time and do not establish a historical interval. Their paths, posture, spacing and timing are estimates. The scene omits casualties. The Brian and Leister farm viewpoints share this interval. Run `node scripts/check_gettysburg_crossing.cjs
node scripts/check_gettysburg_passage.cjs --capture` against the local server to check the passage, rewind and phone layout.

The third inset is a 1024-pixel square spanning 0.006 degrees in both axes. Keep its center in `scripts/build_gettysburg_insets.py` synchronized with `angle` in `parcels.js`. The test samples the wall in the inset crop starting at atlas pixel (2460,235). Each pixel represents roughly 0.50 m east–west and 0.65 m north–south. These checks measure internal registration to the imagery only.

## Implementation

Files below are in [parent-pwa/battles](../parent-pwa/battles/).

- `field.js` connects camera controls, navigation and playback. Preserve existing numeric chapter links when changing `chronology.js`.
- `terrain.js` and `landscape.js` provide the shared ground reference. Check new geometry against walking routes in `walk.js`.
- `scenery.js` assembles foreground figures and vehicles. `people.js`, `garment.js`, `stride.js` and `posture.js` supply the human models and animation. Update instance bounds when animated parts move beyond their original positions.
- `distance.js` renders the crowd. Within 12 metres, walkers share foreground skin shading and wool and leather normal maps. Brass trim uses an approximate reflection of sky and ground that changes with daylight. Each of the six field portraits appears with both shoulder-slung and hand-carried rifles. The close-up leather sling has a flat cross-section. Its middle follows the coat at the shoulder while both ends follow the rifle. Hand-carried rifles share a forearm transform with the closed grip. The loaded arm swings less and compensates for the torso leaning uphill. Coat hems gather and lift over the advancing thigh. The close models use raised front panels with buttons seated against the fabric. The distribution and gestures are illustrative. The six field portraits vary in width, length and jaw contour. Each appears with both a felt hat and a cap, and with four grooming choices (clean-shaven, sideburns, moustache or full beard). These 48 combinations are visual variations on six face meshes. Their proportions in the crowd are illustrative. Hats tilt with their bands and peaks. The coat and straps follow shoulder motion, and the inner sleeve and trouser folds compress with elbow and knee flexion. Distant figures use simpler lighting.
- `skylight.js` and `contact-light.js` handle atmospheric and surface lighting. The [evening view west from Cemetery Ridge](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=evening&view=walk&pose=317,782,1.202,.075) uses a longer view across the valley and warm haze in the direction of the setting sun. The visibility and haze are illustrative. A seeded cloud layer moves with the scene clock and casts approximate shadows near the ground camera. Its coverage and speed are illustrative. The HDR panorama supplies the background and diffuse light. Run `node scripts/check_gettysburg_clouds.cjs` with the local server on port 8764 to check motion, rewind, the crossing transition and ground shading. Check both daylight and dusk after changing materials.
- The build scripts named `scripts/build_gettysburg*.py` prepare local assets. Review their inputs before rebuilding. Update the shell cache version in `parent-pwa/sw.js` with viewer changes and check offline reloads.

### Checking the infantry advance

Nearby marchers at Cemetery Ridge may briefly duck, blink, look toward a report and recover their pace. These responses are illustrative. The scene clock drives each response so replay and the transition into the next chapter preserve foot placement.

Beyond the detailed sunlight shadows, terrain shading uses an approximate canopy footprint for each regional tree. The renderer separates low orchard crowns from taller woodland, then shifts their shade according to the scene’s sun direction. This two-height estimate ignores fine branches and changes of grade. The aerial photograph and Warren survey retain their own lighting.

[Look up through the canopy](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&view=walk&pose=570,1590,0,.8). Tree locations seed differences in crown height, tilt and spread. The detailed shadow pass uses the same crown shape and gusts. Close to the visitor, each of six limbs carries two leafy forks. The local pool holds up to 1,920 sprays on 160 trees. These forms illustrate the traced woodland areas. The survey does not record individual tree shapes.

[Inspect the woodland floor](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&view=walk&pose=570,1590,0,-.76). Fallen leaves and twigs are generated in `duff.js`. The woodland cover and road masks determine where they appear. Nearby grasses and broad leaves use repeatable clusters around the modeled trees. The species, density and individual placements are illustrative.

The [formation overview](http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=formations&at=6) uses a directional shadow map up to 332 metres across. Its footprint contracts to 76 metres near the ground to preserve small details without increasing texture memory. Distant shadows have softer edges.

The crowd uses separate width and height scales. Each marching boot casts a soft patch of shade on the local terrain plane. The patch weakens as the boot lifts and fades into the distance. It approximates blocked skylight beyond the reach of the directional shadow map. The stride solver and the forward axis of each model use the same height scale. Both boots rest on the ground briefly at each transfer. The WebGL test samples the hip and ankle pivots of all 1,620 marchers at 24 frames per second across the 12-second advance. It compares the near, distant and shadow shaders and checks that each figure transfers weight toward the supporting foot.

### Checking uphill movement

At Little Round Top and Culp’s Hill, each uphill route has a forward grade and a cross slope. The boots follow the elevation mesh while the hips shift toward the supporting leg. The shift narrows near obstacles. The browser test samples both rendered sole meshes at 24 frames per second over the 12-second sequence. It measures ground contact against the same terrain triangles used in the viewer. These measurements describe animation fit and do not establish the soldiers’ historical paths.

The leather strap, central buckle and brass side buttons on the Union infantryman’s forage cap follow the [Smithsonian collection example](https://www.si.edu/object/us-army-forage-cap%3Anmaahc_2019.99.2). The model simplifies the hardware and omits the embossed insignia. Choose **Soldier → Portrait** to inspect the fit above the visor.

### Rebuilding the portraits

The nine illustrative heads include six field portraits and three additional town portraits. The studio and nearby marchers share iris shading and corneal highlights. A diffuse lighting approximation softens the transition into shade across the face and admits warmer backlight at the ears and nose. Beard and eyebrow highlights follow the curves of the individual locks on foreground figures. A recessed surface behind the lips follows the jaw and stays separate from the outer skin during mesh simplification. Each eyebrow strand inherits the expression of its supporting face triangle. When rebuilding a head, run `node scripts/check_gettysburg_skin.cjs` and `node scripts/check_gettysburg_portraits.mjs` to check coverage on both sides and sample the distance between the raised brow and the skin. The field portraits combine MakeHuman age and face targets with local cheek, chin, mouth and nose adjustments. The build checks each downloaded asset against its SHA-256 digest. Run both steps together so the occlusion stream matches the vertex order in the mesh bundle.

```sh
python3 scripts/build_gettysburg_people.py
blender -b --factory-startup --python-exit-code 1 -P scripts/shade_gettysburg_people.py
```

The first step requires NumPy. The second uses Blender’s Python API. Keep the three town portraits in slots 3 through 5. The viewer uses the field portrait indices in `people.js` to select matching hair, eyelids and beard attachments. For a [profile at Culp’s Hill](http://127.0.0.1:8764/battles/?place=culps-hill&day=2&at=0&detail=person&orbit=1700.15193,-0.82221,-1.6515927,0.08,0.86,1.38325), orbit around the ear and nape during a head turn. Nearby foreground figures have tapered locks growing from the clipped scalp. The marching crowd retains the lightweight scalp layer.

## Verification

Run from the repository root with the server above running, Playwright installed and Chrome available.

```sh
node scripts/check_gettysburg_contacts.cjs --capture
node scripts/check_gettysburg_continuity.cjs
node scripts/check_gettysburg_parcels.cjs --capture
node scripts/check_gettysburg_atlas.cjs --capture
node scripts/check_gettysburg_location.cjs --capture
node scripts/check_gettysburg_phone.cjs --capture
node scripts/check_gettysburg_alignment.mjs
node scripts/check_gettysburg_live.cjs --capture
node scripts/check_gettysburg_arrival.cjs --capture
node scripts/check_gettysburg_continue.cjs --capture
node scripts/check_gettysburg_evidence.cjs --capture
node scripts/check_gettysburg_aerial_stops.cjs --capture
node scripts/check_gettysburg_walk_arrival.cjs
node scripts/check_gettysburg_brian.cjs --capture
node scripts/check_gettysburg_offline.cjs
ATLAS_TEST_TIMEOUT=300000 node scripts/check_battles.cjs --offline --capture
node scripts/check_gettysburg_crowd.mjs
node scripts/check_gettysburg_crowd.mjs --volley
node scripts/check_gettysburg_gait_gpu.cjs
ATLAS_TEST_TIMEOUT=240000 node scripts/check_gettysburg_walkers.cjs --capture
node scripts/check_gettysburg_rims.mjs
ATLAS_TEST_TIMEOUT=240000 node scripts/check_gettysburg_wagon.cjs
ATLAS_TEST_TIMEOUT=300000 node scripts/check_gettysburg_explore.cjs
ATLAS_TEST_TIMEOUT=300000 node scripts/check_gettysburg_story.cjs --capture
node scripts/check_gettysburg_foliage.mjs
node scripts/check_gettysburg_canopy.cjs
node scripts/check_gettysburg_woods.cjs --capture
node scripts/check_gettysburg_formations.cjs --capture
node scripts/check_gettysburg_follow.cjs --capture
node scripts/check_gettysburg_eyes.cjs --capture
node scripts/check_gettysburg_line.mjs
node scripts/check_gettysburg_playback.cjs --defenders
node scripts/check_gettysburg_full_dates.cjs
node scripts/check_gettysburg_subject_dates.cjs
node scripts/check_gettysburg_voice_priority.cjs
node scripts/check_gettysburg_scrub.cjs
node scripts/check_gettysburg_pin.cjs --capture
node scripts/check_gettysburg_eras.cjs
node scripts/check_gettysburg_crossing.cjs
node scripts/check_gettysburg_passage.cjs
node scripts/check_gettysburg_mcclean.cjs --capture
node scripts/check_gettysburg_hill_photo.cjs --offline --capture
node scripts/check_gettysburg_carriage.mjs
node scripts/check_gettysburg_ridge.cjs --capture
node scripts/check_gettysburg_western_battery.cjs --capture
node scripts/check_gettysburg_drivers.cjs --capture
node scripts/check_gettysburg_crew.mjs
node scripts/check_gettysburg_stance.cjs
node scripts/check_gettysburg_mist.cjs
node scripts/check_gettysburg_angle.cjs --capture
node scripts/check_gettysburg_map.cjs --capture
node scripts/check_gettysburg_map_views.cjs --capture
node scripts/check_gettysburg_ambience.cjs
node scripts/check_gettysburg_spatial.cjs
node scripts/check_gettysburg_lower_slope.mjs
node scripts/check_gettysburg_summit_volley.cjs
node scripts/check_gettysburg_summit.cjs --capture
node scripts/check_gettysburg_scenes.cjs --capture
node scripts/check_gettysburg_finishes.mjs
node scripts/check_gettysburg_garments.cjs --capture
node scripts/check_gettysburg_display_contacts.cjs
node scripts/check_gettysburg_models.cjs --capture
node scripts/check_gettysburg_model_links.cjs
node scripts/check_gettysburg_section.mjs
node scripts/check_gettysburg_stance.cjs
node scripts/check_gettysburg_soil.cjs --capture
node scripts/check_gettysburg_oak.cjs --capture
node scripts/check_gettysburg_reactions.cjs
node scripts/check_gettysburg_wooded_climb.cjs --capture
node scripts/check_gettysburg_climbing_feet.cjs
node scripts/check_gettysburg_stride.mjs
node scripts/check_gettysburg_shadow_range.cjs
node scripts/check_gettysburg_road.cjs
node scripts/check_gettysburg_road_eyes.cjs --capture
node scripts/check_gettysburg_march.cjs --capture
node scripts/check_gettysburg_waves.cjs --capture
node scripts/check_gettysburg_wall_volley.cjs --slow
node scripts/check_gettysburg_descent.cjs --capture
node scripts/check_gettysburg_tracks.cjs
node scripts/check_gettysburg_road_seams.cjs
node scripts/check_gettysburg_skin.cjs
node scripts/check_gettysburg_hands.cjs --capture
node scripts/check_gettysburg_portraits.mjs
node scripts/check_gettysburg_expressions.cjs
node scripts/check_gettysburg_playback.cjs --portrait
node scripts/check_gettysburg_visibility.cjs
node scripts/check_gettysburg_shadow_lod.cjs
node scripts/check_gettysburg_playback.cjs
```

Inspect the captures in `artifacts/gettysburg/` for floating feet, missing trim, visible transitions and repeated faces. The playback check measures scene render callbacks over a 12-second passage at two viewport sizes. Record the renderer with the result. A narrow desktop viewport cannot establish performance on a phone.
