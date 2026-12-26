"""Measure the deployed app with the real Sarvam models. No API key needed here: the server has it.
    python -m scripts.eval_live                      # https://culnisense.onrender.com
    python -m scripts.eval_live --url http://localhost:8000
Needs opencv-python-headless and httpx. About 90 model calls on the server's credits.
Writes docs/results_live.json and the "Live measurements" part of docs/results.md."""
import argparse, base64, json, re, statistics, sys, time
from pathlib import Path
import httpx

ROOT = Path(__file__).resolve().parents[1]
QUESTION = "What can I use instead of ghee?"  # a plain question: the app answers it with words, not by looking at the pan
SCRIPTS = {"kn-IN": "\u0C80-\u0CFF", "ta-IN": "\u0B80-\u0BFF", "hi-IN": "\u0900-\u097F", "mr-IN": "\u0900-\u097F",
           "te-IN": "\u0C00-\u0C7F", "ml-IN": "\u0D00-\u0D7F", "bn-IN": "\u0980-\u09FF", "gu-IN": "\u0A80-\u0AFF",
           "pa-IN": "\u0A00-\u0A7F", "od-IN": "\u0B00-\u0B7F"}


def in_script(text: str, lang: str) -> bool:
    """Most letters of the reply are in the language's own script."""
    letters = [ch for ch in text if ch.isalpha()]
    return bool(letters) and sum(bool(re.match(f"[{SCRIPTS[lang]}]", ch)) for ch in letters) / len(letters) > .6


class Live:
    def __init__(self, url):
        self.url, self.http, self.ms = url.rstrip("/"), httpx.Client(timeout=120), []

    def call(self, method, path, **kw):
        for attempt in range(4):
            start = time.time()
            r = self.http.request(method, self.url + path, **kw)
            if r.status_code in (429, 502, 503) and attempt < 3:
                time.sleep(5 * (attempt + 1)); continue
            r.raise_for_status()
            self.ms.append((path, (time.time() - start) * 1000))
            return r.json()

    def wake(self):
        for _ in range(24):                               # a free server can take a minute to start
            try:
                if self.call("GET", "/api/config").get("ready"):
                    return
                sys.exit("The server has no Sarvam key.")
            except httpx.HTTPError:
                time.sleep(5)
        sys.exit(f"{self.url} did not answer.")


def frames_of(video: Path, times):
    import cv2
    cap, out = cv2.VideoCapture(str(video)), {}
    for t in times:
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, img = cap.read()
        if not ok:
            sys.exit(f"Could not read {video} at {t:.1f} s")
        if img.shape[1] > 640:
            img = cv2.resize(img, (640, round(img.shape[0] * 640 / img.shape[1])))
        out[t] = "data:image/jpeg;base64," + base64.b64encode(cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 70])[1]).decode()
    return out


def vision(live: Live, demo: dict, gap=2.5):
    """Walk the sample clip like the app does: a check every 2.5 s, the first frame of the step plus the last two."""
    video = ROOT / demo["video"].lstrip("/")
    rows = []
    for i, ((a, b), ready_from) in enumerate(zip(demo["steps"], demo["ready_from"])):
        times = [round(a + 1 + k * gap, 2) for k in range(int((b - a - 1) / gap) + 1)]
        pics, first, last, hits, moved = frames_of(video, times), None, [], 0, None
        for t in times:
            first = first or pics[t]; last = (last + [pics[t]])[-2:]
            out = live.call("POST", "/api/watch", json={"lang": "en-IN", "recipe_id": demo["recipe"], "step": i,
                                                       "frames": [first, *last] if len(last) > 1 else [pics[t]]})
            truth = "ready" if t >= ready_from else "not_yet"
            hits = hits + 1 if out["status"] == "ready" and (not out["warning"] or out.get("listed")) else 0
            if hits >= 2 and moved is None:
                moved = t
            rows.append(dict(step=i, t=t, truth=truth, status=out["status"], sure=out["sure"], warning=out["warning"],
                             prism=out.get("prism"), seen=out["seen"][:160]))
            print(f"  step {i + 1} at {t:5.1f} s: truth {truth:7} got {out['status']:7} {'WARNING' if out['warning'] else ''} {out['seen'][:70]}", flush=True)
        rows.append(dict(step=i, moved=moved, ready_from=ready_from))
    return rows


def languages(live: Live, recipe: str):
    """Spoken question in each language (Bulbul), heard by the app in an English conversation: does it answer in that language?"""
    rows = []
    for lang in SCRIPTS:
        spoken = live.call("POST", "/api/speak", json={"lang": lang, "text": QUESTION, "translate": True})
        wav = base64.b64decode(spoken["audio"][0])
        start = time.time()
        out = live.call("POST", "/api/listen", files={"audio": ("q.wav", wav, "audio/wav")},
                        data={"lang": "en-IN", "recipe_id": recipe, "step": "0"})
        rows.append(dict(lang=lang, asked=spoken["text"], heard=out.get("heard", ""), detected=out.get("lang"),
                         intent=out.get("intent"), reply=out.get("reply", "")[:300], ms=round((time.time() - start) * 1000),
                         same_lang=out.get("lang") == lang, reply_in_script=in_script(out.get("reply", ""), lang)))
        r = rows[-1]
        print(f"  {lang}: detected {r['detected']}, intent {r['intent']}, reply in its script {r['reply_in_script'] if r['reply'] else 'no reply'}, {r['ms']} ms", flush=True)
    return rows


