"""Credits: what is counted, what it costs, who sees the balance, and what happens when it runs out. Offline."""
import io, json, unittest, wave
from collections import Counter
from unittest import mock

import httpx
from sarvamai import SarvamAI
from tests import test_app as base  # sets up the fake Sarvam network first
from app import brain, config, main, meter, sarvam_api as sv, store, trace, voice_agent

c, IMG = base.c, base.IMG
WATCH = {"lang": "en-IN", "recipe_id": "tomato-rice", "step": 1, "frames": [IMG]}


def wav(secs):
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(b"\0\0" * int(16000 * secs))
    return out.getvalue()


def network(status=200, only="", body=None):
    """The fake network, except that paths ending in `only` answer with an error."""
    def answer(request):
        if status != 200 and request.url.path.endswith(only):
            return httpx.Response(status, json=body or {"error": {"code": "x", "message": "no"}})
        return base.fake(request)
    return mock.patch.object(sv, "_client", SarvamAI(api_subscription_key="k", httpx_client=httpx.Client(transport=httpx.MockTransport(answer))))


class MeterTest(unittest.TestCase):
    def setUp(self):
        self.reset()
        sv.speak.cache_clear()
        base.INTENT.update(base.CHOOSE)
        main._guesses.clear()
        self.sid = self.id()[-60:]
        for name, value in (("CREDITS_START", 0.0), ("CREDITS_DATE", ""), ("SHOW_BALANCE", False), ("OWNER_CODE", "")):
            patch = mock.patch.object(config, name, value)
            patch.start()
            self.addCleanup(patch.stop)

    def reset(self, disk=True):
        """disk=False is a restart on the same disk."""
        with meter._lock:
            if meter._timer:
                meter._timer.cancel()
            meter._timer, meter._total, meter._ran_out = None, None, 0.0
            meter._unsaved.clear(); meter._sessions.clear()
        if disk:
            with meter._db() as con:
                con.execute("DELETE FROM spent")

    def usage(self, **headers):
        return c.get("/api/usage", headers={"X-Session": self.sid, **headers}).json()

    def post(self, path, **kw):
        return c.post(path, headers={"X-Session": self.sid}, **kw)

    # ---- counting ----
    def test_speech_is_charged_once_and_the_cache_is_free(self):
        for _ in range(3):
            self.post("/api/speak", json={"lang": "en-IN", "text": "a" * 100})
        self.assertEqual(self.usage()["dish"], {"rupees": 0.2, "unpriced": 0, "calls": 1})
        self.assertEqual(c.get("/api/usage", headers={"X-Session": "someone else"}).json()["dish"], {"rupees": 0, "unpriced": 0, "calls": 0})

    def test_listening_counts_the_length_of_the_sound_and_the_unknown_price(self):
        self.post("/api/listen", data={"lang": "en-IN"}, files={"audio": ("a.wav", wav(60), "audio/wav")})
        self.assertEqual(self.usage()["dish"], {"rupees": 0.49, "unpriced": 1, "calls": 2})  # the voice model has no known price
        self.assertAlmostEqual(meter.seconds(wav(2.5)), 2.5)
        long = bytearray(wav(1)); long[40:44] = b"\xff\xff\xff\x7f"                          # a header that promises far more
        self.assertLess(meter.seconds(bytes(long)), 1.01)
        self.assertIsNone(meter.seconds(b"RIFF"))

    def test_translation_is_charged_by_the_character(self):
        trace.session.set(self.sid)
        sv.translate("x" * 500, "ta-IN"); sv.translate("", "ta-IN"); sv.translate("same", "en-IN")
        self.assertEqual(meter.session_bill(self.sid), {"rupees": 1.0, "unpriced": 0, "calls": 1})

    def test_watching_is_unpriced_never_free(self):
        self.assertEqual(self.post("/api/watch", json=WATCH).json()["status"], "ready")
        self.assertEqual(self.usage()["dish"], {"rupees": 0, "unpriced": 2, "calls": 2})    # the look and the second opinion
        self.assertEqual(meter._sessions[self.sid][config.VISION_MODEL, "images"], 1)

    def test_own_vision_server_uses_no_credits(self):
        reply = mock.Mock(json=lambda: base.chat(json.dumps({**base.VISION, "status": "not_yet"})))
        with mock.patch.object(config, "VISION_BASE_URL", "http://gpu"), mock.patch.object(sv.httpx, "post", return_value=reply):
            self.assertEqual(self.post("/api/watch", json=WATCH).json()["status"], "not_yet")
        self.assertEqual(self.usage()["dish"]["calls"], 0)

    def test_failed_calls_are_not_charged_but_a_bad_answer_is(self):
        with network(400), self.assertRaises(Exception):
            sv.translate("hello", "ta-IN")
        self.assertEqual(sum(meter._load().values()), 0)
        with mock.patch.dict(base.INTENT, clear=True), mock.patch.object(sv, "parse_json", side_effect=sv.BadAnswer), self.assertRaises(ValueError):
            sv.chat_json("s", "u")
        self.assertEqual(meter._load()[config.CHAT_MODEL, "calls"], 2)                      # it was asked once more

    def test_agent_calls_are_counted(self):
        async def ask(*_): return "hi"
        with mock.patch.object(voice_agent, "ask", ask):
            self.assertEqual(self.post("/api/agent/ask", json={"question": "q"}).json(), {"answer": "hi"})
        self.assertEqual(self.usage()["dish"], {"rupees": 0, "unpriced": 1, "calls": 1})

    def test_tokens_from_the_answer(self):
        seen = mock.Mock(prompt_tokens=100, completion_tokens=7, prompt_tokens_details=mock.Mock(cached_tokens=40))
        self.assertEqual(meter.tokens(seen), {"tokens_in": 60, "tokens_cached": 40, "tokens_out": 7})
        self.assertEqual(meter.tokens(None), {"tokens_in": None, "tokens_cached": 0, "tokens_out": None})

    def test_bill(self):
        used = Counter({("m", "calls"): 3, ("m", "unmeasured"): 1, ("m", "tokens_in"): 1000, ("m", "tokens_out"): 100, ("m", "tokens_cached"): 0})
        price = {"per_million_tokens_in": 10, "per_million_tokens_cached": None, "per_million_tokens_out": 100}
        for change, want in (({}, (0.02, 1)), ({"per_million_tokens_out": None}, (0.01, 3)), ({"per_page": 5}, (0.02, 3)),
                             ({"per_moon": 5}, (0.02, 3)), ({k: None for k in price}, (0, 3))):
            with mock.patch.dict(meter.PRICES, {"m": {**price, **change}}):
                out = meter.bill(used)
            self.assertEqual((out["rupees"], out["unpriced"], out["calls"]), (*want, 3), change)
        self.assertEqual(meter.bill(Counter({("new", "calls"): 2}))["unpriced"], 2)          # not in the price list

    def test_price_list(self):
        for model, entry in meter.PRICES.items():
            prices = {k: v for k, v in entry.items() if k != "product"}
            self.assertTrue(prices and set(prices) <= set(meter.UNITS), model)
            self.assertTrue(all(v is None or v > 0 for v in prices.values()), model)

    def test_sessions_are_bounded(self):
        for n in range(230):
            trace.session.set(f"s{n}")
            meter.add("dictate", seconds=1)
        trace.session.set("")
        meter.add("dictate", seconds=1)
        self.assertEqual(len(meter._sessions), 200)
        self.assertEqual(meter._load()["dictate", "calls"], 231)

    # ---- balance ----
    def test_balance_is_at_most_and_survives_a_restart(self):
        config.CREDITS_START, config.CREDITS_DATE, config.SHOW_BALANCE = 1000.0, "2026-12-28", True
        for text in ("a" * 500, "b" * 500):
            self.post("/api/speak", json={"lang": "en-IN", "text": text})
            meter.save()
        want = {"left": 998.0, "start": 1000.0, "date": "2026-12-28"}
        self.assertEqual(self.usage()["balance"], want)
        self.reset(disk=False)
        self.assertEqual(self.usage()["balance"], want)
        self.reset(disk=False)
        config.CREDITS_START = 1.0                                                          # copied again: a new count
        self.assertEqual(self.usage()["balance"]["left"], 1.0)
        meter.add("sarvam-translate:v1", characters=10_000)
        self.assertEqual(self.usage()["balance"]["left"], 0)

    def test_a_disk_that_fails_loses_nothing_and_stops_nothing(self):
        with mock.patch.object(store, "db", side_effect=OSError):
            meter.add("saaras:v4", seconds=60)
            meter.save()
        meter.save()
        self.reset(disk=False)
        self.assertEqual(meter._load()["saaras:v4", "seconds"], 60)

    def test_who_sees_the_balance(self):
        self.assertEqual([self.usage()[k] for k in ("balance", "locked", "exhausted")], [None, False, False])
        config.CREDITS_START = 500.0
        self.assertEqual([self.usage()[k] for k in ("balance", "locked")], [None, False])     # no code is set, so there is nothing to unlock
        config.OWNER_CODE = "right"
        self.assertEqual([self.usage()[k] for k in ("balance", "locked")], [None, True])
        self.assertEqual(self.usage(**{"X-Owner-Code": "wrong"})["balance"], None)
        out = self.usage(**{"X-Owner-Code": "right"})
        self.assertEqual((out["balance"]["left"], out["locked"]), (500.0, False))

    def test_wrong_codes_are_limited_and_plain_polling_is_not(self):
        config.CREDITS_START, config.OWNER_CODE = 500.0, "right"
        get = lambda code: c.get("/api/usage", headers={"X-Owner-Code": code}).status_code
        self.assertEqual([get("no") for _ in range(11)], [200] * 10 + [429])
        self.assertEqual(get("right"), 429)                                                 # or guessing would still work
        main._hits.clear()
        with mock.patch.object(config, "RATE_LIMIT", 2):
            self.assertEqual({self.usage()["locked"] for _ in range(5)}, {True})
            self.assertEqual([c.get("/api/config").status_code for _ in range(3)], [200, 200, 429])
        main._hits.clear()

    # ---- no credit left ----
    def test_402_reaches_the_browser_and_clears(self):
        sound = {"audio": ("a.wav", wav(1), "audio/wav")}
        with network(402):
            for out in (self.post("/api/watch", json=WATCH), self.post("/api/speak", json={"lang": "en-IN", "text": "hi"}),
                        self.post("/api/speak", json={"lang": "ta-IN", "text": "never said before", "translate": True}),
                        self.post("/api/listen", data={"lang": "en-IN"}, files=sound)):
                self.assertEqual(out.status_code, 402)
                self.assertIn("credits have run out", out.json()["error"])
        self.assertTrue(self.usage()["exhausted"])
        self.assertEqual(self.usage()["dish"]["calls"], 0)
        with network(402, "/chat/completions"):                                             # heard, but not understood
            self.assertEqual(self.post("/api/listen", data={"lang": "en-IN"}, files=sound).status_code, 402)
        self.post("/api/speak", json={"lang": "en-IN", "text": "hi"})
        self.assertFalse(self.usage()["exhausted"])

    def test_quota_code_counts_as_no_credit(self):
        with network(403, body={"error": {"code": "insufficient_quota_error", "message": "x"}}), self.assertRaises(sv.NoCredits):
            sv.speak("hello", "en-IN")
        with network(403), self.assertRaises(Exception) as other:
            sv.speak("hello", "en-IN")
        self.assertNotIsInstance(other.exception, sv.NoCredits)

    def test_an_older_call_does_not_clear_the_mark(self):
        with meter.paid():
            with self.assertRaises(sv.NoCredits), meter.paid():
                raise httpx_error(402)
        self.assertTrue(meter.exhausted())

    def test_a_warning_is_never_hidden_by_402(self):
        with mock.patch.dict(base.VISION, warning="listed"):
            with network(402, "/systemone"):
                out = self.post("/api/watch", json=WATCH)
                self.assertEqual((out.status_code, out.json()["warning"]), (200, True))
            with store.db() as con:
                con.execute("DELETE FROM cache WHERE key LIKE 'tr|gu-IN|%'")
            with network(402, "/translate"):
                out = self.post("/api/watch", json={**WATCH, "lang": "gu-IN", "step": 0, "recipe_id": "omelette"})
                self.assertEqual((out.status_code, out.json()["say_lang"]), (200, "en-IN"))
                self.assertTrue(out.json()["say"].startswith("Careful"))

    def test_402_of_the_second_opinion(self):
        with network(402, "/systemone"):
            self.assertEqual(self.post("/api/watch", json=WATCH).status_code, 402)
            with mock.patch.object(config, "VISION_BASE_URL", "http://gpu"), mock.patch.object(
                    sv.httpx, "post", return_value=mock.Mock(json=lambda: base.chat(json.dumps(base.VISION)))):
                self.assertEqual(self.post("/api/watch", json=WATCH).json()["status"], "ready")  # your own model still sees

    def test_screens_stay_in_english_without_asking_for_every_line(self):
        base.SEEN.clear()
        calls = []
        real = sv.translate
        with network(402, "/translate"), mock.patch.object(sv, "translate", side_effect=lambda *a: calls.append(a) or real(*a)):
            self.assertEqual(brain.tr_many([f"line {n}" for n in range(60)], "pa-IN"), [f"line {n}" for n in range(60)])
        self.assertEqual(len(calls), 1)


