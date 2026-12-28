"""The kitchen inventory: reading a label (app/labels.py), and the list of products in static/stock.js. Offline."""
import base64, json, re, subprocess, unittest
from datetime import date
from unittest import mock
from tests import test_app as base  # sets up the fake Sarvam network first
from app import config, labels, main, store
from app.recipes_data import RECIPES

c = base.c
JPEG = base64.b64encode(b"\xff\xd8\xff\xe0" + b"0" * 60).decode()
TODAY = date(2026, 12, 27)
LABEL = {"name": "Turmeric powder", "brand": "Asha", "cat": "masala", "size": "500 g", "made": "12/03/26", "expires": "", "best_before": "", "unclear": []}


class LabelTests(unittest.TestCase):
    def setUp(self):
        main._hits.clear()
        self.addCleanup(main._hits.clear)
        patch = mock.patch.object(labels, "today", return_value=TODAY)
        patch.start(); self.addCleanup(patch.stop)

    def read(self, **label):
        return labels.understood({**LABEL, **label})

    def test_dates_are_read_as_in_india(self):
        for printed, want in (("12/03/27", "2027-03-12"), ("12-03-2027", "2027-03-12"), ("12.03.27", "2027-03-12"), ("EXP 12 MAR 27", "2027-03-12"),
                              ("12MAR2027", "2027-03-12"), ("12th March, 2027", "2027-03-12"), ("March 12, 2027", "2027-03-12"), ("2027-03-12", "2027-03-12"),
                              ("MAR 2027", "2027-03-31"), ("FEB-28", "2028-02-29"), ("03/2027", "2027-03-31"), ("03/27", "2027-03-31"), ("2027/03", "2027-03-31"),
                              ("Use by: 05/04/2027 10:45", "2027-04-05"), ("MFD 12/03/26 EXP 11/03/27", "2027-03-11")):
            out = self.read(expires=printed)
            self.assertEqual(out["expires"], want, printed)
            self.assertNotIn("expires", out["unsure"], printed)

    def test_what_is_not_a_clear_date_stays_empty(self):
        for printed in ("1?/03/27", "31/02/27", "45/45/27", "12/03/1999", "12/03/47", "B12345", "12/03", "Rs 27", "12-24 months", "13/2027", "12/03/27 15/04/27", "soon", "null"):
            out = self.read(expires=printed)
            self.assertEqual(out["expires"], "", printed)
            self.assertIn("expires", out["unsure"], printed)

    def test_month_before_day_is_taken_only_if_it_can_be_nothing_else_and_is_doubted(self):
        out = self.read(expires="03/25/27")
        self.assertEqual(out["expires"], "2027-03-25")
        self.assertIn("expires", out["unsure"])

    def test_best_before_some_months_is_counted_from_the_day_of_packing(self):
        for lasts, made, want in (("6 months from packaging", "12/09/26", "2027-03-12"), ("BEST BEFORE SIX MONTHS FROM MANUFACTURE", "31/08/26", "2027-02-28"),
                                  ("12 months", "29.02.24", ""), ("90 days from PKD", "01/12/26", "2027-03-01"), ("2 years", "10 NOV 2026", "2028-11-10"),
                                  ("7 days", "25/12/26", "2027-01-01")):
            out = self.read(made=made, best_before=lasts)
            if want:
                self.assertEqual((out["expires"], out["unsure"]), (want, []), lasts)
        self.assertEqual(self.read(made="29.02.24", best_before="12 months")["expires"], "2025-02-28")
        self.assertEqual(self.read(made="12/09/26", expires="Best before 6 months from packaging")["expires"], "2027-03-12")

    def test_no_packing_date_no_expiry(self):
        out = self.read(made="", best_before="6 months from packaging")
        self.assertEqual((out["made"], out["expires"]), ("", ""))
        self.assertIn("expires", out["unsure"])
        for lasts in ("3 days after opening", "a long time", "0 months", "900 months"):
            self.assertEqual(self.read(best_before=lasts)["expires"], "", lasts)

    def test_a_month_without_a_day_is_doubted(self):
        out = self.read(made="SEP 2026", best_before="6 months")
        self.assertEqual((out["made"], out["expires"]), ("2026-09-01", "2027-03-01"))
        self.assertEqual(out["unsure"], ["made", "expires"])

    def test_dates_that_cannot_be_true_stay_empty(self):
        out = self.read(made="12/03/27")                             # packed in the future
        self.assertEqual((out["made"], "made" in out["unsure"]), ("", True))
        out = self.read(made="12/11/26", expires="12/03/26")         # good until before it was packed
        self.assertEqual((out["made"], out["expires"]), ("", ""))
        self.assertLessEqual({"made", "expires"}, set(out["unsure"]))
        out = self.read(made="12/11/26", expires="12/08/27", best_before="6 months")      # the label contradicts itself
        self.assertEqual((out["made"], out["expires"]), ("", ""))
        self.assertEqual(self.read(made="", expires="01/12/26")["expires"], "2026-12-01")  # but an old pack is an old pack

    def test_amounts(self):
        for printed, want in (("500g", (500, "g")), ("NET WT. 500 gms", (500, "g")), ("1 kg", (1000, "g")), ("1.5 KG", (1500, "g")), ("12x80 g", (960, "g")),
                              ("12 N x 80 g", (960, "g")), ("4 x 70 g = 280 g", (280, "g")), ("70 g x 4", (280, "g")), ("1 L", (1000, "ml")), ("1 L (910 g)", (1000, "ml")),
                              ("250 ml", (250, "ml")), ("6 N", (6, "pc")), ("12 eggs", (12, "pc")), ("1 dozen", (12, "pc")), ("200 g + 50 g extra", (250, "g")),
                              ("1,000 g", (1000, "g")), ("10 sachets x 8 g", (80, "g")), ("0.5 g", (.5, "g")), ("1/2 kg", (500, "g")), ("1 1/2 kg", (1500, "g")), ("½ kg", (500, "g")), ("1½ L", (1500, "ml")),
                              ("3/4 L", (750, "ml")), ("1,5 kg", (1500, "g")), ("0,5 L", (500, "ml")), ("half kg", (500, "g")), ("4 x 1/2 kg", (2000, "g")),
                              ("1.250 kg", (1250, "g")), ("1 bunch", (1, "pc")), ("MRP Rs 120/- 500 g", (500, "g"))):
            out = self.read(size=printed)
            self.assertEqual((out["size"], out["unit"]), want, printed)
            self.assertNotIn("size", out["unsure"], printed)
        for printed in ("", "500", "5?0 g", "Rs 120", "0 g", "900 kg", "5OO g", "family pack", "1,250 kg", "1.250 g", "0,250 kg", "2-3 kg", "500/600 g", "3/2 kg", "1/0 kg", "12,34,500 g", None, 500, ["500 g"]):
            out = self.read(size=printed)
            self.assertEqual((out["size"], out["unit"]), (None, ""), printed)
            self.assertIn("size", out["unsure"], printed)

    def test_what_the_model_could_not_read_is_not_used(self):
        out = self.read(expires="12/03/27", unclear=["expires", "size", "name", "nonsense"])
        self.assertEqual((out["expires"], out["size"], out["name"]), ("", None, "Turmeric powder"))
        self.assertEqual(out["unsure"], ["name", "size", "expires"])

    def test_junk_is_survived(self):
        empty = {"name": "", "brand": "", "cat": "", "unit": "", "size": None, "made": "", "expires": "", "unsure": ["name", "cat", "size", "expires"]}
        for junk in ({}, None, [], "x", {k: None for k in LABEL}, {k: [1] for k in LABEL}, {k: {"a": 1} for k in LABEL}, {"name": "unknown", "cat": "shoes", "unclear": 7}):
            self.assertEqual(labels.understood(junk), empty, junk)
        out = self.read(name="<b>x</b>\n\x00 y" + "z" * 500, brand="b" * 500)
        self.assertLessEqual((len(out["name"]), len(out["brand"])), (80, 60))
        self.assertNotIn("\n", out["name"])
        self.assertEqual(self.read(name="Asha turmeric powder")["name"], "Turmeric powder")     # the brand stands on its own

    def scan(self, images=(JPEG,), lang="en-IN"):
        return c.post("/api/inventory/scan", json={"images": list(images), "lang": lang})

    def test_scan(self):
        base.SEEN.clear()
        with mock.patch.dict(base.VISION, {**LABEL, "best_before": "9 months"}):
            out = self.scan([JPEG, "data:image/jpeg;base64," + JPEG])
        self.assertEqual(out.json(), {"name": "Turmeric powder", "brand": "Asha", "cat": "masala", "unit": "g", "size": 500, "made": "2026-03-12", "expires": "2026-12-12", "unsure": [], "nutrition": None})
        self.assertEqual(len(base.SEEN), 2)                          # the label and the nutrition table, each with both pictures
        for path, sent in base.SEEN:
            self.assertEqual(path, "/v2/chat/completions")
            self.assertEqual(sent.count(b"data:image/jpeg;base64," + JPEG.encode()), 2)

    def test_under_the_hood_shows_that_a_label_was_read_and_nothing_of_it(self):
        head = {"X-Session": "label-session"}
        with mock.patch.dict(base.VISION, {**LABEL, "best_before": "9 months"}):
            c.post("/api/inventory/scan", json={"images": [JPEG]}, headers=head)
        with mock.patch.object(base.sv, "parse_json", side_effect=ValueError("Asha 12/03/26")):
            c.post("/api/inventory/scan", json={"images": [JPEG]}, headers=head)
        seen = c.get("/api/trace", headers=head).json()
        self.assertEqual([(e["product"], e["sent"], e["ok"]) for e in seen], [("Vision", "A label was read.", ok) for ok in (True, True, False, False)])
        self.assertIsNotNone(seen[0]["ms"])
        for word in ("Asha", "urmeric", "12/03", "2026", "500", "months", "Read this"):
            self.assertNotIn(word, json.dumps([{**e, "ms": 0, "id": 0} for e in seen]))
        c.post("/api/watch", json={"lang": "en-IN", "recipe_id": "tea", "step": 0, "frames": [base.IMG]}, headers=head)
        self.assertIn("onion is golden", json.dumps(c.get("/api/trace", headers=head).json()))       # everything else is shown as before

    TABLE = {"per": "100 g", "energy": "354 kcal", "protein": "7.8 g", "carbs": "64.9 g", "sugars": "3.2 g", "added": "0 g", "fat": "9.9 g", "saturated": "3.1 g",
             "trans": "<0.1 g", "fibre": "21.1 g", "cholesterol": "0 mg", "sodium": "38 mg", "calcium": "", "unclear": []}

    def test_nutrition_table(self):
        out = labels.nutrition(self.TABLE)
        self.assertEqual((out["per"], out["unit"], out["less"], out["unsure"]), (100, "g", ["trans"], []))
        self.assertEqual(out["rows"], {"energy": 354, "protein": 7.8, "carbs": 64.9, "sugars": 3.2, "added": 0, "fat": 9.9, "saturated": 3.1, "trans": 0.1,
                                       "fibre": 21.1, "cholesterol": 0, "sodium": 38})
        for key, printed, want in (("energy", "1481 kJ", 354), ("energy", "1481 kJ / 354 kcal", 354), ("sodium", "0.038 g", 38), ("calcium", "1,200 mg", 1200), ("fat", "9,9 g", 9.9)):
            self.assertEqual(labels.nutrition({**self.TABLE, key: printed})["rows"][key], want, printed)

    def test_a_number_that_is_not_clear_is_left_out_and_doubted(self):
        for key, printed in (("protein", "7.? g"), ("protein", "7.8"), ("protein", "354 kcal"), ("energy", "12 g"), ("protein", "7.8 g 16 g"), ("fat", "990 g"), ("sodium", "38%")):
            out = labels.nutrition({**self.TABLE, key: printed})
            self.assertNotIn(key, out["rows"], printed)
            self.assertIn(key, out["unsure"], printed)
        self.assertNotIn("protein", labels.nutrition({**self.TABLE, "unclear": ["protein"]})["rows"])
        self.assertEqual(labels.nutrition({**self.TABLE, "saturated": "12 g"})["unsure"], ["fat", "saturated"])          # more than all the fat
        self.assertEqual(labels.nutrition({**self.TABLE, "energy": "54 kcal"})["unsure"], ["energy", "protein", "carbs", "fat"])   # does not add up
        for junk in ({}, None, [], "x", {**self.TABLE, "per": ""}, {**self.TABLE, "per": "1 serving"}, {"per": "100 g", "energy": "354 kcal"}, {k: [1] for k in self.TABLE}):
            self.assertIsNone(labels.nutrition(junk), junk)

    def test_the_table_comes_with_the_label_and_never_costs_it(self):
        def see(table):
            return lambda prompt, question, images: table() if "nutrition" in question else LABEL
        with mock.patch.object(labels.sv, "see", side_effect=see(lambda: self.TABLE)):
            self.assertEqual(self.scan([JPEG] * 4).json()["nutrition"]["rows"]["protein"], 7.8)
        def broken(): raise RuntimeError("busy")
        with mock.patch.object(labels.sv, "see", side_effect=see(broken)):
            out = self.scan().json()
        self.assertEqual((out["name"], out["size"], out["nutrition"]), ("Turmeric powder", 500, None))

    def test_an_answer_that_is_not_json_leaves_the_form_empty(self):
        with mock.patch.object(labels.sv, "see", side_effect=ValueError("The model did not return JSON")):
            out = self.scan()
        self.assertEqual((out.status_code, out.json()["name"]), (200, ""))

    def test_no_credits_is_said(self):
        with mock.patch.object(labels.sv, "see", side_effect=labels.sv.NoCredits()):
            self.assertEqual(self.scan().status_code, 402)

    def test_too_many_too_large_or_no_pictures(self):
        base.SEEN.clear()
        large = base64.b64encode(b"\xff\xd8\xff" + b"0" * 1_200_000).decode()
        for images in ([], [JPEG] * 5, [large], [""], ["not base64!"], [base64.b64encode(b"<svg>").decode()], ["https://example.com/a.jpg"]):
            self.assertEqual(self.scan(images).status_code, 422)
        self.assertEqual(self.scan(lang="xx").status_code, 400)
        self.assertEqual(c.post("/api/inventory/scan", content=b"0" * (main.MAX_UPLOAD + 1)).status_code, 413)
        self.assertEqual(base.SEEN, [])                              # none of these cost anything

    def test_nothing_is_kept(self):
        with store.db() as con:
            before = list(con.iterdump())
        with mock.patch.dict(base.VISION, LABEL):
            self.scan()
        with store.db() as con:
            keep = [line for line in con.iterdump() if '"spent"' not in line and "Asha" in line]
        self.assertEqual(keep, [])
        self.assertTrue(before)


