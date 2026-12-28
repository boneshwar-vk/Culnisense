"""Offline tests. The real Sarvam SDK runs against a fake network, so no key or credit is needed.
    python -m unittest -v"""
import base64, json, os, tempfile, unittest
from pathlib import Path
from unittest import mock

os.environ.update(SARVAM_API_KEY="test-key", TOOL_TOKEN="test-token", DB_PATH=tempfile.mktemp(suffix=".db"),
                  VISION_BASE_URL="", RATE_LIMIT_PER_MIN="1000", USE_PRISM="1", VISION_MODEL="gemma4",
                  BUDGET_WATCH="99999/99999/99999", BUDGET_TALK="99999/99999/99999", BUDGET_RUPEES="99999/99999/99999",
                  BUDGET_SCAN="999/999/999", BUDGET_IMPORT="999/999/999")

import httpx
from fastapi.testclient import TestClient
from sarvamai import SarvamAI
from app import brain, config, notes, sarvam_api as sv, store
config.TRANSLATIONS = config.ROOT / "none"  # these tests are about translating while the app runs; tests/test_translations.py reads the real file
from app.main import app
from app.prompts import load

SEEN = []
VISION = {"seen": "onion is golden", "view": "ok", "sure": "high", "status": "ready", "warning": "no"}
PRISM = {"p": 0.9}
CHOOSE = {"intent": "choose", "dish": "tomato rice", "reply": ""}
INTENT = dict(CHOOSE)
SAY = {"say": "Let's get the tomatoes in now."}
SPEECH = {"transcript": "tomato rice", "language_code": "en-IN", "language_probability": 0.98}


def chat(content):
    return {"id": "x", "object": "chat.completion", "created": 0, "model": "m",
            "choices": [{"index": 0, "finish_reason": "stop", "message": {"role": "assistant", "content": content}}]}


def fake(request: httpx.Request):
    path = request.url.path
    SEEN.append((path, request.content))
    if path.endswith("/speech-to-text"):
        return httpx.Response(200, json={"request_id": "1", **SPEECH})
    if path.endswith("/dictate"):
        return httpx.Response(200, json={"request_id": "1", "model": "dictate-v1", "transcript": "t", "text": "தண்ணீர் கொதிக்க வை",
                                         "language_code": "ta-IN", "corrections": [], "usage": {"audio_duration_s": 1, "words": 3}})
    if path.endswith("/text-to-speech"):
        return httpx.Response(200, json={"request_id": "1", "audios": [base64.b64encode(b"RIFF").decode()]})
    if path.endswith("/translate"):
        return httpx.Response(200, json={"request_id": "1", "translated_text": "\n".join("[kn] " + line for line in json.loads(request.content)["input"].split("\n")),
                                         "source_language_code": "en-IN"})
    if path == "/v2/chat/completions":
        return httpx.Response(200, json=chat(json.dumps(VISION)))
    if path == "/v1/chat/completions":
        body = json.loads(request.content)
        if "turn a recipe" in body["messages"][0]["content"]:
            return httpx.Response(200, json=chat(json.dumps({"name": "Test dish", "ingredients": ["salt"],
                "steps": [{"do": "Boil water", "look_for": "boiling", "warn_if": "", "minutes": 2}]})))
        if '"say": str}' in body["messages"][0]["content"]:
            return httpx.Response(200, json=chat(json.dumps(SAY)))
        return httpx.Response(200, json=chat(json.dumps(INTENT)))
    if path == "/v2/systemone":
        return httpx.Response(200, json={"model": "sarvam-prism", "usage": {"input_tokens": 1, "output_tokens": 0},
                                         "answers": {"done": {"type": "noul", "noul": PRISM["p"]}}})
    return httpx.Response(404, json={"error": path})


sv._client = SarvamAI(api_subscription_key="test-key", httpx_client=httpx.Client(transport=httpx.MockTransport(fake)))
c = TestClient(app)
IMG = "data:image/jpeg;base64,AAAA"


