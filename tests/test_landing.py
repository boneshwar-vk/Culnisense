"""The home page and the page of one dish: what they say must be what the app cooks, and every picture they name must exist."""
import json
import re
import unittest

from app.config import ROOT
from app.recipes_data import RECIPES

HERE = ROOT / "static" / "landing"
HOME = (HERE / "index.html").read_text(encoding="utf-8")
PAGE = (HERE / "dish.html").read_text(encoding="utf-8")
DISH = next(r for r in RECIPES if r["id"] == "paneer-butter-masala")


class Landing(unittest.TestCase):
    def test_it_leads_to_the_app(self):
        self.assertIn('id="try" href="/app?dish=paneer-butter-masala"', PAGE)
        self.assertIn('href="/dishes/paneer-butter-masala"', HOME)
        app = (ROOT / "static" / "app.js").read_text(encoding="utf-8")
        opened = re.search(r"if \(\[([^\]]+)\]\.includes\(page\)\)", app).group(1)
        for page in re.findall(r"/app\?open=(\w+)", HOME):                      # each page the menu names can be opened
            self.assertIn(f"'{page}'", opened)

    def test_home_has_six_kitchens_and_the_makers(self):
        self.assertEqual(re.findall(r'<b class="go">(\w+)</b>', HOME), ["North", "South", "Jain", "Northeast", "West", "Chaat"])
        self.assertGreaterEqual(HOME.count("<details>"), 5)
        for name in ("Sethu Mathavan", "Boneshwar"):
            self.assertIn(name, HOME)
        for src in re.findall(r'src="/static/([^"]+)"', HOME + PAGE) + re.findall(r'href="/static/([^"]+)"', HOME + PAGE):
            self.assertTrue((ROOT / "static" / src).exists(), src)
        for link in re.findall(r'href="#(\w+)"', HOME):
            self.assertIn(f'id="{link}"', HOME)

    def test_the_recipe_is_the_one_in_the_app(self):
        self.assertEqual(len(re.findall(r'data-scene="s\d"', PAGE)), len(DISH["steps"]))
        self.assertEqual([int(m) for m in re.findall(r'class="min">(\d+) minutes', PAGE)], [s["minutes"] for s in DISH["steps"]])
        lines = " | ".join(DISH["ingredients"])
        for amount in ("200 g paneer", "4 tomatoes", "1 onion", "10 cashews", "2 tbsp butter", "1 tsp ginger garlic", "1 tsp Kashmiri chilli",
                       "half tsp garam masala", "3 tbsp cream", "salt"):
            self.assertIn(amount, lines)
        shown = dict(re.findall(r'data-part="(\w+)"><b>[^<]+</b><span>([^<]+)</span>', PAGE))
        self.assertEqual(shown, {"paneer": "200 g", "tomato": "4", "onion": "1", "cashew": "10", "butter": "2 tbsp", "ginger": "1 tsp paste",
                                 "chilli": "1 tsp", "garam": "half tsp", "cream": "3 tbsp", "salt": "to taste"})

    def test_every_piece_has_its_picture(self):
        cells = json.loads((HERE / "pieces.json").read_text())
        script = (HERE / "dish.js").read_text(encoding="utf-8")
        used = set(re.findall(r"\['([a-z0-9]+)', \.?\d", script)) | {"bowl"}
        self.assertFalse(used - set(cells))
        for sheet in {c["sheet"] for c in cells.values()}:
            for end in (".webp", "-depth.webp"):
                self.assertTrue((HERE / (sheet + end)).exists(), sheet + end)

    def test_it_stays_light(self):
        self.assertLess(sum(f.stat().st_size for f in HERE.rglob("*") if f.is_file()), 1_800_000)


if __name__ == "__main__":
    unittest.main()
