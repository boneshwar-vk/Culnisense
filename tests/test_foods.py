"""What goes into the pan in which step (app/foods.py), for our own dishes by hand and for others by their words."""
import re
import unittest

import tests.test_app  # noqa: F401, first: it says which database the app gets
from fastapi.testclient import TestClient
from unittest import mock

from app import brain, foods, store
from app.main import app
from app.recipes_data import ADDS, BOILOVER, RECIPES

FRAME = "data:image/jpeg;base64,AAAA"
SERVED = {("misal-pav", "8 pav"), ("peri-peri-aloo-paratha", "1 cup curd, to serve")}      # stands beside the plate, never in the pan
OWN = {"id": "custom-1", "name": "Egg fried rice", "missing": [], "ingredients": ["2 cups cooked rice", "3 eggs", "1/2 cup quinoa crisps", "salt and pepper to taste",
       "2 tbsp vegetable oil", "1 red onion, diced", "1 cup milk, optional"],
       "steps": [{"do": d, "look_for": "", "warn_if": w, "minutes": 1} for d, w in (
           ("Chop the onion and beat the eggs.", ""), ("Heat half the oil. Add the onion and fry until the eggs are set.", "heavy smoke"),
           ("Pour in the eggs. When the rice is hot, stir in the quinoa crisps.", ""), ("Add the rice, salt and pepper and the rest of the oil.", ""), ("Bring the milk to a boil.", ""))]}


