"""Puts the liquids of tea_pans.py into the copper pan of the dish pages, and writes the sheets of static/landing/tea.
Usage: python3 blender/tea_sheets.py <folder with the renders>. Needs numpy, opencv-python-headless and Pillow."""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

RENDERS, SITE = Path(sys.argv[1]), Path(__file__).resolve().parents[1] / "static" / "landing"
PAN, TEA = SITE / "paneer-butter-masala", SITE / "tea"
CELLS = json.loads((PAN / "pieces.json").read_text())
W, H = CELLS["empty"]["cell"][2:]
yy, xx = np.mgrid[:H, :W].astype(np.float32)
oval = lambda cx, cy, a, b: np.hypot((xx - cx) / a, (yy - cy) / b)[..., None]


def cut(sheet, name, half=1):
    x, y, w, h = (v // half for v in CELLS[name]["cell"])
    return sheet.crop((x, y, x + w, y + h))


def pan(kind, cx, cy, a, warm=(1, 1, 1)):
    steel = np.array(cut(Image.open(PAN / "pans.webp").convert("RGBA"), "empty")).astype(np.float32)
    im = np.array(Image.open(RENDERS / f"{kind}.png").convert("RGBA")).astype(np.float32)
    alpha, food, base, d = im[..., 3:] / 255, im[..., :3] * warm, steel[..., :3], oval(cx, cy, a, a * .565)
    if kind == "froth": mask = alpha * np.clip((1.03 - oval(443, 232, 320, 182)) / .02, 0, 1)
    else: mask = alpha * np.clip((1.012 - d) / .02, 0, 1) * np.clip((1.02 - oval(442.6, 249, 322, 173)) / .02, 0, 1)
    # the steel just outside is darker where it meets the liquid, and takes on some of its colour
    near = np.exp(-np.clip(d - 1, 0, None) / .07) * (d >= 1) * np.clip((1.06 - oval(443, 245, 330, 190)) / .04, 0, 1)
    base = base * (1 - .34 * near)
    if kind != "water": base = base * (1 - .22 * near) + (food * mask).reshape(-1, 3).sum(0) / mask.sum() * .22 * near
    light = 1 + .13 * np.clip((230 - yy) / 170, -1, 1)[..., None] - .05 * ((xx - 440) / 320)[..., None]
    food = food * light * (1 - .3 * np.exp(-np.clip(1 - d, 0, None) / .03))
    return Image.fromarray(np.clip(np.concatenate([base * (1 - mask) + np.clip(food, 0, 255) * mask, steel[..., 3:]], 2), 0, 255).astype(np.uint8))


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


cells, liquids = {}, {"s1": ("water", 444, 246, 286), "s2": ("tea", 444, 246, 286), "s3": ("froth", 443, 226, 318, (1.1, .99, .84))}
pans, flat = Image.new("RGBA", (1800, 1190)), Image.new("L", (900, 595), 128)
deep, shapes = Image.open(PAN / "pans-depth.webp").convert("L"), {"empty": "empty", "s1": "s3", "s2": "s3", "s3": "s3"}
for i, (name, like) in enumerate(shapes.items()):
    x, y = 10 + i % 2 * 890, 10 + i // 2 * 590
    pans.paste(cut(Image.open(PAN / "pans.webp").convert("RGBA"), "empty") if name == "empty" else pan(*liquids[name]), (x, y))
    flat.paste(cut(deep, like, 2), (x // 2, y // 2)); cells[name] = {"sheet": "pans", "cell": [x, y, W, H]}
save("pans.webp", pans); save("pans-depth.webp", flat)
bowl = pan("chai", 444, 236, 312); save("bowl.webp", bowl); cells["bowl"] = {"sheet": "bowl", "cell": [0, 0, W, H]}
save("bowl-depth.webp", cut(deep, "s3", 2))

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