# ---- static/stock.js: its lists are plain JSON, so they can be read here ----
SOURCE = (config.ROOT / "static" / "stock.js").read_text(encoding="utf-8")


def rows(name):
    body = re.search(rf"const {name} = \[\n(.*?)\n  \];", SOURCE, re.S)[1]
    return json.loads("[" + body + "]")


PRODUCTS = {name: {"cat": cat, "unit": unit, "week": week, "size": size, "line": line, "also": also.split(", "), **more}
            for name, cat, unit, week, size, line, more, also in rows("PRODUCTS")}
GROUPS = {"whole spices", "tempering spices", "mixed vegetables", "cooked dal water"}
WATER = {"water", "hot water"}


def singular(word):
    word = re.sub(r"leaves$", "leaf", word)
    word = re.sub(r"ies$", "y", word) if word.endswith("ies") else re.sub(r"(?<=[ox])es$", "", word) if re.search(r"[ox]es$", word) else re.sub(r"(?<![su])s$", "", word) if len(word) > 3 else word
    return "chilli" if word == "chilly" else word


def plain(text):
    return " ".join(singular(w) for w in re.findall(r"[^\W_]+", text.lower()))


NAMES = {plain(n): name for name, p in PRODUCTS.items() for n in [name, *p["also"]]}
AMOUNT = re.compile(r"^(?P<n>\d+ and (?:a half|a quarter|three quarters?)|three quarters?|one third|two thirds|half|quarter|\d+(?:\.\d+)?|a few|a)?\s*(?P<unit>cups?|tbsp|tsp|g|pinch|handful|strands|packets)?\b\s*(?:of )?(?P<rest>.*)$")
NUMBER = {"half": .5, "quarter": .25, "three quarters": .75, "three quarter": .75, "one third": 1 / 3, "two thirds": 2 / 3, "a": 1, "a few": 3}


