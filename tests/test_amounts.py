"""How much goes in: the recipe has the last word, not the voice model."""
import json, pathlib, unittest
from unittest.mock import patch

import tests.test_app  # noqa: F401, first: it says which database the app gets
from app import amounts, brain, sarvam_api as sv, store

REAL = json.loads((pathlib.Path(amounts.__file__).parent / "translations.json").read_text(encoding="utf-8"))      # the other tests use none
TEA = store.get("tea")


class Amounts(unittest.TestCase):
    def setUp(self):
        real = patch.object(amounts, "table", lambda: REAL); real.start(); self.addCleanup(real.stop)

    def test_reads_amounts(self):
        for text, want in (("two teaspoons of sugar", {(2, "tsp")}), ("அரை கப் சர்க்கரை", {(.5, "cup")}), ("ரெண்டு டீஸ்பூன்", {(2, "tsp")}), ("एक कप पानी", {(1, "cup")}), ("2 tbsp oil", {(2, "tbsp")}),
                           ("1 and a half tsp salt", {(1.5, "tsp")}), ("two more minutes", set()), ("ரெண்டு நிமிஷம்", set())):
            self.assertEqual(amounts.amounts(text), want, text)

    def test_knows_what_is_asked_about(self):
        for text, lang, want in (("Sugar எவ்வளவு போடணும்?", "ta-IN", "2 tsp sugar"), ("சர்க்கரை எவ்வளவு?", "ta-IN", "2 tsp sugar"), ("How much milk goes in?", "en-IN", "half cup milk"), ("पानी कितना डालूं?", "hi-IN", "1 cup water"),
                                 ("How much sugar do I have?", "en-IN", ""), ("How much sugar did I add?", "en-IN", ""), ("How much sugar for four people?", "en-IN", ""), ("How much time is left?", "en-IN", ""), ("எவ்வளவு நேரம் ஆகும்?", "ta-IN", ""), ("Is the sugar in?", "en-IN", "")):
            self.assertEqual(amounts.asked(text, TEA, lang), want, text)

    def test_the_line_of_the_recipe_is_the_answer_to_a_wrong_one(self):
        line = "2 tsp sugar"
        self.assertEqual(amounts.right("அரை கப் சர்க்கரை போடுங்க. இன்னும் ரெண்டு நிமிஷம்.", line, "ta-IN"), "ரெண்டு டீஸ்பூன் சர்க்கரை.")
        self.assertEqual(amounts.right("Add half a cup of sugar.", line, "en-IN"), "Two teaspoons of sugar.")
        for fine in ("Two teaspoons, one for each cup.", "Just a little, to your taste."):
            self.assertEqual(amounts.right(fine, line, "en-IN"), fine)
        self.assertEqual(amounts.right("One teaspoon, as you like it.", line, "en-IN", "Cook: one teaspoon is enough for me"), "One teaspoon, as you like it.")

    def test_every_plain_amount_can_be_said(self):
        for r in store.search("", 10_000):
            for line in store.get(r["id"])["ingredients"]:
                got = amounts.amounts(line.split(",")[0].split("(")[0])
                if len(got) == 1 and next(iter(got))[0] in amounts.NUMBERS and amounts.AMOUNT.match(line):
                    for lang in ("en-IN", "ta-IN", "hi-IN"):
                        said = amounts.put(line, lang)
                        self.assertTrue(said, f"{lang} {line}")
                        self.assertEqual(amounts.amounts(said), got, said)

    def test_a_wrong_amount_is_not_read_out(self):
        with patch.object(sv, "chat_json", return_value={"intent": "question", "reply": "அரை கப் சர்க்கரை போடுங்க."}) as asked:
            out = brain.converse("Sugar எவ்வளவு போடணும்?", "ta-IN", 1, "en-IN", TEA, 1, page="cooking")
        self.assertEqual((out["lang"], out["reply"]), ("ta-IN", "ரெண்டு டீஸ்பூன் சர்க்கரை."))
        self.assertIn("The recipe says: 2 tsp sugar", asked.call_args.args[1])

    def test_the_start_page_has_its_words_before_the_server_answers(self):
        root = pathlib.Path(amounts.__file__).parent.parent / "static"; page = (root / "index.html").read_text(encoding="utf-8"); en = json.loads((root / "strings.json").read_text(encoding="utf-8"))["en"]
        for key in ("chef", "tapdish", "how2", "how3", "begin"):
            self.assertIn(f'data-t="{key}">{en[key]}</span>', page)

    def test_english_words_bring_an_english_page_back(self):
        for text, detected in (("Open inventory.", True), ("Open TheInventory.", True), ("Open the inventory.", True), ("Inventory, please.", False), ("Go back.", False), ("Next.", False)):
            out = brain.converse(text, "en-IN", 1, "ta-IN", None, 0, page="home")
            self.assertEqual((out["lang"], out["detected"]), ("en-IN" if detected else "ta-IN", detected), text)

    def test_every_visit_begins_in_english(self):
        app = (pathlib.Path(amounts.__file__).parent.parent / "static" / "app.js").read_text(encoding="utf-8")
        self.assertNotIn("navigator.language", app)
        self.assertNotIn("localStorage.setItem('culnisense.lang'", app)
        self.assertIn("type === 'reload'", app)


if __name__ == "__main__":
    unittest.main()
