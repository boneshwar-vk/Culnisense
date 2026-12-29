"""What must hold at the stove: the rules (static/chef.js) driven by looks that are written down here, and what the page's own code says. No browser is needed."""
import json, re, shutil, subprocess, unittest
from app import config

STATIC = config.ROOT / "static"
APP, ADDED = ((STATIC / name).read_text(encoding="utf-8") for name in ("app.js", "added.js"))
STRINGS = json.loads((STATIC / "strings.json").read_text(encoding="utf-8"))["en"]
MADE = json.loads((config.ROOT / "app" / "translations.json").read_text(encoding="utf-8"))
part = lambda name: re.search(r"\n(?:async )?function " + name + r"\(.*?\n}", APP, re.S)[0]


class StoveTests(unittest.TestCase):
    def test_a_warning_beeps_before_it_is_spoken(self):
        look = part("lookAtPan")
        self.assertLess(look.index("Voice.alarm()"), look.index("say(out.say"))

    def test_a_warning_goes_only_when_the_pan_is_seen_clearly(self):
        self.assertIn("if (out.warning || out.view === 'ok') $('warn').hidden = !out.warning;", part("lookAtPan"))

    def test_a_pause_does_not_count_as_cooking_time(self):
        watch = part("watch")
        self.assertIn("S.cooked > step.minutes", watch)
        self.assertLess(watch.index("S.cooked +="), watch.index("if (!cooking) return"))

    def test_the_camera_goes_off_with_the_dish_and_a_refusal_is_respected(self):
        self.assertIn("stopCamera()", part("nextStep"))
        self.assertIn("if (!S.refused) startCamera(true)", part("watch"))

    def test_a_second_quick_tap_does_not_leave_the_finished_dish(self):
        self.assertRegex(APP, r"\[data-go\].*Date\.now\(\) - S\.over > \d{4}")

    def test_what_nobody_asked_for_stays_silent(self):
        """The time, a look that cannot tell, a good view and the list of ingredients are on the screen only."""
        for key in ("timeup", "cant", "ready", "cmds", "ingredients"):
            self.assertNotRegex(APP + ADDED, rf"(?:say|tellCook|sayKey)\([^;\n]*{key}\b", key)
        self.assertIn("if (out.ok) return begin();", part("goCamera"))

    def test_only_the_rules_and_the_cook_move_a_step_on(self):
        calls = [line.strip() for line in (APP + ADDED).splitlines() if re.search(r"(?<!function )\bnextStep\(", line)]
        self.assertEqual(len(calls), 3, calls)                       # chef.js said so, the button, and "next" without a camera

    def test_the_sentences_have_a_place_for_the_name_in_every_language(self):
        keys = set(re.findall(r"'(say[a-z]+1?)'|S\.t\.(say[a-z]+1?)", ADDED))
        keys = {a or b for a, b in keys}
        self.assertLessEqual({"sayin", "sayask", "saylonger", "saytell", "saysoon", "saynotyet", "saytime", "saytime1"}, keys)
        for key in keys:
            en = STRINGS[key]
            for lang, lines in MADE.items():
                self.assertEqual(sorted(re.findall(r"\{\w\}", lines[en])), sorted(re.findall(r"\{\w\}", en)), (lang, key))

    def test_the_answer_on_the_button_is_not_part_of_the_question(self):
        """Then "hua" or "mudinjuthu" said into the question is told from the app hearing itself."""
        words = lambda s: set(re.findall(r"[^\s.,!?।]+", s.lower()))
        for lang, lines in {**MADE, "en-IN": {v: v for v in STRINGS.values()}}.items():
            for key in ("saynotyet", "sayask", "saymissing"):
                self.assertFalse(words(lines[STRINGS["aye"]]) <= words(lines[STRINGS[key]]), (lang, key))


