#!/usr/bin/env python3
"""Orchestral register-voicing of a public-domain piano reduction.

Takes a reduction MIDI and re-voices every pitch into GM orchestral registers
(flutes/oboes/clarinets/strings/celli/basses by band). This is an ARRANGEMENT:
the notes are the composer's (via the PD reduction), the orchestration is not.
Output must be labeled as an arrangement and passes through human review
before child-facing use. Usage: orchestrate_reduction.py in.mid out.mid
"""
from music21 import converter, stream, note, instrument, midi

BANDS = [
    (86, 127, 73, 'Flutes/Piccolo'),
    (79, 85, 68, 'Oboes'),
    (72, 78, 71, 'Clarinets'),
    (65, 71, 48, 'Violins I/II'),
    (59, 64, 48, 'Violas'),
    (53, 58, 42, 'Cellos'),
    (0, 52, 43, 'Contrabasses'),
]

def revoice(src, dst):
    s = converter.parse(src)
    out = stream.Score()
    parts = {}
    for lo, hi, prog, pname in BANDS:
        p = stream.Part(); p.partName = pname
        inst = instrument.Instrument(); inst.midiProgram = prog
        p.insert(0, inst); parts[(lo, hi)] = p; out.insert(0, p)
    for n in s.flatten().notes:
        for pp in n.pitches:
            for lo, hi, prog, pname in BANDS:
                if lo <= pp.midi <= hi:
                    newn = note.Note(pp)
                    newn.offset = n.offset
                    newn.quarterLength = n.quarterLength
                    newn.volume.velocity = n.volume.velocity or 80
                    parts[(lo, hi)].insert(n.offset, newn)
                    break
    mf = midi.translate.music21ObjectToMidiFile(out)
    mf.open(dst, 'wb'); mf.write(); mf.close()

if __name__ == '__main__':
    import sys
    revoice(sys.argv[1], sys.argv[2])
