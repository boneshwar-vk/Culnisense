"""Whose voice is heard, and when the microphone is asked for."""
import re, unittest
from tests import test_app as base  # sets up the fake Sarvam network first
from app import brain, config, places


class VoiceTests(unittest.TestCase):
    def test_voices_are_indian_and_made_for_conversation(self):
        own = {"od-IN": "or"}                                           # Sarvam writes Odia voices with "or"
        for lang, (_, voice) in config.LANGUAGES.items():
            name, spoken, style = voice.split("_")
            self.assertEqual(spoken, own.get(lang, lang[:2]), voice)
            self.assertIn(style, ("conversation", "conversational", "companion", "customer"), voice)
            self.assertNotIn(name, ("amelia", "sophia"))               # not Indian voices
            if lang not in ("ta-IN", "ml-IN", "od-IN"):                # these have no voice called conversational
                self.assertTrue(style.startswith("conversation"), voice)

    def test_the_app_starts_by_touch(self):
        steer = (config.ROOT / "static" / "steer.js").read_text(encoding="utf-8")
        self.assertIn("return sessionStorage.getItem(KEY) === 'on'", steer, "a first visit does not ask for the microphone")


if __name__ == "__main__":
    unittest.main()
