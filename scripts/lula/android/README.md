# Nautilus Voices for Android

This standalone APK uses Android’s selected TextToSpeech engine and filters out network-only and uninstalled voices. It runs on Android 8 or newer. It does not include a speech engine or voice packs. The app requests no network or storage permissions.

1. Install Nautilus-Voices.apk on the projector. This is a local development build signed with the Android debug key.
2. Open Voice settings and install English (United Kingdom) voice data in the preferred engine while connected. Return to the app and choose Reload voices. If this settings shortcut is unavailable, use Android’s language and text-to-speech settings.
3. Check the UK count and audition each role. Preferred local IDs are en-gb-x-gbb-local for Finn, en-gb-x-gba-local for Aleia, en-gb-x-gbd-local for Mimo and en-gb-x-gbc-local for narration. Other engines expose different names. A generic language entry may duplicate another speaker.
4. Choose Generate episode dialogue. Leave the app open. Stop and restart to resume. The 254 WAV files are under Android/data/institute.castalia.lula.voices/files/clips. They are removed on uninstall. Reloading keeps prior selections when those voices are still available.
5. Copy the clips before changing engines. To finish on a computer from the project root, run the following with a verified device serial. The mix needs Python with NumPy, SoX and FFmpeg.

```sh
adb -s "$serial" pull /sdcard/Android/data/institute.castalia.lula.voices/files/clips /tmp/projector-clips
python3 scripts/lula/android/mix.py /tmp/projector-clips --video artifacts/videos/puppets-xibalba.mp4
```

The Android app produces dialogue only. The desktop mix preserves the existing picture, chapters and caption streams and fits the new speech to their cues. Recreate the backing track from the existing episode assets with `python3 scripts/lula/finish.py --bed` and `python3 scripts/lula/long_audio.py --bed`. Keep the original short speech and voice caches for timing. The music remains the existing adaptation of Mozart K. 265, Breitkopf & Härtel 1878. The characters’ spoken voices are independent of their musical calls.

Build on this Mac with `bash scripts/lula/android/build.sh` after generating the full episode captions. The default package uses Android SDK 35 and JDK 22.
