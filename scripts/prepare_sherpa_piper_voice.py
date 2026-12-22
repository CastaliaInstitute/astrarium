#!/usr/bin/env python3
"""Convert a standard Piper ONNX voice into SherpaTTS's importable voice folder."""
from __future__ import annotations

import argparse
import json
import pathlib
import shutil

import onnx


def convert(model_path: pathlib.Path, config_path: pathlib.Path, out_dir: pathlib.Path,
            language_code: str, display_name: str) -> None:
    if not model_path.is_file():
        raise FileNotFoundError(model_path)
    if not config_path.is_file():
        raise FileNotFoundError(config_path)
    config = json.loads(config_path.read_text(encoding="utf-8"))
    ids = config.get("phoneme_id_map")
    if not isinstance(ids, dict) or not ids:
        raise ValueError("Piper config has no phoneme_id_map")

    out_dir.mkdir(parents=True, exist_ok=True)
    sherpa_model = out_dir / "model.onnx"
    shutil.copyfile(model_path, sherpa_model)
    model = onnx.load(str(sherpa_model))
    del model.metadata_props[:]
    metadata = {
        "model_type": "vits",
        "comment": "piper",
        "language": config.get("language", {}).get("name_english", "English"),
        "voice": config.get("espeak", {}).get("voice", "en-us"),
        "has_espeak": 1,
        "n_speakers": config.get("num_speakers", 1),
        "sample_rate": config.get("audio", {}).get("sample_rate", 22050),
    }
    for key, value in metadata.items():
        prop = model.metadata_props.add()
        prop.key = key
        prop.value = str(value)
    onnx.save(model, str(sherpa_model))

    with (out_dir / "tokens.txt").open("w", encoding="utf-8") as tokens:
        for symbol, values in ids.items():
            if isinstance(values, list) and values:
                tokens.write(f"{symbol} {values[0]}\n")

    # SherpaTTS reads these two lines when migrating a modelDir import.
    (out_dir / "lang").write_text(f"{language_code}\n{display_name}\n", encoding="utf-8")
    print(json.dumps({"folder": str(out_dir), "model": sherpa_model.name,
                      "modelBytes": sherpa_model.stat().st_size,
                      "tokenCount": sum(1 for _ in (out_dir / "tokens.txt").open(encoding="utf-8")),
                      "languageCode": language_code, "displayName": display_name,
                      "metadata": metadata}, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", required=True, type=pathlib.Path, help="Standard Piper .onnx")
    parser.add_argument("--config", required=True, type=pathlib.Path, help="Matching Piper .onnx.json")
    parser.add_argument("--out", required=True, type=pathlib.Path, help="SherpaTTS import directory")
    parser.add_argument("--language-code", default="eng", help="ISO 639-3 code (default: eng)")
    parser.add_argument("--name", default="Picard", help="Voice name shown in SherpaTTS")
    args = parser.parse_args()
    convert(args.model, args.config, args.out, args.language_code, args.name)


if __name__ == "__main__":
    main()