class Tests(unittest.TestCase):
    def test_english_reply_is_translated_into_the_users_script(self):
        hindi = "घी की जरूरत नहीं है"
        with mock.patch.object(brain, "tr", return_value="still english") as tr, mock.patch.object(sv, "translate", return_value=hindi) as tl:
            self.assertEqual(brain.in_script_or_translated("No ghee needed.", "hi-IN"), hindi)  # first try failed, second worked
            tr.assert_called_once(); tl.assert_called_once()
        with mock.patch.object(brain, "tr") as tr:
            self.assertEqual(brain.in_script_or_translated(hindi, "hi-IN"), hindi)  # already in script: left alone
            tr.assert_not_called()

    def test_screens_and_recipes(self):
        self.assertIn("Culnisense", c.get("/").text)
        self.assertIn('href="/app"', c.get("/").text)                  # the landing page leads to the app
        self.assertIn("Vegetable biryani", c.get("/dishes/veg-biryani").text)
        self.assertEqual(c.get("/dishes/tea", follow_redirects=False).status_code, 200)            # tea has a page of its own
        self.assertEqual(c.get("/dishes/poha", follow_redirects=False).headers["location"], "/app/poha")
        for app in ("/app", "/app/tomato-rice", "/app?dish=tomato-rice", "/?dish=tomato-rice"):
            self.assertIn("app.js", c.get(app).text)
        self.assertGreaterEqual(len(c.get("/api/recipes").json()), 15)
        self.assertTrue(c.get("/api/recipes/tomato-rice?lang=kn-IN").json()["steps"][0]["say"].startswith("[kn]"))
        for lang in c.get("/api/config").json()["languages"]:
            self.assertEqual(c.get(f"/api/strings?lang={lang}").status_code, 200, lang)

    def test_voice_speak_and_choose(self):
        out = c.post("/api/listen", data={"lang": "en-IN"}, files={"audio": ("a.wav", b"RIFF", "audio/wav")}).json()
        self.assertEqual(out["matches"][0]["id"], "tomato-rice", out)
        self.assertTrue(c.post("/api/speak", json={"lang": "en-IN", "text": "hello " * 150}).json()["audio"])

    def setUp(self):
        INTENT.update(CHOOSE)

    def listen(self, lang="en-IN", recipe="", **speech):
        SEEN.clear()
        with mock.patch.dict(SPEECH, speech):
            return c.post("/api/listen", data={"lang": lang, "recipe_id": recipe},
                          files={"audio": ("a.wav", b"RIFF", "audio/wav")}).json()

    def test_detected_language_reaches_the_model_and_the_reply(self):
        out = self.listen(transcript="வெங்காயம் எப்படி வதக்குவது", language_code="ta-IN")
        self.assertEqual((out["lang"], out["detected"]), ("ta-IN", True))
        sent = dict(SEEN)
        stt = next(b for p, b in SEEN if p.endswith("/speech-to-text"))
        self.assertIn(b"unknown", stt)               # Saaras is asked to detect, not told
        self.assertNotIn(b"en-IN", stt)
        system, user = json.loads(sent["/v1/chat/completions"])["messages"]
        self.assertIn("Language tag: ta-IN (Tamil)", user["content"])
        self.assertTrue(system["content"].startswith(load("voice")))

    def test_every_voice_language_is_followed(self):
        for lang in config.LANGUAGES:
            self.assertEqual(self.listen(language_code=lang)["lang"], lang)

    def test_conversation_language_is_kept_when_the_tag_cannot_be_used(self):
        for speech in ({"language_code": None}, {"language_code": "ur-IN"},
                       {"language_code": "hi-IN", "language_probability": 0.2}, {"transcript": ""}):
            out = self.listen("ta-IN", **speech)
            self.assertEqual((out["lang"], out["detected"]), ("ta-IN", False), speech)
        self.assertEqual(self.listen("ta-IN", language_code="hi-IN", language_probability=None)["lang"], "hi-IN")

    def test_commands_never_change_the_language(self):
        """Any conversation language, any wrong tag, any wording: only the meaning counts."""
        for current in config.LANGUAGES:
            for tag in config.LANGUAGES:
                for intent in ("start", "next", "previous", "repeat", "wait", "resume", "stop", "yes", "no", "ignore"):
                    with mock.patch.object(brain.sv, "chat_json", return_value={"intent": intent, "reply": "wrong language"}):
                        out = brain.converse("नेक्स्ट", tag, 0.99, current, None, 0)
                    self.assertEqual(out["lang"], current, (current, tag, intent))
                    if tag != current:
                        self.assertEqual((out["detected"], out["reply"]), (False, ""))

    def test_instant_commands_never_change_the_language(self):
        for words in ("Next.", "stop", "अगला", "ಮುಂದೆ", "அடுத்து"):
            out = self.listen("pa-IN", recipe="tea", transcript=words, language_code="hi-IN")
            self.assertEqual((out["lang"], out["detected"]), ("pa-IN", False), words)

    def test_content_changes_the_language(self):
        for intent in ("choose", "look", "cue", "question"):
            INTENT["intent"] = intent
            self.assertEqual(self.listen("mr-IN", language_code="en-IN")["lang"], "en-IN", intent)

    def test_next_step_audio_is_ready(self):
        c.post("/api/speak", json={"lang": "en-IN", "text": "Add the prepared onions."})
        SEEN.clear()
        out = c.post("/api/speak", json={"lang": "en-IN", "text": "This one looks finished.\nAdd the prepared onions."}).json()
        self.assertEqual(len(out["audio"]), 2)
        self.assertEqual(len(SEEN), 1)

    def test_odd_model_answers_are_survived(self):
        for odd, want in (({"intent": "Question", "reply": "r"}, "question"), ({"intent": "answer", "reply": "r"}, "question"),
                          ({"intent": None, "reply": ""}, "ignore"), ({"intent": ["stop"], "dish": ["tea"]}, "ignore"),
                          ({"intent": " Stop "}, "stop"), ({}, "ignore")):
            with mock.patch.object(brain.sv, "chat_json", return_value=odd):
                out = brain.converse("x", "ta-IN", 0.9, "mr-IN", None, 0)
            self.assertEqual(out["intent"], want, odd)
            self.assertEqual(out["lang"], "ta-IN" if want == "question" else "mr-IN")

    def test_warning_is_given_in_english_when_translation_fails(self):
        VISION["warning"] = "listed"
        with mock.patch.object(brain.sv, "translate", side_effect=RuntimeError):
            out = c.post("/api/watch", json={"lang": "bn-IN", "recipe_id": "tea", "step": 0, "frames": [IMG]}).json()
            partial = c.get("/api/recipes/lemon-rice?lang=bn-IN").json()["partial"]
        VISION["warning"] = "no"
        self.assertEqual(out["say_lang"], "en-IN")
        self.assertTrue(out["say"].startswith("Careful"))
        self.assertTrue(partial)
        self.assertFalse(c.get("/api/recipes/lemon-rice?lang=bn-IN").json()["partial"])

    def test_shipped_translations_need_no_model_call(self):
        lines = {t: f"<{t}>" for t in brain.fixed_texts()}
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "translations.json"
            path.write_text(json.dumps({"gu-IN": lines}), encoding="utf-8")
            with mock.patch.object(config, "TRANSLATIONS", path):
                store.seed()
        SEEN.clear()
        c.get("/api/strings?lang=gu-IN")
        c.get("/api/recipes?lang=gu-IN")
        self.assertEqual(c.get("/api/recipes/tea?lang=gu-IN").json()["name"], "<Tea>")
        VISION["warning"] = "listed"
        c.post("/api/watch", json={"lang": "gu-IN", "recipe_id": "tea", "step": 0, "frames": [IMG]})
        VISION["warning"] = "no"
        self.assertEqual([p for p, _ in SEEN if p.endswith("/translate")], [])

    def asked(self):
        """What the voice model was sent last."""
        return json.loads([b for p, b in SEEN if p == "/v1/chat/completions"][-1])["messages"][1]["content"]

    def test_voice_is_told_what_the_eyes_saw_and_what_was_said(self):
        SEEN.clear()
        form = {"lang": "en-IN", "recipe_id": "tomato-rice", "step": 1, "eyes": "Onions are light golden.", "eyes_sure": "high",
                "eyes_age": 3, "talk": "Cook: how much salt?\nYou: Half a teaspoon."}
        post = lambda **more: c.post("/api/listen", data={**form, **more}, files={"audio": ("a.wav", b"RIFF", "audio/wav")})
        post()
        for line in ("Step now: Add the curry leaves and the chopped onion.", "Done when: onion evenly light golden brown.",
                     "Step after it: Add the chopped tomatoes", "Eyes, 3 seconds ago: Onions are light golden.",
                     "Talk so far: Cook: how much salt? / You: Half a teaspoon."):
            self.assertIn(line, self.asked())
        post(eyes_sure="medium")
        self.assertIn("Eyes, 3 seconds ago, not sure: Onions", self.asked())
        post(eyes_sure="none")
        self.assertIn("Eyes: cannot see the pan clearly right now.", self.asked())
        self.assertNotIn("light golden.", self.asked().split("Eyes:")[1])
        post(eyes="", eyes_sure="")
        self.assertNotIn("Eyes", self.asked())

    def test_spoken_step(self):
        ask = lambda **more: c.post("/api/guide", json={"lang": "ta-IN", "recipe_id": "tomato-rice", "step": 2, **more})
        SEEN.clear()
        self.assertEqual(ask().json(), SAY)
        self.assertNotIn("Just finished", self.asked())
        ask()
        self.assertEqual(len(SEEN), 1)               # the same step is not made twice
        ask(eyes="The onions are golden.")
        self.assertIn("Just finished: Add the curry leaves", self.asked())
        self.assertIn("Eyes, 0 seconds ago: The onions are golden.", self.asked())
        with mock.patch.dict(SAY, {"say": ""}):      # the app then reads the recipe's own words
            quiet = TestClient(app, raise_server_exceptions=False)
            out = quiet.post("/api/guide", json={"lang": "ta-IN", "recipe_id": "tomato-rice", "step": 3})
            self.assertEqual(out.status_code, 502)
        self.assertEqual(ask(step=99).status_code, 400)

    def test_recipe_file_becomes_a_dish_and_answers_questions(self):
        listed = lambda q="": "txt-lemon-poha" in [r["id"] for r in c.get("/api/recipes?q=" + q).json()]
        store.save_recipe({**store.get("txt-lemon-poha"), "steps": []}, builtin=True)
        self.assertFalse(listed() or listed("lemon poha"))      # nothing to cook from yet, so it is not among the dishes
        self.assertEqual(store.search("lemon poha", 3)[0]["id"], "txt-lemon-poha")      # but the voice finds it
        SEEN.clear()
        made = c.get("/api/recipes/txt-lemon-poha").json()
        self.assertEqual(made["steps"][0]["do"], "Boil water")
        c.get("/api/recipes/txt-lemon-poha")
        self.assertEqual(len(SEEN), 1)               # its steps are made once
        self.assertEqual((made["serves"], made["ahead"], made["before"]), (None, 0, ""))
        self.assertTrue(listed())
        found = notes.find("I have no peanuts, what can I use?", store.get("txt-lemon-poha"), "Heat the oil")
        self.assertIn("roasted chana dal or cashews", found)
        long = {"id": "x", "name": "Big", "source": store.get("txt-lemon-poha")["source"] + "\n\nPeanuts keep for a week. " * 80}
        found = notes.find("the peanuts or the cashews?", long, "Rinse the poha in a sieve")
        self.assertIn("roasted chana dal or cashews", found)                      # a long file: only what helps
        self.assertIn("Rinse the poha in a sieve", found)
        self.assertLess(len(found), 3500)
        self.assertIn("Thin poha turns mushy", notes.find("why is my poha mushy?"))          # no dish open, clear match
        self.assertEqual(notes.find("how do I sharpen a knife?"), "")             # the model answers by itself
        self.assertEqual(notes.find("how much salt?", store.get("tea"), "Boil the water."), "")
        self.assertEqual(notes.words("தக்காளி சாதம்"), {"தக்காளி", "சாதம்"})

    def test_removed_recipe_file_disappears(self):
        with tempfile.TemporaryDirectory() as d, mock.patch.object(config, "RECIPE_FILES", Path(d)):
            (Path(d) / "My Dish.txt").write_text("# My dish\n\nBoil it.", encoding="utf-8")
            store.load_files()
            self.assertEqual([(r["id"], r["name"]) for r in store.files()], [("txt-my-dish", "My dish")])
        store.load_files()
        self.assertEqual([r["id"] for r in store.files()], ["txt-lemon-poha"])

    def test_eyes_must_be_sure(self):
        body = {"lang": "en-IN", "recipe_id": "tomato-rice", "step": 1, "frames": [IMG]}
        for change, want in (({}, "ready"), ({"sure": "medium"}, "unsure"), ({"sure": None}, "unsure"),
                             ({"status": "not_yet", "sure": "medium"}, "not_yet")):
            with mock.patch.dict(VISION, change):
                self.assertEqual(c.post("/api/watch", json=body).json()["status"], want, change)
        for kind, words in (("listed", "heavy smoke"), ("other", "Something looks wrong")):
            with mock.patch.dict(VISION, warning=kind):
                self.assertIn(words, c.post("/api/watch", json=body).json()["say"])

    def test_dictation_detects_language(self):
        SEEN.clear()
        out = c.post("/api/dictate", data={"lang": "en-IN"}, files={"audio": ("a.wav", b"RIFF", "audio/wav")}).json()
        self.assertEqual(out["lang"], "ta-IN", out)
        self.assertNotIn(b"language_code", SEEN[0][1])

    def test_watch_sends_images_and_prism_can_veto(self):
        body = {"lang": "en-IN", "recipe_id": "tomato-rice", "step": 1, "frames": [IMG]}
        self.assertEqual(c.post("/api/watch", json=body).json()["status"], "ready")
        self.assertTrue(any(p == "/v2/chat/completions" and IMG.encode() in b for p, b in SEEN))
        PRISM["p"] = 0.1
        self.assertEqual(c.post("/api/watch", json=body).json()["status"], "unsure")
        PRISM["p"] = 0.9

    def test_unclear_view_is_never_ready(self):
        VISION["view"] = "unclear"
        out = c.post("/api/watch", json={"lang": "en-IN", "recipe_id": "tomato-rice", "step": 0, "frames": [IMG]}).json()
        VISION["view"] = "ok"
        self.assertEqual(out["status"], "unsure")

    def test_own_recipe_is_private_to_its_id(self):
        out = c.post("/api/import", data={"text": "Boil the water and then add salt to it."}).json()
        self.assertEqual(c.get("/api/recipes/" + out["id"]).json()["name"], "Test dish")
        self.assertNotIn(out["id"], [r["id"] for r in c.get("/api/recipes").json()])

    def test_helpline_needs_token(self):
        q = {"question": "how long to boil tea?", "language": "en-IN"}
        self.assertEqual(c.post("/api/tools/recipe-helpline", json=q).status_code, 401)

    def test_cowork_connector_is_open_and_free(self):
        rpc = lambda method, params=None, i=1: c.post("/mcp", json={"jsonrpc": "2.0", "id": i, "method": method, "params": params or {}})
        init = rpc("initialize", {"protocolVersion": "2025-06-18"}).json()["result"]
        self.assertEqual(init["serverInfo"]["name"], "culnisense")
        tools = rpc("tools/list").json()["result"]["tools"]
        self.assertEqual({t["name"] for t in tools}, {"search_recipes", "get_recipe", "shopping_list"})
        self.assertTrue(all(t["annotations"]["readOnlyHint"] for t in tools))
        SEEN.clear()
        found = json.loads(rpc("tools/call", {"name": "search_recipes", "arguments": {"query": "tea"}}).json()["result"]["content"][0]["text"])
        self.assertIn("tea", [r["id"] for r in found])
        tea = json.loads(rpc("tools/call", {"name": "get_recipe", "arguments": {"id": "tea"}}).json()["result"]["content"][0]["text"])
        self.assertEqual(tea["steps"][0]["look_for"], "water at a rolling boil")
        shop = rpc("tools/call", {"name": "shopping_list", "arguments": {"ids": ["masala-chai", "tea"]}}).json()
        self.assertIn("ginger", shop["result"]["content"][0]["text"])
        self.assertEqual(SEEN, [], "the connector must not call any model")
        self.assertEqual(c.post("/mcp", json={"jsonrpc": "2.0", "method": "notifications/initialized"}).status_code, 202)
        self.assertEqual(c.get("/mcp").status_code, 405)
        both = c.post("/mcp", json=[{"jsonrpc": "2.0", "id": 1, "method": "ping"}, {"jsonrpc": "2.0", "id": 2, "method": "ping"}]).json()
        self.assertEqual([r["id"] for r in both], [1, 2])

    def test_cowork_connector_cannot_see_custom_recipes(self):
        store.save_recipe({"id": "txt-secret", "name": "Grandma's secret", "region": "", "diet": "", "ingredients": ["saffron"],
                    "steps": [], "source": "family recipe"}, builtin=False)
        rpc = lambda name, args: c.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": name, "arguments": args}}).json()
        self.assertTrue(rpc("get_recipe", {"id": "txt-secret"})["result"]["isError"])
        self.assertEqual(rpc("shopping_list", {"ids": ["txt-secret"]})["result"]["content"][0]["text"], "[]")
        self.assertNotIn("txt-secret", rpc("search_recipes", {"query": "secret saffron"})["result"]["content"][0]["text"])
        self.assertEqual(rpc("no_such_tool", {})["error"]["code"], -32602)

    def test_bad_input(self):
        self.assertEqual(c.get("/api/recipes?lang=xx").status_code, 400)
        bad = {"lang": "en-IN", "recipe_id": "tomato-rice", "step": 0, "frames": ["http://example.com/a.jpg"]}
        self.assertEqual(c.post("/api/watch", json=bad).status_code, 422)


