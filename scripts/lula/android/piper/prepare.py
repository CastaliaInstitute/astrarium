from piper_tts import PiperVoice
import json, sys
from pathlib import Path

v = PiperVoice.load(sys.argv[1])
cast = {"Finn": (232, 1.115), "Aleia": (236, 1.035), "Mimo": (245, 1.06), "Narrator": (225, 1)}
out = []
for num, start, end, role, text in json.loads(Path(sys.argv[2]).read_text()):
    speaker, pitch = cast[role]
    text = text.replace("Ah lay ah", "Aleia").replace("Mee mo", "Meemo").replace("Loo la", "Lula")
    sentences = [v.phonemes_to_ids(p) for p in v.phonemize(text) if p]
    assert sentences
    out.append([num, role, v.config.speaker_id_map[f"p{speaker}"], round(22050*pitch), sentences, end-start])
Path(sys.argv[3]).write_text(json.dumps(out))
