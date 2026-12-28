"""The food tags in static/kitchens.js. A wrong Jain or vrat tag is a serious mistake, so the recipes are read word by word."""
import json, re, unittest
from app import config
from app.recipes_data import RECIPES

DISHES = {r["id"]: r for r in RECIPES}
SOURCE = (config.ROOT / "static" / "kitchens.js").read_text(encoding="utf-8")
LIST = {key: (dish, re.findall(r"'([^']+)'", ids)) for key, dish, ids in
        re.findall(r"key: '(\w+)'.*?dish: '([^']+)', ids: \[([^\]]*)\]", SOURCE)}

ANIMAL = r"eggs?|chicken|mutton|meat|fish|prawns?|gelatine?|honey"
ROOTS = (r"onions?|shallots?|leeks?|garlic|lasan|ginger|adrak|potato(es)?|aloo|carrots?|gajar|beets?|beetroots?|radish(es)?|mooli|"
         r"turnips?|yams?|suran|arbi|colocasia|sweet potato(es)?|tapioca|sabudana|chicory|coffee|roots?")
JAIN = re.compile(rf"\b({ANIMAL}|{ROOTS}|mixed vegetables?|cauliflower|gobi|cabbage|broccoli|brinjals?|mushrooms?|yeast|batter|pav|"
                  r"(garam|chana|biryani|misal|goda|pav bhaji|kitchen) masala|masala powder|(sambar|rasam) powder|sachets?|noodles)\b", re.I)
VRAT = re.compile(rf"\b({ANIMAL}|onions?|shallots?|leeks?|garlic|turmeric|salt|hing|mustard|rice|wheat|rava|sooji|maida|atta|flour|"
                  r"poha|vermicelli|noodles|bread|pav|oats|millet|corn|batter|dals?|besan|sev|farsan|beans?|peas|chickpeas|lentils?|sprouts|soy|"
                  r"masala|(sambar|rasam) powder|sachets?|coffee)\b", re.I)


def text(rid):
    r = DISHES[rid]
    return " / ".join([*r["ingredients"], *(s[k] for s in r["steps"] for k in ("do", "look_for"))])


class KitchenTests(unittest.TestCase):
    def test_every_list_is_complete_and_its_cover_comes_first(self):
        self.assertEqual({k: dish for k, (dish, _) in LIST.items()}, {
            "south": "veg-biryani", "north": "paneer-butter-masala", "jain": "sev-tameta", "west": "misal-pav", "east": "alur-dom",
            "street": "pav-bhaji", "vrat": "vrat-aloo", "sweets": "rava-kesari"})
        self.assertEqual(list(LIST), ["south", "north", "jain", "west", "east", "street", "vrat", "sweets"])
        for key, (dish, ids) in LIST.items():
            self.assertEqual(ids[0], dish, key)
            self.assertEqual(len(ids), len(set(ids)), key)
            self.assertLessEqual(set(ids), set(DISHES), key)

    def test_the_regions_agree_with_the_recipes(self):
        for key, region in (("south", "South"), ("north", "North"), ("west", "West"), ("east", "East")):
            self.assertEqual(set(LIST[key][1]), {r["id"] for r in RECIPES if r["region"] == region}, key)

    def test_nothing_forbidden_in_a_jain_dish(self):
        for rid in LIST["jain"][1]:
            self.assertEqual(DISHES[rid]["diet"], "vegetarian", rid)
            self.assertIsNone(JAIN.search(text(rid)), f"{rid}: {JAIN.search(text(rid))}")

    def test_nothing_forbidden_in_a_vrat_dish(self):
        for rid in LIST["vrat"][1]:
            self.assertEqual(DISHES[rid]["diet"], "vegetarian", rid)
            self.assertIsNone(VRAT.search(text(rid)), f"{rid}: {VRAT.search(text(rid))}")

    def test_no_flame_is_left_on_while_the_cook_is_busy_elsewhere(self):
        for rid in ("veg-biryani", "sev-tameta", "misal-pav", "pav-bhaji", "alur-dom", "cholar-dal", "begun-bhaja", "vrat-aloo", "sabudana-khichdi",
                    "makhana-kheer", "rava-kesari", "veg-thukpa", "aloo-chaat", "laban-bun", "lazy-momos", "jhalmuri", "peri-peri-aloo-paratha",
                    "rajma-masala", "soya-chunk-masala", "moong-dal-chilla", "palak-paneer"):
            off = False
            for step in DISHES[rid]["steps"]:
                do = step["do"]
                if re.search(r"(another|small|flat) pan|\b(take|lift)\b.* out\b|before eating|^serve", do, re.I):
                    self.assertRegex(do, r"[Tt]urn off", f"{rid}: {do}")
                if off and re.search(r"\b(boil|simmer|roast)\b", do, re.I):
                    self.assertRegex(do, r"[Ll]ight the flame", f"{rid}: {do}")
                off = "turn off" in do.lower() or off and "light the flame" not in do.lower()
                off = off and not re.search(r"(another|small|flat) pan", do)      # that one is on

    def test_the_word_lists_catch_what_they_should(self):
        for rid in ("dal-tadka", "poha", "masala-chai", "aloo-jeera", "rasam", "plain-dosa", "cabbage-poriyal", "vegetable-pulao", "omelette",
                    "sabudana-khichdi", "vrat-aloo", "filter-coffee", "begun-bhaja", "cholar-dal", "alur-dom", "misal-pav", "pav-bhaji", "veg-biryani",
                    "veg-thukpa", "aloo-chaat"):
            self.assertIsNotNone(JAIN.search(text(rid)), rid)
        for rid in ("khichdi", "aloo-jeera", "sweet-pongal", "semiya-payasam", "rava-kesari", "lemon-rice", "sev-tameta", "vegetable-maggi", "veg-biryani",
                    "veg-thukpa", "aloo-chaat"):
            self.assertIsNotNone(VRAT.search(text(rid)), rid)

    def test_thukpa_and_aloo_chaat_can_be_found_and_are_vegetarian(self):
        for rid in ("veg-thukpa", "aloo-chaat"):
            self.assertIn(rid, LIST["street"][1])
            self.assertEqual(DISHES[rid]["diet"], "vegetarian", rid)
            self.assertIsNone(re.search(rf"\b({ANIMAL})\b", text(rid), re.I), rid)

    def test_every_step_can_be_used(self):
        self.assertEqual(len(DISHES), len(RECIPES), "an id is used twice")
        for r in RECIPES:
            for s in r["steps"]:
                self.assertGreater(s["minutes"], 0, r["id"])
                self.assertNotIn("smell", s["look_for"], r["id"])      # a camera cannot judge it


