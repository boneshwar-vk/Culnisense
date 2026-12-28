"""The page of one dish: static/landing/dish.html, filled with the words of static/landing/dishes.json."""
import json
import re
from functools import lru_cache
from html import escape

from . import config

HERE = config.ROOT / "static" / "landing"
FILM = ("id", "parts", "again", "stages", "drain", "wet", "tone", "serve", "vessel")      # what dish.js needs


@lru_cache(maxsize=1)
def dishes() -> dict:
    return json.loads((HERE / "dishes.json").read_text(encoding="utf-8"))


@lru_cache(maxsize=32)
def dish_page(dish: str) -> str:
    d = {"id": dish, **dishes()[dish]}
    parts = [f'<li data-part="{escape(p["key"])}"><b>{escape(p["label"])}</b><span>{escape(p["amount"])}</span></li>' for p in d["parts"]]
    steps = [f'<li class="say step" data-scene="s{i}"><i>{i + 1}</i><h2>{escape(s["title"])}</h2><p>{escape(s["text"])}</p>'
             f'<p class="min">{s["minutes"]} minute{"" if s["minutes"] == 1 else "s"}</p></li>' for i, s in enumerate(d["steps"])]
    fill = {"id": escape(dish), "name": escape(d["name"]), "description": escape(d["description"]),
            "rest": f'<p class="say rest" data-scene="dish">{escape(d["rest"])}</p>' if d["rest"] else "",
            "ar": f'<a class="ar" href="/ar/{dish}"><span>Cook in&nbsp;</span>AR</a>' if d.get("ar") else "",
            "vessel": "a steel tea pan" if "vessel" in d else "a copper bowl",
            "parts": "\n        ".join(parts), "steps": "\n        ".join(steps),
            "data": json.dumps({k: d[k] for k in FILM if k in d}, ensure_ascii=False).replace("<", "\\u003c")}
    return re.sub(r"\{\{(\w+)\}\}", lambda m: fill[m[1]], (HERE / "dish.html").read_text(encoding="utf-8"))
