#!/usr/bin/env python3
"""Capture an Astrarium live-sky tour and mux projector Picard narration to circular MP4s."""
from __future__ import annotations

import argparse
import base64
import datetime
import json
import math
import os
import re
import shutil
import ssl
import subprocess
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import wave
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw
from astrology_sky import actual_constellation


def request_json(base: str, path: str, payload: dict[str, Any] | None = None, timeout: int = 150) -> dict[str, Any]:
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(
        base.rstrip("/") + path,
        data=data,
        headers={"Content-Type": "application/json"} if data is not None else {},
        method="POST" if data is not None else "GET",
    )
    try:
        with urllib.request.urlopen(req, context=ssl._create_unverified_context(), timeout=timeout) as response:
            result = json.loads(response.read())
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"Projector returned HTTP {exc.code} for {path}: {exc.read().decode(errors='replace')}") from exc
    if result.get("ok") is False:
        raise RuntimeError(result.get("error", f"Projector rejected {path}"))
    return result


def get_bytes(base: str, path: str, timeout: int = 15) -> bytes:
    req = urllib.request.Request(base.rstrip("/") + path, headers={"Cache-Control": "no-cache"})
    with urllib.request.urlopen(req, context=ssl._create_unverified_context(), timeout=timeout) as response:
        return response.read()


def narrate_text(scene: dict[str, Any]) -> str:
    return " ".join(
        value.strip() for value in (scene.get("title", ""), scene.get("narration", ""), scene.get("transit", ""))
        if isinstance(value, str) and value.strip()
    )


def silence_wav(path: Path, params: wave._wave_params, duration: float) -> None:
    frame_count = max(0, round(params.framerate * duration))
    with wave.open(str(path), "wb") as out:
        out.setparams(params)
        out.writeframes(b"\0" * frame_count * params.nchannels * params.sampwidth)


def srt_time(seconds: float) -> str:
    millis = max(0, round(seconds * 1000))
    hours, millis = divmod(millis, 3_600_000)
    minutes, millis = divmod(millis, 60_000)
    secs, millis = divmod(millis, 1000)
    return f"{hours:02}:{minutes:02}:{secs:02},{millis:03}"


def circular_frame(source: bytes, output: Path, size: int) -> None:
    from io import BytesIO

    with Image.open(BytesIO(source)) as image:
        image = image.convert("RGB")
        side = min(image.width, image.height)
        left = (image.width - side) // 2
        top = (image.height - side) // 2
        image = image.crop((left, top, left + side, top + side)).resize((size, size), Image.Resampling.LANCZOS)
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
        black = Image.new("RGB", (size, size), "black")
        black.paste(image, mask=mask)
        black.save(output, format="PNG", optimize=True)


