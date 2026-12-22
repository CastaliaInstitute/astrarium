#!/usr/bin/env python3
"""Publish a validated tour bundle atomically into a private GitHub repository."""
from __future__ import annotations

import argparse
import base64
import json
import pathlib
import subprocess
from typing import Any


def gh_api(path: str, method: str = "GET", payload: dict[str, Any] | None = None) -> Any:
    command = ["gh", "api"]
    if method != "GET":
        command += ["--method", method]
    if payload is not None:
        command += ["--input", "-"]
    command.append(path)
    result = subprocess.run(command, input=json.dumps(payload).encode() if payload is not None else None,
                            capture_output=True)
    if result.returncode:
        raise RuntimeError(result.stderr.decode(errors="replace").strip())
    return json.loads(result.stdout)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bundle", type=pathlib.Path, required=True, help="Output directory from capture_live_astrology_tour.py")
    parser.add_argument("--repo", required=True, help="Private GitHub repository in OWNER/NAME form")
    parser.add_argument("--branch", default="main")
    parser.add_argument("--path", help="Repo-relative destination; defaults to faces/astrology/tours/<tourId>")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    bundle = args.bundle.resolve()
    manifest_path = bundle / "tour-manifest.json"
    if not manifest_path.is_file():
        manifest_path = bundle / "manifest.json"
    if not manifest_path.is_file():
        raise SystemExit(f"Missing {manifest_path}")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    try:
        import jsonschema
        schema_dir = pathlib.Path(__file__).resolve().parents[1] / "simulators/astrology-tour"
        schema_path = schema_dir / "tour-manifest.schema.json"
        jsonschema.validate(manifest, json.loads(schema_path.read_text(encoding="utf-8")))
        script_path = bundle / manifest["script"]
        if not script_path.is_file():
            raise SystemExit(f"Missing tour script {script_path}")
        jsonschema.validate(json.loads(script_path.read_text(encoding="utf-8")),
                            json.loads((schema_dir / "tour-script.schema.json").read_text(encoding="utf-8")))
    except ImportError as exc:
        raise SystemExit("Install jsonschema to validate the tour manifest before publishing") from exc
    except jsonschema.ValidationError as exc:
        raise SystemExit(f"Invalid tour manifest: {exc.message}") from exc

    target_paths = {"manifest.json", manifest["script"], manifest["media"]["path"], manifest["media"].get("captions", "")}
    target_paths.update(item["path"] for item in manifest.get("renditions", []))
    orb = manifest.get("orb", {})
    target_paths.update(orb.get(key, "") for key in ("stillImage", "sourceVideo", "preparedAvi"))
    if (bundle / "tour-orb.mp4").is_file():
        target_paths.add("tour-orb.mp4")
    target_paths.discard("")
    files = []
    for relative in sorted(target_paths):
        if relative == "manifest.json":
            files.append((relative, manifest_path))
            continue
        path = pathlib.PurePosixPath(relative)
        if path.is_absolute() or ".." in path.parts:
            raise SystemExit(f"Unsafe artifact path in manifest: {relative}")
        file = (bundle / pathlib.Path(*path.parts)).resolve()
        if bundle not in file.parents or not file.is_file():
            raise SystemExit(f"Manifest artifact is missing or outside the bundle: {relative}")
        files.append((relative, file))

    repo_info = gh_api(f"repos/{args.repo}")
    if repo_info.get("private") is not True:
        raise SystemExit(f"Refusing to publish personal tour data to non-private repository {args.repo}")
    destination = args.path or f"faces/astrology/tours/{manifest['tourId']}"
    prefix = pathlib.PurePosixPath(destination)
    if prefix.is_absolute() or ".." in prefix.parts:
        raise SystemExit("Destination path must be a safe repo-relative path")
    ref = gh_api(f"repos/{args.repo}/git/ref/heads/{args.branch}")
    parent_sha = ref["object"]["sha"]
    parent_commit = gh_api(f"repos/{args.repo}/git/commits/{parent_sha}")
    entries = []
    for relative, file in files:
        blob_data = {"content": base64.b64encode(file.read_bytes()).decode("ascii"), "encoding": "base64"}
        if args.dry_run:
            entries.append({"path": f"{prefix}/{relative}", "bytes": file.stat().st_size})
        else:
            blob = gh_api(f"repos/{args.repo}/git/blobs", "POST", blob_data)
            entries.append({"path": f"{prefix}/{relative}", "mode": "100644", "type": "blob", "sha": blob["sha"]})

    if args.dry_run:
        print(json.dumps({"dryRun": True, "repository": args.repo, "private": True, "branch": args.branch,
                          "destination": str(prefix), "files": entries}, indent=2))
        return
    tree = gh_api(f"repos/{args.repo}/git/trees", "POST", {"base_tree": parent_commit["tree"]["sha"], "tree": entries})
    commit = gh_api(f"repos/{args.repo}/git/commits", "POST", {
        "message": f"Add Picard narrated sky tour {manifest['tourId']}",
        "tree": tree["sha"], "parents": [parent_sha],
    })
    gh_api(f"repos/{args.repo}/git/refs/heads/{args.branch}", "PATCH", {"sha": commit["sha"], "force": False})
    print(json.dumps({"repository": args.repo, "commit": commit["sha"], "path": str(prefix),
                      "url": f"https://github.com/{args.repo}/tree/{args.branch}/{prefix}"}, indent=2))


if __name__ == "__main__":
    main()
