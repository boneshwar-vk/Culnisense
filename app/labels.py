"""Reads the label of a food pack: the vision model copies what is printed, and the rules here turn it into an amount and dates.

Nothing is invented. What was not read clearly, or cannot be true, stays empty and its field is named in "unsure".
The photos and what was read are not stored, and not shown in "Under the hood" either."""
import calendar, re
from concurrent.futures import ThreadPoolExecutor
from contextvars import copy_context
from datetime import date, datetime, timedelta, timezone
from . import sarvam_api as sv, trace
from .prompts import load

CATS = ("masala", "dals", "grains", "dairy", "vegetables", "fruits", "oils", "dryfruits", "more")
MONTHS = {m: n for n, m in enumerate(("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"), 1)}
WORDS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10, "twelve": 12,
         "fifteen": 15, "eighteen": 18, "twenty four": 24, "twenty-four": 24}
SEP = r"\s*[/.\-\s]\s*"
MONTH = r"(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?"
YEAR = r"(20\d\d|\d\d)"
# In this order, so that the longer way of writing a date is tried first. Names of the parts, then how they are printed.
DATES = [("ymd", rf"(?<!\d)(20\d\d){SEP}(\d\d?){SEP}(\d\d?)(?!\d)"), ("dmy", rf"(?<!\d)(\d\d?){SEP}(\d\d?){SEP}{YEAR}(?!\d)"),
         ("dby", rf"(?<!\d)(\d\d?)(?:st|nd|rd|th)?[/.\-,\s]*{MONTH}[/.\-,'\s]*{YEAR}(?!\d)"), ("bdy", rf"(?<![a-z]){MONTH}\s*(\d\d?)(?:st|nd|rd|th)?\s*,\s*{YEAR}(?!\d)"),
         ("by", rf"(?<![a-z]){MONTH}[/.\-,'\s]*{YEAR}(?!\d)"), ("ym", r"(?<!\d)(20\d\d)\s*[/.\-]\s*(\d\d?)(?!\d)"), ("my", r"(?<![\d/.\-])(\d\d?)\s*[/.\-]\s*(20\d\d|\d\d)(?!\d|\s*[/.\-]\s*\d|\s*(?:day|week|month|year|%))")]
UNREAD = re.compile(r"[?_*#□■…]|\.\.")
NOTHING = {"", "null", "none", "unknown", "n/a", "na", "nil", "not visible", "not clear", "unclear", "not printed", "-", "str"}


def today() -> date:
    return (datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)).date()  # in India


def text(value, most: int = 80) -> str:
    value = " ".join("".join(ch if ch.isprintable() else " " for ch in value).split())[:most].strip() if isinstance(value, str) else ""
    return "" if value.lower() in NOTHING else value


def _day(y: int, m: int, d: int) -> date | None:
    try:
        return date(y + 2000 if y < 100 else y, m, d)
    except ValueError:
        return None


def dates(printed: str) -> list[tuple[date, str]]:
    """Every date in the text, with "day", "month" (no day is printed; the first is given) or "odd" (month before day)."""
    found, rest = [], printed.lower()
    for kind, pattern in DATES:
        for m in list(re.finditer(pattern, rest)):
            p = dict(zip(kind, m.groups()))
            y, d = int(p["y"]), int(p.get("d") or 1)
            month = MONTHS[p["b"]] if "b" in p else int(p["m"])
            day, how = _day(y, month, d), "day" if "d" in p else "month"
            if day is None and kind == "dmy" and month > 12:  # 03/25/27 can only be read the American way
                day, how = _day(y, d, month), "odd"
            if day:
                found.append((m.start(), day, how))
            rest = rest[:m.start()] + "|" * (m.end() - m.start()) + rest[m.end():]  # read, or impossible: not to be read again in part
    return [(day, how) for _, day, how in sorted(found, key=lambda f: f[0])]


def one_date(printed: str, words: str) -> tuple[date, str] | None:
    """The only date there is, or the one after its own word if a second one was copied along."""
    if UNREAD.search(printed):
        return None
    found = dates(printed)
    if len({d for d, _ in found}) > 1:
        after = [dates(part) for part in re.split(words, printed, flags=re.I)[1:]]
        found = after[0][:1] if after else []
    return found[0] if found else None


