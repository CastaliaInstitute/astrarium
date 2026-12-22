from pathlib import Path
import re, json, sys

root = Path("/tmp/lula/paper/studio")
out = Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)


def ms(s):
    h, m, t, f = map(int, re.split("[:,]", s))
    return ((h * 60 + m) * 60 + t) * 1000 + f


rows = []
for block in (root / "long.srt").read_text().strip().split("\n\n"):
    n, t, line = block.splitlines()
    who, sep, words = line.partition(": ")
    if not sep:
        who, words = "Narrator", who
    a, b = map(ms, t.split(" --> "))
    spoken = (
        words.replace("Aleia", "Ah lay ah")
        .replace("Xibalba", "Shee bal bah")
        .replace("Chichén Itzá", "Chee chen eet sah")
        .replace("Mimo", "Mee mo")
        .replace("Lula", "Loo la")
    )
    rows.append([int(n), a, b, who, spoken])
assert len(rows) == 254 and all(a[2] <= b[1] for a, b in zip(rows, rows[1:]))
(out / "lines.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1))
