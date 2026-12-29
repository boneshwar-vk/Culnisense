"""Joins the voices of the film on the home page: scene.mp3, and scene.json with the time of every word and how loud five bands of the voice are.

    python3 scripts/landing_film.py <folder with one WAV for each line, named in the order of the lines>

The lines themselves stand in static/landing/index.html. The voices are Bulbul v4 Flash. Needs ffmpeg and numpy."""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
PAGE, TALK = ROOT / "static/landing/index.html", ROOT / "static/landing/talk"
RATE, FPS, LONG = 24000, 25, 30.0
PACE = 1.07                                                   # the answers a little quicker, so that there is time between the lines
START, END = .5, 1.3                                          # quiet before the first word, and the dish at the end
EDGES = [90, 320, 700, 1500, 3000, 6500]


def clip(file, pace=1.0):
    """One line: no quiet at its ends, and all lines equally loud."""
    cut = "silenceremove=start_periods=1:start_threshold=-45dB"
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(file), "-af", f"highpass=f=70,{cut},areverse,{cut},areverse,atempo={pace}", "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], check=True, capture_output=True).stdout
    x = np.frombuffer(raw, np.float32).copy()
    n = RATE // 50
    loud = np.sort([np.sqrt(np.mean(x[i:i + n] ** 2)) for i in range(0, max(len(x) - n, 1), n)])
    x *= 10 ** (-17 / 20) / loud[int(len(loud) * .7)]
    # a long pause between two words becomes a short one; the quiet before a p, t or k is shorter than that and stays
    quiet = np.array([np.abs(x[i:i + n]).max() < .02 for i in range(0, len(x) - n, n)]); keep, i = np.ones(len(x), bool), 0
    while i < len(quiet):
        j = i
        while j < len(quiet) and quiet[j]: j += 1
        if (j - i) * n > .30 * RATE: keep[int(i * n + .11 * RATE):int(j * n - .11 * RATE)] = False
        i = j + 1
    x = x[keep]
    fade = RATE // 200
    x[:fade] *= np.linspace(0, 1, fade); x[-fade:] *= np.linspace(1, 0, fade)
    return np.tanh(x * 1.1) / 1.1


def words(text, x):
    """When each word starts. A pause after a comma or a full stop is found in the sound; between two pauses the words share the time by their length."""
    said, long = text.split(), len(x) / RATE
    n = RATE // 100
    quiet = np.array([np.sqrt(np.mean(x[i:i + n] ** 2)) for i in range(0, len(x) - n, n)]) < .012
    gaps, run = [], None
    for i, q in enumerate([*quiet, False]):
        if q and run is None: run = i
        if not q and run is not None:
            if i - run >= 6: gaps.append((run / 100, i / 100))
            run = None
    size = [len(w) + 1.5 for w in said]
    marks, total = [(0, 0.0)], sum(size)
    for i, w in enumerate(said[:-1]):
        if w[-1] in ",.?!।":
            guess = long * sum(size[:i + 1]) / total
            near = [g for g in gaps if abs(sum(g) / 2 - guess) < .45 and g[1] > marks[-1][1] + .12]
            if near: marks.append((i + 1, min(near, key=lambda g: abs(sum(g) / 2 - guess) - (g[1] - g[0]))[1]))
    marks.append((len(said), long)); out = []
    for (a, ta), (b, tb) in zip(marks, marks[1:]):
        part = sum(size[a:b]); out += [ta + (tb - ta) * sum(size[a:i]) / part for i in range(a, b)]
    return out


def main():
    film = PAGE.read_text(encoding="utf-8"); film = film[film.index('<dl class="talk">'):]; film = film[:film.index("</dl>")]
    texts = re.findall(r"<dt[^>]*>[^<]+</dt><dd>([^<]+)</dd>", film)
    clips = [clip(f, PACE if i % 2 else 1) for i, f in enumerate(sys.argv[1:])]
    assert len(clips) == len(texts), f"{len(texts)} lines, {len(clips)} clips"
    talk = sum(len(c) for c in clips) / RATE
    rest = LONG - START - END - talk
    # after a question the answer comes a little later than the next question after an answer
    share = [1.0 if i % 2 == 0 else 1.25 for i in range(len(clips) - 1)]
    gaps = [rest * s / sum(share) for s in share]
    print(f"{talk:.1f} s of talk, pauses of {min(gaps):.2f} to {max(gaps):.2f} s")
    assert min(gaps) > .2, "too much talk for the time"
    whole, at, lines = np.zeros(int(LONG * RATE), np.float32), START, []
    for text, c, gap in zip(texts, clips, [*gaps, 0]):
        i = int(at * RATE); whole[i:i + len(c)] += c
        lines.append({"at": round(at, 2), "to": round(at + len(c) / RATE, 2), "words": [round(at + w, 2) for w in words(text, c)]})
        at += len(c) / RATE + gap
    n, freq, bands = 2048, np.fft.rfftfreq(2048, 1 / RATE), []
    frames = [np.abs(np.fft.rfft(np.pad(whole[max(0, int(f * RATE / FPS) - n // 2):][:n], (0, n))[:n] * np.hanning(n))) for f in range(int(LONG * FPS))]
    for a, b in zip(EDGES, EDGES[1:]):
        v = np.array([np.sqrt(np.mean(f[(freq >= a) & (freq < b)] ** 2)) for f in frames]); v = np.clip(v / np.quantile(v[v > v.max() * .02], .93), 0, 1) ** .6
        bands.append("".join(str(int(round(x * 9))) if x > .12 and any(l["at"] <= f / FPS <= l["to"] + .1 for l in lines) else "0" for f, x in enumerate(v)))
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-b:a", "64k", str(TALK / "scene.mp3")], input=whole.tobytes(), check=True)
    (TALK / "scene.json").write_text(json.dumps({"long": LONG, "lines": lines, "fps": FPS, "bands": bands}, separators=(",", ":")))


if __name__ == "__main__":
    main()
