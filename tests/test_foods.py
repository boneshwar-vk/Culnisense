"""What goes into the pan in which step (app/foods.py), for our own dishes by hand and for others by their words."""
import json
import re
import unittest

import tests.test_app  # noqa: F401, first: it says which database the app gets
from fastapi.testclient import TestClient
from unittest import mock

from app import brain, colloquial, config, foods, store
from app.main import app
from app.recipes_data import ADDS, BOILOVER, RECIPES

TABLE = json.loads((config.ROOT / "app" / "translations.json").read_text(encoding="utf-8"))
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

    def watch(self, answer, step=2, **more):
        with mock.patch("app.brain.sv.see", return_value={"seen": "milk", "view": "ok", "sure": "high", "status": "not_yet", "warning": "no", **answer}) as see:
            return TestClient(app).post("/api/watch", json={"lang": "en-IN", "recipe_id": "tea", "step": step, "frames": [FRAME], **more}).json(), see

    def test_the_voice_does_not_warn_of_boiling_over_before_the_milk(self):
        tea = store.get("tea")
        said = [brain.situation(tea, n, "en-IN") for n in range(4)]
        self.assertEqual(["can boil over" in x for x in said], [False, False, True, True])
        self.assertNotIn("rim", said[1])
        self.assertIn("can boil over", brain.situation(store.get("jeera-rice"), 1, "en-IN"))       # no milk in it at all: rice does boil over
        for said in colloquial.HOW.values():                                                       # the examples of style ended up in the answers
            self.assertNotRegex(said, "lower the gas|keep watching")

    def test_the_time_that_is_left_is_given_in_words(self):
        tea = store.get("tea")
        said = lambda lang, cooked: brain.situation(tea, 2, lang, pan=brain.stove_line(tea, 2, cooked, ["milk"]))
        self.assertIn('"இன்னும் ரெண்டு நிமிஷம்"', said("ta-IN", 60))
        self.assertIn('"about two more minutes"', said("en-IN", 60))
        self.assertIn('"less than a minute"', said("en-IN", 150))
        for lang, cooked in (("en-IN", 200), ("hi-IN", 60)):                                       # it is over, or the model finds the words
            self.assertNotIn("in these words", said(lang, cooked))

    def test_the_eyes_know_the_time(self):
        self.assertIn("Time: the recipe says about 3 min; it has been cooking for 1 min 40 s", self.watch({}, cooked=100)[1].call_args[0][1])
        self.assertNotIn("it has been cooking", self.watch({})[1].call_args[0][1])
        self.assertEqual(TestClient(app).post("/api/watch", json={"lang": "en-IN", "recipe_id": "tea", "step": 2, "frames": [FRAME], "cooked": -1}).status_code, 422)

    def test_milk_that_rises(self):
        for level, status, soon, warning in (("still", "not_yet", False, False), ("first bubbles", "not_yet", False, False), ("boiling", "not_yet", True, False),
                                             ("climbing", "ready", True, False), ("at the rim", "ready", True, True), ("spilled", "ready", False, True)):
            out = self.watch({"level": level})[0]
            self.assertEqual((out["status"], out["soon"], out["warning"]), (status, soon, warning), level)
        self.assertTrue(self.watch({"level": "at the rim"})[0]["listed"])
        self.assertEqual(self.watch({"level": "boiling"}, step=0)[0]["status"], "ready")            # water at a rolling boil is all this step waits for
        self.assertFalse(self.watch({"level": "boiling"}, step=0)[0]["soon"])
        self.assertIn('"level"', self.watch({})[1].call_args[0][0])

    def test_signs_that_are_not_about_the_liquid(self):
        for sign in ("noodles soft and separate in boiling water", "steam rising from the pot", "stock clear with little froth", "chickpeas in a red gravy"):
            self.assertFalse(brain.reached("boiling", sign) or brain.reached("climbing", sign), sign)

    def test_the_voice_knows_the_time_and_what_is_in(self):
        tea = store.get("tea")
        self.assertEqual(brain.stove_line(tea, 1, 90, ["tea"]), "Time left: about 30 s (the recipe says about 2 min; it has been cooking for 1 min 30 s)\n"
                         "Already in: Tea leaves. Still to go in: Sugar\n")
        self.assertIn("the time is over", brain.stove_line(tea, 1, 130, None))
        self.assertEqual(brain.stove_line(tea, 1, None, None), "")
        with mock.patch("app.brain.sv.chat_json", return_value={"intent": "next", "reply": "Add the sugar."}) as ask:
            out = brain.converse("What else do I add?", "en-IN", 1, "en-IN", tea, 1, page="cooking", pan=brain.stove_line(tea, 1, 90, ["tea"]))
            self.assertEqual((out["intent"], out["reply"]), ("question", "Add the sugar."))          # must not skip the step
            self.assertIn("Still to go in: Sugar", ask.call_args[0][1])
            self.assertEqual(brain.converse("the water is brown, move on", "en-IN", 1, "en-IN", tea, 1, page="cooking")["intent"], "next")

    def test_a_step_never_calls_the_rim_a_sign(self):
        said = brain.situation(store.get("tea"), 2, "en-IN", begins=True)
        self.assertNotIn("rim", said)
        self.assertIn("boil over", said)

    def test_a_plain_sentence_is_not_thrown_away(self):
        good, hindi = "Pour in the milk. Stay close, it can boil over.", "दूध डालिए। पास रहिए।"
        self.assertEqual((brain.spoken(good, "en-IN"), brain.spoken(f'"{good}"', "en-IN"), brain.spoken(hindi, "hi-IN")), (good, good, hindi))
        for bad, lang in (("", "en-IN"), ('{"say": "Stir', "en-IN"), ("Say: Stir it.", "en-IN"), ("Step now, stir it.", "en-IN"), ("Stir it.\nThen wait.", "en-IN"), ("Stir it. " * 60, "en-IN"),
                          ("Stir it until the", "en-IN"), (good, "hi-IN"), ("- Stir it.\n- Wait.", "en-IN")):
            self.assertEqual(brain.spoken(bad, lang), "", bad)
        tea, texts = store.get("tea"), []
        client = mock.Mock()
        client.chat.completions = lambda **k: texts.append(1) or mock.Mock(usage=None, choices=[mock.Mock(message=mock.Mock(content=self.says))])
        with mock.patch("app.sarvam_api.client", return_value=client), mock.patch("app.sarvam_api.meter"), mock.patch.object(store, "cached", side_effect=lambda key, make: make()):
            self.says = good
            self.assertEqual(brain.guide(tea, 2, "en-IN"), good)
            self.says = "Say: {nonsense"
            self.assertRaises(ValueError, brain.guide, tea, 2, "en-IN")                             # the page reads out the recipe's own words
            for foods_in, fits in (("tea leaves, sugar, milk", False), ("none", True), ("lower the flame", True)):       # the last step: everything is in already
                self.says = '{"foods": "%s", "minutes": 2, "say": "Lower the flame."}' % foods_in
                self.assertEqual(brain.guide(tea, 3, "en-IN"), "Lower the flame.") if fits else self.assertRaises(ValueError, brain.guide, tea, 3, "en-IN")
            del texts[2:]
            self.assertEqual((brain.going_in(tea, 1), brain.going_in(tea, 3)), ("2 tsp tea leaves; 2 tsp sugar", "nothing"))
            self.assertEqual(len(texts), 2)                                                         # paid once each, never twice
            self.says = "Three more minutes."
            self.assertEqual(brain.understand("How long?", "en-IN", tea, 2)["reply"], self.says)
            self.assertEqual(len(texts), 4)                                                         # here a second try may still say what it was

    def test_what_can_boil_over_in_the_cooks_own_words(self):
        for want, *do in (([1, 1, 1], "Heat the milk in a small pan on medium.", "Whisk in the cocoa until smooth.", "Keep heating. Pour into mugs."),
                          ([1, 1, 0], "Warm the milk on low flame until it is hot.", "Stir in the pepper and cook for two minutes.", "Turn off the stove and add honey."),
                          ([1], "Cook the rice and dal with the water until mushy."), ([0, 1, 0], "Put the eggs in a pan and cover with cold water.", "Bring to a boil and cook for 8 minutes.", "Cool and peel."),
                          ([1, 1, 0], "Bring a large pot of water to a boil.", "Add the pasta and cook until just soft.", "Drain. Warm the sauce with the oil."),
                          ([0, 0, 0], "Add the water and knead to a dough.", "Roll them out thin with a rolling pin. Dust with a little flour, not water.", "Cook on a hot tawa."),
                          ([0, 0, 1], "Soak the dal in water.", "Heat oil and fry the onion.", "Add the dal and water and cook until soft."), ([0, 1], "Heat a pan.", "Add the milk."),
                          ([0, 0, 0], "Beat the eggs with the milk.", "Heat butter in a pan.", "Pour in the eggs and cook until set."), ([1], "Drain the rice and cook it in four cups of water."),
                          ([0, 0], "Soak the saffron in warm milk.", "Fry the onions on medium heat."), ([1, 0], "Heat the milk but do not let it boil.", "Cool it, then stir in the curd."), ([1], "Heat water until hot.")):
            r = {"id": "custom-2", "ingredients": [], "steps": [{"do": d, "look_for": "", "warn_if": ""} for d in do]}
            self.assertEqual([int(foods.rises(r, x)) for x in r["steps"]], want, do)

    def test_the_names_that_are_read_aloud(self):
        names = {foods.RAW, *(name for name, *_ in foods.FOODS.values())}
        for lang, of in TABLE.items():
            for name in names:
                self.assertRegex(of.get(name, ""), r"^[^()\[\]/A-Za-z]+$", f"{lang} {name}")
            self.assertEqual(of[foods.RAW] == of["Rice"], lang in ("hi-IN", "pa-IN"), lang)          # one word for both there
        for lang, plural in foods.MANY.items():
            self.assertLessEqual(plural, names, lang)

    def test_raw_rice_and_plural_names(self):
        def called(dish, lang, food):
            return next(a for s in brain.localise(store.get(dish), lang)["steps"] for a in s["adds"] if a["id"] == food)
        with mock.patch.object(brain, "tr_many", side_effect=lambda texts, lang: [TABLE[lang].get(t, t) if lang != "en-IN" else t for t in texts]):
            self.assertEqual([called("jeera-rice", lang, "rice")["name"] for lang in ("ta-IN", "kn-IN", "en-IN")], ["அரிசி", "ಅಕ್ಕಿ", "Rice"])
            self.assertEqual(called("curd-rice", "ta-IN", "rice")["name"], "சாதம்")
            self.assertTrue(called("omelette", "hi-IN", "egg")["many"])
            self.assertTrue(called("omelette", "mr-IN", "onion")["many"])
            self.assertNotIn("many", called("omelette", "hi-IN", "onion"))
            self.assertNotIn("many", called("omelette", "ta-IN", "egg"))