def httpx_error(status):
    e = RuntimeError("fake")
    e.status_code = status
    return e


class RecipeTest(unittest.TestCase):
    def test_list_has_the_facts_without_more_model_calls(self):
        names = [r["name"] for r in store.search("", 60) if store.get(r["id"])["steps"]]
        with mock.patch.object(brain, "tr_many", side_effect=lambda texts, lang: texts) as tr:
            items = {r["id"]: r for r in c.get("/api/recipes?lang=ta-IN").json()}
        tr.assert_called_once_with(names, "ta-IN")
        self.assertEqual(items["tea"], {"id": "tea", "name": "Tea", "en": "Tea", "region": "All India", "diet": "vegetarian", "minutes": 10, "steps": 4, "ahead": 0, "serves": 2, "with": ["leaves", "milk", "sugar", "tea", "water"]})
        with mock.patch.object(brain, "tr_many", side_effect=lambda texts, lang: texts):
            store.save_recipe({"id": "txt-new", "name": "New", "ingredients": [], "steps": [{"do": "Boil", "look_for": "", "warn_if": "", "minutes": 0}], "source": "x"}, builtin=True)
            new = next(r for r in c.get("/api/recipes").json() if r["id"] == "txt-new")
        store.load_files()
        self.assertEqual(new, {"id": "txt-new", "name": "New", "en": "New", "region": "", "diet": "", "minutes": 0, "steps": 1, "ahead": 0, "serves": None, "with": []})

    def test_own_recipe_comes_back_after_a_restart(self):
        made = c.post("/api/import", data={"text": "Boil the water and then add salt to it."}).json()
        body = made["recipe"]
        self.assertEqual(body, store.get(made["id"]))
        with store.db() as con:
            con.execute("DELETE FROM recipes WHERE id=?", (made["id"],))
        self.assertEqual(c.get("/api/recipes/" + made["id"]).status_code, 404)
        back = lambda r: c.post("/api/recipes/restore", json={"recipe": r})
        self.assertEqual(back(body).json(), {"id": made["id"]})
        self.assertEqual(store.get(made["id"]), body)
        self.assertEqual(back({**body, "name": "Changed"}).status_code, 200)
        self.assertEqual(store.get(made["id"])["name"], "Test dish")                         # never overwritten
        self.assertNotIn(made["id"], [r["id"] for r in c.get("/api/recipes").json()])
        self.assertIsNone(store.get_builtin(made["id"]))

    def test_restore_is_strict(self):
        step = {"do": "Boil", "look_for": "", "warn_if": "", "minutes": 2}
        good = {"id": "custom-" + "a" * 32, "name": "x", "source": "s", "ingredients": [], "missing": [], "steps": [step]}
        for bad in ({"id": "tea"}, {"id": "txt-lemon-poha"}, {"id": "custom-" + "a" * 32 + "\n"}, {"id": "custom-A"}, {"name": ""},
                    {"name": 5}, {"name": "x" * 501}, {"source": "x" * 20_001}, {"steps": []}, {"steps": [step] * 61}, {"builtin": 1},
                    {"ingredients": ["x"] * 201}, {"ingredients": [1]}, {"steps": [{**step, "minutes": -1}]},
                    {"steps": [{**step, "minutes": "2"}]}, {"steps": [{**step, "do": "x" * 2001}]}, {"steps": [{**step, "extra": 1}]}):
            self.assertEqual(c.post("/api/recipes/restore", json={"recipe": {**good, **bad}}).status_code, 422, str(bad)[:80])
        self.assertIsNone(store.get(good["id"]))

    def test_restore_cannot_fill_the_disk(self):
        step = {"do": "Boil", "look_for": "", "warn_if": "", "minutes": 2}
        own = lambda n, **more: {"id": f"custom-{n:032x}", "name": "x", "source": "s", "ingredients": [], "missing": [], "steps": [step], **more}
        back = lambda r: c.post("/api/recipes/restore", json={"recipe": r}).status_code
        self.assertEqual(back(own(1, steps=[{**step, "do": "x" * 2000}] * 60)), 413)
        with mock.patch.object(main, "KEEP_OWN", 3):
            self.assertEqual([back(own(n)) for n in range(2, 7)], [200] * 5)
        self.assertEqual([bool(store.get(own(n)["id"])) for n in range(2, 7)], [False, False, True, True, True])
        self.assertTrue(store.get("tea"))

    def test_a_new_version_is_seen_at_once(self):
        for path in ("/", "/static/app.js"):
            self.assertEqual(c.get(path).headers["cache-control"], "no-cache", path)


if __name__ == "__main__":
    unittest.main()
