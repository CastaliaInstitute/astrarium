# /// script
# dependencies=["reportlab","pillow"]
# ///
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from PIL import Image
import json
import zipfile

root = Path("artifacts/chichen")
out = root / "missions"
art = Path("artifacts/marionettes/rod-art")
cast = json.loads((art / "joints.json").read_text())
c = Canvas(str(out / "Field-guide.pdf"), pagesize=(595, 792))
c.setTitle("First Flights | A field guide for puppeteers")
c.setAuthor("Astrarium")
ink = "#143f3e"
rust = "#9e451c"


def text(x, y, s, n=12, width=500, font="Helvetica", col=ink):
    c.setFillColor(HexColor(col))
    c.setFont(font, n)
    for t in simpleSplit(s, font, n, width):
        assert c.stringWidth(t, font, n) <= width + 1 and y > 28, (t, y)
        c.drawString(x, y, t)
        y -= 1.34 * n
    return y


def header(label, title):
    text(40, 748, "ASTRARIUM    /    " + label, 10, 510, "Helvetica-Bold", rust)
    text(40, 698, title, 34, 520, "Times-Roman")
    c.setStrokeColor(HexColor("#d2c8ad"))
    c.line(40, 677, 553, 677)


def portrait(key, x, y, w, h):
    parts = cast[key]
    pos = {}
    for p in parts:
        pos[p["name"]] = tuple(
            a + p[k] for a, k in zip(pos.get(p["parent"], (0, 0, 0)), "xyz")
        )
    extents = []
    for p in parts:
        a, b, _ = pos[p["name"]]
        p["file"] = str(art / (key + "-" + p["name"] + ".png"))
        with Image.open(p["file"]) as im:
            left, t, r, bt = im.getchannel("A").getbbox()
            dim = p["d"] = im.width / 12
        extents.extend(
            [
                (a + p["cx"] - dim / 2 + left / 12, b + p["cy"] + dim / 2 - t / 12),
                (a + p["cx"] - dim / 2 + r / 12, b + p["cy"] + dim / 2 - bt / 12),
            ]
        )
    xx, yy = zip(*extents)
    k = min(w / (max(xx) - min(xx)), h / (max(yy) - min(yy)))
    c.saveState()
    c.translate(x + w / 2, y + h / 2)
    c.scale(-k if key in ["mar", "bruno", "pied"] else k, k)
    c.translate(-(max(xx) + min(xx)) / 2, -(max(yy) + min(yy)) / 2)
    for p in sorted(parts, key=lambda p: pos[p["name"]][2]):
        a, b, _ = pos[p["name"]]
        d = p["d"]
        c.drawImage(
            p["file"], a + p["cx"] - d / 2, b + p["cy"] - d / 2, d, d, mask="auto"
        )
    c.restoreState()


def block(y, name, s):
    text(40, y, name, 11, 510, "Helvetica-Bold", rust)
    return text(40, y - 21, s, 12, 505) - 16


header("FACILITATOR NOTES   /   01", "A shadow enters the story")
portrait("lula", 367, 532, 167, 116)
text(
    40,
    638,
    "Set out a pale cloth, three blocks and a small lamp. Hold the lamp yourself. Let a child choose where the blocks go and whether to begin. Keep direct light out of eyes.",
    14,
    303,
    "Times-Roman",
)
y = block(
    503,
    "01    Find a shadow",
    "Build three steps. Move the light sideways once. Stop. Let a child point, move a block or watch. Ask “Where did the shadow go?” Give the question time. The blocks explore shadows, not the exact geometry of El Castillo.",
)
y = block(
    y,
    "02    Journey with Lula",
    "Open First-Flights.html in a browser after extracting the ZIP. Choose a voice and preview it before projecting. Choose The Serpent of Light. Leave the flight selected for Mar’s welcome and a return to Nautilus. Clear it for a short visit.",
)
y = block(
    y,
    "03    Let the child lead",
    "The scene waits while the sunlight descends. A child can point while you drag sideways to move the light. Try reversing direction. Tap to continue. The seven triangles are an illustration of the changing light, not a dated prediction.",
)
y = block(
    y,
    "04    Return to the cloth",
    "Switch off the projection. Offer the same blocks. Let a child repeat the experiment, change it or make another story. On a screen-free day, use a hand as Lula and let it rest beside the last step.",
)
y = block(
    y,
    "Playback",
    "Tap to pause or resume. Tap at the end to replay from the scene. Hold for one second or press Escape to return to setup. Press H for credits. Keep adult controls off the audience screen. Use silence if a voice is missing.",
)
text(
    40,
    y,
    "For adult operators. Keep rods, cords and detachable parts out of children’s reach. Offer soft toys and hand gestures for independent play.",
    11,
    505,
    "Helvetica-Oblique",
)
c.showPage()
header("FACILITATOR NOTES   /   02", "Three more ways to play")
y = 645
for key, name, s in [
    (
        "mimo",
        "Water Beneath the Forest",
        "Offer a shallow bowl of water under direct adult supervision. Find a reflection. Touch the surface once and wait. Look at the Sacred Cenote with Mimo. Return to the bowl. Let the child choose a different touch.",
    ),
    (
        "sand",
        "Two Dogs on the White Road",
        "Show a greeting with a soft toy. Let Sandy offer a paw. Wait for a gesture, a look or stillness. Let the pied dog answer. Give the child a turn leading a pretend greeting.",
    ),
    (
        "pip",
        "The Traveling Ball",
        "Roll a soft ball and listen until it stops. Follow a single bounce in the puppet game. Invite a prediction. Return to floor play and change the direction or pace. The rally is a cooperative adaptation.",
    ),
]:
    portrait(key, 40, y - 120, 120, 120)
    text(184, y - 12, name, 18, 370, "Times-Bold")
    text(184, y - 39, s, 12, 363)
    y -= 146
