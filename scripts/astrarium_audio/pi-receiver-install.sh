#!/bin/sh
# Install the Astrarium spatial audio receiver on a Raspberry Pi 4.
#
# Receives raw 7.1 surround (8 channels, 48 kHz, 16-bit) over RTP/UDP port
# 5004 and plays it out of the HDMI port. Run the matching sender on the
# Mac: scripts/astrarium_audio/bridge.py
#
# Test from the sender side:
#   python3 scripts/astrarium_audio/bridge.py --tone
set -e

SUDO=""
[ "$(id -u)" = 0 ] || SUDO="sudo"

$SUDO apt-get update -qq
$SUDO apt-get install -y -qq gstreamer1.0-tools \
    gstreamer1.0-plugins-base gstreamer1.0-plugins-good gstreamer1.0-pipewire

if gst-inspect-1.0 pipewiresink >/dev/null 2>&1; then
    SINK="pipewiresink"
else
    SINK="alsasink device=hw:vc4hdmi"
fi

CAPS="application/x-rtp,media=audio,encoding-name=L16,clock-rate=48000,channels=8,payload=96"

$SUDO tee /etc/systemd/system/astrarium-audio.service >/dev/null <<EOF
[Unit]
Description=Astrarium spatial audio receiver (7.1 RTP to HDMI)
Wants=pipewire.service
After=network-online.target pipewire.service

[Service]
ExecStart=/usr/bin/gst-launch-1.0 -q udpsrc port=5004 caps=$CAPS ! rtpL16depay ! audioconvert ! audioresample ! audio/x-raw,format=S16LE,rate=48000,channels=8 ! $SINK
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
EOF

$SUDO systemctl daemon-reload
$SUDO systemctl enable --now astrarium-audio
systemctl --no-pager --lines=3 status astrarium-audio || true
echo "receiver running on $(hostname).local · $(hostname -I | awk '{print $1}')"
echo "point the bridge at this address: bridge.py --host $(hostname -I | awk '{print $1}')"