def connector(live: Live):
    tools = live.call("POST", "/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"})["result"]["tools"]
    found = live.call("POST", "/mcp", json={"jsonrpc": "2.0", "id": 2, "method": "tools/call",
                                            "params": {"name": "search_recipes", "arguments": {"query": "tea"}}})
    return dict(tools=[t["name"] for t in tools], search_ok="tea" in found["result"]["content"][0]["text"])


def report(url, when, v, l, c, ms):
    checks = [r for r in v if "truth" in r]
    steps = [r for r in v if "moved" in r]
    pct = lambda k, n: f"{k}/{n}" if n else "-"
    early = sum(r["truth"] == "not_yet" and r["status"] == "ready" for r in checks)
    caught = sum(r["truth"] == "ready" and r["status"] == "ready" for r in checks)
    waits = sum(r["truth"] == "not_yet" and r["status"] == "not_yet" for r in checks)
    unsure = sum(r["status"] == "unsure" for r in checks)
    out = [f"Measured on {when} against {url}, with the models the app uses. Run `python -m scripts.eval_live` to repeat it.", "",
           "**The camera on the sample tea video** (4 steps, a check every 2.5 s, as the app does it)", "",
           "| Check | Result |", "|---|---|",
           f"| Said \"done\" too early (the worst mistake) | {pct(early, sum(r['truth'] == 'not_yet' for r in checks))} |",
           f"| Waited while the step was not done | {pct(waits, sum(r['truth'] == 'not_yet' for r in checks))} |",
           f"| Saw the step was done | {pct(caught, sum(r['truth'] == 'ready' for r in checks))} |",
           f"| Said it could not tell | {pct(unsure, len(checks))} |",
           f"| Steps the app moved on from by itself | {sum(s['moved'] is not None for s in steps)}/{len(steps)} |"]
    for s in steps:
        late = None if s["moved"] is None else s["moved"] - s["ready_from"]
        out.append(f"| Step {s['step'] + 1} moved on | " + ("never" if late is None else f"{late:.1f} s after it was done" if late >= 0
                                                          else f"{-late:.1f} s before it was done (too early)") + " |")
    out += ["", "The video is rendered on a computer, not filmed, so this shows the whole chain works. It does not measure real kitchens.", "",
            "**Languages** (a question spoken by Bulbul in each language, heard by the app during an English conversation)", "",
            "| Language | Heard as this language | Answer in its script | Time to answer |", "|---|---|---|---|"]
    out += [f"| {r['lang']} | {'yes' if r['same_lang'] else 'no, ' + str(r['detected'])} | {('yes' if r['reply_in_script'] else 'no') if r['reply'] else 'no reply'} | {r['ms'] / 1000:.1f} s |" for r in l]
    out += [f"| **All** | **{sum(r['same_lang'] for r in l)}/{len(l)}** | **{sum(r['reply_in_script'] for r in l)}/{sum(bool(r['reply']) for r in l)}** answered | median {statistics.median(r['ms'] for r in l) / 1000:.1f} s |",
            "", "Computer voices, not real speakers in a kitchen.", "", "**Speed of each call**", "", "| Call | Calls | Median | Slowest |", "|---|---|---|---|"]
    for path in sorted({p for p, _ in ms}):
        t = [m for p, m in ms if p == path]
        out.append(f"| `{path}` | {len(t)} | {statistics.median(t) / 1000:.1f} s | {max(t) / 1000:.1f} s |")
    out += ["", f"**Cowork connector**: tools {', '.join(c['tools'])}; recipe search {'works' if c['search_ok'] else 'FAILED'}."]
    return "\n".join(out)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--url", default="https://culnisense.onrender.com")
    p.add_argument("--skip", nargs="*", default=[], choices=["vision", "languages"])
    a = p.parse_args()
    try:
        import cv2  # noqa: F401
    except ImportError:
        sys.exit("pip install opencv-python-headless httpx")
    live, when = Live(a.url), time.strftime("%d %B %Y")
    print(f"Waking {a.url}"); live.wake()
    demo = json.loads((ROOT / "static/demo/tea.json").read_text())
    print("Camera on the sample video"); v = [] if "vision" in a.skip else vision(live, demo)
    print("Languages"); l = [] if "languages" in a.skip else languages(live, demo["recipe"])
    print("Cowork connector"); c = connector(live)
    (ROOT / "docs/results_live.json").write_text(json.dumps(dict(url=a.url, when=when, vision=v, languages=l, connector=c,
                                                                 ms=live.ms), ensure_ascii=False, indent=1), encoding="utf-8")
    text, path = report(a.url, when, v, l, c, live.ms), ROOT / "docs/results.md"
    doc = path.read_text(encoding="utf-8")
    doc = re.sub(r"(<!-- live -->\n).*?(\n<!-- /live -->)", lambda m: m[1] + text + m[2], doc, flags=re.S)
    path.write_text(doc, encoding="utf-8")
    print("\n" + text + f"\n\nSaved in {path} and docs/results_live.json")


if __name__ == "__main__":
    main()
