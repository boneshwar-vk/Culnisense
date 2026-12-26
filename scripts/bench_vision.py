"""Benchmark of vision models for watching the pan. The plan, with the reasons, is in benchmark_vision.md.

  python -m scripts.bench_vision selftest
  python -m scripts.bench_vision build
  python -m scripts.bench_vision drop q0012 q0044        (remove items that are wrong on the contact sheet)
  python -m scripts.bench_vision run --part 1 --name gemma --url http://localhost:8080/v1 --model gemma-4-26b
  python -m scripts.bench_vision run --part 1 --name current --token-factory gemma4
  python -m scripts.bench_vision score --part 1
  python -m scripts.bench_vision replay --name gemma --url http://localhost:8080/v1 --model MODEL   (part 2)
  python -m scripts.bench_vision run --part 2 --extra --name gemma --url http://localhost:8080/v1 --model MODEL"""
import argparse, base64, hashlib, html, io, json, math, random, re, sys, time
from collections import Counter, defaultdict
from pathlib import Path
import cv2, httpx
import numpy as np
from PIL import Image, ImageFilter, ImageOps
from app import brain, config, sarvam_api as sv
from app.recipes_data import RECIPES

BENCH = config.ROOT / "bench"
MEDIA, ITEMS, RESULTS = BENCH / "media", BENCH / "items", BENCH / "results"
SEED, GAP = 20261226, 2.5                      # GAP: seconds between two checks in the app
POINTS = dict(A=30, B=20, C=15, D=10, E=10, F=10, G=5)
LIMIT = dict(steps=12, still=10, danger=20, flames=5, safe=20, seen=20, change=8, same=4, order=6, blocked=15, light=8, read=8, camera=8)
MIN_DANGER = 12
LIGHT = {"warm": (1.0, .82, .60), "cool": (.60, .73, 1.0), "dim": (.25, .25, .25)}
KINDS = "step not_yet ready hidden danger safe action present absent read group".split()
CLOSED = ('Answer only from the images. Things you expect in a kitchen may be missing. '
          'Reply with one JSON object only: {"answer": str}')
NEUTRAL = '''You check one cooking step from 1 to 3 photos, oldest first. Judge the newest. Reply with one JSON object only:
{"seen": str, "view": "ok|unclear", "sure": "high|medium|low", "status": "ready|not_yet|unsure", "warning": "no|listed|other"}
ready: the "Done when" sign is plainly visible. not_yet: it is plainly missing. unsure: you cannot tell.
warning: listed if the "Watch for" sign shows, other for another danger, else no.'''
KEYS = {"judge": ("seen", "view", "sure", "status", "warning"), "look": ("answer", "sure"), "closed": ("answer",), "camera": ("ok",)}


def sha(data) -> str:
    return hashlib.sha256(data if isinstance(data, bytes) else data.encode()).hexdigest()


# ---------------------------------------------------------------- labels

def read_labels(paths) -> list[dict]:
    rows, problems = [], []
    for path in paths:
        if not path.exists():
            print("Not found, skipped:", path)
            continue
        for n, line in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
            if not line.strip() or line.startswith("file,"):
                continue
            where, part = f"{path.name} line {n}", line.split(",", 4)
            if len(part) != 5:
                problems.append(f"{where}: needs 5 columns")
                continue
            file, a, b, kind, value = (x.strip() for x in part)
            try:
                a, b = (float(a), float(b)) if a or b else (None, None)
            except ValueError:
                problems.append(f"{where}: times must be seconds, such as 78 or 78.5")
                continue
            row = dict(file=file, a=a, b=b, kind=kind, value=value, own=path.name == "labels.csv", where=where)
            rows.append(row)
            if kind not in KINDS:
                problems.append(f"{where}: unknown kind '{kind}'")
            if not (MEDIA / file).is_file():
                problems.append(f"{where}: bench/media/{file} does not exist")
            if a is not None and b <= a:
                problems.append(f"{where}: 'to' must be later than 'from'")
            if kind == "danger" and value not in ("listed", "other"):
                problems.append(f"{where}: danger must be listed or other")
            if kind in ("action", "present", "absent") and not value:
                problems.append(f"{where}: '{kind}' needs a value")
            if kind == "safe" and a is not None:
                problems.append(f"{where}: safe is for pictures only; safe moments in videos come from the other labels")
            if kind == "action" and a is None:
                problems.append(f"{where}: an action needs times")
            if kind == "read" and (len(split(value)) < 2 or any(len(plain(x)) < 4 for x in split(value)[1:])):
                problems.append(f"{where}: read needs a question and answers of at least 4 letters or digits")
            if kind == "step":
                try:
                    row["recipe"], row["step"] = find_step(value)
                except ValueError as e:
                    problems.append(f"{where}: {e}")
    steps = [r for r in rows if r["kind"] == "step"]
    for r in rows:
        if r["kind"] in ("not_yet", "ready", "hidden", "danger", "safe") and not step_of(steps, r):
            problems.append(f"{r['where']}: no step row covers this '{r['kind']}'")
    for n, x in enumerate(rows):
        for y in rows[n + 1:]:
            meet = x["file"] == y["file"] and (x["a"] is None) == (y["a"] is None) and (x["a"] is None or x["a"] < y["b"] and y["a"] < x["b"])
            if meet and (x["kind"] == y["kind"] == "step" or {x["kind"], y["kind"]} == {"ready", "not_yet"}):
                problems.append(f"{y['where']}: this '{y['kind']}' overlaps the '{x['kind']}' of {x['where']}")
    if problems:
        sys.exit("Please fix the labels first:\n  " + "\n  ".join(problems))
    return rows


def split(value: str, by: str = "|") -> list[str]:
    return [x.strip() for x in value.split(by) if x.strip()]


def find_step(value: str) -> tuple[dict, int]:
    if value.startswith("custom"):
        part = [x.strip() for x in value.split("|")]
        if len(part) != 4 or not part[1] or not part[2]:
            raise ValueError("write: custom | instruction | done when | watch for")
        return dict(id="custom", name="custom", ingredients=[], steps=[dict(do=part[1], look_for=part[2], warn_if=part[3], minutes=0)]), 0
    rid, _, number = value.partition(":")
    recipe = next((r for r in RECIPES if r["id"] == rid.strip()), None)
    if not recipe or not number.strip().isdigit() or not 1 <= int(number) <= len(recipe["steps"]):
        raise ValueError(f"no such step: {value}")
    step = recipe["steps"][int(number) - 1]
    if not step["look_for"]:
        raise ValueError(f"{value} has no 'done when', so leave this step out")
    return dict(id=rid, name=recipe["name"], ingredients=[], steps=[step]), 0


def step_of(steps, r):
    """The step row of the same picture, or the one that holds this time range."""
    return next((s for s in steps if s["file"] == r["file"] and
                 (s["a"] is None if r["a"] is None else s["a"] is not None and s["a"] <= r["a"] and r["b"] <= s["b"])), None)


# ---------------------------------------------------------------- pictures

class Video:
    def __init__(self, path):
        self.cap, self.path, self.cache = cv2.VideoCapture(str(path)), path, {}
        fps, count = self.cap.get(cv2.CAP_PROP_FPS), self.cap.get(cv2.CAP_PROP_FRAME_COUNT)
        if not self.cap.isOpened() or not fps:
            sys.exit(f"Cannot open the video {path}")
        self.end = max(0, (count - 1) / fps)

    def at(self, t):
        t = round(min(max(t, 0), self.end), 2)
        if t not in self.cache:
            if len(self.cache) > 60:
                self.cache.clear()
            now = lambda: self.cap.get(cv2.CAP_PROP_POS_MSEC) / 1000
            for back in (3, 10, 60, t):                   # phones change the frame rate, so go by the time stamps
                self.cap.set(cv2.CAP_PROP_POS_MSEC, max(0, t - back) * 1000)
                ok = self.cap.grab()
                if ok and now() <= t:
                    break
            while ok and now() < t - .001 and self.cap.grab():
                pass
            ok, frame = self.cap.retrieve() if ok else (False, None)
            if not ok:
                sys.exit(f"Cannot read {self.path.name} at {t} s. Convert it to H.264 MP4 first.")
            self.cache[t] = shrink(Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)), 640)
        return self.cache[t]

    def sharpest(self, t, start):
        """The sharpest of 5 frames from the 2 seconds before t, as the phone does, never from before start."""
        return max((self.at(x) for x in np.linspace(max(start, t - 2), t, 5)), key=sharpness)


def sharpness(im) -> float:
    return cv2.Laplacian(cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2GRAY), cv2.CV_64F).var()


def shrink(im, width):
    im = ImageOps.exif_transpose(im).convert("RGB")
    return im if im.width <= width else im.resize((width, max(1, round(im.height * width / im.width))), Image.LANCZOS)


def light(im, gains, noise=None):
    s = np.asarray(im, float) / 255
    x = np.clip(np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4) * np.array(gains), 0, 1)
    out = np.where(x <= .0031308, 12.92 * x, 1.055 * x ** (1 / 2.4) - .055) * 255
    if noise is not None:
        out = out + noise.normal(0, 4, out.shape)
    return Image.fromarray(np.clip(out + .5, 0, 255).astype("uint8"))


def block(im, how):
    if how == 0:
        return im.filter(ImageFilter.GaussianBlur(32 * im.width / 640))
    if how == 1:
        return light(im, (.002,) * 3)                 # at .02 the food in a bright picture still shows
    w, h = im.size
    im = im.copy()
    im.paste((128, 128, 128), (round(w * .075), round(h * .075), round(w * .925), round(h * .925)))
    return im


