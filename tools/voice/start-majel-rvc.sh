#!/bin/zsh
set -euo pipefail

ROOT="$HOME/Library/Application Support/Astrarium/RVC"
CONFIG="$ROOT/server.env"
LABEL="institute.castalia.astrarium.majel-rvc"

if [[ ! -f "$CONFIG" ]]; then
  umask 077
  mkdir -p "$ROOT"
  TOKEN="$(/usr/bin/openssl rand -hex 32)"
  cat > "$CONFIG" <<EOF
RVC_HOME="$ROOT/runtime"
RVC_USER_DIR="$ROOT/user"
ASTRARIUM_RVC_MODEL="majel_rvc.pth"
ASTRARIUM_RVC_HOST="0.0.0.0"
ASTRARIUM_RVC_PORT="18786"
ASTRARIUM_RVC_DEVICE="cpu"
ASTRARIUM_RVC_CPU_THREADS="4"
ASTRARIUM_RVC_TOKEN="$TOKEN"
EOF
  chmod 600 "$CONFIG"
  print "Created private RVC server config at: $CONFIG"
  print "Bearer token (enter this once in Astrarium Voice settings): $TOKEN"
fi

if launchctl print "gui/$(id -u)/$LABEL" >/dev/null 2>&1; then
  print "Majel RVC is managed by its LaunchAgent. Check its status with: launchctl print gui/$(id -u)/$LABEL"
  exit 0
fi

if /usr/bin/curl --silent --fail http://127.0.0.1:18786/health >/dev/null; then
  print "Majel RVC server is already responding on port 18786."
  exit 0
fi

set -a
source "$CONFIG"
set +a
exec "$ROOT/venv/bin/python" "$ROOT/majel_rvc_server.py"
