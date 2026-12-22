# Majel-style voice in Astrarium

## Current setup

Astrarium on the HY320F projector can use the community Majel Barrett RVC v2 checkpoint through a local Mac bridge. The Mac creates the source speech with the built-in `say` voice Samantha, converts the speech with RVC, and returns a WAV to Astrarium. The Android app plays that WAV through the projector speaker. The projector does not run the RVC model itself; the Mac must be awake and on the same local network.

This is voice conversion at request time, not a TTS model trained from Majel Barrett recordings. The result depends on the base voice, checkpoint, and inference settings and may not sound like her. The community checkpoint is listed as [Majel Barrett Computer Voice (Star Trek Generations) (Ov2)](https://voice-models.com/model/1qQohBdPu8g). Its published license was not apparent during setup, and the archive's retrieval index was an HTML 403 response, so conversion currently runs without that index. Astrarium does not bundle or redistribute the checkpoint.

## Start the Mac bridge

The runtime, weights, and model are stored under `~/Library/Application Support/Astrarium/RVC/`. The bridge defaults to CPU inference to avoid the long cold MPS graph setup observed on this Mac; set `ASTRARIUM_RVC_DEVICE="mps"` in `server.env` to opt into Apple GPU inference. To start it in a Terminal:

```sh
tools/voice/start-majel-rvc.sh
```

The first run creates a private `server.env` file (mode `0600`) and prints a bearer token once. In Astrarium's parent app, open **Voice**, set **Local RVC speech server** to `http://Daniels-Laptop-3.local:18786`, and enter that token. The projector resolves this mDNS hostname on the local Wi-Fi, so the URL survives DHCP address changes. Leave the token field blank on later saves to keep the existing token. Use **Test projector reply voice** to play a sample.

To start the bridge automatically when the Mac user logs in and keep it running, run:

```sh
tools/voice/install-majel-rvc-launch-agent.sh
```

The LaunchAgent writes logs to `~/Library/Application Support/Astrarium/RVC/logs/`. The bearer token is stored only in the private local config and Astrarium's private app preferences; the settings API reports only whether a token is configured.

## Projector notes

The connected HY320F runs Android 14, reports only `armeabi-v7a` / `armeabi`, and uses `zygote32`. The local NekoSpeak Pocket-TTS clone engine crashed on this device with native `SIGBUS` / `BUS_ADRALN`; the projector therefore plays audio returned by the Mac rather than running that clone model. Astrarium's remote playback uses speech audio attributes and its test endpoint invokes the active projector activity.

The app-level path has been verified after a LaunchAgent restart: the Mac health endpoint responds, the projector resolves its mDNS hostname, receives converted WAV audio, and Android's audio service records Astrarium MediaPlayer starting and routing speech to the projector speaker. A person still needs to judge the voice likeness by listening; playback verification does not establish that the output sounds like Majel Barrett.

## Technical details

- RVC runtime: [RVC-WebUI-MacOS-app](https://github.com/RTCK-DEV/RVC-WebUI-MacOS-app), using four CPU threads by default.
- Base speech: macOS `say -v Samantha`.
- Voice model file: `user/models/majel_rvc.pth`.
- Pitch extraction: RMVPE; retrieval index disabled because the supplied index file was invalid.
- Astrarium transport: authenticated HTTP on the home LAN, returning 32 kHz mono PCM WAV.
- Projector app setting: the Mac server URL and bearer token are stored in Astrarium settings.
- Server implementation: [`tools/voice/majel_rvc_server.py`](../tools/voice/majel_rvc_server.py).

For an isolated sample and transcript, see `artifacts/voice/`. That sample is an experiment and is not a trained Android TTS voice profile.
