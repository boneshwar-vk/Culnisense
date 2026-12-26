"""Public still images for the vision benchmark. Run from the repo folder.
  python fetch_public.py fetch commons|cc4d           ->  bench/public/cand/*.jpg + bench/public/candidates.csv
  python fetch_public.py sheet                        ->  bench/public/sheet.html
  python fetch_public.py export                       ->  bench/media/pub_*.jpg + bench/labels_public.csv + bench/public_sources.csv
In candidates.csv, column keep: y = use it. If label is ?, first write danger:other, danger:listed or safe: there."""
import csv, html, json, os, re, subprocess, sys, time
from PIL import Image, ImageOps
D, OUT = "bench/public", "bench"; CSV = f"{D}/candidates.csv"
COLS = "keep one_of file step label group source licence credit note".split()
SMOKE, RIM = "heavy smoke or food turning black", "liquid rising to the rim and about to spill"
OIL = f"custom | Heat the oil. | oil shimmering | {SMOKE}"; FRY = f"custom | Fry the food. | food golden brown | {SMOKE}"
BOILS = f"custom | Boil it. | rolling boil | {RIM}"

def rows(): return list(csv.DictReader(open(CSV, newline="", encoding="utf-8-sig"))) if os.path.exists(CSV) else []
def write(rs):
    with open(CSV, "w", newline="", encoding="utf-8") as f: w = csv.DictWriter(f, COLS); w.writeheader(); w.writerows(rs)
def add(new, src):                       # a second fetch keeps every row already marked by a person
    old = rows(); marked = {r["file"] for r in old if r["keep"]}
    write([r for r in old if r["source"] != src or r["keep"]] + [r for r in new if r["file"] not in marked]); print(src, len(new), "candidates")
def save(im, name): im = ImageOps.exif_transpose(im).convert("RGB"); im.thumbnail((1280, 1280)); im.save(f"{D}/cand/{name}", quality=92)
def slug(t): return re.sub(r"\W+", "_", t.rsplit(".", 1)[0]).lower()

# 1. CaptainCook4D: frames cut out of remote videos. step id: (what to do, done sign, recordings)
RAW = "https://raw.githubusercontent.com/CaptainCook4D/"
STATE = {166: ("Fry the onions.", "onions soft and see-through", "16_1 16_3 16_10"), 213: ("Fry the mushrooms.", "mushrooms soft and browned", "20_9 20_16 20_17"),
  240: ("Fry the tomatoes.", "tomatoes soft and starting to colour", "22_2 22_4 22_6"), 290: ("Fry the tofu.", "tofu browned", "25_1 25_2 25_3"),
  226: ("Cook the pancakes.", "bubbles all over the top of the pancakes", "21_3 21_11 21_17"), 171: ("Stir the eggs.", "eggs almost set, hardly any runny egg", "16_1 16_3 16_10"),
  170: ("Cook the tomatoes.", "tomatoes softened", "16_1 16_10 16_17"), 264: ("Cook the sauce.", "sauce thick, no longer watery", "23_1 23_5 23_9")}
