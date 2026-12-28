"""Pages that are opened by voice (app/places.py), and that nothing else opens them."""
import json
import re
import unittest
from pathlib import Path
from unittest import mock

from app import brain, places
from tests.test_app import SPEECH, c

ROOT = Path(__file__).parent.parent
STRINGS = json.loads((ROOT / "static" / "strings.json").read_text(encoding="utf-8"))["en"]


class Places(unittest.TestCase):
    def test_orders(self):
        for said, page, place in [
            ("Okay, open the inventory.", "browse", "inventory"), ("Open the inventory, open the milk product", "browse", "inventory:dairy"),
            ("open the vegetables box", "inventory:dairy", "inventory:vegetables"), ("Milk products", "inventory", "inventory:dairy"),
            ("Show me South Indian food", "browse", "group:south"), ("choose the East Indian cuisine", "browse", "group:east"), ("show me all recipes", "browse", "group:alldishes"),
            ("open rice", "inventory", "inventory:grains"), ("open rice", "browse", "group:rice"), ("What is expired?", "browse", "inventory:first"),
            ("go back", "inventory:dairy", "back"), ("close it", "inventory:dairy", "back"), ("close the inventory", "inventory:dairy", "home"), ("scroll down", "browse", "down"),
            ("इन्वेंटरी खोलो", "browse", "inventory"), ("inventory खोल दो", "browse", "inventory"), ("இன்வென்டரியை திறக்கவும்", "browse", "inventory"),
        ]:
            self.assertEqual(places.find(said, page), place, said)

    def test_talk_opens_nothing(self):
        for said, page in [("milk", "browse"), ("how much milk is left", "inventory"), ("add milk to it", "cooking"), ("what is dal", "browse"), ("open dal tadka", "browse"), ("okay", "browse"),
                           ("I want to cook rice", "browse"), ("what should I use first", "dish"), ("open", "inventory"), ("", "browse"), ("open the door", "inventory")]:
            self.assertEqual(places.find(said, page), "", said)

    def test_the_names_on_the_labels_count(self):
        names = places.labels({"catdairy": "பால் பொருட்கள்"})
        self.assertEqual(places.find("பால் பொருட்களை திற", "inventory", names), "inventory:dairy")

    def test_every_place_is_a_page_of_the_app(self):
        stock, home = ((ROOT / "static" / f).read_text(encoding="utf-8") for f in ("stock.js", "home.js"))
        shelves = re.findall(r"'(\w+)'", re.search(r"const CATS = \[(.+?)\]", stock)[1])
        self.assertEqual(list(places.SHELVES), shelves)
        for key in places.LISTS:
            self.assertRegex(home, rf"\b{key}:")
        kitchens = set(re.findall(r"key: '(\w+)'", (ROOT / "static" / "kitchens.js").read_text(encoding="utf-8")))
        self.assertEqual(set(places.KITCHENS), kitchens)
        self.assertLessEqual(set(places.LABELS.values()), set(STRINGS))
        told = (ROOT / "app" / "prompts" / "voice_open.txt").read_text(encoding="utf-8")
        for place in places.PLACES:                                     # the voice model knows the same list
            self.assertRegex(told, rf"\b{place}\b")
        for place in re.findall(r"\b(?:inventory|group):\w+", told):
            self.assertEqual(places.known(place), place)
        self.assertEqual(places.known("inventory:bathroom"), "")


class Understanding(unittest.TestCase):
    def test_no_model_call_and_no_change_of_language_for_two_words(self):
        with mock.patch.object(brain.sv, "chat_json", side_effect=AssertionError("no model needed")):
            out = brain.converse("open inventory", "en-IN", 0.99, "ta-IN", None, 0, page="browse")
            self.assertEqual((out["intent"], out["place"], out["lang"]), ("open", "inventory", "ta-IN"))
            out = brain.converse("इन्वेंटरी खोलो", "hi-IN", 0.99, "en-IN", None, 0, page="browse")
            self.assertEqual((out["place"], out["lang"], out["detected"]), ("inventory", "hi-IN", True))

    def test_other_words_are_left_to_the_voice_model(self):
        with mock.patch.object(brain.sv, "chat_json", return_value={"intent": "open", "place": "inventory:dairy"}) as ask:
            out = brain.converse("where did I keep that milk of yesterday", "en-IN", 0.99, "en-IN", None, 0, page="inventory")
            self.assertEqual((out["intent"], out["place"]), ("open", "inventory:dairy"))
            self.assertIn('"place": str', ask.call_args[0][0])
            self.assertIn("Page now: inventory", ask.call_args[0][1])

    def test_at_the_stove_the_prompt_is_the_old_one(self):
        with mock.patch.object(brain.sv, "chat_json", return_value={"intent": "open", "place": "saved"}) as ask:
            out = brain.converse("open the lid now", "en-IN", 0.99, "en-IN", None, 0, page="cooking")
            self.assertEqual(ask.call_args[0][0], brain.load("voice", "voice_listen"))
            self.assertEqual(out["intent"], "ignore")

    def test_the_endpoint(self):
        with mock.patch.dict(SPEECH, transcript="open the milk products"):
            out = c.post("/api/listen", data={"lang": "en-IN", "page": "inventory"}, files={"audio": ("a.wav", b"RIFF", "audio/wav")}).json()
        self.assertEqual((out["intent"], out["place"]), ("open", "inventory:dairy"))