def named(words):
    """The product at the end of these words, without what was done to it."""
    words = re.sub(r"\b(cooked|chopped|sliced|cubed|crushed|grated|slit|peeled)\b", " ", words)
    said = plain(words).split()
    return next((NAMES[" ".join(said[i:])] for i in range(len(said)) if " ".join(said[i:]) in NAMES), None)


def line_products(line):
    """[(product, grams)] for a line of a built-in recipe; much simpler than read() in stock.js, to check it from outside."""
    line = re.sub(r"\([^)]*\)", "", line)
    m = AMOUNT.match(line)
    rest, said = m["rest"], m["n"] or ""
    if rest.split(",")[0] in WATER or rest.split(":")[0] in GROUPS:
        return []
    n = int(said.split()[0]) + (.5 if "half" in said else .75 if "three" in said else .25) if " and " in said else NUMBER.get(said) or float(said or 0)
    parts = [p for part in re.split(r",| and ", rest) if (p := next((x for alt in part.split(" or ") if (x := named(alt))), None))]
    if not parts:
        return [(None, 0)]
    out = []
    for name in parts:
        p, unit = PRODUCTS[name], (m["unit"] or "").rstrip("s")
        cup = p.get("cup") or p.get("tsp", 0) * 48
        tsp = p.get("tsp") or cup / 48
        one = p.get("each") or p.get("pc")
        grams = {"cup": cup, "tbsp": tsp * 3, "tsp": tsp, "g": 1, "pinch": tsp / 12, "handful": cup / 4, "strand": p.get("each", 0), "packet": p.get("pack", 0), "": one or 0}[unit] * n if n else p["line"]
        if re.match(r"\d+ small ", line):
            grams *= .4                                              # a dozen small ones are baby potatoes or little onions
        out.append((name, grams))
    return out


