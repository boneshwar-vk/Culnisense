"""Small copies of the dish pictures for the tiles of the search and home pages, so that they are there at once on a slow connection.

Run it after a picture in static/dishes/ is new or changed:  pip install pillow && python -m scripts.small_pictures
"""
import json
from pathlib import Path

STATIC = Path(__file__).parent.parent / "static"
SHORT = 540                                                   # pixels of the shorter side


def main():
    from PIL import Image
    folder = STATIC / "dishes" / "small"
    folder.mkdir(exist_ok=True)
    wanted = set()
    for media in json.loads((STATIC / "media.json").read_text(encoding="utf-8")).values():
        if media.get("image", "").startswith("/static/dishes/"):
            source = STATIC / "dishes" / Path(media["image"]).name
            wanted.add(source.name)
            with Image.open(source) as picture:
                scale = min(1, SHORT / min(picture.size))
                picture.convert("RGB").resize([round(n * scale) for n in picture.size], Image.LANCZOS).save(folder / source.name, quality=76, method=6)
    for old in folder.glob("*.webp"):
        if old.name not in wanted:
            old.unlink()
    print(len(wanted), "pictures,", sum(f.stat().st_size for f in folder.glob("*.webp")) // 1024, "KB")


if __name__ == "__main__":
    main()