class ExploreTests(unittest.TestCase):
    """static/explore.json: the shelves of the search page and the protein in one serving."""
    def setUp(self):
        said = json.loads((config.ROOT / "static" / "explore.json").read_text(encoding="utf-8"))
        self.shelves, self.protein = {s["key"]: s["ids"] for s in said["shelves"]}, said["protein"]
        self.titles = [s["title"] for s in said["shelves"]]

    def test_the_shelves_are_real_dishes(self):
        self.assertEqual(list(self.shelves)[:2], ["trending", "protein"])
        texts = json.loads((config.ROOT / "static" / "strings.json").read_text(encoding="utf-8"))["en"]
        for title in self.titles:
            self.assertIn(title, texts)
        for key, ids in self.shelves.items():
            self.assertGreaterEqual(len(ids), 5, key)
            self.assertEqual(len(ids), len(set(ids)), key)
            self.assertLessEqual(set(ids), set(DISHES), key)

    def test_every_dish_has_its_protein_and_only_the_strong_ones_are_called_so(self):
        self.assertEqual(set(self.protein), set(DISHES))
        for rid, grams in self.protein.items():
            self.assertTrue(isinstance(grams, int) and 0 < grams < 40, rid)
        for rid in self.shelves["protein"]:
            self.assertGreaterEqual(self.protein[rid], 10, rid)      # about a fifth of what an adult needs in a day
            self.assertRegex(" ".join(DISHES[rid]["ingredients"]), r"\b(dal|rajma|chickpeas|besan|soya|paneer|eggs)\b", rid)

    def test_the_shelves_keep_their_word(self):
        for rid in self.shelves["quick"]:
            self.assertLessEqual(DISHES[rid]["ahead"] + sum(s["minutes"] for s in DISHES[rid]["steps"]), 15, rid)
        for rid in self.shelves["plain"]:
            self.assertIsNone(re.search(r"\b(onions?|garlic)\b", text(rid), re.I), rid)

    def test_rajma_is_soaked_and_boiled_hard(self):
        do = " ".join(s["do"] for s in DISHES["rajma-masala"]["steps"])
        self.assertIn("soaked", DISHES["rajma-masala"]["ingredients"][0])
        for words in ("fresh water", "pressure cooker", "twenty minutes", "no hard middle"):
            self.assertIn(words, do)


class BeforeTests(unittest.TestCase):
    """What must be soaked, boiled or fermented before the first step, and for how many people a dish is."""
    READY = re.compile(r"\b(soaked (for|overnight)|overnight|boiled|cooked|sprouted|batter)\b")

    def test_a_dish_says_what_must_be_done_first(self):
        for r in RECIPES:
            self.assertEqual(bool(r["before"]), r["ahead"] > 0, r["id"])
            self.assertIs(type(r["ahead"]), int, r["id"])
            hidden = any(self.READY.search(line) for line in r["ingredients"] if "boiled or thawed" not in line)      # peas from the freezer need no time
            self.assertEqual(hidden, r["ahead"] > 0, r["id"])

    def test_the_sentence_and_the_number_agree(self):
        for r in RECIPES:
            for n, unit in re.findall(r"(\d+|two) (minutes|hours)", r["before"]):
                minutes = (2 if n == "two" else int(n)) * (60 if unit == "hours" else 1)
                self.assertLessEqual(minutes, r["ahead"], r["id"])
                if "ight" not in r["before"]:
                    self.assertEqual(minutes, r["ahead"], r["id"])
            if "night" in r["before"] and "or 5 hours" not in r["before"]:
                self.assertGreaterEqual(r["ahead"], 8 * 60, r["id"])

    def test_it_is_ready_in_every_language(self):
        made = json.loads((config.ROOT / "app" / "translations.json").read_text(encoding="utf-8"))
        for lang, lines in made.items():
            for r in RECIPES:
                if r["before"]:
                    self.assertTrue(lines.get(r["before"]), (lang, r["id"]))
                    self.assertEqual(re.findall(r"\d+", lines[r["before"]]), re.findall(r"\d+", r["before"]), (lang, r["id"]))

    def test_how_many_it_feeds(self):
        for r in RECIPES:
            self.assertIn(r["serves"], range(1, 7), r["id"])

    def test_no_wet_thing_goes_into_very_hot_oil(self):
        steps = [s["do"] for s in DISHES["lemon-rice"]["steps"]]
        off, rice, lemon = (next(i for i, do in enumerate(steps) if word in do) for word in ("Turn off the stove and wait", "Add the rice", "squeeze the lemon"))
        self.assertTrue(off < rice <= lemon and steps[rice].index("Add the rice") < steps[rice].index("lemon"))


if __name__ == "__main__":
    unittest.main()