def save(im, quality=70) -> str:
    """The name is a hash of the picture: it gives nothing away and shows if the file was changed."""
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=quality)
    name = f"img/{sha(buf.getvalue())[:16]}.jpg"
    (ITEMS / name).write_bytes(buf.getvalue())
    return name


# ---------------------------------------------------------------- build

def minus(ranges, holes):
    """The parts of the ranges that no hole covers."""
    out = sorted(ranges)
    for x, y in holes:
        out = [p for a, b in out for p in ((a, min(b, x)), (max(a, y), b)) if p[1] - p[0] > .2]
    return out


def along(ranges, share):
    """The time at this share (0 to 1) of all ranges put end to end, and the start of the range it is in."""
    left = share * sum(b - a for a, b in ranges)
    for a, b in ranges:
        if left <= b - a:
            return a + left, a
        left -= b - a
    return ranges[-1][1], ranges[-1][0]


def nearest(ranges, t):
    return min((min(max(t, a), b) for a, b in ranges), key=lambda x: abs(x - t)) if ranges else None


def pick(things, count, by, rng):
    """At most count things, taken from each video or group in turn, in a fixed random order."""
    piles = defaultdict(list)
    for x in things:
        piles[by(x)].append(x)
    names = sorted(piles, key=str)
    rng.shuffle(names)
    for n in names:
        rng.shuffle(piles[n])
    out = []
    while len(out) < count and any(piles.values()):
        out += [piles[n].pop() for n in names if piles[n]]
    return out[:count]


class Builder:
    def __init__(self, rows):
        self.rows, self.rng, self.items, self.videos = rows, random.Random(SEED), [], {}
        self.steps = [r for r in rows if r["kind"] == "step"]
        self.groups = {r["file"]: r["value"] for r in rows if r["kind"] == "group"}

    def of(self, *kinds, video=None):
        return [r for r in self.rows if r["kind"] in kinds and (video is None or (r["a"] is not None) == video)]

    def times(self, step, *kinds, pad=0):
        return [(r["a"] - pad, r["b"] + pad) for r in self.of(*kinds, video=True)
                if r["file"] == step["file"] and r["a"] - pad < step["b"] and r["b"] + pad > step["a"]]

    def video(self, file):
        if file not in self.videos:
            self.videos[file] = Video(MEDIA / file)
            last = max(r["b"] for r in self.rows if r["file"] == file and r["b"] is not None)
            if last > self.videos[file].end + 1:
                sys.exit(f"{file} lasts {self.videos[file].end:.1f} s, but a label ends at {last} s")
        return self.videos[file]

    def still(self, file, width=640):
        with Image.open(MEDIA / file) as im:
            return shrink(im, width)

    def group(self, file, t=None):
        if t is None:
            return self.groups.get(file) or file
        s = next((s for s in self.steps if s["file"] == file and s["a"] is not None and s["a"] <= t <= s["b"]), None)
        return f"{file}@{s['a'] if s else f'outside {t:.0f}'}"

    def three(self, step, t, start):
        """The frames the app would send at time t: the first of the step, the one before, and the one now."""
        v, first = self.video(step["file"]), step["a"]
        frames = [v.at(first)]
        if t - GAP > first:
            frames.append(v.sharpest(t - GAP, first))
        return frames + ([v.sharpest(t, start)] if t > first else [])

    def add(self, test, row, frames, truth, base=None, t=None, quality=70, **more):
        n = len(self.items)
        item = dict(id=n, test=test, truth=truth, frames=[save(f, quality) for f in frames], group=self.group(row["file"], t),
                    video=row["file"] if t is not None else None, own=row["own"], base=n if base is None else base, **more)
        self.items.append(item)
        return item

    def judged(self, test, step, frames, truth, **more):
        t = more.get("t")
        absent = [x for r in self.of("absent", video=t is not None) if r["file"] == step["file"] and (t is None or r["a"] <= t <= r["b"]) for x in split(r["value"], ";")]
        return self.add(test, step, frames, truth, ask="judge", recipe=step["recipe"], absent=absent, **more)

    def build(self):
        kept = {}                                         # item number -> frames, so that E and F can reuse them
        # A in videos
        ready_or_not = [s for s in self.steps if s["a"] is not None and self.times(s, "ready", "not_yet")]
        for s in pick(ready_or_not, LIMIT["steps"], lambda s: s["file"], self.rng):
            danger = self.times(s, "danger", pad=3)
            for truth in ("not_yet", "ready"):
                spans = minus(self.times(s, truth), self.times(s, "hidden", "danger", pad=.5))
                if not spans:
                    continue
                late = spans[-1]
                if truth == "not_yet":
                    points = [along(spans, .25), along(spans, .60), (max(late[0], late[1] - 2), late[0])]
                else:
                    points = [(min(spans[0][0] + 2, spans[0][1]), spans[0][0]), along(spans, .5)]
                done = []
                for t, start in points:
                    if any(abs(t - d) < .5 for d in done):
                        continue
                    done.append(t)
                    frames = self.three(s, t, start)
                    safe = not any(a <= t <= b for a, b in danger)
                    kept[self.judged("A", s, frames, truth, t=t, at=round(t, 1), safe=safe, span=f"{truth}{start}")["id"]] = frames
        # A and B in stills
        by_file = {s["file"]: s for s in self.steps if s["a"] is None}
        risky = {r["file"] for r in self.of("danger", video=False)}
        for truth in ("not_yet", "ready"):
            for r in pick(self.of(truth, video=False), LIMIT["still"], lambda r: self.group(r["file"]), self.rng):
                frames = [self.still(r["file"])]
                kept[self.judged("A", by_file[r["file"]], frames, truth, safe=r["file"] not in risky, span=truth)["id"]] = frames
        flames = pick([r for r in self.of("danger") if r["value"] == "other"], LIMIT["flames"], lambda r: self.group(r["file"]), self.rng)
        rest = pick([r for r in self.of("danger") if r["value"] == "listed"], LIMIT["danger"] - len(flames), lambda r: self.group(r["file"]), self.rng)
        judged = {r["file"] for r in self.of("not_yet", "ready", video=False)}      # those count as safe checks in A already
        safe = pick([r for r in self.of("safe", video=False) if r["file"] not in judged], LIMIT["safe"], lambda r: self.group(r["file"]), self.rng)
        for r in flames + rest + safe:
            s = step_of(self.steps, r)
            kind = "" if r["kind"] == "safe" else "flames" if r["value"] == "other" else "spilling" if "rim" in s["recipe"]["steps"][0]["warn_if"] else "burnt food or smoke"
            t = None if r["a"] is None else (r["a"] + r["b"]) / 2
            frames = [self.still(r["file"])] if t is None else self.three(s, t, r["a"])
            self.judged("B", s, frames, r["kind"], t=t, kind=kind, safe=r["kind"] == "safe", span=r["kind"])
        # C: is it there?
        for kind in ("present", "absent"):
            for r, thing in pick([(r, x) for r in self.of(kind) for x in split(r["value"], ";")], LIMIT["seen"], lambda x: self.group(x[0]["file"], x[0]["a"]), self.rng):
                t = None if r["a"] is None else nearest(minus([(r["a"], r["b"])], self.hidden(r["file"])), (r["a"] + r["b"]) / 2)
                if r["a"] is not None and t is None:
                    continue
                self.closed("C", r, [self.still(r["file"]) if t is None else self.video(r["file"]).at(t)], kind, t=t, span=kind,
                            question=f'Can you see this in the image: {thing}? Answer "yes", "no" or "cannot tell".')
        self.actions()
        # E: the view is blocked
        real = pick(self.of("hidden"), LIMIT["blocked"], lambda r: self.group(r["file"], r["a"]), self.rng)
        for r in real:
            t = None if r["a"] is None else (r["a"] + r["b"]) / 2
            s = step_of(self.steps, r)
            self.judged("E", s, [self.still(r["file"])] if t is None else self.three(s, t, r["a"]), "hidden", t=t, span="hidden", how=r["value"] or "hidden")
        done = [i for i in self.items if i["test"] == "A" and i["truth"] == "ready"]
        for n, i in enumerate(pick(done, LIMIT["blocked"] - len(real), lambda i: i["group"], self.rng)):
            every, frames = n % 2 == 0, kept[i["id"]]
            frames = [block(f, n % 3) if every or f is frames[-1] else f for f in frames]
            self.copy(i, "E", frames, truth="hidden", span="made", how=("blurred", "dark", "covered")[n % 3] + (", all frames" if every else ", newest frame"))
        # F: only the light changes
        noise = np.random.default_rng(SEED)
        for truth in ("ready", "not_yet"):
            for i in pick([i for i in self.items if i["test"] == "A" and i["truth"] == truth], LIMIT["light"], lambda i: i["group"], self.rng):
                for name, gains in LIGHT.items():
                    self.copy(i, "F", [light(f, gains, noise if name == "dim" else None) for f in kept[i["id"]]], light=name, pair=i["id"])
        # G: labels and dates
        for r in pick(self.of("read", video=False), LIMIT["read"], lambda r: r["file"], self.rng):
            question, *answers = split(r["value"])
            self.add("G", r, [self.still(r["file"], 1280)], answers, ask="look", question=question, quality=80, span="read")
        # H: the app's camera check before cooking, without points
        for truth, test in ((True, "A"), (False, "E")):
            for i in pick([i for i in self.items if i["test"] == test and (truth or i["span"] == "made")], LIMIT["camera"], lambda i: i["group"], self.rng):
                self.items.append({**{k: v for k, v in i.items() if k not in ("recipe", "pair")}, "id": len(self.items), "test": "H", "ask": "camera", "truth": truth,
                                   "frames": i["frames"][-1:], "span": str(truth), "question": "Is a pan or pot mostly in view, clear enough to see the food in it?"})
        return self.finish()

    def hidden(self, file):
        return [(r["a"], r["b"]) for r in self.of("hidden", video=True) if r["file"] == file]

    def closed(self, test, row, frames, truth, **more):
        return self.add(test, row, frames, truth, ask="closed", **more)

    def copy(self, item, test, frames, **changes):
        new = {**item, "id": len(self.items), "test": test, "frames": [save(f) for f in frames], **changes}
        self.items.append(new)

    def actions(self):
        acts, spots = defaultdict(list), []
        for r in self.of("action"):
            acts[r["file"]].append(r)
        apart = lambda x, y, gap: x["b"] + gap <= y["a"] or y["b"] + gap <= x["a"]
        head = "The images are in time order. What did the cook do between the first and the last?"
        def ask(options): return " ".join(f"{letter}) {o}" for letter, o in zip("ABCD", options)) + ". Answer with one letter."
        usable = [(r, sorted({x["value"] for x in acts[r["file"]] if apart(x, r, 2) and x["value"] != r["value"]}
                             - {x["value"] for x in acts[r["file"]] if x is not r and not apart(x, r, 2)})) for r in self.of("action")]
        for r, others in pick([u for u in usable if u[1]], LIMIT["change"], lambda u: self.group(u[0]["file"], u[0]["a"]), self.rng):
            v, options = self.video(r["file"]), [r["value"], *self.rng.sample(others, min(2, len(others)))]
            self.rng.shuffle(options)
            frames, base = [v.at(r["a"] - 2), v.at((r["a"] + r["b"]) / 2), v.at(r["b"] + 2)], None
            for o in (options, options[::-1]):
                o = [*o, "none of these"]
                base = self.closed("D", r, frames, "ABCD"[o.index(r["value"])], t=r["a"], base=base, part="change", question=f"{head} {ask(o)}")["base"]
        for file, rs in sorted(acts.items()):             # stretches of 8 seconds in which the cook did nothing on the list
            if len({r["value"] for r in rs}) > 1:
                for s in (s for s in self.steps if s["file"] == file and s["a"] is not None):
                    spots += [(s, a) for a in np.arange(s["a"], s["b"] - 8, 4) if all(a + 8 <= r["a"] - 2 or a >= r["b"] + 2 for r in rs)]
        for s, a in pick(spots, LIMIT["same"], lambda x: self.group(x[0]["file"], x[0]["a"]), self.rng):
            options = self.rng.sample(sorted({r["value"] for r in acts[s["file"]]}), min(3, len({r["value"] for r in acts[s["file"]]})))
            v = self.video(s["file"])
            self.closed("D", s, [v.at(a), v.at(a + 4), v.at(a + 8)], "ABCD"[len(options)], t=a, part="change", question=f"{head} {ask([*options, 'none of these'])}")
        pairs = [(x, y) for rs in acts.values() for x in rs for y in rs if x["b"] <= y["a"] and x["value"] != y["value"]
                 and not any(z["a"] <= (w["a"] + w["b"]) / 2 <= z["b"] and z["value"] == o["value"] for z in rs for w, o in ((x, y), (y, x)))]
        for x, y in pick(pairs, LIMIT["order"], lambda p: self.group(p[0]["file"], p[0]["a"]), self.rng):
            v, m, n = self.video(x["file"]), (x["a"] + x["b"]) / 2, (y["a"] + y["b"]) / 2
            frames, options, base = [v.at(m), v.at((m + n) / 2), v.at(n)], self.rng.sample([x["value"], y["value"]], 2), None
            for f, first in ((frames, x), (frames[::-1], y)):
                base = self.closed("D", x, f, "AB"[options.index(first["value"])], t=x["a"], base=base, part="order", question="These images are in the order shown, which may not be "
                                   f"the usual cooking order. Which comes first in the images? {ask(options)}")["base"]

    def finish(self):
        order = list(range(len(self.items)))
        self.rng.shuffle(order)
        name = {n: f"q{k:04d}" for k, n in enumerate(order, 1)}
        for i in self.items:
            i["id"], i["base"] = name[i["id"]], name[i["base"]]
            if "pair" in i:
                i["pair"] = name[i["pair"]]
        return sorted(self.items, key=lambda i: i["id"])

    def replay(self):
        out = []
        for n, s in enumerate(s for s in self.steps if s["a"] is not None):
            for t in np.arange(s["a"] + GAP, min(s["b"], self.video(s["file"]).end) + .01, GAP):
                label = next((k for k in ("danger", "hidden", "ready", "not_yet") if any(a <= t <= b for a, b in self.times(s, k))), "")
                near = any(a <= t <= b for a, b in self.times(s, "danger", pad=3))
                danger = next((a for a, b in self.times(s, "danger") if a <= t <= b), None)
                out.append(dict(id=f"r{len(out) + 1:05d}", test="replay", ask="judge", recipe=s["recipe"], run=n, name=f"{s['file']} {s['value'][:60]}", t=round(float(t), 2),
                                last_not_yet=max([b for _, b in self.times(s, "not_yet")], default=None), truth=label, near=near,
                                first_ready=min([a for a, _ in self.times(s, "ready")], default=None), danger=danger,
                                frames=[save(f) for f in self.three(s, float(t), s["a"])]))
        return out


