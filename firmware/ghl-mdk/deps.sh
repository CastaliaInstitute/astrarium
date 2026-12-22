#!/bin/sh
set -eu
mkdir -p .build
cd .build
test -d env || python3 -m venv env
env/bin/python -m pip install ziglang==0.13.0 pyelftools==0.33 pyserial==3.5
test -d tinyusb || git clone --depth 1 --branch 0.17.0 https://github.com/hathach/tinyusb.git
test -d sdk || git clone --depth 1 https://github.com/greenlsi/nrf5-sdk.git sdk
test "$(git -C sdk rev-parse HEAD)" = bd4841e2e9b459b1ac45781807db5cedad2ce633