def months_later(start: date, months: int) -> date:
    y, m = divmod(start.year * 12 + start.month - 1 + months, 12)
    return date(y, m + 1, min(start.day, calendar.monthrange(y, m + 1)[1]))


def keeps(printed: str):
    """"Best before 6 months from packaging" as a function from one date to the other, or None."""
    said = printed.lower()
    if UNREAD.search(said) or re.search(r"\bopen(ing|ed)?\b", said):  # how long it keeps once open is another matter
        return None
    m = re.search(rf"(?<![\d.\-])(\d{{1,3}}|{'|'.join(sorted(WORDS, key=len, reverse=True))})\s*(?:\([^)]*\)\s*)?(day|week|month|year)s?\b", said)
    if not m:
        return None
    n, unit = int(WORDS.get(m[1]) or m[1]), m[2]
    if not 0 < n * {"day": 1, "week": 7, "month": 30, "year": 365}[unit] <= 3700:
        return None
    if unit in ("day", "week"):
        return lambda d: d + timedelta(days=n * (7 if unit == "week" else 1))
    return lambda d: months_later(d, n * (12 if unit == "year" else 1))


UNIT = {"kg": ("g", 1000), "kgs": ("g", 1000), "kilogram": ("g", 1000), "g": ("g", 1), "gm": ("g", 1), "gms": ("g", 1), "gram": ("g", 1),
        "grams": ("g", 1), "l": ("ml", 1000), "lt": ("ml", 1000), "ltr": ("ml", 1000), "litre": ("ml", 1000), "litres": ("ml", 1000), "liter": ("ml", 1000),
        "liters": ("ml", 1000), "ml": ("ml", 1), "n": ("pc", 1), "u": ("pc", 1), "no": ("pc", 1), "nos": ("pc", 1), "pc": ("pc", 1), "pcs": ("pc", 1),
        "piece": ("pc", 1), "pieces": ("pc", 1), "unit": ("pc", 1), "units": ("pc", 1), "egg": ("pc", 1), "eggs": ("pc", 1), "dozen": ("pc", 12), "bunch": ("pc", 1)}
WORD = "|".join(sorted(UNIT, key=len, reverse=True))
AMOUNT = re.compile(rf"(?:(?<![\w.])|(?<=\dx))(\d+(?:\.\d+)?)\s*({WORD})\b\.?")
PARTS = {"½": " 1/2", "¼": " 1/4", "¾": " 3/4", "⅓": " 1/3", "⅔": " 2/3", "⅛": " 1/8"}


def decimals(said: str) -> str | None:
    """Fractions and commas as plain numbers: 1/2 kg, 1 1/2 kg, 1,5 kg, 1,000 g. None if a number could mean two things."""
    said = re.sub("|".join(PARTS), lambda m: PARTS[m[0]], said).replace("\u2044", "/")
    said = re.sub(rf"\bhalf(?: an?)?(?=\s*(?:{WORD})\b)", "0.5", said)
    said = re.sub(rf"(?<![\d.,/])(?:(\d+)\s+)?([1-7])\s*/\s*([23458])(?=\s*(?:{WORD})\b)",
                  lambda m: f"{int(m[1] or 0) + int(m[2]) / int(m[3]):.4f}" if int(m[2]) < int(m[3]) else m[0], said)
    said = re.sub(rf"(?<![\d.,])(\d+),(\d\d?)(?=\s*(?:{WORD})\b)", r"\1.\2", said)
    said = re.sub(rf"(?<![\d.,])([1-9]\d?\d?),(\d\d\d)(?=\s*(?:g|gms?|grams?|ml)\b)", r"\1\2", said)
    # "1.250 g" or "1,250 kg": a point or comma that may stand for thousands. "500/600 g", "2-3 kg": which one?
    if re.search(rf"[1-9]\d*\.\d\d\d\s*(?:g|gms?|grams?|ml)\b|\d\s*[,/\-–]\s*\d+(?:\.\d+)?\s*(?:{WORD})\b", said):
        return None
    return said


COUNT = r"(\d{1,3})\s*(?:n|u|nos?|pcs?|packs?|packets?|pouches|sachets?|units?|pieces?)?\.?\s*"


