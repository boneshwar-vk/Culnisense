"""What must hold at the stove, read from the code of the page: tests in a real browser would need one, and these need nothing."""
import re, unittest
from app import config

APP = (config.ROOT / "static" / "app.js").read_text(encoding="utf-8")
part = lambda name: re.search(r"\n(?:async )?function " + name + r"\(.*?\n}", APP, re.S)[0]


class StoveTests(unittest.TestCase):
    def test_a_warning_beeps_before_it_is_spoken(self):
        watch = part("watch")
        self.assertLess(watch.index("Voice.alarm()"), watch.index("say(out.say"))

    def test_a_warning_goes_only_when_the_pan_is_seen_clearly(self):
        self.assertIn("if (out.warning || out.view === 'ok') $('warn').hidden = !out.warning;", part("watch"))

    def test_a_pause_does_not_count_as_cooking_time(self):
        watch = part("watch")
        self.assertIn("S.cooked > step.minutes", watch)
        self.assertLess(watch.index("S.cooked +="), watch.index("if (!cooking) return"))

    def test_the_camera_goes_off_with_the_dish_and_a_refusal_is_respected(self):
        self.assertIn("stopCamera()", part("nextStep"))
        self.assertIn("if (!S.refused) startCamera(true)", part("watch"))

    def test_a_second_quick_tap_does_not_leave_the_finished_dish(self):
        self.assertRegex(APP, r"\[data-go\].*Date\.now\(\) - S\.over > \d{4}")


if __name__ == "__main__":
    unittest.main()