class StockListTests(unittest.TestCase):
    def test_the_list_is_complete(self):
        self.assertEqual({p["cat"] for p in PRODUCTS.values()}, set(labels.CATS))
        self.assertEqual(re.search(r"const CATS = \[([^\]]*)\]", SOURCE)[1].replace("'", "").split(", "), list(labels.CATS))
        for name, p in PRODUCTS.items():
            self.assertIn(p["unit"], ("g", "ml", "pc"), name)
            self.assertTrue(all(p[k] > 0 for k in ("week", "size", "line", "keep")), name)
            self.assertTrue(p["unit"] != "ml" or "d" in p, f"{name}: ml needs the weight of one")
            self.assertTrue(p["unit"] != "pc" or "pc" in p, f"{name}: pieces need the weight of one")
            self.assertEqual(p.get("bunch", p.get("pc")), p.get("pc"), f"{name}: one is a bunch")
            self.assertTrue(p.keys() & {"cup", "tsp", "each", "pc"}, name)
            self.assertLessEqual(set(p.get("or", [])), set(PRODUCTS), name)
            if "d" in p and "cup" in p:                              # the same cup, weighed in two ways
                self.assertAlmostEqual(p["cup"] / 240, p["d"], delta=.05, msg=name)

    def test_no_name_means_two_things(self):
        seen = {}
        for name, p in PRODUCTS.items():
            for n in [name, *p["also"]]:
                self.assertEqual(seen.setdefault(plain(n), name), name, n)

    def test_what_people_say_is_known(self):
        for said, name in {"dahi": "Curd", "haldi": "Turmeric powder", "jeera": "Cumin seeds", "dhania": "Coriander powder", "mirchi": "Red chilli powder", "atta": "Atta",
                           "besan": "Besan", "Amul butter": "Butter", "toned milk": "Milk", "sunflower oil": "Cooking oil", "namak": "Salt", "chawal": "Rice", "idli rice": "Idli rice",
                           "instant coffee": "Instant coffee", "filter coffee": "Coffee powder", "raw banana": "Raw bananas", "ripe banana": "Bananas"}.items():
            self.assertEqual(named(said), name, said)

    def test_every_line_of_every_recipe_is_water_or_a_known_product_in_a_sane_amount(self):
        for r in RECIPES:
            for line in r["ingredients"]:
                for name, grams in line_products(line):
                    self.assertIsNotNone(name, f"{r['id']}: {line}")
                    self.assertGreater(grams, 0, f"{r['id']}: {line}")
                    p = PRODUCTS[name]
                    most = {"masala": 25, "oils": 60, "dryfruits": 80}.get(p["cat"], 1000)
                    self.assertLessEqual(grams, most, f"{r['id']}: {line} is {grams} g")
                    pack = p["size"] * (p["pc"] if p["unit"] == "pc" else p.get("d", 1))
                    self.assertLessEqual(grams, pack * 1.1, f"{r['id']}: {line} is more than a usual pack")

    def test_the_groups_are_made_of_known_products(self):
        body = re.search(r"const GROUPS = \{(.*?)\n  \};", SOURCE, re.S)[1]
        for names in re.findall(r"\[([^\]]*)\]", body):
            self.assertLessEqual(set(re.findall(r"'([^']+)'", names)), set(PRODUCTS))

    def test_the_example_kitchen(self):
        packs = rows("EXAMPLE")
        self.assertGreaterEqual(len(packs), 45)
        self.assertEqual({PRODUCTS[name]["cat"] for name, *_ in packs}, set(labels.CATS))
        past, soon = set(), set()
        for name, *all_ in packs:
            for size, left, made, good, bought in all_:
                self.assertTrue(0 <= left <= size and bought >= 0 and (made is None or made >= bought), name)
                if left and good < 0:
                    past.add(name)
                elif left and good <= (4 if PRODUCTS[name]["cat"] in ("vegetables", "fruits", "dairy") else 7):
                    soon.add(name)
        self.assertTrue(1 <= len(past) <= 3, past)                   # so that both signs on the shelf can be seen
        self.assertGreaterEqual(len(soon), 1)

    def test_the_example_dishes_are_the_real_recipes(self):
        body = re.search(r"const COOKED_DISHES = (\{.*?\n  \});", SOURCE, re.S)[1]
        real = {r["id"]: r["ingredients"] for r in RECIPES}
        dishes = json.loads(body)
        for rid, lines in dishes.items():
            self.assertEqual(lines, real[rid], rid)
        self.assertEqual(set(re.findall(r"'([a-z-]+)'", re.search(r"const DIARY = \{(.*?)\};", SOURCE, re.S)[1])), set(dishes))


