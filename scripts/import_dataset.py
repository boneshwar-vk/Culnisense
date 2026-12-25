"""Optional: add a downloaded Kaggle CSV of Indian recipes to the local database.
    python -m scripts.import_dataset data/recipes.csv --limit 500
Check the dataset's licence first and do not commit the CSV (.gitignore already excludes it).
Imported steps have no hand-checked visual cues: each step uses its own text as the cue."""
import argparse, csv, hashlib, re
from app import store


def column(row, *names):
    for key, value in row.items():
        if any(n in key.lower() for n in names) and value:
            return value
    return ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv_path")
    ap.add_argument("--limit", type=int, default=500)
    args = ap.parse_args()
    added = 0
    with open(args.csv_path, encoding="utf-8-sig", errors="ignore", newline="") as f:
        for row in csv.DictReader(f):
            name = column(row, "translatedrecipename", "name", "title").strip()
            method = column(row, "translatedinstructions", "instruction", "procedure", "method")
            sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", method) if len(s.strip()) > 15]
            if not name or not sentences or not name.isascii():
                continue
            ingredients = column(row, "translatedingredients", "ingredient")
            store.save_recipe({
                "id": "ds-" + hashlib.sha1(name.lower().encode()).hexdigest()[:16], "name": name,
                "region": column(row, "cuisine", "region"), "diet": column(row, "diet"),
                "ingredients": [i.strip() for i in ingredients.split(",") if i.strip()],
                "steps": [{"do": s, "look_for": s, "warn_if": "smoke, burning or boiling over", "minutes": 0}
                          for s in sentences[:10]]}, builtin=True)
            added += 1
            if added >= args.limit:
                break
    print(f"Added {added} recipes (duplicates by name are overwritten).")


if __name__ == "__main__":
    main()