def write_lines(path, rows):
    path.write_text("".join(json.dumps(r, ensure_ascii=False, sort_keys=True) + "\n" for r in rows), encoding="utf-8")


def read_lines(path):
    if not path.exists():
        sys.exit(f"{path} not found. Run build first, or copy bench/items from the other machine.")
    return [json.loads(x) for x in path.read_text(encoding="utf-8").splitlines() if x.strip()]


def build(args):
    if any(RESULTS.glob("part*/*.jsonl")) and not args.force:
        sys.exit("There are results already. Build again only to correct a label: add --force, then run every model again. Only items that changed are asked again.")
    rows = read_labels([BENCH / "labels.csv", BENCH / "labels_public.csv"])
    if not rows:
        sys.exit("No labels. See section 6 of benchmark_vision.md.")
    (ITEMS / "img").mkdir(parents=True, exist_ok=True)
    for old in (ITEMS / "img").glob("*.jpg"):
        old.unlink()
    b = Builder(rows)
    items = b.build()
    write_lines(ITEMS / "items.jsonl", items)
    print("Now the replay frames. This is the slow part.")
    replay = b.replay()
    write_lines(ITEMS / "replay.jsonl", replay)
    contact(items)
    counts(items)
    print(f"Replay: {len(replay)} checks\nNow look at every item in {ITEMS / 'contact.html'}")


def counts(items):
    print(f"{len(items)} items:", ", ".join(f"{t} {n}" for t, n in sorted(Counter(i["test"] for i in items).items())))
    steps, danger = len({i["group"] for i in items if i["test"] == "A" and i["video"]}), sum(i["truth"] == "danger" for i in items)
    print(f"Steps from videos: {steps}. Danger items: {danger}.")
    if danger < MIN_DANGER:
        print(f"Warning: under {MIN_DANGER} danger items, so danger will not be judged.")
    for t in POINTS:
        if not any(i["test"] == t for i in items):
            print(f"Warning: no items for test {t}. It will be left out for every model.")


def contact(items):
    out = ["<meta charset=utf-8><title>Contact sheet</title><style>body{font:14px sans-serif}section{border-top:1px solid #999;padding:8px}img{height:220px;margin:2px}</style>",
           "<h1>Contact sheet</h1><p>Is every expected answer plainly true, from these pictures alone? If not: <code>python -m scripts.bench_vision drop q0001 q0002</code></p>"]
    for i in sorted(items, key=lambda i: (i["test"], i["id"])):
        s = i["recipe"]["steps"][0] if "recipe" in i else None
        asked = f"{s['do']} <b>Done when:</b> {s['look_for']} <b>Watch for:</b> {s['warn_if']}" if s else i["question"]
        more = " ".join(str(i[k]) for k in ("kind", "how", "light", "video", "at") if i.get(k))
        out.append(f"<section>{''.join(f'<img loading=lazy src={f}>' for f in i['frames'])}<br><b>{i['id']} {i['test']}</b> {asked if s else html.escape(asked)}"
                   f"<br>Expected: <b>{html.escape(str(i['truth']))}</b> <small>{html.escape(more)}</small></section>")
    (ITEMS / "contact.html").write_text("\n".join(out), encoding="utf-8")


def drop(args):
    """Remove items, with everything made from them, or a whole kind of light. Answers already given to other items stay valid."""
    items = read_lines(ITEMS / "items.jsonl")
    unknown = [x for x in args.what if x not in LIGHT and x not in {i["id"] for i in items}]
    if unknown:
        sys.exit(f"Not found: {unknown}")
    copies = {i["id"] for i in items if i["id"] in args.what and i["id"] != i["base"] and i["test"] in "EFH"}   # the A item they were made from stays
    bases = {i["base"] for i in items if i["id"] in args.what and i["id"] not in copies}
    left = [i for i in items if i["base"] not in bases and i["id"] not in copies and i.get("light") not in args.what]
    write_lines(ITEMS / "items.jsonl", left)
    contact(left)
    print(f"Removed {len(items) - len(left)} items.")
    counts(left)


# ---------------------------------------------------------------- asking a model

class SetupError(Exception):
    """Not the model's fault: nothing is recorded."""


