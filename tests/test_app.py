"""Offline tests. The real Sarvam SDK runs against a fake network, so no key or credit is needed.
    python -m unittest -v"""
import base64, json, os, tempfile, unittest
from unittest import mock

os.environ.update(SARVAM_API_KEY="test-key", TOOL_TOKEN="test-token", DB_PATH=tempfile.mktemp(suffix=".db"),
                  VISION_BASE_URL="", RATE_LIMIT_PER_MIN="1000", USE_PRISM="1", VISION_MODEL="gemma4")

import httpx
from fastapi.testclient import TestClient
from sarvamai import SarvamAI
from app import config, sarvam_api as sv
from app.main import app

SEEN = []
VISION = {"view": "ok", "status": "ready", "warning": False, "seen": "onion is golden"}
PRISM = {"p": 0.9}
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
        return httpx.Response(200, json=chat('{"intent":"choose","dish":"tomato rice","reply":""}'))
    if path == "/v2/systemone":
        return httpx.Response(200, json={"model": "sarvam-prism", "usage": {"input_tokens": 1, "output_tokens": 0},
                                         "answers": {"done": {"type": "noul", "noul": PRISM["p"]}}})
    return httpx.Response(404, json={"error": path})


sv._client = SarvamAI(api_subscription_key="test-key", httpx_client=httpx.Client(transport=httpx.MockTransport(fake)))
c = TestClient(app)
IMG = "data:image/jpeg;base64,AAAA"


class Tests(unittest.TestCase):
    def test_screens_and_recipes(self):
        self.assertIn("Culnisense", c.get("/").text)
        self.assertGreaterEqual(len(c.get("/api/recipes").json()), 15)
        self.assertTrue(c.get("/api/recipes/tomato-rice?lang=kn-IN").json()["steps"][0]["say"].startswith("[kn]"))
        for lang in c.get("/api/config").json()["languages"]:
            self.assertEqual(c.get(f"/api/strings?lang={lang}").status_code, 200, lang)

    def test_voice_speak_and_choose(self):
        out = c.post("/api/listen", data={"lang": "en-IN"}, files={"audio": ("a.wav", b"RIFF", "audio/wav")}).json()
        self.assertEqual(out["matches"][0]["id"], "tomato-rice", out)
        self.assertTrue(c.post("/api/speak", json={"lang": "en-IN", "text": "hello " * 150}).json()["audio"])

    def listen(self, lang="en-IN", **speech):
        SEEN.clear()
        with mock.patch.dict(SPEECH, speech):
            return c.post("/api/listen", data={"lang": lang}, files={"audio": ("a.wav", b"RIFF", "audio/wav")}).json()

    def test_detected_language_reaches_the_model_and_the_reply(self):
        out = self.listen(transcript="வெங்காயம் எப்படி வதக்குவது", language_code="ta-IN")
        self.assertEqual((out["lang"], out["detected"]), ("ta-IN", True))
        sent = dict(SEEN)
        stt = next(b for p, b in SEEN if p.endswith("/speech-to-text"))
        self.assertIn(b"unknown", stt)               # Saaras is asked to detect, not told
        self.assertNotIn(b"en-IN", stt)
        system, user = json.loads(sent["/v1/chat/completions"])["messages"]
        self.assertIn("Language tag: ta-IN (Tamil)", user["content"])
        self.assertIn("language of the tag", system["content"])

    def test_every_voice_language_is_followed(self):
        for lang in config.LANGUAGES:
            self.assertEqual(self.listen(language_code=lang)["lang"], lang)

    def test_conversation_language_is_kept_when_the_tag_cannot_be_used(self):
        for speech in ({"language_code": None}, {"language_code": "ur-IN"},
                       {"language_code": "hi-IN", "language_probability": 0.2}, {"transcript": ""},
                       {"transcript": "Next."}, {"transcript": "Yes"}):
            out = self.listen("ta-IN", **speech)
            self.assertEqual((out["lang"], out["detected"]), ("ta-IN", False), speech)
        self.assertEqual(self.listen("ta-IN", language_code="hi-IN", language_probability=None)["lang"], "hi-IN")
        self.assertEqual(self.listen("ta-IN", transcript="How should it look?")["lang"], "en-IN")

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

    def test_tools_need_token_and_mcp_works(self):
        msg = {"jsonrpc": "2.0", "id": 1, "method": "tools/call",
               "params": {"name": "shopping_list", "arguments": {"ids": ["masala-chai"]}}}
        self.assertEqual(c.post("/mcp", json=msg).status_code, 401)
        ok = c.post("/mcp", json=msg, headers={"Authorization": "Bearer test-token"}).json()
        self.assertIn("ginger", ok["result"]["content"][0]["text"])

    def test_bad_input(self):
        self.assertEqual(c.get("/api/recipes?lang=xx").status_code, 400)
        bad = {"lang": "en-IN", "recipe_id": "tomato-rice", "step": 0, "frames": ["http://example.com/a.jpg"]}
        self.assertEqual(c.post("/api/watch", json=bad).status_code, 422)


if __name__ == "__main__":
    unittest.main()
