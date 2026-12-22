# Astrarium communicator

For a local trial from the repository root, run

```sh
python3 scripts/projector_host.py --bind 127.0.0.1 --catalog astrarium-stars
```

Open http://127.0.0.1:8900/ballot.html as pilot and open voting. Give each visitor the room code or visitor link. For local testing use separate browser profiles. On a trusted isolated LAN bind to the host LAN address and open the pilot page using that address so links work on other devices. Use trusted HTTPS for microphone access outside localhost.

Visitors open /communicator.html and enter the code. Pick a planet with arrows or Speak, Listen for a fact, and Vote to submit. The latest vote per browser profile per room counts. The pilot sees totals and chooses the course manually. No vote moves the ship. Keep the pilot tab open to retain the private tally key. Each round has a new code, ends after five minutes or on pilot close, and expires from memory after another 30 minutes. Restarting the server clears all rounds.

For the automated test, start a separate empty relay from the repo root in a second terminal

```sh
PYTHONPATH=scripts python3 -c 'from projector_host import ProjectorServer; ProjectorServer(("127.0.0.1",18951)).serve_forever()'
```

Run `node scripts/check_communicator.cjs` with Playwright and Chrome installed. Stop the test relay with Ctrl-C.

## Board integration plan

Use the sibling Astrolabe project's astrolabe175c ESP-IDF target as the reference for display, touch, Wi-Fi and audio. Keep its OTA identity and voice credentials separate from this device. Begin with a USB-powered bench unit. Test display rotation, touch coordinates and microphone-to-speaker record/replay before connecting to a session.

Port the three destination choices to a 466 × 466 round layout. POST JSON to /api/nautilus-ballot using a random identifier retained for the round. Example payload

```json
{"action":"vote","room":"1234abcd","device":"random-per-round-id","choice":"Mars"}
```

Expect HTTP 200 with the recorded choice, 409 for closed or 404 for an unknown room. Discard pending sends on disconnect. The current relay has no device authentication. Use an isolated test network until pairing and authenticated TLS are available.

For native speech, add a paired Astrarium voice endpoint. Capture only during an explicit talk gesture, show a recording indicator, stop on release or timeout, and pause playback while recording. Return a candidate destination for confirmation. Keep raw audio out of logs. Start with cached spoken facts for offline playback. The browser demo uses browser speech services and sends only the selected course to Astrarium.

The browser ID is self-issued. Clearing storage or changing profiles permits another vote. Before public use, issue a credential to each paired communicator, restrict round creation to the pilot, and replace the fixed planet list with server-provided mission prompts.

## A ride home · picture story

On /ballot.html check **Picture story** before opening voting. Open the visitor link on each child's device, using the same room for the whole story. The plain communicator code form is for planet voting. Read the opening question aloud. Browser speech starts after interaction where supported. The story screen never requests a microphone.

Swipe sideways or tap an edge to browse. Tap the big picture to choose. A check indicates a recorded vote. Another choice replaces it. A circular arrow means the device needs to reconnect. Each scene accepts votes for five minutes. The pilot chooses **Follow** beside a voted option, including after voting closes. This clears the previous votes and advances every connected screen. The heart marks the ending. Start a new room to play again.

The story uses POST /api/nautilus-ballot with story=true on open. Visitors poll with action=view and room, then include the returned scene in each vote. Pilot advance requires room, key, scene and choice. This prototype changes the visitor and pilot screens only. The projector and board firmware are separate integration steps.

## UNESCO picture tour

On /ballot.html select **UNESCO picture tour** and open voting. Open **Shared screen** on the projector. Use the **Open visitor screen** link on each communicator. Keep the pilot tab for the adult. Read the opening question aloud and let children swipe through the four model views. A center tap records one choice. The pilot follows a vote, then the same group chooses a closer look. Read or act out the discovery prompt together. Follow a **Fly again** vote to return to the four sites in the same room.

| Site | UNESCO ID | Things to notice |
| --- | --- | --- |
| Pisa | 395 | Leaning tower and round roof |
| Borobudur | 592 | Bell-shaped stupas and steps |
| Machu Picchu | 274 | Terraces and walls |
| Tikal | 64 | Tall temple and pair of temples |

The shared screen uses local stills from the project's Astrarium model previews in artifacts/heritage-{pisa,borobudur,machu,tikal}. The optional **Explore in 3D** link opens the hosted viewer in another tab with an internet connection. Return to the shared screen for the next vote. No child identifiers are included in that link.

For firmware, open with heritage=true. Each view supplies a scene revision, prompt, ordered choices, and pictures keyed by choice. Fetch relative JPEG paths from the same host. The pilot advances with a voted choice and the current scene revision. Repeated visits have distinct revisions so a delayed vote cannot affect a later visit.

### Touch steering

After the pilot follows a site vote, tap the plane/car button below the picture on a visitor screen. Choose the plane or car, then press or drag on the round pad while watching the shared screen. Release to stop. The return arrow goes back to voting. Other visitors can keep voting. The first active pad controls the view. An hourglass means someone else is steering.

- Flight circles the landmark horizontally and changes altitude vertically.
- Drive follows a low circular track facing the site. Push up or down to travel in opposite directions, left or right to adjust the rate. This is a guided camera ride without terrain collision or free driving.
- Selecting a site starts Astrarium’s Saucer World terrain renderer. It streams Esri World Imagery and Terrarium elevation online. The story picture stays visible while tiles load or if the network is unavailable. A detail choice resets steering and brings the camera closer. Closing voting alone does not disable steering.

Send action=steer to the ballot endpoint with room, scene, device, mode (fly, drive, stop) and x/y in [-1,1]. Positive y is up. Repeat about every 90 ms during contact. Release sends stop with zero axes. The server integrates only repeated samples, caps each step at 180 ms and forgets controller ownership after 550 ms without a sample. The screen reads pose through view. Run node scripts/check_heritage_helm.cjs against the disposable relay described above.

The four illustrative GLBs and machu.js come from the Astrarium UNESCO simulator's nautilus/inspect/surfaces directory. Source builders are scripts/build_pisa.py, build_borobudur.py, build_machu_picchu.py and build_tikal_plaza.py. Mapped outlines © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Machu Picchu terrain uses Copernicus DEM GLO-30. Architectural details and heights are approximations.
