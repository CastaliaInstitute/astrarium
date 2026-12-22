#!/bin/bash
# Run Apple's pinned macOS demo and Astrarium on one loopback origin.
set -euo pipefail
scripts="$(cd "$(dirname "$0")" && pwd)"
repo="$HOME/.cache/astrarium-flito"
revision=8eb704e8fc34c09b86e939cfe105ced95a1cb78c
export PATH="$HOME/.pixi/bin:$PATH"
if [[ ! -d "$repo/.git" ]]; then
  git clone https://github.com/apple-aiml-research/ml-flito.git "$repo"
  git -C "$repo" checkout --detach "$revision"
fi
cd "$repo"
[[ "$(git rev-parse HEAD)" == "$revision" ]] || { echo "Expected FLiTo $revision in $repo"; exit 1; }
if [[ ! -f .pixi/astrarium-ready ]]; then
  git submodule update --init --recursive
  bash env/setup_mac.sh
  touch .pixi/astrarium-ready
fi
export PYTORCH_ENABLE_MPS_FALLBACK=1
exec pixi run --as-is python "$scripts/flito_server.py"