y = block(
    y,
    "Language and place",
    "English and Spanish use installed local voices. The Maya listening mode includes two pronunciations by Aaron Tamay. Use maaya.pdf with a fluent speaker for other cues. The cue sheet uses the full story clock. For short stories, follow the scene rather than elapsed time.",
)
text(
    40,
    y,
    "The full expedition includes skull carvings. The short stories omit that stop. Mar is fictional. Review local dialogue with a Yucatec Maya collaborator before public interpretation. The puppets draw on Southern Thai shadow theatre and are original Astrarium characters.",
    11,
)
c.showPage()
for i, (key, name, role, look, habit, beats, voice, play) in enumerate(
    [
        (
            "lula",
            "Lula",
            "Aerial scout",
            "Jade body, honey-gold wings. Four narrow wings and a long tail.",
            "She darts ahead, then realizes Bruno is missing. She learns to return and wait.",
            "Dart to a new detail. Hover while the others notice. Bank gently back to Bruno and open all four wings.",
            "Use silence first. A quick breath, then a generous pause.",
            "Where should Lula land? Follow a pointing finger or settle on the cloth.",
        ),
        (
            "pip",
            "Pip",
            "Percussionist",
            "Indigo coat, red beret, one listening ear and a tambourine.",
            "Pip looks under the drum for a sound. Waiting lets a quieter sound emerge.",
            "Lift the ear. Tip the head toward the sound. Offer the tambourine, then rest both paws.",
            "Speak softly, in short phrases. Leave the next turn open.",
            "Hold still as a real sound fades. Let the child decide when it has gone.",
        ),
        (
            "mimo",
            "Mimo",
            "Robot scientist",
            "Burnt orange, teal visor, diagonal strap, hand lens.",
            "Mimo reaches for a tool whenever something puzzles the crew. Sometimes a friend needs a hand instead.",
            "Tilt toward the bag. Raise the lens to look closely. Lower it and offer an open hand.",
            "Even, clear and unhurried. Let a question interrupt the explanation.",
            "Offer a leaf and its shadow. Let the child show Mimo a matching edge.",
        ),
        (
            "bruno",
            "Bruno",
            "Field archaeologist",
            "Forest green, ochre hat, brush and rounded ears.",
            "Bruno is cautious about unfamiliar sounds. Lula waits until he chooses the next step.",
            "Lean back at the sound. Raise both paws. Settle and take one step toward Lula.",
            "Low, warm and deliberate. Avoid making fear a joke.",
            "Trace a pattern in the air. Let a child choose another. Leave the stone untouched.",
        ),
        (
            "mar",
            "Mar",
            "Guide in Yucatán",
            "Floral blouse, braid and a warm flower by the ear.",
            "Mar knows the path and the dogs. She notices when a visitor needs more time.",
            "Wave once. Wait with arms lowered. Point to a detail and turn back to the group.",
            "Use a familiar speaking voice. Invite a local speaker to lead. Avoid imitated accents.",
            "Let a visitor show Mar a detail before she names it. Leave space to pass.",
        ),
        (
            "sand",
            "Sandy",
            "Rescue dog",
            "Honey-colored coat, teal collar and a folded ear.",
            "Sandy invites a greeting and waits for the other dog to respond.",
            "Stand quietly. Lift one paw without rolling. Lower it and wait.",
            "A silent part. Let the pause do the work.",
            "Use a soft toy. Mirror an offered hand or respect a wish to watch.",
        ),
        (
            "pied",
            "Pied dog",
            "Rescue dog",
            "Dark patches, warm red collar and an upright ear.",
            "This dog explores through scent. Sandy’s stillness gives the dog time to investigate.",
            "Lower the nose. Wag in a short burst. Release the tail and settle on four paws.",
            "No words. Slow exploration followed by quick movement.",
            "Let the child choose where a pretend scent trail leads. Stop when the child stops.",
        ),
    ],
    3,
):
    header("CAST    /    %02d" % i, name + "   /   " + role)
    portrait(key, 40, 417, 200, 228)
    text(269, 630, "Recognize", 11, 261, "Helvetica-Bold", rust)
    text(269, 608, look, 13, 269)
    text(269, 531, "Story habit", 11, 261, "Helvetica-Bold", rust)
    text(269, 509, habit, 13, 269)
    y = block(385, "Three gestures", beats)
    y = block(y, "Voice and timing", voice)
    y = block(y, "Give the next turn away", play)
    y = block(
        y,
        "Workshop check",
        "Try the gesture in colour and silhouette from the back of the room. Record what remains clear. For the four-line rig, test balance and 20 returns. The paper, rod and string designs have different controls.",
    )
    c.showPage()
