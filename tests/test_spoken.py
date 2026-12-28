"""The voice says "tablespoons" where the page shows "tbsp"."""
import json
import re
import unittest

from tests.test_app import SEEN, c
from app.config import LANGUAGES
from app.recipes_data import RECIPES
from app.spoken import WORDS, spoken


class Spoken(unittest.TestCase):
    def test_english(self):
        for shown, said in {
            "2 tbsp oil": "2 tablespoons of oil", "1 tsp mustard seeds": "1 teaspoon of mustard seeds", "half tsp turmeric": "half a teaspoon of turmeric",
            "three quarters tsp salt": "three quarters of a teaspoon of salt", "quarter cup sugar": "a quarter cup of sugar", "1½ tsp salt": "1 and a half teaspoons of salt",
            "250 g okra, washed": "250 grams of okra, washed", "500ml milk": "500 millilitres of milk", "2 potatoes, in 2 cm cubes": "2 potatoes, in 2 centimetre cubes",
            "Boil for 2-3 min. Then add 1 tsp.": "Boil for 2 to 3 minutes. Then add 1 teaspoon.", "Add 1 tsp. of salt": "Add 1 teaspoon of salt", "How many tsp?": "How many teaspoons?",
            "1 cup rice (about 3 cups cooked)": "1 cup of rice (about 3 cups cooked)", "180°C": "180 degrees Celsius", "Heat to 180 C.": "Heat to 180 degrees Celsius.", "a 400 g tin of tomatoes": "a 400 gram tin of tomatoes", "Curd: Expired 2 days ago.": "Curd: Expired 2 days ago.", "salt & pepper": "salt and pepper",
        }.items():
            self.assertEqual(spoken(shown), said)

    def test_what_is_no_short_form_stays(self):
        for text in ("Stir, then wait 5 minutes.", "2 green chillies, slit", "I like it", "Is the onion done?", "Say next, repeat or stop.", "", "3 lemons"):
            self.assertEqual(spoken(text), text)

    def test_other_languages(self):
        self.assertEqual(set(WORDS), set(LANGUAGES) - {"en-IN"})
        self.assertEqual({len(w) for w in WORDS.values()}, {15})
        self.assertEqual(spoken("2 tbsp तेल, 1/2 tsp हल्दी", "hi-IN"), "2 टेबलस्पून तेल, आधा टीस्पून हल्दी")
        self.assertEqual(spoken("250 g வெண்டைக்காய்", "ta-IN"), "250 கிராம் வெண்டைக்காய்")
        self.assertEqual(spoken("1½ kg", "ta-IN"), "1.5 கிலோ")
        self.assertEqual(spoken("அடுப்பை அணைக்கவும்.", "ta-IN"), "அடுப்பை அணைக்கவும்.")

    def test_nothing_short_is_left_in_our_recipes(self):
        for r in RECIPES:
            for text in r["ingredients"] + [s["do"] for s in r["steps"]]:
                self.assertNotRegex(spoken(text), r"(?i)\b(tbsp|tsp)\b|\d ?(g|kg|ml|l|cm|min)\b|of (of\b|and\b|(cooked|dry)\))", text)

    def test_the_voice_gets_the_words_and_the_page_keeps_the_short_form(self):
        out = c.post("/api/speak", json={"lang": "en-IN", "text": "Add 2 tbsp oil."}).json()
        self.assertEqual(out["text"], "Add 2 tbsp oil.")
        sent = [json.loads(body)["text"] for path, body in SEEN if path.endswith("/text-to-speech")]
        self.assertIn("Add 2 tablespoons of oil.", sent)
