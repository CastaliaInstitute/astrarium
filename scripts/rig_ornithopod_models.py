"""Rig textured ornithopods from Mint GLBs using their individual mesh landmarks.

Run Blender in background with this script, then pass INPUT_DIR OUTPUT_DIR after --.
"""
import argparse
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rig_armored_dinosaur_models import Profile, build as build_quadruped
from rig_biped_dinosaur_models import Landmarks, build as build_biped


# The rigs follow the stance of each source mesh. Raised forelimbs have
# independent shoulder/elbow motion, while planted ones use the foot solver.
BIPEDS = {
    "corythosaurus-dinosaur": Landmarks(
        [(-.35,-.94),(-.32,-.63),(-.255,-.34),(-.10,.17),(.05,.49),
         (.24,.55),(.47,.66),(.47,.93)],
        .20,[(-.08,.18),(-.36,.27),(-.59,.115),(-.83,.18),(-.86,.38)],
        .16,[(.01,.47),(-.22,.49),(-.35,.64)], crest=(.44,.32)),
    "iguanodon": Landmarks(
        [(-.13,-.95),(-.095,-.64),(-.025,-.33),(.015,.025),(.05,.39),
         (.19,.54),(.355,.67),(.355,.93)],
        .20,[(.015,.025),(-.255,.11),(-.39,-.045),(-.555,.005),(-.57,.15)],
        .15,[(.015,.38),(-.26,.37),(-.50,.54)]),
    "lambeosaurus": Landmarks(
        [(-.31,-.95),(-.30,-.63),(-.23,-.35),(-.085,.06),(.035,.40),
         (.22,.51),(.47,.62),(.45,.93)],
        .20,[(-.10,.055),(-.35,.15),(-.56,-.035),(-.804,.04),(-.82,.22)],
        .16,[(0,.38),(-.23,.41),(-.38,.54)], crest=(.45,.38)),
    "parasaurolophus": Landmarks(
        [(-.34,-.95),(-.29,-.63),(-.22,-.33),(-.105,-.04),(-.035,.38),
         (.10,.47),(.29,.59),(.25,.93)],
        .19,[(-.12,-.055),(-.355,.042),(-.56,-.14),(-.78,-.09),(-.795,.07)],
        .19,[(-.12,.35),(-.40,.32),(-.55,.53)], crest=(.29,.08)),
}

QUADRUPEDS = {
    "edmontosaurus": Profile(
        [(0,.06,-.95),(0,.065,-.61),(0,.075,-.05),(0,.060,.36),(0,.34,.58),(0,.31,.934)],
        (.155,0,[(.005,.34),(-.29,.345),(-.535,.395),(-.567,.475)]),
        (.181,0,[(.055,-.06),(-.21,.025),(-.535,-.09),(-.565,.04)])),
    "hadrosaurus": Profile(
        [(0,-.13,-.95),(0,-.07,-.64),(0,.025,-.095),(0,.06,.328),(0,.35,.585),(0,.37,.94)],
        (.159,0,[(.018,.32),(-.293,.31),(-.54,.392),(-.56,.485)]),
        (.165,0,[(.04,-.104),(-.285,-.045),(-.54,-.118),(-.561,.031)])),
    "maiasaura-dinosaur": Profile(
        [(0,-.08,-.95),(0,-.01,-.59),(0,.06,-.035),(0,.074,.293),(0,.337,.589),(0,.335,.936)],
        (.153,0,[(.02,.275),(-.30,.274),(-.52,.339),(-.552,.396)]),
        (.165,0,[(.047,-.035),(-.22,.033),(-.52,-.081),(-.553,.021)])),
    "saurolophus": Profile(
        [(0,-.27,-.95),(0,-.19,-.60),(0,-.11,-.063),(0,-.015,.385),(0,.34,.627),(0,.325,.945)],
        (.163,0,[(-.077,.36),(-.412,.342),(-.777,.408),(-.803,.556)]),
        (.176,0,[(-.095,-.062),(-.39,.016),(-.77,-.07),(-.804,.075)]), (.54,.56)),
    "shantungosaurus": Profile(
        [(0,-.05,-.95),(0,-.031,-.65),(0,.054,-.198),(0,.087,.237),(0,.448,.55),(0,.39,.935)],
        (.192,0,[(0,.23),(-.301,.216),(-.571,.241),(-.6,.399)]),
        (.192,0,[(.026,-.205),(-.288,-.13),(-.574,-.223),(-.60,-.06)]), taper_tail=True),
    "tsintaosaurus": Profile(
        [(0,-.25,-.95),(0,-.217,-.58),(0,-.13,.025),(0,-.101,.367),(0,.243,.56),(0,.205,.94)],
        (.168,0,[(-.13,.36),(-.416,.346),(-.754,.39),(-.78,.533)]),
        (.187,0,[(-.155,.03),(-.392,.081),(-.755,-.003),(-.78,.147)]), (.5,.49)),
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inputs", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    args.output.mkdir(parents=True, exist_ok=True)
    for models, build in ((BIPEDS, build_biped), (QUADRUPEDS, build_quadruped)):
        for slug, landmarks in models.items():
            build(args.inputs / f"{slug}.glb", args.output / f"{slug}-atlas.glb", landmarks)


if __name__ == "__main__":
    main()
