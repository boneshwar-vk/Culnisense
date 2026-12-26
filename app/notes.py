"""Finds the passages of a recipe file that help with a question or a step.

Plain word matching, so it adds no model call and no waiting. The recipe being cooked is always searched. Other files in
recipes/ are used only when the user's own words clearly match them; otherwise the model answers from what it knows."""
import re
from . import store

COMMON = set("""the and for with you your are can how what when why should would could does did this that have has into
from much many long will not but they them there then than its it's use using make get put about need want like""".split())
WHOLE, PASSAGE = 3000, 600  # characters


def words(text: str) -> set[str]:
    found = re.split(r"[\s.,!?;:()\[\]\"'“”‘’।/\-–—*#]+", text.lower())  # not \w, which breaks Indian scripts apart
    return {w[:-1] if len(w) > 3 and w.endswith("s") else w for w in found if len(w) > 2 and w not in COMMON and not w.isdigit()}


def passages(text: str) -> list[str]:
    """Paragraphs. A heading stays with what follows it, and a long paragraph is cut at the end of a sentence."""
    out, held = [], ""
    for paragraph in re.split(r"\n\s*\n", text.strip()):
        for part in re.split(r"(?<=[.!?।])\s+", paragraph) if len(paragraph) > PASSAGE else [paragraph]:
            if held and (len(held) > 60 and len(paragraph) <= PASSAGE or len(held) + len(part) > PASSAGE):
                out.append(held)
                held = ""
            held = " ".join(f"{held} {part}".split())
    return [p[:PASSAGE * 2] for p in [*out, held] if p]


def _best(source: str, wanted: set[str], count: int, title: str = "", least: int = 1) -> list[tuple[float, int, str]]:
    """(score, position, passage), best first. A word that few passages contain says more than one found everywhere."""
    found = [(n, p, words(p) | words(title)) for n, p in enumerate(passages(source))]
    rare = {w: 1 / max(1, sum(w in has for _, _, has in found)) for w in wanted}
    scored = [(sum(rare[w] for w in wanted & has), n, p) for n, p, has in found if len(wanted & has) >= least]
    return sorted(scored, key=lambda x: (-x[0], x[1]))[:count]


def find(question: str, recipe: dict | None = None, step: str = "") -> str:
    """Lines for the prompt, or "" when no file helps."""
    asked, own, out = words(question), (recipe or {}).get("source", ""), []
    if own and len(own) <= WHOLE:  # short enough to give all of it, which also works when the question is in another language
        out = [(recipe["name"], " ".join(own.split()))]
    elif own:
        best = {(n, p) for _, n, p in [*_best(own, asked, 3), *_best(own, words(step), 1)]}
        out = [(recipe["name"], p) for _, p in sorted(best)]
    others = [(*hit, r["name"]) for r in store.files() if r["id"] != (recipe or {}).get("id")
              for hit in _best(r["source"], asked, 1, title=r["name"], least=2)]
    if others:
        score, _, passage, name = max(others)
        out.append((name, passage))
    return "".join(f'From the recipe file "{name}": {p}\n' for name, p in out)