def amount(printed: str) -> tuple[float, str] | None:
    """(500, "g"), (1000, "ml") or (6, "pc") from what is printed as the net quantity; packs in a pack are counted together."""
    said = decimals(printed.lower().replace("×", "x"))
    if said is None or UNREAD.search(said):
        return None
    if "=" in said and AMOUNT.search(said.rsplit("=", 1)[1]):  # 4 x 70 g = 280 g
        said = said.rsplit("=", 1)[1]
    m = AMOUNT.search(said)
    if not m:
        return None
    unit, times = UNIT[m[2]]
    n = float(m[1]) * times
    before, after = re.search(COUNT + r"[x*]\s*$", said[:m.start()]), re.match(r"\s*[x*]\s*" + COUNT, said[m.end():])
    if unit == "pc" and (each := re.match(r"\s*[x*]\s*", said[m.end():])) and (inner := AMOUNT.match(said, m.end() + each.end())):  # 12 N x 80 g
        return _sane(n * float(inner[1]) * UNIT[inner[2]][1], UNIT[inner[2]][0])
    if before or after:
        n *= int((before or after)[1])
    elif more := re.match(r"\s*\+\s*", said[m.end():]):  # 200 g + 50 g extra
        extra = AMOUNT.match(said, m.end() + more.end())
        if extra and UNIT[extra[2]][0] == unit:
            n += float(extra[1]) * UNIT[extra[2]][1]
    return _sane(n, unit)


def _sane(n: float, unit: str) -> tuple[float, str] | None:
    n = round(n, 2)
    return (int(n) if n == int(n) else n, unit) if 0 < n <= (1000 if unit == "pc" else 100_000) else None


EXPIRY = r"exp(?:iry|ires)?\b|use by|best before|\bbb[de]?\b|use before"
MADE = r"mf[gd]\b|manufactur\w*|pkd\b|pack\w*|\bmade\b"


def understood(out: dict) -> dict:
    """What the model copied from the label, as the app needs it."""
    if not isinstance(out, dict):
        out = {}
    said = out.get("unclear")
    doubt = {k for k in (said if isinstance(said, list) else [said]) if isinstance(k, str)}
    if "best_before" in doubt:
        doubt.add("expires")
    now, unsure = today(), {k for k in ("name", "brand", "cat", "size", "made", "expires") if k in doubt}

    name, brand = text(out.get("name")), text(out.get("brand"), 60)
    if brand and name.lower().startswith(brand.lower() + " "):
        name = name[len(brand):].strip()
    cat = text(out.get("cat")).lower()
    if cat not in CATS:
        cat = ""
        unsure.add("cat")

    printed = out.get("size")
    size = amount(text(printed)) if "size" not in doubt else None

    made = expires = None
    made_text, expires_text, lasts = text(out.get("made")), text(out.get("expires"), 120), text(out.get("best_before"), 120)
    if "made" not in doubt and (got := one_date(made_text, MADE)):
        made, how = got
        if how != "day":
            unsure.add("made")  # the pack gives no day, or a doubtful order
        if not now - timedelta(days=3660) <= made <= now + timedelta(days=1):
            made = None
    if made_text and not made:
        unsure.add("made")

    later = keeps(lasts) or keeps(expires_text)
    if "expires" not in doubt:
        if got := one_date(expires_text, EXPIRY) or one_date(lasts, EXPIRY):
            expires, how = got
            if how == "month":  # "MAR 2027" is good until the month ends
                expires = expires.replace(day=calendar.monthrange(expires.year, expires.month)[1])
            elif how == "odd":
                unsure.add("expires")
            if made and later and abs((later(made) - expires).days) > 45:  # the pack would contradict itself: a digit was misread
                made = expires = None
                unsure.add("made")
        elif made and later:
            expires = later(made)
            if "made" in unsure:
                unsure.add("expires")
        if expires and not now - timedelta(days=1830) <= expires <= now + timedelta(days=3660):
            expires = None
        if made and expires and expires < made:
            made = expires = None
            unsure.add("made")
    unsure |= {k for k, v in (("name", name), ("size", size), ("expires", expires)) if not v}

    result = {"name": name[:1].upper() + name[1:], "brand": brand, "cat": cat, "unit": size[1] if size else "", "size": size[0] if size else None,
              "made": made.isoformat() if made else "", "expires": expires.isoformat() if expires else "",
              "unsure": [k for k in ("name", "brand", "cat", "size", "made", "expires") if k in unsure]}
    return result


