# Atlas voice controller • 175C bench build

This is an experimental Astrarium application image for the 32 MB Waveshare ESP32-S3 Touch AMOLED 1.75C. It replaces the application if installed. It is not an add-on face for a stock Astrolabe. The application binary is not a merged flash image. No device was programmed or tested for this build. Before installation verify device identity, board, partition table, boot configuration, flash security and recovery backup as described in the 175C README. The original app partition layout is unchanged.

## Adult controls on the 175C

Capture starts off. Hold for at least 1.2 seconds in the top status area, just to the left or right of center, then release. These gestures work across all pages.

- USB • Connect Atlas 175C USB in the offline player first. Once the host is linked, hold the upper left. USB MIC ON indicates capture. The USB cable carries serial ASTROMIDI events into Astrarium, not a system USB MIDI instrument.
- Wireless • Hold the upper right. In the host's Bluetooth MIDI utility connect Atlas MIDI and subscribe. On a Mac use Audio MIDI Setup, MIDI Studio, Bluetooth configuration. Verify the intended connection. When HOLD R: MIC appears, hold the upper right again to enable capture. Select Connect MIDI in Astrarium. The advertising window lasts one minute. The BLE service is unbonded and does not authenticate the receiving computer. Use in a controlled room and cancel with the left hold if an unexpected connection appears.
- Stop • While capturing, hold either top side. Losing the active link or reaching the ten-minute session limit also stops capture. Closing a web tab alone may leave a wireless OS link active. Check that the MIC or VOICE indicator clears. MIC ERROR means setup or transmission failed. Return to touch controls.

## Rehearsal

Open Little-Shadow.html on desktop Chrome. For a quick rehearsal uncheck flight and select Wait for a tap. Leave the listening turn off for free movement. During the cloth scene, sing a comfortable sustained vowel. Pitch sets Lula's height. Slide a little higher while sustaining the sound to raise her. Change vocal intensity to change wing motion. Stop to settle her wings. For listening practice choose Find the wooden voice instead, use a nonsilent sound mode and answer after the two replies. Below middle C selects left, middle C or higher selects right. The ship uses synthesized Mozart K. 265 excerpts from the 1878 Breitkopf & Härtel edition.

## MIDI contract and checks

Channel 15 is reserved for a single voice. Note On carries onset velocity. CC 11 carries expression, pitch bend assumes ±2 semitones, and Note Off releases the note. The USB representation is one ASCII line with ASTROMIDI followed by three decimal MIDI bytes. The BLE service uses timestamped MIDI notifications. Do not enable MIDI thru to the controller. If the link disappears mid-note, a receiving synth may need its own all-notes-off command.

The ES7210 uses two 16 kHz slots. The detector compares periodicity on 40 ms windows, chooses a channel and requires two stable windows for onset or release. It does not separate singers or distinguish a person from a loudspeaker. Use headphones or separate the speaker and microphones. Audio is analyzed in RAM. The application sends no PCM and saves no recordings.

Bench checklist • Confirm each slot with a separate close-range sound source, verify physical mute and timeout, test a held voice and release with a MIDI monitor, then try pitch slides, room noise, speaker leakage and disconnects. Recheck steering and display responsiveness while singing. Synthetic host tests do not verify these properties.

## Reproduce from this checkout

With the ESP-IDF 5.5.1 environment activated, use the 175C README to prepare view assets. From firmware/175c run the following commands. Use a separate configuration because an existing sdkconfig can override the Bluetooth defaults.

    mkdir -p build-voice
    IDF_COMPONENT_MANAGER=0 idf.py -B build-voice -D SDKCONFIG="$PWD/build-voice/sdkconfig" build
    cc -Wall -Wextra -Werror test_voice.c main/voice_pitch.c -lm -o /tmp/atlas-voice-test
    /tmp/atlas-voice-test

From the repository root run node scripts/check_mission_midi.cjs for the simulated hardware/browser test.
