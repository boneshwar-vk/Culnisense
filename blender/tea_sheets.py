"""Writes the picture sheets of static/landing/tea from the renders of tea_pans.py.
Usage: python3 blender/tea_sheets.py <folder with the renders>. Needs numpy, opencv-python-headless and Pillow."""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

RENDERS, SITE = Path(sys.argv[1]), Path(__file__).resolve().parents[1] / "static" / "landing"
TEA = SITE / "tea"
W, H = 880, 600
picture = lambda kind: Image.open(RENDERS / f"{kind}.png").convert("RGBA")


def dome(alpha):                                             # a heap is highest in its middle
    d = cv2.distanceTransform((alpha > 90).astype(np.uint8), cv2.DIST_L2, 5); d /= d.max()
    return cv2.GaussianBlur(np.sqrt(np.clip(d * (2 - d), 0, 1)), (0, 0), 7) * 235 + 10


def round_(alpha):                                           # a glass is a cylinder: nearest along its middle
    out = np.zeros(alpha.shape, np.float32); cols = np.arange(alpha.shape[1])
    for y, r in enumerate(alpha > 90):
        if r.any(): a, b = cols[r][[0, -1]]; out[y] = np.sqrt(np.clip(1 - ((cols - (a + b) / 2) / max(1, (b - a) / 2)) ** 2, 0, 1))
    return cv2.GaussianBlur(out, (0, 0), 5) * 200 + 28


def stream(colour, clear, seed):                             # what is poured: a thin cylinder that narrows as it falls
    w, h = 60, 420; y, x = np.mgrid[:h, :w].astype(np.float32); rng = np.random.default_rng(seed); t = y / h
    wob = sum(a * np.sin(t * f + p) for a, f, p in zip((1.6, .9, .5), (9, 21, 40), rng.uniform(0, 6, 3)))
    r = (12.5 - 5.5 * np.sqrt(t)) * (1 + .05 * np.sin(t * 30 + 1)); u = (x - w / 2 - wob * t) / r
    body = np.clip((1 - np.abs(u)) * r / 1.5, 0, 1) * np.clip(y / 24, 0, 1); n = np.sqrt(np.clip(1 - u * u, 0, 1))
    shine = np.exp(-((u + .38) / .13) ** 2) * .75 + np.exp(-((u - .5) / .09) ** 2) * .3
    rgb = np.array(colour)[None, None] * (.6 + .4 * n)[..., None] + 255 * shine[..., None] * .55
    alpha = body * np.clip(clear + (1 - clear) * (1 - n) ** 1.4 * 1.1 + shine * .6, 0, 1) * 255
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha]).astype(np.uint8))


def save(name, im, **k): im.save(TEA / name, quality=k.pop("quality", 86), method=6, **k)


cells, pans, deep = {}, Image.new("RGBA", (1800, 1220)), Image.new("L", (900, 610), 128)
near = picture("depth"); inside = np.array(near.getchannel("A")) > 200; inside[:, 580:] = False; grey = np.array(near.convert("L"))
grey = cv2.inpaint(cv2.resize(grey, (W // 2, H // 2), interpolation=cv2.INTER_AREA), (~cv2.erode(inside.astype(np.uint8), np.ones((5, 5))).astype(bool)[::2, ::2]).astype(np.uint8), 5, cv2.INPAINT_TELEA)
near = Image.fromarray(cv2.GaussianBlur(grey, (0, 0), 2.5))              # beyond the edge of the pan the relief goes on, or the edge would fray
for i, (name, kind) in enumerate({"empty": "empty", "s1": "water", "s2": "tea", "s3": "froth"}.items()):
    x, y = 10 + i % 2 * 890, 10 + i // 2 * 610
    pans.paste(picture(kind), (x, y)); deep.paste(near, (x // 2, y // 2)); cells[name] = {"sheet": "pans", "cell": [x, y, W, H]}
save("pans.webp", pans); save("pans-depth.webp", deep)
save("bowl.webp", picture("chai")); save("bowl-depth.webp", near); cells["bowl"] = {"sheet": "bowl", "cell": [0, 0, W, H]}

glass = Image.open(TEA / "chai.webp").convert("RGBA"); glass = glass.resize((412, 580), Image.LANCZOS)
pieces = [("water", Image.open(TEA / "water.webp"), round_), ("milk", Image.open(TEA / "milk.webp"), round_), ("tealeaves", Image.open(TEA / "leaves.webp"), dome),
          ("sugar", Image.open(TEA / "sugar.webp"), dome), ("waterfall", stream((176, 196, 206), .3, 3), round_), ("milkfall", stream((250, 243, 226), 1, 5), round_), ("glass", glass, round_)]
parts, relief, x, y, tall = Image.new("RGBA", (1440, 1040)), Image.new("L", (720, 520), 128), 10, 10, 0
for name, im, form in pieces:
    im = im.convert("RGBA")
    if x + im.width > 1430: x, y, tall = 10, y + tall + 14, 0
    parts.paste(im, (x, y)); cells[name] = {"sheet": "parts", "cell": [x, y, im.width, im.height]}
    d = form(np.array(im.getchannel("A"))); relief.paste(Image.fromarray(np.clip(d, 0, 255).astype(np.uint8)).resize((im.width // 2, im.height // 2), Image.BILINEAR), (x // 2, y // 2))
    x += (im.width + 15) // 2 * 2; tall = max(tall, im.height)
save("parts.webp", parts, quality=88); save("parts-depth.webp", relief)
(TEA / "pieces.json").write_text(json.dumps(cells, separators=(",", ":")) + "\n")
print(cells)