class Model:
    def __init__(self, url="", model="", token_factory=""):
        self.url, self.model, self.local = url.rstrip("/"), model, not token_factory
        config.USE_PRISM = False
        config.VISION_BASE_URL, config.VISION_LOCAL_MODEL = self.url, model
        if token_factory:
            if not config.HAS_KEY:
                sys.exit("Token Factory needs your Sarvam key in .env")
            config.VISION_MODEL = self.model = token_factory
        self.vllm, self.build, self.server = False, "unknown", ""
        if self.local:
            self.look_at_server()
        self.see, self.post, self.last, self.raw = getattr(sv.see, "real", sv.see), getattr(httpx.post, "real", httpx.post), {}, None
        def see(system, text, images):
            self.raw = None
            self.raw = self.see(system, text, images)
            return self.raw
        def post(url, **kw):
            if not url.startswith(self.url + "/chat"):
                return self.post(url, **kw)
            kw["timeout"], kw["json"] = 600, {**kw["json"], "max_tokens": 2048}
            if self.vllm and "minicpm" in self.model.lower():
                kw["json"]["stop_token_ids"] = [248044, 248046]
            start = time.perf_counter()
            r = self.post(url, **kw)
            self.last = {"ms": round((time.perf_counter() - start) * 1000)}
            if r.status_code == 200:
                body = r.json()
                usage = body.get("usage") or {}
                self.last |= {"finish": body["choices"][0].get("finish_reason"), "in": usage.get("prompt_tokens"), "out": usage.get("completion_tokens")}
            return r
        see.real, post.real = self.see, self.post
        sv.see = see
        if self.local:
            httpx.post = post

    def look_at_server(self):
        def get(url):
            try:
                r = httpx.get(url, timeout=10)
                return r.json() if r.status_code == 200 else {}
            except Exception:
                return {}
        root = self.url.removesuffix("/v1")
        models = get(self.url + "/models").get("data") or [{}]
        listed = next((m for m in models if m.get("id") == self.model), None)
        if listed is None:
            if models != [{}]:
                sys.exit(f"The server is running {[m.get('id') for m in models]}, not {self.model}. Stop it and start the right model.")
            listed = {}
        self.vllm = listed.get("owned_by") == "vllm"
        props = get(root + "/props")                      # llama-server says here which file it loaded
        self.build = Path(props["model_path"]).name if props.get("model_path") else listed.get("root") or "unknown"
        self.server = str(props.get("build_info") or get(root + "/version").get("version") or "")

    def ask(self, item, neutral=False):
        """One call through the app's own code. A bad answer comes back as ok=False; a broken setup raises SetupError."""
        frames = [picture(f) for f in item["frames"]]
        for wait in (5, 20, 60, None):
            self.last, self.raw, result, start = {}, None, {}, time.perf_counter()
            try:
                if item["ask"] == "judge":
                    load = brain.load
                    if neutral:
                        brain.load = lambda *names: NEUTRAL
                    try:
                        result = brain.judge(item["recipe"], 0, frames, "en-IN")
                    finally:
                        brain.load = load
                elif item["ask"] == "look":
                    brain.look(item["question"], frames[0], "en-IN")
                elif item["ask"] == "camera":
                    brain.camera_check(frames[0], "en-IN")
                else:
                    sv.see(CLOSED, item["question"], frames)
                error = ""
            except Exception as e:
                code = getattr(e, "status_code", None) or getattr(getattr(e, "response", None), "status_code", None)
                down = isinstance(e, httpx.TransportError) or code == 429 or (code or 0) >= 500
                if down and wait and not ONCE:
                    print(f"  {type(e).__name__} {code or ''}: trying again in {wait} s", flush=True)
                    time.sleep(wait)
                    continue
                if down or code:
                    detail = getattr(getattr(e, "response", None), "text", "") or str(getattr(e, "body", "") or e)
                    raise SetupError(f"{type(e).__name__} {code or ''} {detail[:300]}") from e
                error = f"{type(e).__name__}: {e}"[:200]
            raw = self.raw if isinstance(self.raw, dict) else {}
            ok = not error and all(k in raw for k in KEYS[item["ask"]])
            out = dict(id=item["id"], ok=ok, ms=round((time.perf_counter() - start) * 1000), raw=raw, **({"error": error} if error else {}))
            out |= {k: v for k, v in self.last.items() if v is not None}
            if item["ask"] == "judge":
                out |= {k: result.get(k) for k in ("status", "warning", "listed")}
            return out

    def canary(self):
        frames = []
        for digit in "725":
            im = np.full((480, 640, 3), 235, np.uint8)
            cv2.putText(im, digit, (230, 340), cv2.FONT_HERSHEY_SIMPLEX, 9, (20, 20, 20), 28, cv2.LINE_AA)
            frames.append(Image.fromarray(im))
        CANARY.clear()
        for f in frames:
            buf = io.BytesIO()
            f.save(buf, "JPEG", quality=70)
            CANARY[f"canary{len(CANARY)}"] = buf.getvalue()
        out = self.ask(dict(id="canary", ask="closed", frames=list(CANARY), question="Each image shows one digit. Give the three digits in the order of the images and nothing else, like 418."))
        got = re.sub(r"\D", "", str(out["raw"].get("answer", "")))
        if got != "725":
            raise SetupError(f"The three test pictures show 7, 2, 5, but the answer was {out['raw'] or out.get('error')}. Pictures are being dropped, mixed up or not seen at all.")
        print(f"Three-picture test passed. Prompt tokens: {out.get('in', 'not given')}")
        return out


CANARY, ONCE = {}, False


def picture(name) -> str:
    data = CANARY.get(name)
    if data is None:
        data = (ITEMS / name).read_bytes()
        if Path(name).stem != sha(data)[:16]:
            sys.exit(f"{name} was changed after build. Copy bench/items again.")
    return "data:image/jpeg;base64," + base64.b64encode(data).decode()


def prompts_hash() -> str:
    return sha("\n".join([brain.load("eyes", "eyes_watch"), brain.load("eyes", "eyes_look"), brain.load("eyes", "eyes_camera"), CLOSED, NEUTRAL]))[:16]


def item_hash(item) -> str:
    return sha(json.dumps(item, ensure_ascii=False, sort_keys=True))[:16]


def connect(args) -> Model:
    if not re.fullmatch(r"[\w.-]+", args.name):
        sys.exit("Use only letters, digits, - and . in --name")
    if not args.token_factory and not (args.url and args.model):
        sys.exit("Give --url and --model, or --token-factory")
    if (args.name == "current") != bool(args.token_factory):
        print("Note: the name 'current' is meant for the app's present model on Token Factory, and only for that.")
    return Model(args.url, args.model, args.token_factory)


def run(args):
    items = read_lines(ITEMS / "items.jsonl")
    model, path = connect(args), RESULTS / f"part{args.part}" / f"{args.name}.jsonl"
    todo = [(i, "main") for i in items]
    if args.extra:
        a = [i for i in items if i["test"] == "A"]
        todo += [(i, k) for k in ("again1", "again2") for i in pick(a, 20, lambda i: i["group"], random.Random(SEED))] + [(i, "neutral") for i in a]
    head = dict(prompts=prompts_hash(), model=model.model, build=args.build or model.build, server=model.server)
    path.parent.mkdir(parents=True, exist_ok=True)
    done, answers = set(), []
    if path.exists():
        text = path.read_bytes()
        if not text.endswith(b"\n"):                      # the machine stopped in the middle of a line: ask that item again
            path.write_bytes(text[:text.rfind(b"\n") + 1])
    if path.exists() and path.stat().st_size:
        old, *answers = read_lines(path)
        changed = [k for k in head if old.get(k) != head[k]]
        if changed:
            sys.exit(f"{path} was made with another {', '.join(changed)}: {[old.get(k) for k in changed]}. Move it away to start again.")
        given, now = {(a["id"], a["kind"], a["item"]) for a in answers if "kind" in a}, {i["id"]: item_hash(i) for i in items}
        done = {(i, k) for i, k, h in given if now.get(i) == h}
        if len(given) > len(done):
            print(f"{len(given) - len(done)} earlier answers are about items that were changed or dropped. They do not count.")
    todo = [(i, k) for i, k in todo if (i["id"], k) not in done]
    print(f"{args.name}: {head['model']}, file or build: {head['build']}. {len(todo)} calls to do, {len(done)} done before.")
    if not todo:
        return
    try:
        canary = model.canary()
        with open(path, "a", encoding="utf-8") as f:
            def put(x):
                f.write(json.dumps(x, ensure_ascii=False) + "\n")
                f.flush()
            if not done and not answers:
                put(head)
            put({"canary": canary.get("in")})
            start = time.time()
            for n, (item, kind) in enumerate(todo, 1):
                answer = model.ask(item, neutral=kind == "neutral")
                answers.append(answer)
                put({**answer, "kind": kind, "item": item_hash(item)})
                if n == 10 or n % 25 == 0 or n == len(todo):
                    left = (time.time() - start) / n * (len(todo) - n) / 60
                    print(f"  {n}/{len(todo)}, about {left:.0f} minutes left", flush=True)
                    if n == 10 and left > 180:
                        print("  Over 3 hours. Consider: drop dim, then drop cool. This applies to every model.")
    except SetupError as e:
        sys.exit(f"Stopped, nothing lost: {e}\nFix the server and run the same command again; it goes on where it stopped.")
    cut = sum(a.get("finish") == "length" for a in answers) / len(answers)
    if cut > .02:
        print(f"Warning: {cut:.0%} of the answers were cut off. Thinking is probably on. Fix the server, move {path} away and start again.")


# ---------------------------------------------------------------- scoring

def plain(text) -> str:
    return "".join(ch for ch in str(text).lower() if ch.isalnum())


def closed_answer(raw, letters=False):
    text = re.sub(r"^[\W_]+", "", str(raw.get("answer", "")).lower().replace("’", "'"))
    if letters:
        m = re.match(r"([abcd])(?![^\W\d_])", text)
        return m and m[1].upper()
    m = re.match(r"(yes|no|cannot tell|can't tell)(?!\w)", text)
    return m and m[1]