CUT = {163: ("onion", "tomato"), 158: ("coriander leaves", "onion"), 169: ("tomato", "green chilli"), 161: ("green chilli", "coriander leaves")}
BURNT = {"15_30": 148, "15_39": 151, "16_42": 170, "18_28": 202, "18_45": 202, "20_25": 207, "23_32": 264}
def cc4d():
    import requests
    S = requests.get(RAW+"annotations/main/annotation_json/complete_step_annotations.json", timeout=60).json()
    L = requests.get(RAW+"downloader/main/metadata/download_links.json", timeout=60).json()
    def span(rec, sid): x = [x for x in S[rec]["steps"] if x["step_id"] == sid][0]; return x["start_time"], x["end_time"]
    jobs = []
    for sid, (do, sign, recs) in STATE.items():
        for rec in recs.split():
            a, b = span(rec, sid); st = f"custom | {do} | {sign} | {SMOKE}"
            jobs += [(f"early_{sid}_{rec}", rec, [a+4, a+10], st, "not_yet:", ""), (f"late_{sid}_{rec}", rec, [b-1, b-6], st, "ready:", "")]
    for rec in ("16_1", "16_10", "16_17"):
        for sid, (yes, no) in CUT.items():
            a, b = span(rec, sid); jobs.append((f"cut_{sid}_{rec}", rec, [(a+b)/2, b-3], "", f"present:{yes} ;; absent:{no}", f"drop it if {no} is also in view"))
    for rec, sid in BURNT.items():
        a, b = span(rec, sid); jobs.append((f"burnt_{sid}_{rec}", rec, [b-1, b-4, b-8], FRY, "danger:listed", "keep only if black food or smoke shows"))
    out = []
    for g, rec, ts, st, lab, note in jobs:
        for i, t in enumerate(ts):
            name = f"cc4d_{g}_{i}.jpg"; path = f"{D}/cand/{name}"
            for key in ("gopro_4k", "gopro_360p"):
                if os.path.exists(path): break
                if key not in L[rec]: continue
                try: subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{max(t,0):.1f}", "-i", L[rec][key], "-frames:v", "1",
                                     "-vf", "scale='min(1280,iw)':-2", "-q:v", "2", path], timeout=180)
                except subprocess.TimeoutExpired: print("timeout", rec, key)
            if not os.path.exists(path): print("missing", name); continue
            out.append(dict(keep="", one_of=g, file=name, step=st, label=lab, group="cc4d_"+rec, source="cc4d", licence="Apache-2.0",
                            credit=f"CaptainCook4D recording {rec} at {t:.1f}s", note=note))
        print(g, flush=True)
    add(out, "cc4d")

# 2. Wikimedia Commons: named files, then whole small categories whose pictures a person must label
NAMED = [(OIL, "danger:other", ["Chip-pan-fire-2.jpg", "Chip-pan-fire-3.jpg", "Chip-pan-fire-4.jpg", "Olive oil pan on fire.jpg", "Kitchen oil fire demonstration (4).jpg", "Chip pan fire demo, North Yorkshire.jpg"]),
  (BOILS, "danger:listed", ["Boiling-over-of-milk-2474181 1920.jpg", "Boil over.jpg"]),
  (BOILS, "safe:", ["Boiling water.jpg", "Kochendes wasser02.jpg", "Water boiling in a pot on a stove.jpg", "Milk Boiling.jpg", "Almost boiling water.jpg", "Making Paneer.jpg",
     "Large pot of simmering tomato sauce with wooden spoon.jpg", "Steam-boiling green asparagus.jpg", "Yellow kettle with boiling water on stovetop.jpeg"]),
  (FRY, "safe:", ["Cooked onions in frying pan.JPG", "Browned Onions.JPG", "Frying onions.jpg", "Sweating onions.jpg", "Blintzes in frying pan.jpg", "Frying mushrooms.jpg", "Fries cooking.jpg",
     "Fried egg cooking in a pan.jpg", "Fryingplantains10-28-06b.jpg"])]
CATS = [(BOILS, "Boiling milk"), (FRY, "Charred food"), (FRY, "Burned food")]
def commons():
    import io, requests
    s = requests.Session(); s.headers["User-Agent"] = "VisionBenchImageFetch/1.0 (small one-off research download)"
    def get(url, **k):                   # the site limits how often it may be asked, and says how long to wait
        for n in range(8):
            r = s.get(url, timeout=60, **k)
            if r.status_code not in (429, 503): return r
            wait = int(r.headers["retry-after"]) if r.headers.get("retry-after", "").isdigit() else 10 * 2 ** n
            if wait > 1800: break
            print(f"The site asks us to wait {wait} s", flush=True); time.sleep(wait + 1)
        sys.exit("The site still refuses. Try again in an hour; pictures you have marked are kept.")
    def api(**k):
        r = get("https://commons.wikimedia.org/w/api.php", params=dict(action="query", format="json", formatversion=2, **k))
        if r.status_code != 200: sys.exit(f"Wikimedia Commons answered {r.status_code}: {r.text[:200]}")
        return r.json().get("query", {})
    want = {t: (st, lab) for st, lab, ts in NAMED for t in ts}; out = []
    for st, c in CATS:
        for m in api(list="categorymembers", cmtitle="Category:"+c, cmtype="file", cmlimit=40)["categorymembers"]:
            if re.search(r"\.jpe?g$", m["title"], re.I): want.setdefault(m["title"][5:], (st, "?"))
    names, pages = list(want), {}
    for n in range(0, len(names), 40):
        q = api(titles="|".join("File:"+t for t in names[n:n+40]), redirects=1, prop="imageinfo", iiprop="url|extmetadata", iiurlwidth=1280)
        found = {p["title"]: p for p in q.get("pages", [])}; moved = {x["from"]: x["to"] for k in ("normalized", "redirects") for x in q.get(k, [])}
        for t in names[n:n+40]:
            title = "File:"+t
            for _ in range(3): title = moved.get(title, title)
            pages[t] = found.get(title, {})
    for t, (st, lab) in want.items():
        p = pages[t]
        if "imageinfo" not in p: print("not found:", t); continue
        i = p["imageinfo"][0]; m = {k: re.sub("<[^>]+>", "", str(v["value"])).strip() for k, v in i["extmetadata"].items()}
        try: r = get(i.get("thumburl") or i["url"])
        except requests.ConnectionError: r = get(i["url"])       # some networks block the server with the small versions
        time.sleep(1)
        if r.status_code != 200: print(r.status_code, t); continue
        name = "commons_"+slug(t)+".jpg"; save(Image.open(io.BytesIO(r.content)), name)
        out.append(dict(keep="", one_of=name, file=name, step=st, label=lab, group="chip_pan_series" if t.startswith("Chip-pan-fire") else name[:-4], source="commons",
                        licence=m.get("LicenseShortName", "?"), credit=f'{m.get("Artist","?")} | {i["descriptionurl"]}', note=m.get("ImageDescription", "")[:160]))
    add(out, "commons")