@unittest.skipUnless(shutil.which("node"), "needs node")
class RulesTests(unittest.TestCase):
    """chef.js, one look at a time. A line is [what happened, ...]; back comes what the app says or does."""
    TEA = {"items": [{"id": "leaves", "name": "Tea leaves"}, {"id": "sugar", "name": "Sugar"}], "later": [{"id": "milk", "name": "Milk"}], "look": True, "minutes": 2}

    def play(self, *lines, **step):
        code = (STATIC / "chef.js").read_text(encoding="utf-8") + """
const { step, lines } = JSON.parse(process.argv[2] || '""" + json.dumps({"step": {**self.TEA, **step}, "lines": lines}).replace("\\", "\\\\").replace("'", "\\'") + """');
const chef = Chef.step(step); let t = 1000; const seen = [];
for (const [what, ...rest] of lines) { t += 3000; const f = { hold: id => chef.seen({ held: id, held_id: id, sure: 'high' }, t), guess: id => chef.seen({ held: 'white powder', held_id: id, guessed: true, sure: 'medium' }, t),
  other: (held, sure = 'high') => chef.seen({ held, held_id: 'other', sure }, t), empty: gone => chef.seen({ held_id: '', gone: gone || '' }, t), added: id => chef.seen({ added: [id], held_id: id }, t), came: id => chef.seen({ added: [id], held_id: '' }, t), lies: id => chef.seen({ in_pan: [id], held_id: '' }, t),
  pan: (status, minutes = 1, more = {}) => chef.pan({ status, view: 'ok', ...more }, t, minutes * 60000), next: status => chef.next(status ? { status } : null, t), wait: s => { t += s * 1000; return []; },
  yes: () => chef.yes(t), no: () => chef.no(t), named: (id, holds) => chef.named(id, t, holds), tap: id => chef.tap(id, t) }[what];
  seen.push((f(...rest) || ['nothing']).map(a => a.say ? a.say + (a.id ? ' ' + a.id : '') : a.next ? 'next' : '').filter(Boolean).join(', ')); }
console.log(JSON.stringify(seen));"""
        return json.loads(subprocess.run(["node", "-"], input=code, capture_output=True, text=True, check=True, timeout=30).stdout)

    def test_what_is_held_is_named_once_and_said_to_be_in_once(self):
        self.assertEqual(self.play(*[["hold", "leaves"]] * 5, ["empty"], ["empty"], ["empty"]), ["", "", "held leaves", "", "", "", "in leaves", ""])
        self.assertEqual(self.play(["hold", "leaves"], ["hold", "leaves"], ["empty"], ["empty"]), ["", "", "", "in leaves"])      # what goes straight in is not named before
        self.assertEqual(self.play(["added", "leaves"], ["empty"]), ["in leaves", ""])
        self.assertEqual(self.play(["came", "leaves"], ["empty"], ["came", "sugar"], ["came", "sugar"]), ["", "", "", "in sugar"])         # not seen in the hand: one look is not enough
        self.assertEqual(self.play(["came", "leaves"], ["lies", "leaves"]), ["", "in leaves"])

    def test_not_sure_asks_only_while_it_is_held(self):
        self.assertEqual(self.play(["guess", "sugar"], ["guess", "sugar"], ["yes"], ["guess", "sugar"], ["empty"], ["empty"]), ["", "ask sugar", "", "", "", "in sugar"])
        self.assertEqual(self.play(["guess", "sugar"], ["guess", "sugar"], ["no"], ["named", "leaves", True], ["empty"], ["empty"]), ["", "ask sugar", "what", "", "", "in leaves"])
        self.assertEqual(self.play(["guess", "sugar"], ["empty", "back"], ["empty", "back"]), ["", "", ""])

    def test_a_wrong_name_is_taken_back(self):
        self.assertEqual(self.play(["added", "sugar"], ["no"], ["named", "leaves", False]), ["in sugar", "what", "in leaves"])

    def test_something_for_later_is_said_to_be_for_later(self):
        self.assertEqual(self.play(["other", "a cup of milk"], ["other", "a cup of milk"], ["other", "a cup of milk"], ["other", "a cup of milk"])[2], "later milk")

    def test_the_step_ends_when_it_is_seen_twice_and_everything_is_in(self):
        self.assertEqual(self.play(["added", "leaves"], ["added", "sugar"], ["wait", 60], ["pan", "ready"], ["pan", "not_yet"], ["pan", "ready"], ["pan", "ready"])[3:], ["", "", "", "next"])
        self.assertEqual(self.play(["added", "leaves"], ["wait", 60], ["pan", "ready"], ["pan", "ready"], ["yes"]), ["in leaves", "", "", "missing sugar", "next"])
        self.assertEqual(self.play(["wait", 60], *[["pan", "ready"]] * 2, ["pan", "ready"], ["wait", 12], ["pan", "ready"], items=[self.TEA["items"][1]])[2:], ["missing sugar", "", "", "next"])      # told, not asked: a quarter of a minute later it goes on

    def test_when_the_time_is_over_nobody_is_asked(self):
        out = self.play(["pan", "not_yet", 1.9], ["pan", "not_yet", 2], ["pan", "not_yet", 2.2], ["wait", 60], ["pan", "not_yet", 3.2], ["yes"], ["pan", "ready", 3.3], ["pan", "ready", 3.4], items=[])
        self.assertEqual(out, ["", "longer", "", "", "longer", "", "", "next"])                # it stays, says so, and goes on by itself
        self.assertFalse(re.search(r"done\?'|saydone", (STATIC / "chef.js").read_text(encoding="utf-8") + ADDED))

    def test_as_good_as_done_counts_once_the_time_is_over(self):
        near = lambda m: ["pan", "unsure", m, {"near": True}]
        self.assertEqual(self.play(near(1.5), near(1.6), near(1.7), near(1.8), items=[]), [""] * 4)
        self.assertEqual(self.play(near(2), near(2.1), near(2.2), items=[]), ["", "", "next"])

    def test_froth_that_has_risen_does_not_wait(self):
        up = lambda m: ["pan", "ready", m, {"rose": True, "listed": True}]
        self.assertEqual(self.play(up(1.2), items=[], rises=True), ["next"])
        self.assertEqual(self.play(up(.3), up(.4), items=[], rises=True), ["", "next"])         # much too early: a second look, not five
        self.assertEqual(self.play(*[["pan", "ready", .3]] * 5, items=[]), ["", "", "", "", "next"])

    def test_it_looks_harder_when_the_time_is_nearly_over(self):
        code = (STATIC / "chef.js").read_text(encoding="utf-8") + "const c = Chef.step({ look: true, minutes: 10 }); console.log(JSON.stringify([5, 8.9, 9.1, 10.5, 13].map(m => { c.pan({ status: 'not_yet' }, m * 60000, m * 60000); return [c.keen(m * 60000), c.gap(m * 60000)]; })));"
        self.assertEqual(json.loads(subprocess.run(["node", "-"], input=code, capture_output=True, text=True, check=True, timeout=30).stdout), [[False, 2500], [False, 2500], [True, 1400], [True, 1400], [True, 2500]])

    def test_a_step_they_came_back_to_gets_half_a_minute(self):
        out = self.play(["pan", "ready", 2], ["pan", "ready", 2.1], ["pan", "not_yet", 2.2], ["wait", 30], ["pan", "not_yet", 2.8], ["pan", "ready", 2.9], ["pan", "ready", 3], again=110000)
        self.assertEqual(out, ["", "", "", "", "longer", "", "next"])                           # and its ingredients are in

    def test_what_no_camera_can_judge_is_theirs_to_say(self):
        self.assertEqual(self.play(["pan", "unsure", 2], ["pan", "unsure", 2.1], ["next"], items=[], look=False), ["tell", "", "next"])
        self.assertEqual(self.play(["pan", "unsure", 2], items=[], blind=True), ["tell"])

    def test_one_minute_begins_when_the_last_thing_went_in(self):
        looks = [["pan", "ready", 1]] * 4
        self.assertEqual(self.play(["wait", 50], ["added", "leaves"], *looks, items=[self.TEA["items"][0]], minutes=1)[2:], ["", "", "", ""])
        self.assertEqual(self.play(["added", "leaves"], ["wait", 40], *looks, items=[self.TEA["items"][0]], minutes=1)[2:4], ["", "next"])

    def test_shown_and_put_away_again_is_not_in(self):
        self.assertEqual(self.play(*[["hold", "sugar"]] * 2, ["empty", "back"], ["empty"], ["empty"]), [""] * 5)

    def test_what_nobody_saw_is_asked_about_in_one_question(self):
        done = [["wait", 60], *[["pan", "ready"]] * 2]
        self.assertEqual(self.play(*done, ["yes"]), ["", "", "missing leaves", "next"])
        self.assertEqual(self.play(*done, ["no"], ["pan", "ready"], ["wait", 60], ["pan", "ready"])[3:], ["", "", "", "missing leaves"])
        self.assertEqual(self.play(*done, ["wait", 50], ["pan", "ready"])[-1], "next")                     # nobody answers, and it still looks done
        self.assertEqual(self.play(["added", "leaves"], ["wait", 60], ["hold", "sugar"], ["pan", "ready"], ["pan", "ready"], ["empty"], ["empty"], ["pan", "ready"], ["pan", "ready"])[3:],
                         ["", "", "", "in sugar", "", ""])                                                          # never while it is in the hand, and not at once after it

    def test_not_yet_to_what_is_missing_is_given_time(self):
        out = self.play(["wait", 60], *[["pan", "ready"]] * 2, ["no"], ["wait", 15], ["pan", "not_yet"], ["wait", 40], ["pan", "not_yet"], minutes=1)
        self.assertEqual((out[2], out[5], out[7]), ("missing leaves", "", "longer"))

    def test_a_step_without_minutes_says_when_the_camera_cannot_tell(self):
        self.assertEqual(self.play(["wait", 100], ["pan", "unsure"], ["wait", 100], ["pan", "unsure"], minutes=0, items=[]), ["", "", "", "tell"])
        self.assertEqual(self.play(["wait", 100], ["pan", "not_yet"], ["wait", 100], ["pan", "unsure"], minutes=0, items=[]), ["", "", "", ""])

    def test_the_bottle_of_another_step_is_no_question(self):
        code = (STATIC / "chef.js").read_text(encoding="utf-8") + "const c = Chef.step({ items: [{ id: 'salt', name: 'Salt' }] }); console.log(JSON.stringify([1, 2, 3, 4].flatMap(n => c.seen({ held: 'a bottle', held_id: 'other', other: 'oil', sure: 'high' }, n * 3000))));"
        self.assertEqual(json.loads(subprocess.run(["node", "-"], input=code, capture_output=True, text=True, check=True, timeout=30).stdout), [])

    def test_next_moves_on_and_says_once_when_the_pan_is_not_there(self):
        self.assertEqual(self.play(["next", "not_yet"], ["next"]), ["notyet", "next"])
        self.assertEqual(self.play(["next"], items=[]), ["next"])                                  # the bare word: at once
        self.assertEqual(self.play(["pan", "unsure", 1.6], ["next"], items=[], look=False), ["", "next"])          # the camera cannot judge it and the time is nearly over: their word is enough
        self.assertEqual(self.play(["next", "ready"], items=[]), ["next"])

    def test_what_can_boil_over_is_said_before_it_does_and_once(self):
        out = self.play(["pan", "not_yet", .5], ["pan", "not_yet", .6, {"soon": True}], ["pan", "not_yet", .7, {"soon": True}], rises=True, later=[])
        self.assertEqual(out, ["", "soon", ""])

    def test_nothing_is_said_about_rising_while_the_milk_is_still_to_come(self):
        soon = ["pan", "not_yet", .7, {"soon": True}]
        self.assertEqual(self.play(soon, soon, rises=True), ["", ""])                                       # tea leaves in water
        self.assertEqual(self.play(soon, rises=True, items=[{"id": "milk", "name": "Milk"}], later=[]), ["soon"])
        up = ["pan", "not_yet", .7, {"soon": True, "rising": True}]
        self.assertEqual(self.play(up, up, rises=True), ["", "rising"])                                     # but if it does climb, they hear it at once

    def test_what_climbs_is_said_once_more_and_not_every_time(self):
        up = ["pan", "not_yet", .7, {"soon": True, "rising": True}]
        self.assertEqual(self.play(up, up, up, up, up, rises=True, later=[]), ["soon", "rising", "", "", ""])
        self.assertEqual(self.play(up, up, up, rises=True, calm=True, later=[]), ["", "rising", ""])                                             # told in the step before
        self.assertEqual(self.play(up, rises=True, calm=True, items=[{"id": "milk", "name": "Milk"}]), ["soon"])
        self.assertEqual(self.play(up, *[["pan", "not_yet", .7, {"soon": True}]] * 2, up, rises=True, later=[]), ["soon", "", "", ""])          # foam that comes and goes


if __name__ == "__main__":
    unittest.main()
