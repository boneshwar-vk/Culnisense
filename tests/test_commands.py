import unittest
from app import brain


class Commands(unittest.TestCase):
    def test_whole_phrases_only(self):
        self.assertEqual(brain.quick_command("Next."), "next")
        self.assertEqual(brain.quick_command("How should it look?"), "cue")
        self.assertEqual(brain.quick_command("அடுத்து"), "next")
        self.assertEqual(brain.quick_command("what is next on television"), "")

    def test_localise_keeps_order_and_adds_cues(self):
        out = brain.localise({"id": "x", "name": "n", "ingredients": ["a"],
                              "steps": [{"do": "d1", "look_for": "l1"}, {"do": "d2", "look_for": ""}]}, "en-IN")
        self.assertEqual([(s["say"], s["cue"]) for s in out["steps"]], [("d1", "l1"), ("d2", "")])
