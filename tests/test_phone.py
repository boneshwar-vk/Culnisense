"""What the phone does at the stove: static/app.js, added.js, chef.js and barge.js cook with a scripted camera and a scripted cook (tests/phone/cook.cjs). No browser, no network."""
import json
import re
import shutil
import subprocess
import unittest

from app import brain, config
from app.recipes_data import RECIPES

DISHES = {"tea": "tea", "paneer": "paneer-butter-masala"}


def own(look_for):
    """A recipe that a cook brought along: no times, nothing on the lists of what goes in."""
    return {"id": "custom-1", "name": "Potatoes", "ingredients": ["2 potatoes"],
            "steps": [{"say": say, "cue": "", "look_for": look_for, "minutes": 0, "adds": []} for say in ("Wash the potatoes", "Peel the potatoes")]}


@unittest.skipUnless(shutil.which("node"), "needs node")
class PhoneTalk(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        local = {r["id"]: brain.localise(r, "en-IN") for r in RECIPES if r["id"] in DISHES.values()}
        cls.recipes = {**{dish: local[rid] for dish, rid in DISHES.items()}, "own": own(""), "sign": own("clean potatoes")}
        cls.t = json.loads((config.ROOT / "static" / "strings.json").read_text(encoding="utf-8"))["en"]
        done = subprocess.run(["node", str(config.ROOT / "tests" / "phone" / "cook.cjs")], input=json.dumps({"strings": cls.t, "recipes": cls.recipes}), capture_output=True, text=True, timeout=60)
        if done.returncode:
            raise AssertionError(done.stderr)
        cls.out = json.loads(done.stdout)

    def step(self, dish, n):
        return f"Step {n}. {self.recipes[dish]['steps'][n - 1]['say']}"

    def assertStep(self, said, dish, n):
        self.assertTrue(said.startswith(self.step(dish, n).rstrip(".")), said)

    def test_a_dish_is_steps_ingredients_and_the_end(self):
        for dish in DISHES:
            said, steps = [s["text"] for s in self.out[dish]], self.recipes[dish]["steps"]
            spoken = [s for s in said if s.startswith("Step ")]
            self.assertEqual(len(spoken), len(steps), said)                            # each once, in order
            for n, text in enumerate(spoken):
                self.assertStep(text, dish, n + 1)
            self.assertEqual(said[-1], self.t["done"])
            for text in said[:-1]:
                self.assertRegex(text, r"^(Step \d\. |[A-Z][\w ,]+ (added|are in)\.$|It may rise soon\.)")
            self.assertFalse([s for s in self.out[dish] if s["cut"]])                      # nothing cuts anything off when nobody speaks

    def test_every_ingredient_is_said_to_be_in_once(self):
        for dish in DISHES:
            named = [n for s in self.out[dish] if (m := re.match(r"(.+) (added|are in)\.$", s["text"])) for n in re.split(r", | and ", m[1])]
            self.assertEqual(len(named), sum(len(s["adds"]) for s in self.recipes[dish]["steps"]), named)

    def test_a_step_is_said_once(self):
        self.assertEqual(len(self.out["things"]["step"]), 1)
        self.assertStep(self.out["things"]["step"][0], "tea", 2)

    def test_what_is_held_and_what_goes_in(self):
        t = self.out["things"]
        self.assertEqual(t["quick"], ["Tea leaves added."])                              # sure, and put in at once: not named before
        self.assertEqual(t["ask"], [["Is it sugar?"], "Is it sugar?"])                     # not sure: asked once, aloud and on the screen
        self.assertEqual((t["answered"], t["sugar"]), ("", ["Sugar added."]))
        self.assertEqual(t["long"], ["I see cooking oil."])                              # held up for longer, as if waiting for a word
        self.assertEqual(t["both"], ["Cooking oil and butter are in."])                  # one after the other: one sentence
        self.assertEqual(t["corrected"], [["oil", "onion"], ["Onions added."]])          # "no, that was onion"
        self.assertEqual(t["tapped"], [1, []])                                           # a tap is not talked about
        self.assertEqual(t["chat"], [0, ["Wait a little."]])                             # an ingredient in a question is not one that went in
        self.assertEqual(t["told"], [["tea", "sugar"], ["Tea leaves and sugar are in."]])

    def test_okay_does_not_interrupt_and_answers_only_what_was_heard(self):
        t = self.out["okay"]
        self.assertEqual(t["waits"], ["", True])                                         # nothing is asked, and the answer is not cut off
        self.assertEqual(t["okay"], [2, False, 1])                                       # held for a moment, not cut, and still in the step
        self.assertTrue(t["on"])
        self.assertEqual(t["early"], ["", 2])                                       # nor does anything else that sounds like a yes
        self.assertEqual(t["asks"], ["It needs a little longer. I am watching it.", False])
        self.assertEqual(t["now"][0], 2)                                                 # and an okay never moves a step on

    def test_the_time_is_over(self):
        t = self.out["done"]
        self.assertEqual(t["over"], [["It may rise soon. Stay close and be ready to lower the flame.", "3 minutes are over. It needs a little longer. I am watching it."], "", 1])
        self.assertEqual(t["again"], [["It needs a little longer. I am watching it."], ""])   # a minute later, and the minutes are not told again
        self.assertEqual(t["frames"], [3, 4])                                            # one picture more when the step is about to end
        self.assertEqual((t["on"][0], len(t["on"][1])), (2, 1))                          # nobody was asked
        self.assertStep(t["on"][1][0], "tea", 2)
        self.assertEqual(t["back"], [1, ["All right, a little longer on this step."], ["water"]])
        self.assertEqual((t["stays"], t["goes"]), (1, 2))                                # half a minute at least, then the pan counts again
        self.assertEqual(t["notyet"], [1, ["All right, a little longer on this step."]])
        self.assertEqual(t["later"][0], 1)                                               # much later it is read out again
        self.assertStep(t["later"][1][0], "tea", 1)

    def test_what_nobody_saw_is_told_in_one_sentence(self):
        t = self.out["missing"]
        self.assertEqual(t["ask"], [["I did not see tea leaves and sugar go in. Add it now if it is not in yet."], "", 2])
        self.assertEqual((t["no"][1], t["again"]), (2, 1))                               # "no": it waits, and asks again later
        self.assertEqual((t["yes"][0], len(t["yes"][1])), (3, 1))
        self.assertGreaterEqual(t["alone"], 3)                                                  # without a word from them it goes on too

    def test_next_looks_at_the_pan_first(self):
        t = self.out["next"]
        self.assertEqual(t["order"], ["/api/listen", "/api/watch", "/api/speak"])
        self.assertEqual(t["ask"], [1, ["It does not look done yet. Say next again to go on anyway."], ""])
        self.assertEqual(t["yes"][0], 2)
        self.assertEqual(t["pressed"][0], 3)                                             # the button moves at once, and two quick taps are one

    def test_a_warning_and_stop(self):
        t = self.out["warning"]
        self.assertEqual((t["warned"][0][0], t["warned"][0][1][:6], t["warned"][1]), ("(beeps)", "Smoke!", True))
        self.assertEqual(t["okay"], [False, 1, True])                                    # "okay" does not silence it
        self.assertEqual(t["chat"], [False, True])                                       # nor does talk that is no question
        self.assertEqual(t["stopped"], [True, True, [self.t["stopped"]], True])
        self.assertEqual(t["still"], [0, 0])                                             # a minute without a word and without a look
        self.assertEqual((t["resumed"][0], len(t["resumed"][1])), (False, 1))
        self.assertStep(t["resumed"][1][0], "tea", 1)
        self.assertEqual(t["again"][:3], ["(beeps", "Smoke!", "Paused"])
        self.assertIn("Smoke!", t["again"][3:])                                          # still smoking after Resume: warned again at once

    def test_a_lost_connection_is_said_once(self):
        t = self.out["lost"]
        self.assertEqual((t["once"], t["flicker"], t["later"]), ([self.t["offline"]], 1, 2))
        self.assertEqual(t["passed"], ["", []])                                   # back before it could be said: not worth a word
        self.assertEqual(t["back"], ["Water added.", True])                              # and then it goes on as before

    def test_milk_that_rises(self):
        t = self.out["rising"]
        self.assertEqual(t["soon"], ["It may rise soon. Stay close and be ready to lower the flame."])
        self.assertEqual(t["queued"], 0)                                                 # that waits for the end of an answer,
        self.assertEqual(t["broke"], [True, ["It is rising. Lower the flame now."]])       # this does not,
        self.assertEqual(t["after"], ["It is rising. Lower the flame now."])               # and then the first is no longer worth saying

    def test_rising_is_seen_and_heard_without_speech(self):
        t, now = self.out["loud"], self.t["sayrising"]
        self.assertEqual((t["shown"], t["stays"], t["gone"]), ([now, False, True], now, False))      # twelve seconds on the picture, also when the time is over meanwhile
        self.assertEqual(t["soon"], [self.t["saysoon"], True])
        self.assertEqual(t["beeps"], ["(beeps)"])
        self.assertEqual(t["paused"], [])                                                # stopped in the meantime: silent
        self.assertEqual(t["kept"], [[now], 0])                                          # fetched before the cooking: no request, no beeps

    def test_a_slow_look_at_the_hands_does_not_hold_up_the_pan(self):
        t = self.out["slow"]
        self.assertGreaterEqual(t["watch"], 5)
        self.assertLessEqual(t["added"], 3)

    def test_an_own_recipe_without_minutes(self):
        t = self.out["own"]
        self.assertEqual(t["asked"], ["Step 1. Wash the potatoes.", "Say next when it is done."])
        self.assertEqual(t["next"], ["Step 2. Now peel two potatoes, please."])            # its words are made while the step before is cooking
        self.assertEqual(t["end"], [True, self.t["done"]])
        self.assertEqual((t["patient"], t["sign"]), (1, ["Say next when it is done."]))           # there is a sign to look for: three minutes


if __name__ == "__main__":
    unittest.main()
