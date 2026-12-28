"""The home page and the page of one dish: what they say must be what the app cooks, and every picture they name must exist."""
import json
import re
import unittest

from app import pages
from app.config import ROOT
from app.recipes_data import RECIPES

HERE = ROOT / "static" / "landing"
HOME = (HERE / "index.html").read_text(encoding="utf-8")
RECIPE = {r["id"]: r for r in RECIPES}
DISHES = pages.dishes()
TOGETHER = {"veg-biryani": [[0], [1], [2], [3], [4, 5, 6], [7]],
            "pav-bhaji": [[0], [1], [2], [3], [4, 5], [6]],
            "veg-thukpa": [[0], [1], [2, 3], [4, 5], [6]],
            "aloo-chaat": [[0, 1], [2, 3], [4], [5]]}      # recipe steps that share one step of the page


class Landing(unittest.TestCase):
    def test_it_leads_to_the_app(self):
        for dish in DISHES:
            self.assertIn(f'id="try" href="/app/{dish}"', pages.dish_page(dish))
            self.assertIn(f'href="/dishes/{dish}"', HOME)
        app = (ROOT / "static" / "app.js").read_text(encoding="utf-8")
        opened = re.search(r"if \(\[([^\]]+)\]\.includes\(page\)\)", app).group(1)
        for page in re.findall(r"/app\?open=(\w+)", HOME):                      # each page the menu names can be opened
            self.assertIn(f"'{page}'", opened)

    def test_home_has_six_kitchens_and_the_makers(self):
        self.assertEqual(re.findall(r'<b class="go">(\w+)</b>', HOME), ["North", "South", "Jain", "Northeast", "West", "Chaat"])
        self.assertEqual(re.findall(r'href="/dishes/([^"]+)" aria-label="(\w+):', HOME), [(d, v["kitchen"]) for d, v in DISHES.items()])
        for ring in re.findall(r'class="ring".*?</span>', HOME, re.S):          # six round every dish
            self.assertEqual(ring.count("<img"), 6)
        self.assertGreaterEqual(HOME.count("<details>"), 5)
        every = "".join(pages.dish_page(d) for d in DISHES)
        self.assertNotIn("{{", every)
        for name in ("Sethu Mathavan", "Boneshwar"):
            self.assertIn(name, HOME)
        for src in re.findall(r'src="/static/([^"]+)"', HOME + every) + re.findall(r'href="/static/([^"]+)"', HOME + every):
            self.assertTrue((ROOT / "static" / src).exists(), src)
        for link in re.findall(r'href="#(\w+)"', HOME):
            self.assertIn(f'id="{link}"', HOME)

    def test_the_steps_are_the_ones_in_the_app(self):
        for dish, d in DISHES.items():
            with self.subTest(dish):
                steps = RECIPE[dish]["steps"]
                groups = TOGETHER.get(dish) or [[i] for i in range(len(steps))]
                self.assertEqual(sum(groups, []), list(range(len(steps))))
                self.assertEqual([s["minutes"] for s in d["steps"]], [sum(steps[i]["minutes"] for i in g) for g in groups])
                self.assertEqual(d["name"], RECIPE[dish]["name"])
                self.assertEqual(len(d["stages"]), len(d["steps"]))
                self.assertLess(max(p["step"] for p in d["parts"]), len(d["steps"]))

    def test_the_ingredients_are_the_ones_in_the_app(self):
        short = lambda w: re.sub(r"(oes|es|s)$", "", w)
        words = lambda text: {short(w) for w in re.findall(r"[a-z]+", text.lower())}
        number = lambda text: re.findall(r"\d+|half|quarter", text.lower().replace("½", " half").replace("a half", "half"))
        for dish, d in DISHES.items():
            lines = RECIPE[dish]["ingredients"]
            for p in d["parts"]:
                with self.subTest(dish=dish, part=p["label"]):
                    mine = [x for x in lines if words(p["label"]) & words(x)]
                    self.assertTrue(mine)
                    self.assertLessEqual(set(number(p["amount"])), set(number(" ".join(mine))))
            shown = words(" ".join([p["label"] for p in d["parts"]] + [d["rest"]]))
            for line in lines:                                                      # nothing of the recipe is left out
                self.assertTrue(shown & words(line), f"{dish}: {line}")

    def test_every_piece_has_its_picture(self):
        script = (HERE / "dish.js").read_text(encoding="utf-8")
        kit = {k: re.findall(r"\['([a-z0-9]+)', ", v) for k, v in re.findall(r"^    (\w+): (\[\['.*\]\]),?$", script, re.M)}
        for dish, d in DISHES.items():
            with self.subTest(dish):
                cells = json.loads((HERE / dish / "pieces.json").read_text())
                need = {pic for p in d["parts"] for pic in kit[p["key"]]} | {a["pic"] for a in d.get("again", []) if "pic" in a}
                need |= {"empty", "bowl", d["drain"], *d["stages"]}
                self.assertFalse(need - set(cells))
                for sheet in {c["sheet"] for c in cells.values()}:
                    for end in (".webp", "-depth.webp"):
                        self.assertTrue((HERE / dish / (sheet + end)).exists(), sheet + end)

    def test_it_stays_light(self):
        weigh = lambda files: sum(f.stat().st_size for f in files if f.is_file())
        for dish in DISHES:
            self.assertLess(weigh((HERE / dish).iterdir()), 1_100_000, dish)
        self.assertLess(weigh(HERE.glob("home/*")) + weigh(HERE.glob("*/home.webp")), 700_000)


class Tea(unittest.TestCase):
    """The second dish with a page: the same way in, and the recipe of the app."""
    PAGE = (HERE / "tea.html").read_text(encoding="utf-8")

    def test_home_leads_to_it_and_it_leads_on(self):
        self.assertIn('href="/dishes/tea"', HOME)
        self.assertIn('id="try" href="/app/tea"', self.PAGE)               # normal cooking
        self.assertIn('href="/ar/tea"', self.PAGE)                         # or in AR
        from app import pages
        self.assertIn('href="/ar/paneer-butter-masala"', pages.dish_page("paneer-butter-masala"))
        for src in re.findall(r'(?:src|href)="/static/([^"]+)"', self.PAGE):
            self.assertTrue((ROOT / "static" / src).exists(), src)

    def test_the_recipe_is_the_one_in_the_app(self):
        tea = next(r for r in RECIPES if r["id"] == "tea")
        self.assertEqual([int(m) for m in re.findall(r'class="min">(\d+) minutes', self.PAGE)], [s["minutes"] for s in tea["steps"]])
        shown = {f"{amount} {name}".lower() for name, amount in re.findall(r"<b>([^<]+)</b><span>([^<]+)</span>", self.PAGE)}
        self.assertEqual(shown, set(tea["ingredients"]))


if __name__ == "__main__":
    unittest.main()
