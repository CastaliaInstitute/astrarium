#!/bin/bash
# Re-render from the existing performance data and preserve the finished sound mix.
set -euo pipefail
cd "$(dirname "$0")/../.."
export LULA_RENDER_ROOT=${LULA_RENDER_ROOT:-$(mktemp -d /tmp/lula/bamboo.XXXXXX)}
export LULA_OUTPUT=${LULA_OUTPUT:-artifacts/videos/Bamboo}
export LULA_SOUNDTRACK=${LULA_SOUNDTRACK:-artifacts/videos/voices/Sleepyhead/episode.mp4}
root=$LULA_RENDER_ROOT
echo "Rendering in $root"
mkdir -p "$root"/{dance,studio/shadows} "$LULA_OUTPUT"
cp /tmp/lula/paper/studio/shots.json "$root/studio/"
cp /tmp/lula/paper/dance/faces.json "$root/dance/"
node scripts/lula/gate.cjs
for shot in home actors travel; do
  node "scripts/lula/$shot.cjs" full
  touch "$root/$shot.ok"
done
node scripts/lula/feature.cjs full shadows
node scripts/lula/feature.cjs full
python3 scripts/lula/assemble.py
python3 scripts/lula/check_feature.py "$LULA_OUTPUT/puppets-xibalba.mp4" "$(dirname "$LULA_SOUNDTRACK")/episode.srt"