def run_ffmpeg(command: list[str]) -> None:
    result = subprocess.run(command, capture_output=True, text=True)
    if result.returncode:
        raise RuntimeError(f"ffmpeg failed:\n{result.stderr[-5000:]}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--script", required=True, type=Path, help="LLM astrology tour JSON")
    parser.add_argument("--out", required=True, type=Path, help="Output base path, without size suffix")
    parser.add_argument("--projector", default="https://192.168.86.59:8443", help="Astrarium projector API base URL")
    parser.add_argument("--fps", type=float, default=6.0, help="Captured live-sky frames per second (1–12)")
    parser.add_argument("--transition-seconds", type=float, default=1.5, help="Planet zoom/turn capture time")
    parser.add_argument("--sizes", default="360,480,720", help="Comma-separated circular output sizes")
    parser.add_argument("--allow-other-voice", action="store_true", help="Allow export when the active TTS voice is not named Picard")
    args = parser.parse_args()
    if not 1 <= args.fps <= 12:
        parser.error("--fps must be between 1 and 12")
    script = json.loads(args.script.read_text(encoding="utf-8"))
    scenes = script.get("scenes")
    if not isinstance(scenes, list) or not scenes:
        parser.error("script must contain at least one scene")
    for index, scene in enumerate(scenes, 1):
        if not scene.get("title") or not scene.get("narration"):
            parser.error(f"scene {index} needs a title and narration")
        if scene.get("focusPlanet") and not (scene.get("focusConstellation") or scene.get("constellation")):
            parser.error(f"scene {index} must name the actual constellation for its focused planet")
    sizes = sorted({int(value) for value in args.sizes.split(",")})
    if any(size not in (360, 480, 720) for size in sizes):
        parser.error("supported sizes are 360, 480, and 720")
    if shutil.which("ffmpeg") is None:
        parser.error("ffmpeg is required on PATH")

    status = request_json(args.projector, "/api/tts/status?utteranceId=voice-check")
    tts = status.get("tts", {})
    engine = str(tts.get("selectedEngine") or "")
    voice = str(tts.get("voice") or "")
    if not tts.get("ready"):
        raise RuntimeError("Projector TTS is not ready; open Astrarium and select its TTS engine first.")
    if not args.allow_other_voice and (
        ("picardtts" not in engine.lower() and "woheller69.ttsengine" not in engine.lower())
        or not tts.get("picardReady")
    ):
        raise RuntimeError(
            f"Picard is not the selected ready voice (engine={engine or 'unset'}, voice={voice or 'unset'}). "
            "Import Picard into SherpaTTS, select it in Astrarium, or pass --allow-other-voice for a clearly non-Picard preview."
        )

    if any(scene.get("focusPlanet") for scene in scenes):
        telemetry = request_json(args.projector, "/api/telemetry")
        settings = telemetry.get("settings", {})
        latitude = float(settings.get("skyLat", 0.0))
        longitude = float(settings.get("skyLon", 0.0))
        elevation_m = 1000.0 * float(settings.get("skyAltitudeKm", 0.0))
        current_epoch = None
        if any(scene.get("focusPlanet") and scene.get("skyEpochMs") is None for scene in scenes):
            current_epoch = int(request_json(args.projector, "/api/astro")["epochMs"])
        for index, scene in enumerate(scenes, 1):
            planet = scene.get("focusPlanet")
            if not planet:
                continue
            epoch = int(scene.get("skyEpochMs") or current_epoch)
            scene["skyEpochMs"] = epoch
            expected = actual_constellation(str(planet), epoch, latitude, longitude, elevation_m)
            supplied = str(scene.get("focusConstellation") or scene.get("constellation") or "")
            if supplied.casefold() != expected.casefold():
                raise RuntimeError(
                    f"Scene {index}: {planet} is in IAU constellation {expected} at skyEpochMs={epoch}; "
                    f"script supplied {supplied or 'no constellation'}. Update the script instead of guessing."
                )

    audio_dir = Path(tempfile.mkdtemp(prefix="astrarium-audio-"))
    frame_dir = Path(tempfile.mkdtemp(prefix="astrarium-frames-"))
    audio_files: list[Path] = []
    try:
        print(f"Rendering {len(scenes)} narration clips with {voice}…", flush=True)
        for index, scene in enumerate(scenes):
            result = request_json(args.projector, "/api/tts/render", {
                "utteranceId": f"tour-render-{os.getpid()}-{index}",
                "text": narrate_text(scene),
            })
            audio = base64.b64decode(result["audioBase64"], validate=True)
            path = audio_dir / f"chapter-{index:03d}.wav"
            path.write_bytes(audio)
            audio_files.append(path)

        request_json(args.projector, "/api/projector", {"scene": "astrology"})
        request_json(args.projector, "/api/cons", {"lines": True, "art": True})
        frames: list[Path] = []
        audio_params: wave._wave_params | None = None
        audio_parts: list[Path] = []
        narration_offsets: list[float] = []
        narration_durations: list[float] = []
        elapsed = 0.0
        frame_index = 0

        def capture(duration: float, size: int = 720) -> None:
            nonlocal frame_index, elapsed
            count = max(1, math.ceil(duration * args.fps))
            for _ in range(count):
                frame = get_bytes(args.projector, f"/api/screen.jpg?t={time.time_ns()}")
                path = frame_dir / f"frame-{frame_index:07d}.png"
                circular_frame(frame, path, size)
                frames.append(path)
                frame_index += 1
                time.sleep(max(0.0, 1.0 / args.fps - 0.03))
            elapsed += count / args.fps

        print("Capturing the live Earth-sky camera…", flush=True)
        for index, (scene, audio_path) in enumerate(zip(scenes, audio_files)):
            if scene.get("skyEpochMs") is not None:
                request_json(args.projector, "/api/debug/epoch", {"epochMs": int(scene["skyEpochMs"]), "playbackRate": 0})
            constellation = scene.get("focusConstellation") or scene.get("constellation")
            if constellation:
                request_json(args.projector, "/api/look", {"target": constellation, "zoom": 1, "tour": True})
                wide_seconds = min(8.0, max(0.5, float(scene.get("camera", {}).get("moveSeconds", 1.2))))
                capture(wide_seconds)
            planet = scene.get("focusPlanet")
            if planet:
                context_zoom = max(1, min(5, float(scene.get("camera", {}).get("contextZoom", 3))))
                request_json(args.projector, "/api/look", {"target": planet, "zoom": context_zoom, "tour": True})
                capture(max(0.5, min(8.0, float(scene.get("camera", {}).get("moveSeconds", 1.2)))))
                request_json(args.projector, "/api/look", {
                    "target": planet,
                    "zoom": max(1, min(16, float(scene.get("camera", {}).get("zoom", 10)))),
                    "tour": True,
                })
                capture(args.transition_seconds)
            with wave.open(str(audio_path), "rb") as wav:
                params = wav.getparams()
                if audio_params is None:
                    audio_params = params
                elif (params.nchannels, params.sampwidth, params.framerate, params.comptype) != (
                    audio_params.nchannels, audio_params.sampwidth, audio_params.framerate, audio_params.comptype
                ):
                    raise RuntimeError("TTS chapters have incompatible WAV formats")
                duration = params.nframes / params.framerate
            narration_offsets.append(elapsed)
            audio_parts.append(audio_path)
            narration_durations.append(duration)
            capture(max(duration, float(scene.get("durationSeconds", 0)) - args.transition_seconds))
            elapsed = len(frames) / args.fps
            print(f"Captured chapter {index + 1}/{len(scenes)} · {planet or constellation or 'wide sky'} · {duration:.1f}s narration", flush=True)

        assert audio_params is not None
        audio_track = audio_dir / "tour.wav"
        with wave.open(str(audio_track), "wb") as out:
            out.setparams(audio_params)
            cursor = 0
            for audio_path, offset in zip(audio_parts, narration_offsets):
                wanted = round(offset * audio_params.framerate)
                silence_wav_path = audio_dir / f"silence-{cursor}.wav"
                silence_wav(silence_wav_path, audio_params, max(0, wanted - cursor) / audio_params.framerate)
                with wave.open(str(silence_wav_path), "rb") as gap:
                    out.writeframes(gap.readframes(gap.getnframes()))
                with wave.open(str(audio_path), "rb") as clip:
                    out.writeframes(clip.readframes(clip.getnframes()))
                    cursor = wanted + clip.getnframes()

        args.out.parent.mkdir(parents=True, exist_ok=True)
        base = args.out.with_suffix("")
        for size in sizes:
            output = Path(f"{base}-{size}x{size}.mp4")
            run_ffmpeg([
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-framerate", str(args.fps), "-f", "image2", "-i", str(frame_dir / "frame-%07d.png"),
                "-i", str(audio_track), "-vf", f"scale={size}:{size}:flags=lanczos,fps=30", "-c:v", "libx264", "-preset", "medium",
                "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
                "-movflags", "+faststart", "-shortest", str(output),
            ])
            print(f"Wrote {output}", flush=True)
        master = Path(f"{base}-720x720.mp4") if 720 in sizes else Path(f"{base}-{sizes[-1]}x{sizes[-1]}.mp4")
        manifest_path = Path(f"{base}-manifest.json")
        script_path = Path(f"{base}-tour.json")
        captions_path = Path(f"{base}-captions.srt")
        script_path.write_text(json.dumps(script, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        captions = []
        for index, (scene, start, duration) in enumerate(zip(scenes, narration_offsets, narration_durations), 1):
            text = " ".join(value.strip() for value in (scene.get("title", ""), scene.get("narration", ""), scene.get("transit", "")) if value)
            captions.extend([str(index), f"{srt_time(start)} --> {srt_time(start + duration)}", text, ""])
        captions_path.write_text("\n".join(captions), encoding="utf-8")

        orb_video = Path(f"{base}-orb.mp4")
        orb_avi = Path(f"{base}-orb.avi")
        orb_still = Path(f"{base}-orb-image.jpg")
        orb_duration = min(30.0, float(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(master)
        ], text=True).strip()))
        run_ffmpeg(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(master), "-t", f"{orb_duration:.3f}",
                    "-vf", "scale=180:180:flags=lanczos,fps=5", "-an", "-c:v", "libx264", "-preset", "veryslow",
                    "-crf", "45", "-maxrate", "18k", "-bufsize", "36k", "-movflags", "+faststart", str(orb_video)])
        run_ffmpeg(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(orb_video), "-vf", "scale=180:180:flags=lanczos,fps=5",
                    "-an", "-c:v", "mpeg4", "-q:v", "15", "-b:v", "12k", "-maxrate", "18k", "-bufsize", "36k", "-f", "avi", str(orb_avi)])
        if orb_avi.stat().st_size > 51200:
            run_ffmpeg(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(orb_video), "-vf", "scale=180:180:flags=lanczos,fps=4",
                        "-an", "-c:v", "mpeg4", "-q:v", "18", "-b:v", "8k", "-maxrate", "10k", "-bufsize", "20k", "-f", "avi", str(orb_avi)])
        run_ffmpeg(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(master), "-frames:v", "1", "-vf", "scale=180:180:flags=lanczos", "-q:v", "3", str(orb_still)])
        if orb_avi.stat().st_size > 51200:
            raise RuntimeError(f"Orb AVI exceeds its 50 KiB limit ({orb_avi.stat().st_size} bytes)")
        duration_seconds = float(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(master)
        ], text=True).strip())
        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        owner = str(script.get("person", {}).get("profileId") or "demo")
        tour_id = re.sub(r"[^a-z0-9-]+", "-", args.out.parent.name.lower()).strip("-") or "astrarium-tour"
        media_name = master.name
        manifest = {
            "schema": "castalia.astrology-tour.v1",
            "tourId": tour_id,
            "owner": owner,
            "createdAt": now,
            "source": {
                "repository": script.get("source", {}).get("repository", ""),
                "chartRevision": script.get("source", {}).get("chartRevision", ""),
                "ephemeris": "Astrarium live Earth-sky ephemeris; IAU constellation targets from supplied script",
                "birthTimeStatus": script.get("chart", {}).get("birthTimeStatus", "unknown"),
            },
            "media": {"path": media_name, "mimeType": "video/mp4", "width": int(master.stem.rsplit("-", 1)[-1].split("x")[0]),
                      "height": int(master.stem.rsplit("-", 1)[-1].split("x")[1]), "shape": "circle", "audioTrack": True,
                      "captions": captions_path.name, "durationSeconds": round(duration_seconds, 3)},
            "renditions": [{"path": Path(f"{base}-{size}x{size}.mp4").name, "width": size, "height": size, "mimeType": "video/mp4"} for size in sizes],
            "voice": {"engine": engine, "voice": voice},
            "script": script_path.name,
            "deviceTargets": ["astrolabe", "lunasay", "atlas-projector", "orb", "web"],
            "orb": {"stillImage": orb_still.name, "sourceVideo": master.name, "preparedAvi": orb_avi.name,
                    "durationSeconds": round(orb_duration, 3), "width": 180, "height": 180, "frameRate": 5,
                    "frameCount": min(150, math.ceil(orb_duration * 5)), "bytes": orb_avi.stat().st_size,
                    "maxBytes": 51200, "audioTrack": False,
                    "notes": "180×180 silent compatibility rendition; use the MP4 renditions for narrated playback."},
        }
        manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    finally:
        shutil.rmtree(audio_dir, ignore_errors=True)
        shutil.rmtree(frame_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
