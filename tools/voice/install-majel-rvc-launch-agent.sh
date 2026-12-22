#!/bin/zsh
set -euo pipefail

ROOT="$HOME/Library/Application Support/Astrarium/RVC"
LABEL="institute.castalia.astrarium.majel-rvc"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
mkdir -p "$HOME/Library/LaunchAgents" "$ROOT/logs"

python3 - "$ROOT" "$PLIST" "$LABEL" <<'PY'
import plistlib, sys
from pathlib import Path

root = Path(sys.argv[1])
plist = Path(sys.argv[2])
label = sys.argv[3]
command = (
    'set -a; source "$HOME/Library/Application Support/Astrarium/RVC/server.env"; '
    'set +a; exec "$HOME/Library/Application Support/Astrarium/RVC/venv/bin/python" '
    '"$HOME/Library/Application Support/Astrarium/RVC/majel_rvc_server.py"'
)
data = {
    'Label': label,
    'ProcessType': 'Interactive',
    'ProgramArguments': ['/bin/zsh', '-c', command],
    'RunAtLoad': True,
    'KeepAlive': True,
    'WorkingDirectory': str(root),
    'StandardOutPath': str(root / 'logs' / 'server.log'),
    'StandardErrorPath': str(root / 'logs' / 'server-error.log'),
}
plist.write_bytes(plistlib.dumps(data))
plist.chmod(0o600)
PY

launchctl bootout "gui/$(id -u)" "$PLIST" >/dev/null 2>&1 || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
launchctl kickstart -k "gui/$(id -u)/$LABEL"
print "Installed and started the Astrarium Majel RVC LaunchAgent."
