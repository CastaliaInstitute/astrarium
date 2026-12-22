# Guitar Hero Live radio lab for nRF52840 MDK USB Dongle

Experimental, untested on hardware. This build tests USB HID, measures 2.4 GHz energy and runs a Nordic Gazell host with SDK defaults. It does not implement Activision pairing or map guitar data to controls. The Gazell hypothesis is unverified. No radio runs at startup.

## Verify before flashing
Hold the button while plugging in the dongle. Inspect UF2BOOT/INFO_UF2.TXT. Confirm Makerdiary nRF52840 MDK USB Dongle with the default no-SoftDevice layout, application at 0x1000. The retail photo alone cannot confirm this. Stop if the model or layout differs or is unclear. Do not flash on a stock Nordic PCA10059 or Flipper Zero. Save the existing application or get its recovery image first. Copy only ghl-lab.uf2 to UF2BOOT. This replaces the application. The board should reboot. Hold the button during insertion to return to UF2BOOT and restore the original application if needed.

https://wiki.makerdiary.com/nrf52840-mdk-usb-dongle/programming/uf2boot/

## Test on macOS
From this directory run the following commands. The comparison takes 12 sweeps per state. Repeat the test with a consistent distance. Wi-Fi and Bluetooth can dominate the readings.

    python3 -m venv .venv
    .venv/bin/pip install pyserial==3.5
    .venv/bin/python check.py

For manual tests open the printed port in a serial terminal at 115200 with DTR asserted. Use single characters. The USB product is GHL Gazell Lab with a development VID/PID for local testing only.

- ? prints status and hexadecimal counters.
- t presses gamepad button 1 for half a second. Watch in a gamepad viewer.
- s measures peak RSSI over 16 passes. Each hex byte after RSSI is the magnitude of negative dBm for 2402 through 2479 MHz in order. Use before g.
- g starts a Gazell host that can acknowledge matching packets. Use only with your own hardware in a controlled test. SDK defaults are 2 Mbps and channels 4, 25, 42, 63 and 77. RX lines contain millisecond ticks, pipe and payload in hex. No frames does not rule out Gazell. Frames alone do not identify a guitar.
- x stops the host. Replug before another energy survey.

## Rebuild
Run sh deps.sh followed by sh build.sh in this directory with Git and Python 3. The dependencies include a large Nordic SDK mirror pinned by commit, TinyUSB 0.17.0 and Zig 0.13.0. The packer checks the ELF vectors and data load address and compares every UF2 payload block. Nordic components are for use with Nordic chips only. See NOTICES.txt.

## December 16 hardware test revision (supersedes the original command list)

Tested on Makerdiary MDK USB Dongle with UF2 bootloader 0.7.1. This firmware uses the measured 2402, 2419, 2431, 2459 and 2479 MHz candidates. The measured energy pattern alone cannot establish the packet format. The original firmware passed the USB gamepad press/release and RSSI tests. The current build still produces only synthetic HID events via t.

- Run python3 listen.py for a three-minute session on the lab board. It switches profiles until it receives a frame, then stays with that profile while frames continue. Logs are in .build/guitar-*.log. Close other serial clients first.
- Commands 1 and 2 select 1 and 2 Mbps Gazell pairing profiles. They queue a local address on a one-byte address request. Commands a and b select the corresponding SDK base addresses without that reply. g aliases b. All four use the measured channels. Test only with the owner's guitar nearby.
- Before enabling Gazell, p and q measure short bursts of energy at 2419 and 2459 MHz respectively. Run python3 pulses.py and python3 stats.py to measure and summarize timing. Times in the log are microseconds relative to each window. Widths are estimates affected by RSSI sampling and USB interrupts.
- Sending UF2 as a single USB serial write reboots this build to the bootloader. Running python3 update.py replaces the application with the local ghl-lab.uf2 on the lab board. Use only after a successful build. Keep .build/recovery outside any cleanup of dependencies. It holds the original application backup and lab v1.
