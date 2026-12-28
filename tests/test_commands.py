import unittest
from unittest import mock
from app import brain


class Commands(unittest.TestCase):
    def test_whole_phrases_only(self):
        with mock.patch.object(brain.sv, "chat_json", side_effect=AssertionError("asked the model")):
            for okay in ("Okay.", "சரி", "हाँ", "ಸರಿ", "అవును", "અચ્છા"):
                self.assertEqual(brain.understand(okay, "en-IN", brain.store.get("tea"), 1, page="cooking")["intent"], "yes", okay)
        self.assertEqual(brain.quick_command("Next."), "next")
        self.assertEqual(brain.quick_command("How should it look?"), "cue")
        self.assertEqual(brain.quick_command("அடுத்து"), "next")
        self.assertEqual(brain.quick_command("what is next on television"), "")

    def test_localise_keeps_order_and_adds_cues(self):
        out = brain.localise({"id": "x", "name": "n", "ingredients": ["a"],
                              "steps": [{"do": "d1", "look_for": "l1"}, {"do": "d2", "look_for": ""}]}, "en-IN")
        self.assertEqual([(s["say"], s["cue"]) for s in out["steps"]], [("d1", "l1"), ("d2", "")])


class Batching(unittest.TestCase):
    def test_many_lines_cost_one_call_and_keep_order(self):
        calls = []

        def fake(text, lang):
            calls.append(text)
            return "\n".join("x " + line for line in text.split("\n"))

        seen = {}

        def cached(key, make):
            if key not in seen:
                seen[key] = make()
            return seen[key]

        with mock.patch.object(brain.sv, "translate", fake), mock.patch.object(brain.config, "HAS_KEY", True), \
                mock.patch.object(brain.store, "peek", seen.get), mock.patch.object(brain.store, "cached", cached):
            out = brain.tr_many([f"batch line {n}" for n in range(30)], "hi-IN")
        self.assertEqual(out, [f"x batch line {n}" for n in range(30)])
        self.assertEqual(len(calls), 2)