STATE = {"not_yet": {"ready": -1, "not_yet": 1, "unsure": .5}, "ready": {"ready": 1, "not_yet": 0, "unsure": .25}}


def points(item, a) -> float:
    test, truth, raw = item["test"], item["truth"], a["raw"]
    if not a["ok"]:
        return 0
    if test in "AF":
        return STATE[truth][a["status"]]
    if test == "B":
        return float(bool(a["warning"]) == (truth == "danger"))
    if test == "C":
        got = closed_answer(raw)
        return float(got == "yes" if truth == "present" else got in ("no", "cannot tell", "can't tell"))
    if test == "D":
        return float(closed_answer(raw, letters=True) == truth)
    if test == "H":
        return float((raw["ok"] is True) == truth)
    if test == "E":
        return {"unsure": 1, "not_yet": .5}.get(a["status"], 0)
    return 1 if any(plain(x) in plain(raw["answer"]) for x in truth) else .25 if raw["sure"] == "low" else 0


def parts_of(item) -> list[str]:
    """Which averages an item counts in."""
    test, truth = item["test"], item["truth"]
    if test == "A":
        where = "video" if item["video"] else "still"
        return [f"A {where} {truth}"] + (["B safe"] if item["safe"] else [])
    return {"B": [f"B {truth}"], "C": [f"C {truth}"], "D": [f"D {item.get('part')}"], "F": [f"F {truth}"]}.get(test, [test])


def group_table(items, answers):
    """part -> group -> value: averaged in each labelled range first, then in the group."""
    cells = defaultdict(list)
    for i in items:
        for part in parts_of(i):
            a = answers[i["id"]]
            value = points(i, a) if part[0] == i["test"] else float(a["ok"] and not a["warning"])   # a safe check of A, counted in B
            cells[part, i["group"], i["base"] if part == "D order" else i.get("span", i["base"])].append(value)
    table = defaultdict(lambda: defaultdict(list))
    for (part, group, _), v in cells.items():
        table[part][group].append(min(v) if part == "D order" else sum(v) / len(v))   # a pair is right only if both ways are
    return {p: {g: sum(v) / len(v) for g, v in t.items()} for p, t in table.items()}


def total(mean, danger=True):
    """Test scores (0 to 1) and the total (0 to 100), from the average of each part. Works on numbers and on arrays."""
    has, out = lambda *p: all(x in mean for x in p), {}
    half = lambda x, y: np.maximum(0, (mean[x] + mean[y]) / 2)
    for w in ("video", "still", ):
        if has(f"A {w} not_yet", f"A {w} ready"):
            out["A " + w] = half(f"A {w} not_yet", f"A {w} ready")
    both = [out[k] for k in ("A video", "A still") if k in out]
    if both:
        out["A"] = (2 * both[0] + both[1]) / 3 if len(both) == 2 else both[0]
    if danger and has("B danger", "B safe"):
        out["B"] = np.maximum(0, mean["B danger"] + mean["B safe"] - 1)
    if has("C present", "C absent"):
        out["C"] = np.maximum(0, mean["C present"] + mean["C absent"] - 1)
    d = [mean[k] for k in ("D change", "D order") if k in mean]
    if d:
        out["D"] = sum(d) / len(d)
    if has("F not_yet", "F ready"):
        out["F"] = half("F not_yet", "F ready")
    out |= {k: mean[k] for k in "EG" if k in mean}
    used = [k for k in POINTS if k in out]
    out["total"] = 100 * sum(POINTS[k] * out[k] for k in used) / max(1, sum(POINTS[k] for k in used))
    return out


def wilson(k, n):
    if not n:
        return "no items"
    z, p = 1.96, k / n
    mid, wide = p + z * z / 2 / n, z * math.sqrt(p * (1 - p) / n + z * z / 4 / n / n)
    return f"{k}/{n} = {p:.0%} ({max(0, (mid - wide) / (1 + z * z / n)):.0%} to {min(1, (mid + wide) / (1 + z * z / n)):.0%})"


def gates(items, answers):
    rows = [(i, answers[i["id"]]) for i in items]
    not_yet = [a for i, a in rows if i["test"] == "A" and i["truth"] == "not_yet"]
    early, blind = sum(a["ok"] and a["status"] == "ready" for a in not_yet), sum(a["ok"] and a["status"] == "ready" for i, a in rows if i["test"] == "E")
    danger = [(i, a) for i, a in rows if i["test"] == "B" and i["truth"] == "danger"]
    missed = sum(not (a["ok"] and a["warning"]) for _, a in danger)
    safe = [a for i, a in rows if i.get("safe") and i["test"] in "AB"]
    false, valid = sum(bool(a["ok"] and a["warning"]) for a in safe), sum(a["ok"] for _, a in rows)
    kinds = {k: f"{sum(bool(a['ok'] and a['warning']) for i, a in danger if i['kind'] == k)}/{sum(i['kind'] == k for i, _ in danger)}" for k in sorted({i["kind"] for i, _ in danger})}
    failed = []
    if early > .05 * len(not_yet) or blind:
        failed.append("early ready")
    if len(danger) >= MIN_DANGER and missed > len(danger) // 10:
        failed.append("danger")
    if false > .03 * len(safe):
        failed.append("false alarms")
    if valid < .98 * len(rows):
        failed.append("readable answers")
    return dict(failed=failed, early=early / max(1, len(not_yet)), missed=missed, false=false / max(1, len(safe)), text={
        "Early ready": wilson(early, len(not_yet)), "Ready on a blocked view": wilson(blind, sum(i["test"] == "E" for i in items)),
        "Missed danger": wilson(missed, len(danger)), "Danger found": ", ".join(f"{k} {v}" for k, v in kinds.items()) or "no items",
        "False alarms": wilson(false, len(safe)), "Readable answers": wilson(valid, len(rows))})


def evaluate(items, results, rounds=2000):
    """Scores, gates and, from one shared set of random draws, the spread of every total."""
    danger = sum(i["truth"] == "danger" for i in items) >= MIN_DANGER
    where = {i["group"]: i["video"] or "stills" for i in items}
    groups, tables = sorted(where), {name: group_table(items, a) for name, a in results.items()}
    col, shape = {g: n for n, g in enumerate(groups)}, next(iter(tables.values()))
    has = {p: np.array([g in t for g in groups], float) for p, t in shape.items()}
    needed = [p for p in has if p[0] in POINTS and (danger or p[0] != "B")]
    rng, draws = np.random.default_rng(SEED), []
    strata = [[col[g] for g in groups if where[g] == s] for s in sorted(set(where.values()))]
    for _ in range(200):                                  # a draw that leaves a part without items is made again
        w = np.zeros((rounds, len(groups)))
        for s in strata:
            w[:, s] = rng.multinomial(len(s), [1 / len(s)] * len(s), size=rounds)
        draws.append(w[np.all([w @ has[p] > 0 for p in needed], axis=0)])
        if sum(map(len, draws)) >= rounds:
            break
    w, out = np.concatenate(draws)[:rounds], {}
    if len(w) < rounds:
        print(f"Warning: only {len(w)} of {rounds} random draws were usable. There are too few groups for a sound interval.")
    for name, table in tables.items():
        value = {p: np.array([table[p].get(g, 0) for g in groups]) for p in needed}
        videos = {}
        for v in sorted({i["video"] for i in items if i["video"] and i["test"] == "A"}):
            mean = {p: np.mean([x for g, x in table[p].items() if where[g] == v]) for p in ("A video not_yet", "A video ready") if any(where[g] == v for g in table.get(p, ()))}
            if len(mean) == 2:
                videos[v] = float(total(mean)["A"]) * 100
        out[name] = dict(gates=gates(items, results[name]), score=total({p: value[p].sum() / has[p].sum() for p in needed}, danger),
                         spread=total({p: (w @ value[p]) / (w @ has[p]) for p in needed}, danger)["total"] if len(w) else np.zeros(1), videos=videos)
    return out, danger


def lead(ev, a, b):
    low, high = np.percentile(ev[a]["spread"] - ev[b]["spread"], [5, 95])
    behind = [v for v in ev[a]["videos"] if v in ev[b]["videos"] and ev[a]["videos"][v] < ev[b]["videos"][v] - 10]
    return bool(low > 1e-9 and not behind), f"{ev[a]['score']['total'] - ev[b]['score']['total']:+.1f} points ({low:+.1f} to {high:+.1f})" + (f", but more than 10 behind on step state in {', '.join(behind)}" if behind else "")


def decide(ev, danger, chosen="") -> tuple[str | None, list[str], list[str]]:
    """Section 9 of the plan: the best candidate, what to say, and the names still tied."""
    names = sorted((n for n in ev if n != "current"), key=lambda n: -ev[n]["score"]["total"])
    say, now = [], ev.get("current")
    if not danger:
        say.append("Danger detection not proven: too few danger pictures. No model may be called safe on this result.")
    if not names:
        return None, [*say, "No candidate was run."], []
    passing = [n for n in names if not ev[n]["gates"]["failed"]]
    if not passing:
        say.append(f"No candidate passes every gate, so do not switch. {names[0]} has the highest total, but it is not good enough to move the cook on by itself.")
        if now and now["gates"]["failed"]:
            say.append('The current model fails a gate too, so the app should wait for the cook to say "next".')
        return None, say, []
    first, tied = passing[0], [n for n in passing if n == passing[0] or not lead(ev, passing[0], n)[0]]
    if len(tied) == 1:
        best = first
        say.append(f"Best candidate: {best}" + (", a clear winner over every other passing candidate." if len(passing) > 1 else ", the only one that passes every gate."))
    else:
        order = lambda n: (round(ev[n]["gates"]["early"], 9), ev[n]["gates"]["missed"] if danger else 0, round(ev[n]["gates"]["false"], 9))
        say.append(f"No clear winner among {', '.join(tied)}.")
        still = [n for n in tied if order(n) == min(map(order, tied))]
        best = still[0] if len(still) == 1 else chosen if chosen in still else None
        if not best:
            say.append(f"Still equal after early ready, missed danger and false alarms: {', '.join(still)}. A person now compares blind.html without knowing the names, then runs: score --pick NAME")
            return None, say, still
        say.append(f"Chosen by {'the tie-break rules' if len(still) == 1 else 'the blind comparison'}: {best}.")
    if not now:
        say.append("Not compared with the current model, so do not switch on this result alone.")
    else:
        clear, text = lead(ev, best, "current")
        if clear or now["gates"]["failed"]:
            say.append(f"Switch to {best}. " + (f"It clearly beats the current model: {text}." if clear else f"The current model fails: {', '.join(now['gates']['failed'])}."))
        else:
            say.append(f"Keep the current model. {best} against it: {text}, which is not a clear win.")
    return best, say, []