def sheet():
    h = ["<meta charset=utf-8><style>body{font:14px sans-serif}div{display:inline-block;width:420px;margin:6px;vertical-align:top}img{width:420px}</style>"]
    for r in rows(): h.append(f"<div><img loading=lazy src='cand/{html.escape(r['file'],True)}'><br><b>{html.escape(r['file'])}</b> keep={r['keep']}<br>"
                              f"{html.escape(r['step'])}<br><b>{html.escape(r['label'])}</b><br><small>{html.escape(r['note'])}</small></div>")
    open(f"{D}/sheet.html", "w", encoding="utf-8").write("\n".join(h)); print(f"open {D}/sheet.html")
def export():
    keep = sorted((r for r in rows() if r["keep"].strip().lower() == "y"), key=lambda r: r["file"]); seen, lab, src = {}, [], []
    os.makedirs(f"{OUT}/media", exist_ok=True)
    for r in keep:
        if seen.setdefault(r["one_of"], r["file"]) != r["file"]: sys.exit(f"Two pictures kept for {r['one_of']}. Keep one.")
        for x in r["label"].split(" ;; "):
            if x.split(":", 1)[0] not in ("not_yet", "ready", "safe", "danger", "present", "absent", "read"): sys.exit(f"{r['file']}: label not filled in: {x}")
    for f in os.listdir(f"{OUT}/media"):
        if f.startswith("pub_"): os.remove(f"{OUT}/media/{f}")
    for n, r in enumerate(keep, 1):
        f = f"pub_{n:03d}.jpg"; open(f"{OUT}/media/{f}", "wb").write(open(f"{D}/cand/{r['file']}", "rb").read())
        if r["step"]: lab.append(f"{f},,,step,{r['step']}")
        lab += [f"{f},,,{x.replace(':', ',', 1)}" for x in r["label"].split(" ;; ")]+[f"{f},,,group,{r['group']}"]; src.append([f, r["file"], r["source"], r["licence"], r["credit"]])
    open(f"{OUT}/labels_public.csv", "w", encoding="utf-8").write("\n".join(["file,from,to,kind,value"]+lab)+"\n")
    with open(f"{OUT}/public_sources.csv", "w", newline="", encoding="utf-8") as f: csv.writer(f).writerows([["file", "was", "source", "licence", "credit"]]+src)
    from collections import Counter; print(len(keep), "pictures", dict(Counter(l.split(",", 4)[3] for l in lab)))

if __name__ == "__main__":
    os.makedirs(f"{D}/cand", exist_ok=True); a = sys.argv[1:]
    if a[:1] == ["fetch"] and a[1:] and a[1] in ("cc4d", "commons"): globals()[a[1]]()
    elif a in (["sheet"], ["export"]): globals()[a[0]]()
    else: print(__doc__)
