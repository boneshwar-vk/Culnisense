"""app/translations.json: the texts of the app in ten languages, so that a language is there at once (made for scripts/translate_all.py)."""
import json
import re
import unittest
from pathlib import Path
from unittest import mock

import tests.test_app  # noqa: F401, first: it says which database the app gets
from app import brain
from app.config import LANGUAGES

ROOT = Path(__file__).parent.parent
MADE = json.loads((ROOT / "app" / "translations.json").read_text(encoding="utf-8"))
STRINGS = json.loads((ROOT / "static" / "strings.json").read_text(encoding="utf-8"))["en"]
SCRIPT = {**brain.SCRIPT_RANGE}


def digits(text):
    return sorted(str(int(n)) for n in re.findall(r"\d+", text))


class Translations(unittest.TestCase):
    def test_every_language(self):
        self.assertEqual(set(MADE), set(LANGUAGES) - {"en-IN"})

    def test_every_text_of_the_app(self):
        """A new or changed English text is translated while the app runs, until scripts/translate_all.py has been run again."""
        texts = brain.fixed_texts()
        for lang, lines in MADE.items():
            missing = [t for t in texts if not lines.get(t) and re.search("[a-z]{2}", t)]
            self.assertLess(len(missing), 25, (lang, missing[:5]))

    def test_the_right_script(self):
        for lang, lines in MADE.items():
            for text, value in lines.items():
                others = re.sub(f"[{SCRIPT[lang]}]", "", re.sub("[\u0964\u0965]", "", value))
                self.assertNotRegex(others, "[\u0900-\u0D7F]", (lang, text))

    def test_the_numbers_that_the_app_fills_in(self):
        for key, text in STRINGS.items():
            if key.startswith("inv") and re.search(r"\d", text):
                for lang, lines in MADE.items():
                    if text in lines:
                        self.assertEqual(digits(lines[text]), digits(text), (lang, key, lines[text]))

    def test_one_word_for_each_unit(self):
        """250 g is written the same way in the recipes, the forms and the cupboard, and never with a Latin letter in another script."""
        for lang, lines in MADE.items():
            for unit in ("g", "kg", "ml", "litre"):
                self.assertTrue(lines[unit] and not re.search("[A-Za-z]", lines[unit]), (lang, unit))
            for text, value in lines.items():
                self.assertNotRegex(value, r"(?<![A-Za-z])(g|kg|ml|mL|cm)(?![A-Za-z])", (lang, text))
                if re.search(r"\d g\b", text):
                    self.assertIn(lines["g"][:3], value, (lang, text))

    def test_no_danger_is_lost(self):
        for lang, lines in MADE.items():
            self.assertTrue(lines[brain.DANGER].strip())
            for text, value in lines.items():
                if text.startswith("Careful. Check the pan now:"):
                    self.assertEqual(value.split()[0].strip(".,।!"), lines[brain.DANGER].split()[0].strip(".,।!"), (lang, text))

    def test_the_words_on_the_cooking_buttons_are_orders(self):
        """Stop, Repeat and Next step do by voice what they do by touch, in every language, without waiting for a model."""
        pot = {"name": "Tea", "ingredients": ["milk"], "steps": [{"do": "Boil", "look_for": "", "warn_if": "", "minutes": 1}] * 3}
        shipped = {f"tr|{lang}|{text}": value for lang, lines in MADE.items() for text, value in lines.items()}      # as store.seed() does when the app starts
        for patch in (mock.patch.object(brain.store, "peek", side_effect=shipped.get), mock.patch.dict(brain._texts, clear=True),
                      mock.patch.object(brain.sv, "chat_json", side_effect=AssertionError("no model needed"))):
            patch.start(); self.addCleanup(patch.stop)
        for lang, lines in MADE.items():
            for word, intents in (("Stop", ("stop", "wait")), ("Repeat", ("repeat",)), ("Next step", ("next",))):
                self.assertIn(brain.quick_command(lines[word]) or brain.understand(lines[word], lang, pot, 0, page="cooking")["intent"], intents, (lang, lines[word]))
