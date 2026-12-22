#!/usr/bin/env python3
"""Synthesize a Picard/Piper narration track and render a personal astrology tour."""
from __future__ import annotations

import argparse
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile


RENDERER = pathlib.Path(__file__).with_name("render_personal_astrology_tour.py")


def spoken_text(scene: dict) -> str:
    parts = [scene.get("title", ""), scene.get("narration", scene.get("text", ""))]
    transit = scene.get("transit", "")
    if transit and transit.lower() not in {"none", "no transit note supplied."}:
        parts.append(transit)
    return " ".join(str(p).strip() for p in parts if str(p).strip())


def synthesize(script: pathlib.Path, model: pathlib.Path, out: pathlib.Path,
               voice: str, piper: str, config: pathlib.Path | None) -> None:
    data = json.loads(script.read_text(encoding="utf-8"))
    scenes = data.get("scenes")
    if not isinstance(scenes, list) or not scenes:
        raise ValueError("Tour script must contain a non-empty scenes[] array")
    if not model.is_file():
        raise FileNotFoundError(f"Piper model not found: {model}")
    if not shutil.which(piper):
        raise FileNotFoundError(f"Piper executable not found: {piper} (install piper-tts)")
    if not RENDERER.is_file():
        raise FileNotFoundError(f"Video renderer not found: {RENDERER}")

    with tempfile.TemporaryDirectory(prefix="picard-astrology-tour-") as temp:
        audio_dir = pathlib.Path(temp) / "audio"
        audio_dir.mkdir()
        for index, scene in enumerate(scenes, start=1):
            text = spoken_text(scene)
            if not text:
                raise ValueError(f"Scene {index} has no title or narration text")
            output = audio_dir / f"narration-{index:02}.wav"
            command = [piper, "--model", str(model), "--output_file", str(output)]
            if config:
                command.extend(["--config", str(config)])
            result = subprocess.run(command, input=text + "\n", text=True,
                                    capture_output=True)
            if result.returncode:
                detail = result.stderr.strip() or result.stdout.strip()
                raise RuntimeError(f"Piper failed on scene {index}: {detail}")
            if not output.is_file() or output.stat().st_size < 44:
                raise RuntimeError(f"Piper did not create a valid WAV for scene {index}")
            print(f"Synthesized scene {index}/{len(scenes)}: {scene.get('title', '')}")

        command = [sys.executable, str(RENDERER), "--script", str(script),
                   "--audio-dir", str(audio_dir), "--out", str(out), "--voice", voice]
        subprocess.run(command, check=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--script", required=True, type=pathlib.Path,
                        help="LLM-produced tour JSON")
    parser.add_argument("--model", required=True, type=pathlib.Path,
                        help="Picard Piper .onnx model (not bundled)")
    parser.add_argument("--config", type=pathlib.Path,
                        help="Optional Piper .onnx.json model config")
    parser.add_argument("--out", required=True, type=pathlib.Path,
                        help="Output folder for MP4s, captions, and device assets")
    parser.add_argument("--voice", default="en_US-picard_7399-medium",
                        help="Voice name recorded in the manifest")
    parser.add_argument("--piper", default="piper",
                        help="Piper CLI executable (default: piper)")
    args = parser.parse_args()
    synthesize(args.script, args.model, args.out, args.voice, args.piper, args.config)


if __name__ == "__main__":
    main()