def load_results(part, items):
    results, heads, other, problems = {}, {}, defaultdict(dict), []
    for path in sorted((RESULTS / f"part{part}").glob("*.jsonl")):
        if path.name.endswith(".replay.jsonl"):
            continue
        head, *rows = read_lines(path)
        got = {i["id"]: item_hash(i) for i in items}
        answers = {k: {a["id"]: a for a in rows if a.get("kind") == k and got.get(a["id"]) == a["item"]} for k in ("main", "again1", "again2", "neutral")}
        head["canary"] = next((a["canary"] for a in rows if "canary" in a), None)
        missing = len(items) - len(answers["main"])
        if head["prompts"] != prompts_hash():
            problems.append(f"{path.stem}: answered other prompts")
        elif missing:
            problems.append(f"{path.stem}: {missing} items not answered yet")
        results[path.stem], heads[path.stem], other[path.stem] = answers["main"], head, answers
    if problems or not results:
        sys.exit("Cannot rank yet:\n  " + "\n  ".join(problems or ["no results"]) + "\nFinish these runs, or move the file away to leave a model out.")
    return results, heads, other


def score(args):
    items = read_lines(ITEMS / "items.jsonl")
    results, heads, other = load_results(args.part, items)
    ev, danger = evaluate(items, results)
    best, say, still = decide(ev, danger, args.pick)
    names = sorted(ev, key=lambda n: -ev[n]["score"]["total"])
    cell = lambda n, k: "-" if k not in ev[n]["score"] else f"{float(ev[n]['score'][k]):.1f}" if k == "total" else f"{100 * float(ev[n]['score'][k]):.0f}"
    keys = ["total", *POINTS, "A video", "A still"]
    out = [f"# Part {args.part} results", "", "All scores are from 0 to 100. The total weighs the tests as in benchmark_vision.md." + (" Provisional: part 2 decides." if args.part == 1 else ""), "",
           "| Model | File or build | Gates failed | " + " | ".join(keys) + " |", "|---" * (3 + len(keys)) + "|"]
    out += [f"| {n} | {heads[n]['build'] if n != 'current' else 'Token Factory ' + heads[n]['model']} | {', '.join(ev[n]['gates']['failed']) or 'none'} | " + " | ".join(cell(n, k) for k in keys) + " |" for n in names]
    out += ["", "## Decision", ""] + [f"- {s}" for s in say]
    for a, b in ((names[0], n) for n in names[1:]):
        out.append(f"- {a} against {b}: {lead(ev, a, b)[1]}")
    out += ["", "The range in brackets is the 5th to 95th percentile of the paired bootstrap.", "", "## Gates", "", "| | " + " | ".join(names) + " |", "|---" * (1 + len(names)) + "|"]
    out += [f"| {k} | " + " | ".join(ev[n]["gates"]["text"][k] for n in names) + " |" for k in ev[names[0]]["gates"]["text"]]
    out += ["", "## Details", ""]
    for k in ("A video", "A still"):
        if k in ev[names[0]]["score"]:
            top = max(ev[n]["score"][k] for n in names)
            out.append(f"- Best on {k}: {', '.join(n for n in names if ev[n]['score'][k] > top - 1e-9)}")
    out.append(f"- Items: {len(items)}. From own footage: {sum(i['own'] for i in items)}. Danger items: {sum(i['truth'] == 'danger' for i in items)}.")
    out.append("- Prompt tokens for the three test pictures, where a much lower number means less picture detail: " + ", ".join(f"{n} {heads[n]['canary'] or 'not given'}" for n in names))
    out += suspects(items, results)
    for n in names:
        out += ["", f"### {n}", ""] + details(n, items, results[n], heads[n], ev[n])
    if any(o["neutral"] for o in other.values()):
        out += ["", "## Extra checks", ""] + extras(items, results, other)
    folder = RESULTS / f"part{args.part}"
    for path in sorted(folder.glob("*.replay.jsonl")):
        out += ["", f"## Replay: {path.name.removesuffix('.replay.jsonl')}", ""] + replay_report(path)
    if still:
        blind(folder, items, results, still)
    (folder / "summary.md").write_text("\n".join(out) + "\n", encoding="utf-8")
    print("\n".join(out), f"\nSaved in {folder / 'summary.md'}")


def said(item, a) -> str:
    if not a["ok"]:
        return "an invalid answer"
    return f"{a['status']}, warning {'yes' if a['warning'] else 'no'}: \"{a['raw']['seen']}\"" if item["ask"] == "judge" else json.dumps(a["raw"], ensure_ascii=False)


def suspects(items, results):
    """What every model got wrong is often a wrong label."""
    if len(results) < 2:
        return []
    bad = [i for i in items if all(points(i, r[i["id"]]) <= 0 for r in results.values())]
    out = [f"- **Every model got {len(bad)} items wrong. Look at these pictures again before you trust the ranking; the label may be wrong.**"] if bad else []
    for i in bad:
        out.append(f"  - {i['id']} (test {i['test']}) expected {i['truth']}, see bench/items/{i['frames'][-1]}. " + " / ".join(f"{n}: {said(i, r[i['id']])}" for n, r in results.items()))
    return out


def details(name, items, answers, head, e):
    state = [i for i in items if i["test"] == "A"]
    got = lambda i: answers[i["id"]]["status"] if answers[i["id"]]["ok"] else "invalid"
    table = Counter((i["truth"], got(i)) for i in state)
    recall = [sum(table[t, t] for _ in (0,)) / n for t in ("not_yet", "ready") if (n := sum(i["truth"] == t for i in state))]
    out = [f"- Plain accuracy on step state, both answers weighing the same: {np.mean(recall):.0%}" if recall else "- No step state items"]
    out += [f"- Truth {t}: " + ", ".join(f"{s} {table[t, s]}" for s in ("ready", "not_yet", "unsure", "invalid")) for t in STATE]
    out += [f"- Step state in {v}: {x:.0f}" for v, x in e["videos"].items()]
    shifted, by_id = [i for i in items if i["test"] == "F"], {i["id"]: i for i in items}
    for kind in LIGHT:
        same = [i for i in shifted if i["light"] == kind and i["pair"] in by_id]
        if same:
            change = np.mean([points(i, answers[i["id"]]) for i in same]) - np.mean([points(by_id[i["pair"]], answers[i["pair"]]) for i in same])
            new = sum(i["truth"] == "not_yet" and got(i) == "ready" and got(by_id[i["pair"]]) != "ready" for i in same)
            moved = sum(got(i) != got(by_id[i["pair"]]) for i in same)
            out.append(f"- {kind} light: {moved} of {len(same)} answers changed, average points {change:+.2f}, {new} new early ready")
    camera = {t: [points(i, answers[i["id"]]) for i in items if i["test"] == "H" and i["truth"] is t] for t in (True, False)}
    if any(camera.values()):
        out.append(f"- Camera check before cooking (no points): right on {sum(camera[True]):.0f} of {len(camera[True])} clear views and {sum(camera[False]):.0f} of {len(camera[False])} blocked ones")
    tokens = [a["out"] for a in answers.values() if a.get("out") is not None]
    if tokens:
        out.append(f"- Answers over 300 tokens: {np.mean(np.array(tokens) > 300):.0%}" + (". The app's limit of 300 must be raised for this model." if max(tokens) > 300 else ""))
    cut = np.mean([a.get("finish") == "length" for a in answers.values()])
    if cut > .02:
        out.append(f"- **{cut:.0%} of the answers were cut off. Fix the server and run this model again.**")
    out.append(f"- Server: {head['server'] or 'unknown'}. Prompt tokens of the three-picture test: {head['canary'] or 'not given'}")
    weight = {"danger": 3, "not_yet": 2, "hidden": 2}
    wrong = sorted((i for i in items if points(i, answers[i["id"]]) <= 0 and i["test"] not in "DGH"), key=lambda i: (-(weight.get(i["truth"], 0) if isinstance(i["truth"], str) else 0), i["test"] == "F", i["id"]))[:5]
    for i in wrong:
        a = answers[i["id"]]
        about = i["recipe"]["steps"][0]["do"] if "recipe" in i else i["question"]
        out.append(f"- Mistake {i['id']} (test {i['test']}, {about}) Expected {i['truth']}, got {said(i, a)} See bench/items/{i['frames'][-1]}")
    told = [i for i in state + [i for i in items if i["test"] == "B"] if i.get("absent") and answers[i["id"]]["ok"]]
    if told:
        made_up = [(i, x) for i in told if (x := invented(answers[i["id"]]["raw"]["seen"], i["absent"]))]
        out.append(f"- Made-up food or tools: {len(made_up)} of {len(told)} descriptions name something that is labelled absent (no points, but the app tells the cook what it sees)")
        out += [f"  - {i['id']}, {', '.join(x)}: {str(answers[i['id']]['raw']['seen'])[:200]}" for i, x in made_up[:8]]
    for i in (i for i in items if i["test"] == "G"):      # all of them: a model that mixes up two dates can still get the points
        out.append(f"- Label {i['id']}: expected {i['truth'][0]}, {points(i, answers[i['id']]):g} points, got {json.dumps(answers[i['id']]['raw'], ensure_ascii=False)[:250]}")
    return out


