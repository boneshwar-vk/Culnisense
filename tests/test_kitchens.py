"""The food tags in static/kitchens.js. A wrong Jain or vrat tag is a serious mistake, so the recipes are read word by word."""
import re, unittest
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
                    "makhana-kheer", "rava-kesari", "veg-thukpa", "aloo-chaat"):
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


if __name__ == "__main__":
    unittest.main()