class StartMyOwnTests(unittest.TestCase):
    def test_undo_brings_back_exactly_what_was_there(self):
        """With what was used, finished and removed, not a new example kitchen; and what the cook adds in between stays."""
        code = """
const kept = {}, localStorage = { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v); }, removeItem: k => { delete kept[k]; } };
const window = { addEventListener() {}, dispatchEvent() {} }, addEventListener = () => {}, dispatchEvent = () => {}, document = { addEventListener() {} };
""" + SOURCE + """
const all = () => JSON.stringify(Stock.all());
Stock.example(); Stock.add({ name: 'Ragi flour', cat: 'grains', unit: 'g', size: 500 });
const item = Stock.all().find(i => i.sample && i.packs.some(p => p.left > 100)), pack = item.packs.find(p => p.left > 100);
Stock.changePack(item.id, pack.id, { left: 7 }); Stock.remove(Stock.all().find(i => i.sample && i.id !== item.id).id);
const before = all(), was = Stock.clear(), left = Stock.all().map(i => i.name);
Stock.unclear(was); const same = all() === before;
const again = Stock.clear(); Stock.add({ name: 'Jaggery', cat: 'more', unit: 'g', size: 250 }); Stock.unclear(again);
console.log(JSON.stringify({ left, same, used: Stock.get(item.id).packs.find(p => p.id === pack.id).left, added: Stock.all().filter(i => /jaggery/i.test(i.name) && !i.sample).length }));
"""
        out = subprocess.run(["node", "-"], input=code, capture_output=True, text=True, timeout=30)
        self.assertEqual(out.returncode, 0, out.stderr[-800:])
        self.assertEqual(json.loads(out.stdout), {"left": ["Ragi flour"], "same": True, "used": 7, "added": 1})


if __name__ == "__main__":
    unittest.main()
