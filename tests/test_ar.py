"""When the AR page speaks with a real pan: static/xr/xr.js cooks both dishes with a scripted camera (tests/ar/cook.cjs). No browser, no network."""
import json
import re
import shutil
import subprocess
import unittest

from app import brain, config
from app.recipes_data import RECIPES

DISHES = {"tea": "tea", "paneer": "paneer-butter-masala"}


@unittest.skipUnless(shutil.which("node"), "needs node")
class ArTalk(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.recipes = {r["id"]: brain.localise(r, "en-IN") for r in RECIPES if r["id"] in DISHES.values()}
        done = subprocess.run(["node", str(config.ROOT / "tests" / "ar" / "cook.cjs")], input=json.dumps(cls.recipes), capture_output=True, text=True, timeout=60)
        if done.returncode:
            raise AssertionError(done.stderr)
        cls.out = json.loads(done.stdout)

    def test_only_steps_ingredients_and_the_end_are_spoken(self):
        for dish, rid in DISHES.items():
            said, steps = [text for _, text in self.out[dish]], self.recipes[rid]["steps"]
            self.assertEqual([t for t in said if t.startswith("Step ")], [t for t in said if any(t.startswith(f"Step {n + 1}. {s['say']}") for n, s in enumerate(steps))])
            self.assertEqual([int(t[5]) for t in said if t.startswith("Step ")], [n + 1 for n in range(len(steps))])     # each once, in order
            self.assertTrue(said[-1].endswith("Please turn off the stove."))
            for text in said[1:-1]:
                self.assertRegex(text, r"^(Step \d\. |[A-Z][\w ,]+ (added|are in)\.$|It may rise soon\.|Turn off the stove\. Take the headset off)")
            self.assertLess(len(said), 20)                       # one sentence for every order and every ingredient was 15 and 43

    def test_every_ingredient_is_confirmed_once(self):
        for dish, count in (("tea", 4), ("paneer", 17)):
            named = [n for _, t in self.out[dish] if (m := re.match(r"(.+) (added|are in)\.$", t)) for n in re.split(r", | and ", m[1])]
            self.assertEqual(len(named), count, named)

    def test_answers_questions_and_interruptions(self):
        t = self.out["talk"]
        self.assertEqual(t["ask"], ["Is it water?", "ask"])
        self.assertEqual(t["no"], ["What is it?", "what", 0])
        self.assertEqual(t["named"], ["Water added.", 1])
        self.assertEqual(t["next"], ["It does not look done yet. Say next again to go on anyway.", 0])           # said next: a look first, and it stays in the step
        self.assertEqual(t["quiet"], 0)
        self.assertEqual(sum("minutes are over" in x for x in t["time"]), 1)
        self.assertEqual((sum("needs a little longer" in x for x in t["time"]), t["nothing"]), (1, ""))      # it stays, and asks nothing
        self.assertTrue(t["yes"].startswith("Step 2."))                                # it goes on by itself
        self.assertEqual(t["back"], ["All right, a little longer on this step.", 0, 1])      # "go back": where it was, with the water in it
        self.assertEqual((t["stays"], t["goes"]), (0, 1))                              # half a minute at least, then the pan counts again
        self.assertEqual(t["notyet"], ["All right, a little longer on this step.", 0])
        self.assertEqual(t["after"], "Two teaspoons.")                                 # the step that was broken off is not said again
        self.assertTrue(t["warning"].startswith("Smoke!"))
        self.assertIn("Smoke! Turn off the flame.", t["warned"][-1])                   # a question does not cut a warning short
        self.assertEqual(t["then"], "Two.")
        self.assertEqual(t["pressed"][1], 2)                                           # a pinch on Next moves on at once
        self.assertEqual(sum(x == "It is rising. Lower the flame now." for x in t["rising"]), 1)
        self.assertEqual((t["stop"][1], t["still"]), (True, 0))

    def test_only_a_no_takes_something_out(self):
        w = self.out["words"]
        self.assertEqual({t: v for t, v in w.items() if v != "water"}, {"ନା": "", "this is hot oil now": "", "I added the oil and the butter": "oil,butter"})

    def test_the_page_loads_the_shared_rules_first(self):
        page = (config.ROOT / "static" / "xr" / "index.html").read_text(encoding="utf-8")
        order = [page.index(f"/static/{name}") for name in ("audio.js", "chef.js", "barge.js", "xr/xr.js")]
        self.assertEqual(order, sorted(order))

    def test_what_is_said_stands_in_one_table(self):
        js = (config.ROOT / "static" / "xr" / "xr.js").read_text(encoding="utf-8")
        self.assertEqual(re.findall(r"\bsay\((?:'|`)[^)]*", js), [])
