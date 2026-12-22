"""Planar rehearsal from slice outlines. No assumptions about knot friction or load."""

from itertools import combinations
from math import sin, cos, pi, radians
import numpy as np
from shapely.affinity import affine_transform


def motion(actor, bodies, drills, links):
    frames = []
    states = []
    minimum = float("inf")
    pair = None
    count = 120

    def swing(center, degrees):
        a = radians(degrees)
        c, s = cos(a), sin(a)
        x, y = center
        return np.array(
            [[c, -s, x * (1 - c) + y * s], [s, c, y * (1 - c) - x * s], [0, 0, 1]]
        )

    def action(t, lo, hi):
        return sin(pi * min(1, max(0, (t - lo) / (hi - lo)))) ** 2

    for step in range(count + 1):
        t = step / count
        pose = {k: np.eye(3) for k in bodies}
        if actor == "lula":
            # In top view an elevation foreshortens both wings on one side.
            for k, side in enumerate(["left", "right"]):
                tilt = 40 * action(t, 0.05, 0.58) + 26 * action(
                    t, 0.54 + 0.1 * k, 0.88 + 0.1 * k
                )
                for part in ["fore", "hind"]:
                    name = side + "-" + part
                    x = drills[name][0][0]
                    c = cos(radians(tilt))
                    pose[name] = np.array([[c, 0, x * (1 - c)], [0, 1, 0], [0, 0, 1]])
            label = "Raise both wing pairs, then bank gently"
        elif actor == "sand":
            reach = min(1, 1.4 * action(t, .08, .9))
            pose["leg-1"] = swing(drills["leg-1"][0], -53 * reach)
            label = "Offer the front paw, wait, then lower it"
        elif actor == "pied":
            pose["head"] = swing(drills["head"][0], 20 * action(t, .04, .44))
            pose["tail"] = swing(
                drills["tail"][0], 20 * sin(8 * pi * t) * action(t, .39, .9)
            )
            label = "Lower the nose, wag and let the legs settle"
        else:
            tip = {"pip": -9, "mar": 0, "bruno": -5, "mimo": -11}[actor]
            pose["head"] = swing(drills["head"][0], tip * action(t, 0.26, 0.65))
            if actor == "pip":
                pose["ear"] = pose["head"] @ swing(
                    drills["ear"][0], -77 * (1 - action(t, 0.02, 0.61))
                )
            for s, side in [(-1, "left"), (1, "right")]:
                upper = side + "-upper"
                paw = side + "-paw"
                if actor == "mar":
                    reach = (
                        min(1, 2 * action(t, 0, 0.58)) if s < 0 else action(t, 0.55, 1)
                    )
                    lift = (92 if s < 0 else 77) * reach
                    bend = (55 + 18 * sin(15 * pi * t)) * reach if s < 0 else 14 * reach
                    label = "Wave with the left hand, then point with the right"
                elif actor == "pip":
                    reach = action(t, 0.5, 1) if s < 0 else 0
                    lift, bend = 48 * reach, 56 * reach
                    label = "Lift the ear, tilt the head, then raise the left paw"
                elif actor == "mimo":
                    reach = action(t, 0.08, 0.97)
                    lift, bend = 25 * reach, 78 * reach
                    label = "Tilt toward the bag and reach with both paws"
                else:
                    reach = action(t, 0.03, 0.97)
                    lift, bend = 55 * reach, 60 * reach
                    label = "Raise both paws and let them settle"
                pose[upper] = swing(drills[upper][0], s * lift)
                pose[paw] = pose[upper] @ swing(drills[paw][0], s * bend)
        transformed = {}
        holes = {}
        frame = {}
        for name, m in pose.items():
            a, b, c, d, e, f = m[:2, :].flat
            transformed[name] = affine_transform(bodies[name], [a, b, d, e, c, f])
            frame[name] = [round(float(x), 6) for x in (a, d, b, e, c, f)]
            for h in drills[name]:
                holes[tuple(h)] = (m @ [*h, 1])[:2]
        for i, j in combinations(bodies, 2):
            distance = transformed[i].distance(transformed[j])
            if distance < minimum:
                minimum = distance
                pair = [i, j, step]
        segments = []
        for x, y in links:
            end1, end2 = holes[tuple(x)], holes[tuple(y)]
            assert abs(np.linalg.norm(end1 - end2) - np.linalg.norm(x - y)) < 1e-5, (
                actor,
                x,
                y,
            )
            segments.append([round(float(n), 3) for n in (*end1, *end2)])
        frames.append(frame)
        states.append(segments)
    assert frames[0] == frames[-1]
    print(actor, round(minimum, 3), pair)
    return dict(
        frames=frames,
        joints=states,
        cue=label,
        clearance_mm=round(minimum, 3),
        closest=pair,
    )
