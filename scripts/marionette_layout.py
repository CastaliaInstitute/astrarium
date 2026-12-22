"""Plate and assembly anchors in millimetres."""

import numpy as np

dogs = ("sand", "pied")
cast = ("pip", "mimo", "bruno", "lula", "mar", *dogs)


def add_rig(actor):
    # On-plate anchor, assembly anchor, expected cord holes relative to anchor.
    parts = {}

    def part(name, on, at, holes):
        parts[name] = (np.array(on), np.array(at), np.array(holes))

    if actor == "handle":
        part("handle", (90, 90), (0, 0), [(-63, 0), (63, 0), (0, 28), (0, -28)])
    elif actor == "cord-test":
        part("gauge", (28, 8), (0, 0), [(x - 28, 0) for x in range(8, 49, 10)])
    elif actor in dogs:
        part(
            "body",
            (59, 118),
            (0, 0),
            [
                (-33, 8),
                (31, 5),
                (-22, 10),
                (22, 10),
                (-27, -12),
                (-11, -12),
                (11, -12),
                (27, -12),
            ],
        )
        part("head", (140, 115), (-62, 19), [(14, -6), (-3, 12)])
        part("tail", (121, 55), (44, 5), [(0, 0), (26, 15)])
        for j, x in enumerate([-27, -11, 11, 27]):
            part(
                f"leg-{j + 1}",
                (23 + j * 21, 72),
                (x, -26),
                [(0, 0)] + ([(-1, -24)] if j == 0 else []),
            )
    elif actor == "lula":
        part(
            "body",
            (90, 90),
            (0, 0),
            [(0, 43), (0, -58)]
            + [(8 * s, y) for s in [-1, 1] for y in [29, 20, 5, -4]],
        )
        for side, s in [("left", -1), ("right", 1)]:
            for name, row, hole_y, tip in [
                ("fore", 119, 24.5, 55),
                ("hind", 83, 0.5, 49),
            ]:
                part(
                    f"{side}-{name}",
                    (90 + s * 18, row),
                    (s * 20, hole_y),
                    [(0, 4.5), (0, -4.5), (tip * s, 0)],
                )
    else:
        w = 25 if actor == "bruno" else 21
        part(
            "head",
            (47, 125),
            (0, 56),
            [(0, -20), (-22, 10), (22, 10)] + ([(12, 17)] if actor == "pip" else []),
        )
        part(
            "body",
            (47, 54),
            (0, 0),
            [(0, 23)]
            + [
                (s * x, y)
                for s in [-1, 1]
                for x, y in [(w + 4, 13), (w - 4, 15), (11, -21)]
            ],
        )
        for side, s in [("left", -1), ("right", 1)]:
            part(
                side + "-upper",
                (117 + s * 14, 139),
                (s * (w + 20), 3),
                [(0, 10), (0, -11)],
            )
            part(
                side + "-paw",
                (117 + s * 14, 96),
                (s * (w + 20), -35),
                [(0, 10), (0, -11)],
            )
            part(side + "-foot", (117 + s * 18, 44), (s * 12, -50), [(0, 14)])
        if actor == "pip":
            part("ear", (160, 105), (13, 86), [(0, 0), (0, 32)])
    return parts
