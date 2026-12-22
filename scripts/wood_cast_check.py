"""Local Bambu Studio comparison. Never transmit toolpaths to a printer."""

from pathlib import Path
import json
import subprocess
import sys

profiles = Path("/Applications/BambuStudio.app/Contents/Resources/profiles/BBL")
studio = profiles.parents[2] / "MacOS/BambuStudio"
root = Path("artifacts/marionettes")
dest = Path(sys.argv[1])


def resolve(file):
    data = json.loads(file.read_text())
    parent = data.pop("inherits", None)
    if parent:
        data = {**resolve(next(profiles.rglob(parent + ".json"))), **data}
    return data


def run(size):
    folder = dest / size
    folder.mkdir(exist_ok=True, parents=True)
    process = (
        "0.20mm Standard @BBL A1M"
        if size == "0.4"
        else "0.30mm Standard @BBL A1M 0.6 nozzle"
    )
    for key, name in [
        ("process", process),
        ("machine", f"Bambu Lab A1 mini {size} nozzle"),
        ("filament", "Bambu PLA Wood @BBL A1M"),
    ]:
        (folder / (key + ".json")).write_text(
            json.dumps(resolve(profiles / key / (name + ".json")))
        )
    for path in [
        *sorted((root / "combined").glob("*.stl")),
        *sorted((root / "filament-cast/plates").glob("*.stl")),
    ]:
        out = folder / path.stem
        out.mkdir(exist_ok=True)
        with (out / "log").open("w") as log:
            subprocess.run(
                [
                    studio,
                    "--load-settings",
                    str(folder / "machine.json") + ";" + str(folder / "process.json"),
                    "--load-filaments",
                    folder / "filament.json",
                    "--arrange",
                    "0",
                    "--orient",
                    "0",
                    "--slice",
                    "0",
                    "--outputdir",
                    out,
                    "--export-3mf",
                    "trial.3mf",
                    path,
                ],
                stdout=log,
                stderr=subprocess.STDOUT,
                check=True,
            )
        data = json.loads((out / "result.json").read_text())
        (plate,) = data["sliced_plates"]
        assert not plate["warning_message"] and not any(
            "support" in k.lower() for k in plate["feature_type_times"]
        )
        print(size, path.stem, flush=True)


if __name__ == "__main__":
    for size in ["0.4", "0.6"]:
        run(size)
