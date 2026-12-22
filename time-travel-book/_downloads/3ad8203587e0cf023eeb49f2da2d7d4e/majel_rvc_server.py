#!/usr/bin/env python3
"""Local LAN speech endpoint for Astrarium: macOS `say` followed by RVC."""

from __future__ import annotations

import io
import json
import os
import subprocess
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import numpy as np
from scipy.io import wavfile


RVC_HOME = Path(os.environ.get("RVC_HOME", "")).expanduser().resolve()
RVC_USER_DIR = Path(os.environ.get("RVC_USER_DIR", "")).expanduser().resolve()
MODEL_NAME = os.environ.get("ASTRARIUM_RVC_MODEL", "majel_rvc.pth")
VOICE_NAME = os.environ.get("ASTRARIUM_BASE_VOICE", "Samantha")
HOST = os.environ.get("ASTRARIUM_RVC_HOST", "0.0.0.0")
PORT = int(os.environ.get("ASTRARIUM_RVC_PORT", "18786"))
TOKEN = os.environ.get("ASTRARIUM_RVC_TOKEN", "")

if not RVC_HOME.is_dir():
    raise SystemExit("Set RVC_HOME to the RVC-WebUI-MacOS source directory.")
if not RVC_USER_DIR.is_dir():
    raise SystemExit("Set RVC_USER_DIR to the RVC user data directory.")
if not TOKEN:
    raise SystemExit("Set ASTRARIUM_RVC_TOKEN to a private bearer token.")

os.environ["RVC_BASE_DIR"] = str(RVC_HOME)
os.environ["RVC_USER_DIR"] = str(RVC_USER_DIR)
os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
os.environ.setdefault("OMP_NUM_THREADS", "4")
sys.path.insert(0, str(RVC_HOME))

from configs import Config  # noqa: E402
from infer.modules.vc import VC  # noqa: E402


config = Config()
config.device = os.environ.get("ASTRARIUM_RVC_DEVICE", "cpu")
if config.device == "cpu":
    config.is_half = False
import torch  # noqa: E402

torch.set_num_threads(int(os.environ.get("ASTRARIUM_RVC_CPU_THREADS", "4")))
model_path = Path(os.environ["weight_root"]) / MODEL_NAME
if not model_path.is_file():
    raise SystemExit(f"RVC model not found: {model_path}")
if not Path(os.environ["rmvpe_root"]).joinpath("rmvpe.pt").is_file():
    raise SystemExit("RVC RMVPE weights are missing from the runtime assets.")

voice_converter = VC(config)
model_info = voice_converter.load_vc(MODEL_NAME)
if not model_info.get("loaded"):
    raise SystemExit("RVC model did not load.")
conversion_lock = threading.Lock()


class Handler(BaseHTTPRequestHandler):
    server_version = "AstrariumRVC/1.0"

    def log_message(self, fmt: str, *args: object) -> None:
        print("%s - %s" % (self.address_string(), fmt % args), file=sys.stderr)

    def _json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path != "/health":
            self._json(404, {"error": "not found"})
            return
        self._json(200, {"ok": True, "model": MODEL_NAME, "device": config.device})

    def do_POST(self) -> None:
        if self.path != "/synthesize":
            self._json(404, {"error": "not found"})
            return
        if self.headers.get("Authorization", "") != f"Bearer {TOKEN}":
            self._json(401, {"error": "unauthorized"})
            return
        try:
            content_length = int(self.headers.get("Content-Length", "0"))
            if content_length <= 0 or content_length > 64 * 1024:
                self._json(413, {"error": "request must be under 64 KiB"})
                return
            payload = json.loads(self.rfile.read(content_length))
            text = str(payload.get("text", "")).strip()
            if not text or len(text) > 4000:
                self._json(400, {"error": "text must contain 1 to 4000 characters"})
                return

            with tempfile.TemporaryDirectory(prefix="astrarium-rvc-") as temp_dir:
                source_path = Path(temp_dir) / "source.aiff"
                say_result = subprocess.run(
                    ["say", "-v", VOICE_NAME, "-o", str(source_path), text],
                    capture_output=True,
                    text=True,
                    timeout=60,
                )
                if say_result.returncode != 0 or not source_path.is_file():
                    raise RuntimeError(say_result.stderr.strip() or "macOS say failed")

                with conversion_lock:
                    info, converted = voice_converter.vc_single(
                        0, str(source_path), 0, None, "rmvpe", "", "", 0.0,
                        3, 0, 0.25, 0.33,
                    )
                if converted is None:
                    raise RuntimeError(str(info))
                sample_rate, pcm = converted
                wav_data = io.BytesIO()
                wavfile.write(wav_data, int(sample_rate), np.asarray(pcm, dtype=np.int16))
                body = wav_data.getvalue()

            self.send_response(200)
            self.send_header("Content-Type", "audio/wav")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("X-RVC-Info", str(info).replace("\n", " ")[:240])
            self.end_headers()
            self.wfile.write(body)
        except Exception as exc:  # noqa: BLE001
            print(f"synthesis failed: {exc}", file=sys.stderr)
            self._json(500, {"error": str(exc)[:500]})


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    server = Server((HOST, PORT), Handler)
    print(
        f"Astrarium RVC ready on {HOST}:{PORT}; model={MODEL_NAME}; device={config.device}",
        flush=True,
    )
    server.serve_forever()
