"""How much of something goes in. In Tamil the voice model gave the sugar the amount of the milk, so the recipe has the last word:
the line that is asked about is given to it by itself, and an answer with another amount is not read out."""
import json, re
from functools import lru_cache

from . import config, places

ASKS = re.compile(r"\bhow (much|many)\b|எவ்வளவு|எவ்ளோ|எத்தனை|कितन[ाेी]", re.I)
# Not about what the recipe wants: the time, what is at home, what they put in already, or another number of people
TIME = re.compile(r"\b(time|long|minutes?|seconds?|have|left|home|stock|did|added|for (\w+ )?(people|persons|cups?|\d+)|double)\b|வீட்|இருக்கு|மிச்ச|போட்டே|போட்டோ|பேருக்கு|घर|बचा|डाला|लोग|நேரம்|நிமிஷ|நிமிட|टाइम|समय|देर|मिनट", re.I)
# What is spoken for each amount. Only these three languages are checked; the others get the line of the recipe in their own words
UNITS = {"cup": r"cups?|கப்|कप", "tsp": r"teaspoons?|tsp|(?:tea ?|டீ ?)?ஸ்பூன்|டீ ?ஸ்பூன்|टी ?स्पून|(?:छोटे |छोटा |छोटी )?चम्मच", "tbsp": r"tablespoons?|tbsp|டேபிள் ?ஸ்பூன்|बड़े चम्मच|बड़ा चम्मच|टेबल ?स्पून"}
NUMBERS = {.25: "quarter|a quarter|கால்|चौथाई", .5: "half a|half|அரை|आधा|आधे|आधी", .75: "three quarters?|முக்கால்|पौन", 1: "one|a|1|ஒரு|ஒண்ணு|एक", 2: "two|2|ரெண்டு|இரண்டு|दो", 3: "three|3|மூணு|மூன்று|तीन",
           4: "four|4|நாலு|நான்கு|चार", 5: "five|5|அஞ்சு|ஐந்து|पाँच|पांच", 6: "six|6|ஆறு|छह"}
SAID = {"en-IN": {.25: "a quarter", .5: "half a", .75: "three quarters of a", 1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six"}, "ta-IN": {.25: "கால்", .5: "அரை", .75: "முக்கால்", 1: "ஒரு", 2: "ரெண்டு", 3: "மூணு", 4: "நாலு", 5: "அஞ்சு", 6: "ஆறு"},
        "hi-IN": {.25: "चौथाई", .5: "आधा", .75: "पौन", 1: "एक", 2: "दो", 3: "तीन", 4: "चार", 5: "पाँच", 6: "छह"}}
UNIT_SAID = {"en-IN": {"cup": "cup", "tsp": "teaspoon", "tbsp": "tablespoon"}, "ta-IN": {"cup": "கப்", "tsp": "டீஸ்பூன்", "tbsp": "டேபிள்ஸ்பூன்"}, "hi-IN": {"cup": "कप", "tsp": "छोटा चम्मच", "tbsp": "बड़ा चम्मच"}}
LETTER = r"[\w\u0900-\u097F\u0B80-\u0BFF]"
AMOUNT = re.compile("(?<!" + LETTER + ")(?:" + "|".join(f"(?P<n{i}>{w})" for i, w in enumerate(NUMBERS.values())) + r")\s+(?:of a )?(?:" + "|".join(f"(?P<{u}>{UNITS[u]})" for u in ("tbsp", "tsp", "cup")) + ")(?!" + LETTER + ")", re.I)
MEASURE = set("cup cups tsp tbsp half quarter three one two four five six quarters a an and of the to taste for in with pinch inch little small large big medium fresh".split())


def amounts(text: str) -> set[tuple[float, str]]:
    """{(2, "tsp")} in "two teaspoons of sugar"."""
    out = set()
    for m in AMOUNT.finditer(text):
        n = list(NUMBERS)[next(i for i in range(len(NUMBERS)) if m[f"n{i}"])]
        if whole := re.search(r"\b(one|two|three|1|2|3) and (a )?$", text[:m.start()], re.I):      # one and a half
            n += {"one": 1, "two": 2, "three": 3}.get(whole[1].lower()) or int(whole[1])
        out.add((n, next(u for u in UNITS if m[u])))
    return out


@lru_cache(maxsize=1)
def table() -> dict:
    return json.loads(config.TRANSLATIONS.read_text(encoding="utf-8")) if config.TRANSLATIONS.exists() else {}


def asked(question: str, recipe: dict, lang: str) -> str:
    """The one line of the ingredients that "how much ..." is about, or ""."""
    if not ASKS.search(question) or TIME.search(question):
        return ""
    said, found = places.plain(question), []
    for line in recipe["ingredients"]:
        names = [w for w in places.plain(re.split(r"[,(:]", line)[0]) if w not in MEASURE and not w.isdigit()]
        own = [w for w in places.plain(re.split(r"[,(:]", table().get(lang, {}).get(line, ""))[0]) if not w.isascii()]
        own = own[-1:] if own else []                # "2 டீஸ்பூன் சர்க்கரை": the food stands last
        if any(w in said or w.removesuffix("s") in said for w in names) or any(s.startswith(w) for w in own if len(w) > 2 for s in said):
            found.append(line)
    return found[0] if len(found) == 1 else ""


def put(line: str, lang: str) -> str:
    """"Two teaspoons of sugar." in their language, or "" if the amount is not a plain one."""
    head = re.split(r"[,(:]", line)[0]; m = AMOUNT.match(head); got = amounts(head)
    if lang not in SAID or not m or len(got) != 1 or next(iter(got))[0] not in SAID[lang]:
        return ""
    (n, unit), = got
    food = head[m.end():].strip()
    if lang == "en-IN":
        text = f"{SAID[lang][n]} {UNIT_SAID[lang][unit]}{'s' * (n > 1)} of {food}"
        return text[0].upper() + text[1:] + "."
    own = [w for w in table().get(lang, {}).get(line, "").split("," )[0].split() if w]
    food = " ".join(own[2:]) if len(own) > 2 else food        # "ரெண்டு டீஸ்பூன் sugar" is understood too
    spoon = UNIT_SAID[lang][unit].replace("टा ", "टे ").replace("ड़ा ", "ड़े ") if n > 1 else UNIT_SAID[lang][unit]
    return f"{SAID[lang][n]} {spoon} {food}{'.' if lang == 'ta-IN' else '।'}" if food else ""


def right(reply: str, line: str, lang: str, talk: str = "") -> str:
    """The answer, or the recipe's own amount if it names another one. An amount that the cook chose is theirs."""
    told, wanted = amounts(reply), amounts(line)
    own = set().union(*(amounts(x) for x in talk.split("\n") if x.startswith("Cook:"))) if talk else set()
    if not told or not wanted or told & (wanted | own):
        return reply
    return put(line, lang) or reply
