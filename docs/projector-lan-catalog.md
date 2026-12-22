# Astrarium projector host

Run the host on the computer connected to the main projector. All screens and
the LCARS phone use the same host address on the local network. The host reads
Gaia tiles directly from the catalog directory and keeps the flight, camera
and crew relays on that network.

## Start the host

From the repository root, install NumPy in the Python environment used by the
host. Pass the directory on the mounted USB drive that contains the packed
catalog's `manifest.json`.

```sh
python3 -m venv .venv-projector
.venv-projector/bin/python -m pip install numpy
.venv-projector/bin/python scripts/projector_host.py \
  --catalog "/Volumes/Astrarium/catalog" --port 8900
```

For a trial with the existing catalog, use `--catalog astrarium-stars`.
Replace `/Volumes/Astrarium/catalog` with the actual mount and catalog path.

Open the following paths on the host's LAN address at port 8900.

| Device | Path |
| --- | --- |
| Main projector and pilot | `/saucer-world.html` to fly, plus `/projector/?output=front` for a dedicated front projection |
| Port projector | `/projector/?output=port` |
| Starboard projector | `/projector/?output=starboard` |
| iPhone LCARS | `/`, with crew controls at `/saucer-crew.html` |

The projector pages follow the active pilot tab and allow an independent camera
on each screen. Enable **Accept crew controls** in the pilot tab before sending commands from LCARS.
The LAN relay is intended for a trusted local network. Browsers can open the
pages over HTTP. For installable PWAs on other devices and browser features
that require a secure context, use HTTPS with a certificate trusted by those
devices. The host accepts `--cert` and `--key`, or can run behind an HTTPS
reverse proxy at the same origin.

## Catalog build

The USB drive needs the **packed** catalog. It can also hold the build
checkpoints if you want to run ingestion on the drive. Install `pyarrow` and
`requests` alongside NumPy before running the builder.

```sh
.venv-projector/bin/python -m pip install pyarrow requests
.venv-projector/bin/python scripts/gaia_dr3_full.py \
  --stage "/Volumes/Astrarium/parts" \
  --output "/Volumes/Astrarium/catalog" --workers 8
```

To transfer a build already in progress, stop the builder first and copy its
`parts` directory. Restart the builder with the new paths to resume from
verified checkpoints. The final catalog directory becomes available after
the builder verifies the full source count. Restart the host with that
directory to switch catalogs.

The server exposes the manifest, core data, and spatial tiles to LAN clients.
The Nautilus solar-system view displays a bounded sample of bright Gaia sky
directions. Its interstellar flight scene still uses the existing galaxy
model.