if __name__ == "__main__":
    unittest.main()


class Showcase(unittest.TestCase):
    ROOT = config.ROOT / "static" / "showcase"

    def files_in(self, html):
        for src in __import__("re").findall(r'/static/showcase/([\w/.-]+)', html):
            self.assertTrue((self.ROOT / src).exists(), src)

    def test_mixed_reality_page_has_all_its_files(self):
        page = TestClient(app).get("/ar/paneer-butter-masala", follow_redirects=False)
        self.assertEqual(page.status_code, 200)
        old = {"/ar": "/ar/paneer-butter-masala", "/demo/xr": "/ar/paneer-butter-masala", "/ar?dish=tea": "/ar/tea", "/app?dish=tea": "/app/tea", "/ar/poha": "/app/poha"}
        for link, now in old.items():                                                # older links lead to the new addresses
            self.assertEqual(TestClient(app).get(link, follow_redirects=False).headers["location"], now)
        self.assertIn('href="/ar/paneer-butter-masala"', TestClient(app).get("/dishes/paneer-butter-masala").text)
        for name in ("xr.js", "stage.js", "panfind.js", "panworker.js", "xr.css", "kitchen.glb", "hand.glb", "kitchen.jpg", "kitchen-large.jpg", "kitchen-tea.jpg", "kitchen-tea-large.jpg"):
            self.assertTrue((config.ROOT / "static" / "xr" / name).is_file(), name)
        self.assertIn("Take the headset off", page.text)                 # the safety list comes before a real pan

    def test_ar_adds_what_the_recipe_lists(self):
        import re
        from app.recipes_data import RECIPES
        js = (config.ROOT / "static" / "xr" / "xr.js").read_text(encoding="utf-8")
        for rid, name, elsewhere in (("paneer-butter-masala", "PANEER", {"2 tbsp butter", "1 cup water"}), ("tea", "CHAI", set())):      # butter goes in twice, the water into the blender
            beats = js[js.index(f"const {name} = ["):]; beats = beats[:beats.index("\n];")]
            labels, recipe = [x.lower() for x in re.findall(r"label: '([^']+)'", beats)], next(r for r in RECIPES if r["id"] == rid)
            self.assertEqual({int(n) for n in re.findall(r"\{ s: (\d)", beats)}, set(range(len(recipe["steps"]))))
            for line in recipe["ingredients"]:
                if line not in elsewhere:
                    self.assertTrue(any(line.lower().split(",")[0] in label for label in labels), f"{rid}: {line} is not in AR")

    @unittest.skipUnless(__import__("shutil").which("node"), "needs node")
    def ask(self, path, answer, **body):
        with mock.patch("app.sarvam_api.see", return_value=answer) as eyes, mock.patch("app.sarvam_api.chat_json", return_value=answer):
            r = TestClient(app).post(path, json=body)
        return r, eyes

    def test_the_eyes_point_at_the_pan(self):
        frame = {"lang": "en-IN", "frames": ["data:image/jpeg;base64,AAAA"], "camera": "1280x960 camera 1, facing back"}
        self.assertEqual(self.ask("/api/pan", {"box": [200, 100, 600, 800], "sure": "high"}, **frame)[0].json(), {"box": [.2, .1, .6, .8]})
        for wrong in ({"box": None}, {}, {"box": [1, 2, 3]}, {"box": ["a", 1, 2, 3]}, {"box": [600, 100, 200, 800]}, {"box": [0, 0, 2000, 500]},
                      {"box": [200, 100, 600, 800], "sure": "low"}):
            self.assertEqual(self.ask("/api/pan", wrong, **frame)[0].json(), {"box": None}, wrong)
        self.assertEqual(self.ask("/api/pan", {}, lang="en-IN", frames=[])[0].status_code, 400)
        self.assertEqual(self.ask("/api/pan", {}, **{**frame, "camera": "a\nb"})[0].status_code, 422)

    def test_what_is_added_comes_from_the_list_or_is_asked(self):
        body = {"lang": "en-IN", "frames": ["data:image/jpeg;base64,AAAA"], "items": {"butter": "butter", "onion": "onion, chopped"}}
        said = lambda **a: self.ask("/api/added", {"held": "", "held_id": "none", "in_pan": [], "sure": "high", **a}, **body)[0].json()
        r, eyes = self.ask("/api/added", {"held": "a cube of butter", "held_id": "butter", "now": "held", "in_pan": ["onion", "onion", "gold", 3], "sure": "high"}, **body)
        self.assertEqual(r.json(), {"held": "a cube of butter", "held_id": "butter", "guessed": False, "sure": "high", "in_pan": ["onion"], "added": [], "gone": "", "other": ""})
        self.assertIn("onion = onion, chopped", eyes.call_args[0][1])
        self.assertEqual(said()["held_id"], "")
        r, _ = self.ask("/api/added", {"held": "", "held_id": "none", "in_pan": ["sugar", "leaves"], "sure": "high"}, **{**body, "items": {"sugar": "sugar", "leaves": "tea"}})
        self.assertEqual(r.json()["in_pan"], ["leaves"])                             # white bubbles were once taken for sugar
        self.assertEqual(said(held="tomato", held_id="other")["held_id"], "other")
        unclear = said(held="something", held_id="butter", in_pan=["onion"], added=["onion"], sure="low")
        self.assertEqual([unclear[k] for k in ("held_id", "in_pan", "added")], ["other", [], []])
        guess = said(held="pale lump", traits="pale yellow, solid", held_id="other", guess="butter", sure="low")
        self.assertEqual((guess["held_id"], guess["guessed"]), ("butter", True))    # by its looks, out of what the step still needs
        self.assertEqual(said(held="tomato", held_id="other", guess="gold")["held_id"], "other")
        self.assertEqual(self.ask("/api/added", {}, **{**body, "items": {}})[0].status_code, 422)
        self.assertEqual(self.ask("/api/name", {"id": "butter"}, heard="vennai", items=body["items"])[0].json(), {"id": "butter"})
        self.assertEqual(self.ask("/api/name", {"id": "gold"}, heard="thangam", items=body["items"])[0].json(), {"id": ""})

    def test_the_server_takes_every_step_as_the_page_sends_it(self):
        import re
        js = (config.ROOT / "static" / "xr" / "xr.js").read_text(encoding="utf-8")
        looks = dict(re.findall(r"(\w+): \['[^']+', '([^']+)'\]", js[js.index("const LOOKS"):js.index("const put =")]))
        for beats in ("PANEER", "CHAI"):
            part = js[js.index(f"const {beats} = ["):]
            steps = {}
            for step, thing in re.findall(r"\{ s: (\d), add: '(\w+)'", part[:part.index("\n];")]):
                steps.setdefault(step, {})[thing] = looks[thing]
            self.assertGreater(len(steps), 1)
            for items in steps.values():
                r, _ = self.ask("/api/added", {"held": "", "in_pan": [], "sure": "high"}, lang="en-IN", frames=["data:image/jpeg;base64,AAAA"], items=items)
                self.assertEqual(r.status_code, 200, r.text)

    def test_the_phone_ticks_off_what_the_recipe_lists(self):
        """static/added.js: every line it points at is that ingredient, and it looks the same as in AR."""
        import re
        code = (config.ROOT / "static" / "added.js").read_text(encoding="utf-8")
        ar = (config.ROOT / "static" / "xr" / "xr.js").read_text(encoding="utf-8")
        tea = code.index("'tea': ["), code.index("'paneer-butter-masala': [")
        one = r"\['(\w+)', (\d+), '([^']+)', '([^']+)'\]"
        for dish, part in (("tea", code[tea[0]:tea[1]]), ("paneer-butter-masala", code[code.index("const oil ="):tea[0]] + code[tea[1]:code.index("const NO")])):
            lines = store.get(dish)["ingredients"]
            found = re.findall(one, part)
            self.assertGreater(len(found), 3)
            for thing, line, name, look in found:
                self.assertIn(name.split()[-1].rstrip("s").removesuffix("e"), lines[int(line)], thing)
                self.assertIn(f"{thing}: ['{name}', '{look}']", ar)

    def test_the_pan_is_found_and_followed(self):
        import json, subprocess
        out = json.loads(subprocess.run(["node", str(config.ROOT / "tests" / "pan" / "check.mjs")], capture_output=True, text=True, check=True).stdout)
        for name in ("found", "height", "size", "followed"):                        # metres
            self.assertLess(out[name], 0.01, name)
        self.assertLess(out["learnt"], 0.3)                                          # degrees left after the cook marks it
        self.assertLess(out["pointed"], 0.02)                                        # from the rough boxes of the vision model
        self.assertLess(out["pointedSize"], 0.01)
        self.assertLess(out["calibrated"], 0.01)                                     # the camera's angle was wrong and nobody marked the pan
        self.assertLess(out["angle"], 0.6)
        self.assertLess(out["miss"], 0.6)                                            # pixels: the most xr.js accepts before it says it has found the pan
        self.assertTrue(out["nothing"])                                              # an empty picture holds no pan

    def test_a_tea_pan_is_found_in_spite_of_its_handle(self):
        import json, subprocess
        out = json.loads(subprocess.run(["node", str(config.ROOT / "tests" / "pan" / "tea.mjs")], capture_output=True, text=True, check=True).stdout)
        self.assertEqual(len(out), 9)                                                # 12, 14 and 18 cm wide; the box as it should be, with the handle in it, and followed
        for name, off in out.items():                                                # metres, the worst of three runs
            self.assertLess(off["place"], 0.03 if "handle" in name else 0.02, name)
            self.assertLess(off["size"], 0.005, name)

    def test_pick_a_dish(self):
        page = TestClient(app).get("/demo")
        self.assertEqual(page.status_code, 200)
        self.files_in(page.text)
        js = (self.ROOT / "menu.js").read_text()
        import re
        for dish in re.findall(r"id: '([\w-]+)'", js):           # every dish in the scroll has its render
            self.assertTrue((self.ROOT / "menu" / "dish" / f"{dish}.webp").exists(), dish)
        for names in re.findall(r"ing: \[([^\]]+)\]", js):        # and every circling ingredient its picture
            for name in re.findall(r"'([\w-]+)'", names):
                self.assertTrue((self.ROOT / "menu" / "ing" / f"{name}.webp").exists(), name)

    def test_step_previews(self):
        for dish, words, frames in (("paneer-butter-masala", "Five steps in one kadhai", 121), ("tea", "Four steps in one saucepan", 97)):
            page = TestClient(app).get(f"/demo/{dish}")
            self.assertEqual(page.status_code, 200)
            self.assertIn(words, page.text)
            self.assertIn(f'data-frames="{frames}"', page.text)               # preview.js draws exactly this many
            self.assertEqual(len(list((self.ROOT / dish / "frames").glob("f_*.webp"))), frames)
            self.files_in(page.text)

    def test_dish_without_preview_goes_to_cooking(self):
        r = TestClient(app).get("/demo/dal-tadka", follow_redirects=False)
        self.assertIn(r.status_code, (302, 307))
        self.assertEqual(r.headers["location"], "/app/dal-tadka")