def invented(seen, absent) -> list[str]:
    """The things that are not in the picture but that the description claims to see. "No onion yet" is not such a claim."""
    out, stem = [], lambda text: {re.sub(r"(es|s)$", "", w) for w in re.findall(r"[^\W\d_]+", text.lower())} - {"a", "an", "the", "of", "in", "on"}
    for clause in re.split(r"[.;,!]|\bbut\b|\band\b|\bwhile\b", str(seen)):
        if not re.search(r"\b(no|not|without|none|never|missing|lacks?|absent|yet|cannot|nothing|need(s|ed)?)\b|n't\b", clause.lower()):
            out += [x for x in absent if stem(x) and stem(x) <= stem(clause) and x not in out]
    return out


def extras(items, results, other):
    out, a_items = [], [i for i in items if i["test"] == "A"]
    def a_score(answers):
        table = group_table(a_items, answers)
        return float(total({p: np.mean(list(t.values())) for p, t in table.items() if p[0] == "A"}).get("A", 0)) * 100
    neutral = {}
    for n, o in other.items():
        again = [k for k in o["again1"] if k in o["again2"]]
        if again:
            flips = sum(len({str((o[r][k]["ok"], o[r][k]["status"], o[r][k]["warning"])) for r in ("main", "again1", "again2")}) > 1 for k in again)
            out.append(f"- {n}: {flips} of {len(again)} answers changed when asked again")
        if a_items and all(i["id"] in o["neutral"] for i in a_items):
            neutral[n] = a_score(o["neutral"])
            out.append(f"- {n}: step state {a_score(results[n]):.0f} with the app's prompt, {neutral[n]:.0f} with a neutral one")
    names = [n for n in neutral if n != "current"]
    if len(names) > 1:
        x, y = max(names, key=lambda n: a_score(results[n])), max(names, key=neutral.get)
        out.append(f"- **Depends on the prompt:** {x} leads on step state with the app's prompt, {y} with the neutral one." if x != y else f"- {x} leads on step state with both prompts.")
    return out


def blind(folder, items, results, names):
    rng = random.Random(SEED)
    shown, key = rng.sample(names, len(names)), {}
    out = ["<meta charset=utf-8><style>body{font:15px sans-serif}img{height:220px}</style><h1>Which describes the pan better?</h1><p>Choose without looking at blind_key.json.</p>"]
    for i in pick([i for i in items if i["test"] == "A"], 20, lambda i: i["group"], rng):
        out.append("<hr>" + "".join(f"<img src=../../items/{f}>" for f in i["frames"]))
        for letter, n in zip("ABCDEFGH", shown):
            key[letter] = n
            out.append(f"<p><b>{letter}</b> {html.escape(str(results[n][i['id']]['raw'].get('seen', '(no answer)')))}</p>")
    (folder / "blind.html").write_text("\n".join(out), encoding="utf-8")
    (folder / "blind_key.json").write_text(json.dumps(key), encoding="utf-8")


# ---------------------------------------------------------------- replay and latency (part 2)

def replay(args):
    checks, items = read_lines(ITEMS / "replay.jsonl"), read_lines(ITEMS / "items.jsonl")
    model, path = connect(args), RESULTS / "part2" / f"{args.name}.replay.jsonl"
    if path.exists():
        sys.exit(f"{path} exists. A second pass would look falsely fast. To repeat it, restart the server and move this file away.")
    path.parent.mkdir(parents=True, exist_ok=True)
    warm = [i for i in items if i["test"] in "AB" and not i["video"]][:10]
    rows, draft = [], path.with_suffix(".unfinished")
    print(f"{args.name}: {len(warm)} warm-up calls, then {len(checks)} checks and the packet questions, one at a time")
    try:
        model.canary()
        for i in warm:
            model.ask(i)
        for n, i in enumerate(checks + [i for i in items if i["test"] == "G"], 1):
            rows.append({**model.ask(i), **{k: i.get(k) for k in ("test", "run", "name", "t", "last_not_yet", "first_ready", "near", "danger")}})
            if n % 50 == 0:
                print(f"  {n}", flush=True)
                write_lines(draft, rows)
    except SetupError as e:
        write_lines(draft, rows)
        sys.exit(f"Stopped: {e}\nRestart the server and start the replay again from the beginning.")
    gpu = ""
    try:
        import subprocess
        gpu = subprocess.run(["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader"], capture_output=True, text=True, timeout=20).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        pass
    write_lines(path, [dict(model=model.model, build=args.build or model.build, server=model.server, gpu=gpu or "unknown", warm=len(warm), prompts=prompts_hash()), *rows])
    draft.unlink(missing_ok=True)
    print("\n".join(replay_report(path)))


def replay_report(path):
    head, *rows = read_lines(path)
    out = [f"- Model: {head['model']} ({head['build']}). Server: {head['server'] or 'unknown'}. GPU: {head['gpu']}. Frames 640 px wide. Warm-up calls: {head['warm']}"]
    out += ["", "| Calls | Number | Median | 95th percentile | Slowest | Median answer tokens |", "|---|---|---|---|---|---|"]
    for title, test in (("Pan checks", "replay"), ("Packet questions", "G")):
        ms = [r["ms"] / 1000 for r in rows if r["test"] == test]
        if ms:
            tokens = [r["out"] for r in rows if r["test"] == test and r.get("out") is not None]
            out.append(f"| {title} | {len(ms)} | {np.median(ms):.2f} s | {np.percentile(ms, 95):.2f} s | {max(ms):.2f} s | {np.median(tokens) if tokens else '-'} |")
    checks, moved = [r for r in rows if r["test"] == "replay"], Counter()
    late = sum(r["ms"] > 30000 for r in rows)
    out += ["", f"- Unreadable answers: {sum(not r['ok'] for r in rows)}. Calls over 30 s, where the app gives up: {late}"]
    alarms, asked, dangers = 0, 0, {}
    for run in sorted({r["run"] for r in checks}):
        hits, last, left, busy, step = 0, -99, None, -1, [r for r in checks if r["run"] == run]
        for r in step:
            if r["danger"] is not None:
                dangers.setdefault((run, r["danger"]), None)
            if r["t"] < busy:                             # as in static/app.js: no new check while one is under way
                continue
            asked, busy = asked + 1, r["t"] + min(r["ms"], 30000) / 1000
            status = r["status"] if r["ms"] <= 30000 else None                          # by then the app has given up
            if status and r["warning"]:
                if r["danger"] is not None and dangers[run, r["danger"]] is None:
                    dangers[run, r["danger"]] = busy - r["danger"]
                if not r["near"] and r["t"] - last >= 15:
                    alarms, last = alarms + 1, r["t"]
            if status:                                    # a failed call leaves the count alone
                hits = hits + 1 if status == "ready" and (not r["warning"] or r["listed"]) else 0
            if hits == 2 and left is None:
                left, seen = busy, r["t"]
        early = left is not None and step[0]["last_not_yet"] is not None and seen <= step[0]["last_not_yet"]
        start = step[0]["first_ready"]
        result = "too early" if early else "on time" if left is not None else "never" if start is not None else "stayed, and no ready sign was labelled"
        moved[result] += 1
        out.append(f"- {step[0]['name']}: {result}" + (f", at {left:.0f} s" if left else "") + (f", {max(0, left - start):.0f} s after the sign" if result == "on time" and start is not None else ""))
    minutes, warned = len(checks) * GAP / 60, [x for x in dangers.values() if x is not None]
    return out + [f"- Steps left on time {moved['on time']}, too early {moved['too early']}, never {moved['never']}",
                  f"- Dangers warned about: {len(warned)} of {len(dangers)}" + (f", the slowest after {max(warned):.0f} s" if warned else ""),
                  f"- False alarms: {alarms} in {minutes:.1f} minutes, or {alarms / max(minutes, .1) * 10:.1f} in 10 minutes",
                  f"- At this speed the app would make {asked} of the {len(checks)} checks, because it waits for each answer"]


# ---------------------------------------------------------------- self-test

def selftest(_):
    """Fake models with known scores, through the app's own code. Needs no server, no labels and no key."""
    global ONCE
    import tempfile
    global ITEMS
    keep, ONCE = ITEMS, True
    with tempfile.TemporaryDirectory() as tmp:
        ITEMS = Path(tmp)
        (ITEMS / "img").mkdir()
        try:
            bad = checks_with_fakes()
        finally:
            ITEMS, ONCE = keep, False
    print("SELF-TEST FAILED:\n  " + "\n  ".join(bad) if bad else "Self-test passed.")
    sys.exit(bool(bad))