class Foods(unittest.TestCase):
    def ids(self, recipe):
        return [[i for i, *_ in step] for step in foods.adds(recipe)]

    def test_every_dish_says_what_goes_in(self):
        self.assertEqual(set(ADDS), {r["id"] for r in RECIPES})
        for r in RECIPES:
            steps = foods.adds(r)
            self.assertEqual(len(steps), len(r["steps"]), r["id"])
            for step in steps:
                self.assertEqual(len({i for i, *_ in step}), len(step), r["id"])
                self.assertTrue(all(0 <= line < len(r["ingredients"]) for *_, line in step))
            used = {line for step in steps for *_, line in step}
            left = {(r["id"], x) for n, x in enumerate(r["ingredients"]) if n not in used}
            self.assertLessEqual(left, SERVED)

    def test_the_words_for_a_food(self):
        for i, (name, look, _) in foods.FOODS.items():
            self.assertRegex(i, r"^[a-z0-9]{1,16}$")
            self.assertTrue(name[0].isupper() and len(look) <= 120, i)
        hidden = re.compile(r"^(sugar|salt|sweet|jaggery|hing)")               # as HIDDEN in static/chef.js
        self.assertEqual({i for i in foods.FOODS if hidden.match(i)}, {"sugar", "salt", "saltrock", "saltblack", "jaggery", "hing"})
        self.assertEqual([i for i, *_ in foods.in_line("5 cloves garlic, sliced")], ["garlic"])
        self.assertEqual([i for i, *_ in foods.in_line("1 cup rajma, soaked in plenty of water")], ["rajma"])
        self.assertEqual([i for i, *_ in foods.in_line("salt and black pepper")], ["salt", "pepper"])

    def test_other_recipes_are_read(self):
        self.assertEqual(self.ids(OWN), [["egg"], ["oil", "onion"], ["egg", "quinoacrisps"], ["rice", "salt", "pepper", "oil"], ["milk"]])
        same = more = missed = 0
        for r in RECIPES:                              # against what was written by hand
            for hand, words in zip(foods.written(r), foods.read(r)):
                a, b = {x[0] for x in hand}, {x[0] for x in words}
                same, more, missed = same + len(a & b), more + len(b - a), missed + len(a - b)
        self.assertGreater(same / (same + missed), .93)
        self.assertGreater(same / (same + more), .97)
        for strange in ({"ingredients": ["", "½", "உப்பு", "1 kg"], "steps": [{"do": "அடுப்பை பற்றவை"}]}, {"ingredients": [], "steps": [{"do": "Add salt."}]}):
            self.assertEqual(foods.adds({"id": "custom-2", **strange}), [[]])

    def test_what_can_boil_over(self):
        for r in RECIPES:
            for s in r["steps"]:
                self.assertEqual(foods.rises(r, s), s["warn_if"] == BOILOVER, (r["id"], s["do"]))
        self.assertEqual([foods.rises(OWN, s) for s in OWN["steps"]], [False] * 4 + [True])

    def test_the_page_gets_it(self):
        store.save_recipe(OWN)
        c = TestClient(app)
        tea = c.get("/api/recipes/tea?lang=en-IN").json()["steps"]
        self.assertEqual(tea[1]["adds"], [{"id": "tea", "name": "Tea leaves", "line": 2}, {"id": "sugar", "name": "Sugar", "line": 3}])
        self.assertTrue(tea[2]["rises"])
        self.assertEqual(c.get("/api/recipes/custom-1?lang=en-IN").json()["steps"][2]["adds"][1], {"id": "quinoacrisps", "name": "Quinoa crisps", "line": 2})

    def see(self, answer, **body):
        with mock.patch("app.sarvam_api.see", return_value=answer) as eyes:
            r = TestClient(app).post("/api/added", json={"lang": "en-IN", "frames": [FRAME] * 3, **body})
        self.assertEqual(r.status_code, 200, r.text)
        return r.json(), eyes

    def test_a_look_at_what_is_added(self):
        yes = {"held": "sugar", "held_id": "sugar", "now": "held", "added": [], "in_pan": [], "sure": "high"}
        tea = {"recipe_id": "tea", "step": 1, "left": ["sugar", "gold"]}
        out, eyes = self.see(yes, **tea, shown="sugar")
        self.assertEqual({k: out[k] for k in ("held_id", "guessed", "sure", "added", "gone")}, {"held_id": "sugar", "guessed": False, "sure": "high", "added": [], "gone": ""})
        text, frames = eyes.call_args[0][1:3]
        self.assertRegex(text, r"^Needed now: sugar = [^;]+\nAlso in the kitchen: water = .*tea = .*\nHeld a moment ago: sugar$")
        self.assertEqual(len(frames), 3)
        self.assertEqual(self.see({**yes, "now": "went in"}, **tea)[0], {"held": "", "held_id": "", "guessed": False, "sure": "high", "in_pan": [], "added": ["sugar"], "gone": "in", "other": ""})
        self.assertEqual(self.see({**yes, "now": "taken away"}, **tea)[0]["gone"], "back")
        out = self.see({"held": "", "held_id": "none", "now": "none", "added": ["sugar"], "in_pan": ["sugar"], "sure": "high"}, **tea)[0]
        self.assertEqual((out["added"], out["in_pan"]), ([], []))                                     # white bubbles were once taken for sugar
        out = self.see({**yes, "now": "went in", "sure": "low", "added": ["sugar"]}, **tea)[0]
        self.assertEqual(out["added"], [])
        out = self.see({**yes, "held": "white grains", "held_id": "other", "guess": "sugar", "now": "going in", "added": ["sugar"]}, **tea)[0]
        self.assertEqual((out["held_id"], out["guessed"], out["added"]), ("sugar", True, []))
        out = self.see({**yes, "held": "milk", "held_id": "milk", "now": "going in"}, **tea)[0]
        self.assertEqual((out["held_id"], out["other"], out["added"]), ("other", "milk", []))         # it belongs to a later step
        self.assertEqual(self.see(yes, recipe_id="tea", step=3), (brain.NOTHING_ADDED, mock.ANY))     # nothing goes in here, so nobody is asked
        self.assertEqual(self.see(yes, recipe_id="tea", step=1, left=[])[0], brain.NOTHING_ADDED)

    def test_what_looks_the_same_is_asked(self):
        salt = {"held": "white powder", "held_id": "salt", "now": "held", "added": [], "in_pan": [], "sure": "high"}
        out = self.see(salt, recipe_id="poha", step=3, left=["salt", "lemon"])[0]                     # the sugar is in the same dish
        self.assertEqual((out["held_id"], out["guessed"], out["sure"]), ("salt", True, "medium"))
        self.assertFalse(self.see(salt, recipe_id="upma", step=3, left=["salt"])[0]["guessed"])
        garam = {**salt, "held_id": "garam"}
        self.assertTrue(self.see(garam, recipe_id="aloo-gobi", step=4)[0]["guessed"])                 # next to the amchur
        self.assertFalse(self.see(garam, recipe_id="aloo-gobi", step=4, left=["garam", "leaves"])[0]["guessed"])

    def test_wrong_requests(self):
        c = TestClient(app)
        for body, code in (({"recipe_id": "tea", "step": 9}, 400), ({"recipe_id": "gold", "step": 0}, 404), ({"recipe_id": "tea", "step": 0, "left": ["NO!"]}, 422), ({"items": {}}, 422)):
            self.assertEqual(c.post("/api/added", json={"lang": "en-IN", "frames": [FRAME], **body}).status_code, code, body)