header("CAST    /    10", "Nautilus   /   The listening ship")
y=block(642,"A place in the family","Nautilus cares about the last friend up the ramp. The ship has no spoken lines. Look for six wooden bars along the hull and a warm reflection in the windows. Give the ship a little room to speak before answering.")
y=block(y,"Welcome","The first four notes reach upward. Pip listens. A child can answer by raising a hand or tapping the bars above the ramp.")
y=block(y,"Waiting for Bruno","A gentler three-note reply leaves room for the bear to decide when to climb. Let the pause belong to the listener.")
y=block(y,"Approach","In flight the melody steps downward. Look for the warm sun on the cockpit horizon display. Trace a descending path with one hand.")
y=block(y,"Farewell","Mar waves goodbye at the airstrip. Listen for footsteps and the latch. As the four friends settle into their seats, let the final marimba reply fade.")
y=block(y,"Away from the screen","Lay six large pieces of warm cloth side by side as the ship’s bars. Let a child choose which one wakes up. A storyteller can answer by moving a puppet, then let the child take the next turn.")
block(y,"Listening source","The four calls adapt the opening melody of the theme from W. A. Mozart’s Twelve Variations in C, K. 265, Breitkopf & Härtel, Leipzig, 1878. The player synthesizes a wooden marimba sound locally.")
c.showPage()
header("PERFORMANCE    /    11","A turn to sing")
y=block(640,"Meet the voices","Pip leads with a bright open vowel. Bruno answers lower and more slowly in character. Mimo rounds the sound into a hum. The friends return together. Nautilus keeps the wooden marimba voice.")
y=block(y,"Try a short echo","In the adult desk choose Hear the crew. Leave a breath after the phrase. A child can hum back, draw its shape with a finger, lift a puppet or simply listen. No microphone is needed.")
y=block(y,"Choose the balance","English and Spanish leave room for short sung replies. Switch off Crew singing for speech alone with the ship. Sing along gives longer wordless turns with no spoken narration. Live reader keeps just the ship. Silence turns off every sound.")
y=block(y,"Make room for a child","Tap the stage between phrases to pause. Wait for as long as the child wants, then tap again to carry on. The short stories also pause on their own. End with an unhurried moment of quiet.")
y=block(y,"Listen away from the screen","Crew-K265.wav is a separate listening example. Hear Pip, Bruno, Mimo and Pip in turn, then the ensemble. Invite a child to choose a puppet to lead next time.")
block(y,"Source","The singers use the theme of Mozart’s Twelve Variations in C, K. 265, Breitkopf & Härtel, Leipzig, 1878. The voices are synthesized vowels. No voice recordings are used for the singing.")
c.showPage()
c.save()
with zipfile.ZipFile(out / "First-Flights.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for f in [
        out / "Field-guide.pdf",
        out / "Crew-K265.wav",
        root / "First-Flights.html",
        root / "maaya.pdf",
        Path("parent-pwa/vendor/THREE-LICENSE.txt"),
    ]:
        z.write(f, f.name)