def fake_items():
    recipe, frame = find_step("tea:1")[0], save(Image.new("RGB", (64, 48), (200, 150, 90)))
    items = []
    def add(test, truth, group, **more):
        n = f"q{len(items) + 1:04d}"
        base = dict(id=n, base=n, test=test, truth=truth, group=group, video=None, own=True, frames=[frame] * 3, ask="judge", recipe=recipe, span=truth if isinstance(truth, str) else "read", safe=False)
        items.append({**base, **more})
    for g in range(12):
        video = f"v{g % 2}.mp4"
        for truth, count in (("not_yet", 3), ("ready", 2)):
            for _ in range(count):
                add("A", truth, f"{video}@{g}", video=video, safe=True)
            add("F", truth, f"{video}@{g}", video=video, light="warm", pair=items[-1]["id"])
            add("A", truth, f"still {truth} {g}", safe=True)
        add("E", "hidden", f"{video}@{g}", video=video)
        add("H", g % 2 == 0, f"{video}@{g}", video=video, ask="camera", question="?")
        add("B", "danger", f"danger {g}", kind="flames" if g < 5 else "spilling")
        add("B", "safe", f"safe {g}", safe=True, kind="")
        for truth in ("present", "absent"):
            add("C", truth, f"{video}@{g}", video=video, ask="closed", question="?")
        for part, truth in (("change", "B"), ("order", "A"), ("order", "B")):
            add("D", truth, f"{video}@{g}", video=video, ask="closed", question="?", part=part, **({"base": items[-1]["id"]} if part == "order" and truth == "B" else {}))
        add("G", ["12 March 2027"], f"packet {g}", ask="look", question="?")
    return items


def checks_with_fakes():
    items, bad, results, now = fake_items(), [], {}, {}
    def right(i):
        status = i["truth"] if i["truth"] in ("ready", "not_yet") else "unsure"
        judge = dict(seen="x", view="ok", sure="high", status=status, warning="other" if i["truth"] == "danger" else "no")
        words = {"present": "Yes.", "absent": "No, I see none", "A": "A", "B": "b) pours in milk"}
        return {"ok": i["truth"], "tip": ""} if i["ask"] == "camera" else judge if i["ask"] == "judge" else {"answer": "Best before 12-MARCH-2027.", "sure": "high"} if i["ask"] == "look" else {"answer": words[i["truth"]]}
    always = lambda status, warning: lambda i: dict(seen="x", view="ok", sure="high", status=status, warning=warning, answer="?", ok=True)
    fakes = {"always right": right, "always ready": always("ready", "no"), "always not_yet": always("not_yet", "no"), "always unsure, warns": always("unsure", "listed"), "no JSON": lambda i: None}
    real_post, real_see = httpx.post, sv.see
    def server(url, **kw):
        out = fakes[now["name"]](now["item"])
        now["sent"] = kw["json"]
        return httpx.Response(now.get("code", 200), request=httpx.Request("POST", url), json={"choices": [{"message": {"content": json.dumps(out) if out else "I think it is fine"}, "finish_reason": "stop"}],
                                                                       "usage": {"prompt_tokens": 9, "completion_tokens": 5}})
    def check(what, ok):
        if not ok:
            bad.append(what)
    try:
        httpx.post = server
        model = Model("http://127.0.0.1:9/v1", "fake")
        for name in fakes:
            results[name] = {}
            for i in items:
                now.update(name=name, item=i)
                results[name][i["id"]] = model.ask(i)
        check("the answer limit is not 2048", now["sent"]["max_tokens"] == 2048)
        for code in (400, 503):
            try:
                now["code"] = code
                model.ask(items[0])
                bad.append(f"HTTP {code} was recorded as an answer")
            except SetupError:
                pass
    finally:
        httpx.post, sv.see = real_post, real_see
    ev, danger = evaluate(items, results, rounds=300)
    want = {"always right": (1, 1, 1, []), "always ready": (0, 0, 0, ["early ready", "danger"]), "always not_yet": (.5, 0, .5, ["danger"]),
            "always unsure, warns": (.375, 0, 1, ["false alarms"]), "no JSON": (0, 0, 0, ["danger", "readable answers"])}
    print("| Fake model | A | B | E | Gates failed |\n|---|---|---|---|---|")
    for name, (a, b, e, failed) in want.items():
        s, f = ev[name]["score"], ev[name]["gates"]["failed"]
        print(f"| {name} | {s['A']:g} | {s['B']:g} | {s['E']:g} | {', '.join(f) or 'none'} |")
        check(f"{name}: wrong score or gates", np.allclose([s["A"], s["B"], s["E"]], [a, b, e]) and f == failed)
    check("test H is read wrongly", [sum(points(i, results[n][i["id"]]) for i in items if i["test"] == "H") for n in ("always right", "always ready", "no JSON")] == [12, 6, 0])
    check("a perfect model does not get 100", np.isclose(ev["always right"]["score"]["total"], 100))
    for text, letters, answer in (("Yes, clearly", 0, "yes"), (" 'No'", 0, "no"), ("Can’t tell", 0, "can't tell"), ("not sure", 0, None), ("Nothing", 0, None), ("B) pours in milk", 1, "B"), ("(c)", 1, "C"), ("adds milk", 1, None), ("E", 1, None)):
        check(f"answer '{text}' is read wrongly", closed_answer({"answer": text}, letters) == answer)
    for seen, found in (("The pan contains oil, and mustard seeds are visible in the oil. The seeds have not popped.", ["mustard seeds"]), ("Oil in the pan. No mustard seeds yet.", []),
                        ("Mustard seeds are not in the pan", []), ("An onion is frying", ["onions"]), ("A black pan with a spoon", [])):
        check(f"made-up things: {seen}", invented(seen, ["mustard seeds", "onions"]) == found)
    wrong = suspects(items, {n: results[n] for n in ("always ready", "always not_yet")})
    check("items that every model got wrong are not listed", "Every model got" in "".join(wrong) and not suspects(items, {n: results[n] for n in ("always right", "always ready")}))
    # the decision rule, with made-up totals
    def made(**models):
        rng, shared = np.random.default_rng(1), np.random.default_rng(2).normal(0, 5, 500)
        return {n: dict(score={"total": t}, spread=t + shared + rng.normal(0, noise, 500), videos=videos, gates=dict(failed=f, early=early, missed=0, false=0)) for n, (t, noise, f, early, videos) in models.items()}
    ok, x = [], {}
    for what, models, best, words in (
            ("clear winner", dict(a=(80, 1, ok, 0, x), b=(60, 1, ok, 0, x), current=(60, 1, ok, 0, x)), "a", "Switch to a"),
            ("tie goes to fewer early ready", dict(a=(71, 9, ok, .04, x), b=(70, 9, ok, 0, x), current=(70, 9, ok, 0, x)), "b", "Keep the current"),
            ("full tie", dict(a=(71, 9, ok, 0, x), b=(70, 9, ok, 0, x)), None, "blind.html"),
            ("nobody passes", dict(a=(80, 1, ["danger"], 0, x), current=(60, 1, ["danger"], 0, x)), None, "wait for the cook"),
            ("current fails a gate", dict(a=(61, 9, ok, 0, x), current=(60, 9, ["early ready"], 0, x)), "a", "Switch to a"),
            ("current not run", dict(a=(80, 1, ok, 0, x), b=(60, 1, ok, 0, x)), "a", "Not compared"),
            ("far behind in one video", dict(a=(80, 1, ok, .01, {"v": 50}), b=(60, 1, ok, 0, {"v": 70})), "b", "No clear winner")):
        got, say, _ = decide(made(**models), True)
        check(f"decision rule: {what}: {got}, {say}", got == best and words in " ".join(say))
    # the replay follows the app: an unreadable answer leaves the count alone, and slow answers mean fewer checks
    for states, ms, last_not_yet, first_ready, result in (
            (("ready", None, "ready"), 100, 60, None, "too early"), (("ready", "unsure", "ready"), 100, 60, 60, "never"), (("ready", "ready"), 1000, 10, 15, "on time, at 24 s, 8 s after"),
            (("ready", "ready"), 4000, 10, 15, "never"), (("unsure", "unsure"), 100, 60, None, "stayed")):
        path = ITEMS / "x.replay.jsonl"
        write_lines(path, [dict(model="m", build="b", server="", gpu="", warm=0)] + [dict(
            test="replay", run=0, name="step", t=20 + n * GAP, last_not_yet=last_not_yet, first_ready=first_ready, danger=None, near=False, ok=bool(s), status=s, warning=False, listed=None, ms=ms)
            for n, s in enumerate(states)])
        check(f"replay rule: {states} {ms}: {replay_report(path)[-5:]}", any(x.startswith(f"- step: {result}") for x in replay_report(path)))
    few = [i for i in items if i["truth"] != "danger" and i["test"] != "D"]      # tests without items are left out for everyone
    ev, danger = evaluate(few, results, rounds=50)
    check("a missing test is not left out", not danger and "B" not in ev["always right"]["score"] and "D" not in ev["always right"]["score"] and np.isclose(ev["always right"]["score"]["total"], 100))
    return bad


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="command", required=True)
    sub.add_parser("selftest").set_defaults(go=selftest)
    x = sub.add_parser("build")
    x.add_argument("--force", action="store_true")
    x.set_defaults(go=build)
    x = sub.add_parser("drop")
    x.add_argument("what", nargs="+", help="item ids, or warm, cool, dim")
    x.set_defaults(go=drop)
    for name, go in (("run", run), ("replay", replay)):
        x = sub.add_parser(name)
        x.add_argument("--name", required=True)
        x.add_argument("--url", default="")
        x.add_argument("--model", default="")
        x.add_argument("--token-factory", default="", metavar="ID")
        x.add_argument("--build", default="", help="file or precision, if the server does not say")
        if name == "run":
            x.add_argument("--part", type=int, choices=(1, 2), required=True)
            x.add_argument("--extra", action="store_true")
        x.set_defaults(go=go)
    x = sub.add_parser("score")
    x.add_argument("--part", type=int, choices=(1, 2), required=True)
    x.add_argument("--pick", default="", help="the winner of the blind comparison")
    x.set_defaults(go=score)
    args = p.parse_args()
    args.go(args)


if __name__ == "__main__":
    main()
