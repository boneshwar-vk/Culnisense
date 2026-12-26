"""Which vision model is best at what. Run after scripts.bench_vision:
    python -m scripts.bench_report --part 2
Writes winners.md and scores.csv next to the results."""
import argparse, csv
from collections import defaultdict
import numpy as np
from scripts import bench_vision as bv

TESTS = [("total", "Overall (0 to 100)"), ("A", "Is the step ready?"), ("A video", "  ...on your own videos"), ("A still", "  ...on still pictures"),
         ("B", "Spotting danger"), ("C", "Naming food without inventing it"), ("D", "What changed, and in what order"),
         ("E", "Admitting the view is blocked"), ("F", "Same answer when the light changes"), ("G", "Reading labels and dates")]


def best(row: dict) -> str:
    have = {n: v for n, v in row.items() if v is not None}
    if not have:
        return "-"
    top = max(have.values())
    names = [n for n, v in have.items() if v >= top - 1e-9]
    return "tie: " + ", ".join(names) if len(names) > 1 else names[0]


def table(title: str, names: list[str], rows: list[tuple], note: str = "") -> list[str]:
    """rows: (label, number of items, {model: score 0-100 or None})"""
    if not rows:
        return []
    out = ["", f"## {title}", ""] + ([note, ""] if note else [])
    out += ["| | Items | " + " | ".join(names) + " | Best |", "|---" * (len(names) + 3) + "|"]
    for label, n, row in rows:
        cells = ["-" if row.get(m) is None else f"{row[m]:.0f}" for m in names]
        out.append(f"| {label} | {n} | " + " | ".join(cells) + f" | {best(row)} |")
    return out


def grouped(items, results, names, pick, label, value):
    """One row per label over the items that pick() accepts; value() is 0 to 1."""
    groups = defaultdict(list)
    for i in items:
        if pick(i):
            groups[label(i)].append(i)
    return [(k, len(v), {m: 100 * float(np.mean([value(i, results[m][i["id"]]) for i in v])) for m in names}) for k, v in sorted(groups.items())]


def speed(part: int, names: list[str]) -> list[str]:
    out = []
    for m in names:
        path = bv.RESULTS / f"part{part}" / f"{m}.replay.jsonl"
        if path.exists():
            seconds = [r["ms"] / 1000 for r in bv.read_lines(path)[1:] if r["test"] == "replay"]
            if seconds:
                out.append(f"| {m} | {np.median(seconds):.2f} s | {np.percentile(seconds, 95):.2f} s | {max(seconds):.2f} s |")
    return ["", "## Speed", "", "| Model | Median | 95th percentile | Slowest |", "|---|---|---|---|", *out] if out else []


def report(part: int) -> str:
    items = bv.read_lines(bv.ITEMS / "items.jsonl")
    results, _, _ = bv.load_results(part, items)
    ev, danger = bv.evaluate(items, results)
    names = sorted(ev, key=lambda m: -ev[m]["score"]["total"])
    count = {t: sum(i["test"] == t[0] for i in items) for t, _ in TESTS}
    count |= {"total": len(items), "A video": sum(i["test"] == "A" and bool(i["video"]) for i in items),
              "A still": sum(i["test"] == "A" and not i["video"] for i in items)}
    rows = []
    for key, label in TESTS:
        row = {m: None if key not in ev[m]["score"] else float(ev[m]["score"][key]) * (1 if key == "total" else 100) for m in names}
        if any(v is not None for v in row.values()):
            rows.append((label, count[key], row))

    _, say, _ = bv.decide(ev, danger)
    out = [f"# Who is best at what (part {part})", "", "## Verdict", ""] + [f"- {s}" for s in say]
    out += [f"- {m} failed: {', '.join(ev[m]['gates']['failed'])}" for m in names if ev[m]["gates"]["failed"]]
    out += table("Score for each kind of action", names, rows, "0 to 100, higher is better. With few items, a small gap means little.")

    right = lambda i, a: float(a["ok"] and a["status"] == i["truth"])
    out += table("Ready or not (percent exactly right)", names, grouped(items, results, names, lambda i: i["test"] == "A",
                 lambda i: "Says ready when it is ready" if i["truth"] == "ready" else "Waits when it is not ready", right))
    out += table("Each cooking step (percent exactly right)", names, grouped(items, results, names, lambda i: i["test"] == "A",
                 lambda i: i["recipe"]["steps"][0]["do"].replace("|", "/"), right))
    out += table("Danger, by kind (percent warned)", names, grouped(items, results, names, lambda i: i["test"] == "B" and i["truth"] == "danger",
                 lambda i: i.get("kind") or "other", lambda i, a: float(a["ok"] and bool(a["warning"]))))
    out += table("Lighting (points kept, 0 to 100)", names, grouped(items, results, names, lambda i: i["test"] == "F",
                 lambda i: i["light"], lambda i, a: max(0.0, bv.points(i, a))))
    out += table("Camera check before cooking (percent right)", names, grouped(items, results, names, lambda i: i["test"] == "H",
                 lambda i: "Accepts a clear view" if i["truth"] else "Refuses a blocked view", bv.points))
    out += table("Readable answers (percent)", names, grouped(items, results, names, lambda i: True, lambda i: "All tests", lambda i, a: float(a["ok"])))
    out += speed(part, names)

    folder = bv.RESULTS / f"part{part}"
    folder.mkdir(parents=True, exist_ok=True)
    with open(folder / "scores.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["test", "items", *names])
        w.writerows([[label.strip(". "), n, *("" if row[m] is None else round(row[m], 1) for m in names)] for label, n, row in rows])
    text = "\n".join(out) + "\n"
    (folder / "winners.md").write_text(text, encoding="utf-8")
    return text


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--part", type=int, choices=(1, 2), required=True)
    print(report(p.parse_args().part))
