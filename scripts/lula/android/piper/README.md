# Nautilus Piper

Install the debug-signed Nautilus-Piper.apk on an ARM Android 8+ device. Allow about 250 MB free for the app, model copy and clips. Open Nautilus Piper and select Generate episode dialogue. Leave it in the foreground. Stop after current line allows resuming. The four cast buttons play each speaker's first completed line. This standalone application has no network permission. It contains the episode's phoneme sequences and generates WAV files on the device. It is specific to this script.

To retrieve the clips with a connected development device, from the repository root run

    adb pull /sdcard/Android/data/institute.castalia.lula.piper/files/piper ./piper-clips
    mkdir -p artifacts/videos/voices/Piper
    cp artifacts/videos/voices/lines.json artifacts/videos/voices/Piper/
    python3 scripts/lula/android/mix.py piper-clips --output artifacts/videos/voices/Piper --piper

The desktop mix requires the episode MP4, the existing music and effects WAV (use --bed for a custom path), SoX, FFmpeg and NumPy. It fits speech to picture and adds MIMO's robot effect. Copy the clips before clearing app data or uninstalling.

For a new script, update artifacts/videos/voices/lines.json and run scripts/lula/android/piper/build.sh on macOS with uv, JDK 22, Android SDK 35 and a debug keystore. Clear app data after exporting previous clips when changing the script or cast. The app reuses completed clips by line number.

## Credits

[Piper en_GB VCTK medium](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_GB/vctk/medium) uses the [University of Edinburgh VCTK 0.92 corpus](https://datashare.ed.ac.uk/handle/10283/3443) by Junichi Yamagishi, Christophe Veaux and Kirsten MacDonald under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Synthesised dialogue uses p232 for Finn, p236 for Aleia, p245 for MIMO and p225 for narration with role-specific playback rates. The app runs the original model with Microsoft ONNX Runtime Android 1.20.0. Piper TTS 1.9.2 prepares phonemes on the build machine.