# What a nutrition table can say, and the unit in which it is kept
FOOD = {"energy": "kcal", "protein": "g", "carbs": "g", "sugars": "g", "added": "g", "fat": "g", "saturated": "g", "trans": "g", "fibre": "g",
        "cholesterol": "mg", "sodium": "mg", "calcium": "mg"}
MEASURE = re.compile(r"(<|less than\s*)?\s*(\d+(?:[.,]\d+)?)\s*(kcal|kj|cal|mcg|µg|μg|mg|gm?)(?![a-z])")
GRAMS = {"g": 1, "gm": 1, "mg": 1e-3, "mcg": 1e-6, "µg": 1e-6, "μg": 1e-6}


def measured(printed: str, unit: str) -> tuple[float, bool] | None:
    """The number of one row in the unit it is kept in, and whether "less than" stands before it. None if it is not clear."""
    said = printed.lower()
    if UNREAD.search(said):
        return None
    found = {}
    for less, n, of in MEASURE.findall(said):
        n = float(n.replace(",", "" if re.fullmatch(r"[1-9]\d*,\d{3}", n) else "."))
        of = "kcal" if of == "cal" else of                             # food packs write Cal for kcal
        if (of in GRAMS) == (unit == "kcal") or n != found.setdefault(of, (n, bool(less)))[0]:
            return None                                                # grams of energy, or two numbers: which one?
    if unit == "kcal":
        if "kcal" in found:
            return found["kcal"]
        return (round(found["kj"][0] / 4.184), found["kj"][1]) if "kj" in found else None
    if len(found) != 1:
        return None
    (of, (n, less)), = found.items()
    return round(n * GRAMS[of] / GRAMS[unit], 3), less


def nutrition(out: dict) -> dict | None:
    """The table as the app keeps it: {"per": 100, "unit": "g", "rows": {"energy": 354}, "less": [], "unsure": []}, or None if there is no clear one."""
    if not isinstance(out, dict):
        return None
    per = amount(text(out.get("per")))
    if not per or per[1] not in ("g", "ml") or per[0] > 1000:         # numbers without their amount mean nothing
        return None
    said, most = out.get("unclear"), per[0]
    unsure = {k for k in (said if isinstance(said, list) else [said]) if isinstance(k, str) and k in FOOD}
    rows, less = {}, []
    for key, unit in FOOD.items():
        printed = text(out.get(key))
        if not printed or key in unsure:
            continue
        got = measured(printed, unit)
        if not got or got[0] * {"kcal": 1 / 9.2, "g": 1, "mg": 1e-3}[unit] > most:   # not even pure fat has more, and nothing holds more than itself
            unsure.add(key)
            continue
        rows[key] = got[0]
        if got[1]:
            less.append(key)
    for part, whole in (("saturated", "fat"), ("trans", "fat"), ("sugars", "carbs"), ("added", "sugars")):
        if part in rows and whole in rows and rows[part] > rows[whole] + 0.5:
            unsure |= {part, whole}
    if all(k in rows for k in ("energy", "protein", "carbs", "fat")):  # the four belong together: 4, 4 and 9 kcal a gram
        sums = 4 * rows["protein"] + 4 * rows["carbs"] + 9 * rows["fat"]
        if rows["protein"] + rows["carbs"] + rows["fat"] > most * 1.05 or abs(sums - rows["energy"]) > 0.3 * max(sums, rows["energy"]) + most / 10:
            unsure |= {"energy", "protein", "carbs", "fat"}
    if len(rows) < 2:
        return None
    return {"per": per[0], "unit": per[1], "rows": rows, "less": less, "unsure": [k for k in FOOD if k in unsure]}


def scan(images: list[str]) -> dict:
    """The label and the nutrition table are two questions, asked at the same time, so that a long table never costs the dates."""
    def ask(prompt: str, question: str) -> dict:
        try:
            with trace.private("A label was read."):
                return sv.see(load(prompt), question, images)
        except ValueError:  # the model wrote something else than JSON: the cook fills in the form by hand
            return {}

    with ThreadPoolExecutor(max_workers=1) as pool:
        table = pool.submit(copy_context().run, ask, "eyes_nutrition", "Read the nutrition table.")
        out = understood(ask("eyes_label", "Read this pack."))
        try:
            food = nutrition(table.result())
        except Exception:  # the dates are worth more than the table: they are kept without it
            food = None
    return {**out, "nutrition": food}
