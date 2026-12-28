"""The server under pressure: a model that hangs, too many calls, uploads without an end, answers that make no sense. Offline."""
import json, socket, threading, time, unittest
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from unittest import mock

import httpx
import uvicorn
from fastapi.testclient import TestClient
from sarvamai import SarvamAI
from tests import test_app as base  # sets up the fake Sarvam network first
from app import brain, config, main, meter, sarvam_api as sv, store

c, IMG = base.c, base.IMG
quiet = TestClient(main.app, raise_server_exceptions=False)
WATCH = {"lang": "en-IN", "recipe_id": "tomato-rice", "step": 1, "frames": [IMG]}
FAILED, RESTING = "A service did not respond. Please try again.", "This was used a lot, so it is resting for now. The buttons still work."


def sarvam(transport):
    return mock.patch.object(sv, "_client", SarvamAI(api_subscription_key="k", httpx_client=httpx.Client(transport=transport)))


def answers(*replies, count=None):
    """Every request gets the next of these: a number is an error, a text what the model writes. The last one stays."""
    left = list(replies)

    def answer(request):
        if count is not None:
            count.append(request.url.path)
        now = left.pop(0) if len(left) > 1 else left[0]
        return httpx.Response(now, json={"error": {"code": "x"}}) if isinstance(now, int) else httpx.Response(200, json=base.chat(now))
    return sarvam(httpx.MockTransport(answer))


class Fresh(unittest.TestCase):
    def setUp(self):
        self.forget()
        self.addCleanup(self.forget)
        meter.visitor.set(())
        sv.speak.cache_clear()

    def forget(self):
        main._hits.clear(); meter._windows.clear(); brain.WARNED.clear()

    def budget(self, people=None, **kinds):
        for patch in (mock.patch.dict(config.BUDGETS, kinds), mock.patch.object(config, "PEOPLE", people or config.PEOPLE)):
            patch.start(); self.addCleanup(patch.stop)


class HangingTest(Fresh):
    """A real server, and a Sarvam that takes every call and never answers."""

    def setUp(self):
        super().setUp()
        self.hole = hole = socket.create_server(("127.0.0.1", 0), backlog=200)
        self.addCleanup(hole.close)
        port = hole.getsockname()[1]

        class ToTheHole(httpx.HTTPTransport):
            def handle_request(self, request):
                request.url = request.url.copy_with(scheme="http", host="127.0.0.1", port=port)
                return super().handle_request(request)
        patch = sarvam(ToTheHole())
        patch.start(); self.addCleanup(patch.stop)
        ear = socket.create_server(("127.0.0.1", 0), backlog=200)
        self.server = uvicorn.Server(uvicorn.Config(main.app, log_level="critical", lifespan="off"))
        thread = threading.Thread(target=self.server.run, kwargs={"sockets": [ear]}, daemon=True)
        thread.start()
        self.addCleanup(lambda: (setattr(self.server, "should_exit", True), thread.join(5)))
        self.web = httpx.Client(base_url=f"http://127.0.0.1:{ear.getsockname()[1]}", timeout=20, trust_env=False)
        self.addCleanup(self.web.close)

    def timed(self, path, **body):
        start = time.monotonic()
        r = self.web.post(path, json=body) if body else self.web.get(path)
        return r, time.monotonic() - start

    def test_pages_come_at_once_while_forty_looks_hang(self):
        with mock.patch.object(brain, "LOOK", 4), ThreadPoolExecutor(40) as cooks:
            looks = [cooks.submit(self.timed, "/api/watch", **WATCH) for _ in range(40)]
            time.sleep(.8)
            for path in ("/", "/app", "/dishes/tea", "/static/app.js", "/api/config", "/api/recipes", "/api/recipes/tea", "/api/reviews", "/healthz"):
                r, took = self.timed(path)
                self.assertEqual(r.status_code, 200, path)
                self.assertLess(took, 1.5, path)
            done = [look.result() for look in looks]
        self.assertEqual(Counter(r.status_code for r, _ in done), {502: config.AT_ONCE, 503: 40 - config.AT_ONCE})
        busy = next(r for r, _ in done if r.status_code == 503)
        self.assertEqual((busy.json(), busy.headers["retry-after"]), ({"error": FAILED, "why": "busy"}, "5"))
        self.assertLess(max(took for _, took in done), 7)

    def test_hanging_talk_leaves_places_for_the_pan(self):
        with mock.patch.object(brain, "LOOK", 1), ThreadPoolExecutor(20) as cooks:
            for n in range(20):
                cooks.submit(self.timed, "/api/speak", lang="en-IN", text=f"line {n}")
            time.sleep(.5)
            r, took = self.timed("/api/watch", **WATCH)
            self.assertEqual(r.status_code, 502)               # it was asked, and not turned away
            self.assertLess(took, 2.5)
            self.hole.close()                                  # the others need not wait for their time to be over

    def test_a_language_that_cannot_be_fetched_stays_english_at_once(self):
        with sv.hurry(1):
            start = time.monotonic()
            self.assertEqual(brain.tr_many([f"never seen {n}" for n in range(200)], "pa-IN")[7], "never seen 7")
        self.assertLess(time.monotonic() - start, 3)


class AskingTest(Fresh):
    def test_a_look_is_asked_once_and_everything_else_at_most_twice(self):
        with mock.patch.object(sv.time, "sleep"):
            for path, body, times in (("/api/watch", WATCH, 1), ("/api/look", {**WATCH, "question": "what?"}, 2), ("/api/speak", {"lang": "en-IN", "text": "hi"}, 2)):
                count = []
                with answers(503, count=count):
                    r = quiet.post(path, json=body)
                self.assertEqual((r.status_code, r.json()["error"], len(count)), (502, FAILED, times), path)

    def test_broken_json_is_asked_for_again_but_not_for_a_look(self):
        half, good = '{"name": "X", "steps": [{"do": "Fr', json.dumps({"name": "X", "steps": [{"do": "Fry"}]})
        with answers(half, good):
            self.assertEqual(c.post("/api/import", data={"text": "boil water and add the tea leaves"}).json()["recipe"]["steps"][0]["do"], "Fry")
        for bad in (half, "I am sorry"):
            with answers(bad):
                for r in (quiet.post("/api/import", data={"text": "boil water and add the tea leaves"}), quiet.post("/api/watch", json=WATCH)):
                    self.assertEqual((r.status_code, r.json()), (502, {"error": FAILED}))

    def test_the_form_goes_along_the_second_time(self):
        sent = []

        def answer(request):
            sent.append(request.read())
            return base.fake(request) if len(sent) > 1 else httpx.Response(500, json={})
        with sarvam(httpx.MockTransport(answer)), mock.patch.object(sv.time, "sleep"):
            self.assertEqual(sv.transcribe(b"RIFF")["text"], "tomato rice")
        self.assertIn(b"unknown", sent[1])

    def test_only_words_for_people_reach_the_screen(self):
        for sent, says in (({"data": {"text": "too short"}}, "That is too short to be a recipe."),
                           ({"files": {"file": ("a.pdf", b"%PDF-1.4 junk")}}, "Use a text, PDF, PNG or JPG file."),
                           ({"files": {"file": ("a.exe", b"x")}}, "Use a text, PDF, PNG or JPG file.")):
            r = quiet.post("/api/import", **sent)
            self.assertEqual((r.status_code, r.json()), (400, {"error": says}))
            self.assertIn(says, brain.ELSEWHERE)
        with mock.patch.object(brain, "judge", side_effect=ValueError("could not convert string to float: '5-7'")):
            self.assertEqual(quiet.post("/api/watch", json=WATCH).json(), {"error": FAILED})
        self.assertEqual(c.get("/api/recipes?lang=xx").json(), {"error": FAILED, "detail": "Unsupported language"})


class RecipeTypesTest(Fresh):
    def test_minutes(self):
        for said, want in ((5, 5), (2.5, 2.5), ("5-7", 6), ("5–7 min", 6), ("5 to 7 minutes", 6), ("10", 10), ("about 10 minutes", 10), ("1 hour", 60), ("1 hour 30 minutes", 90),
                           ("30 seconds", .5), ("2 minutes 30 seconds", 2.5), ("2 stirs", 2), ("a while", 0), ("", 0), (None, 0), ([5], 0), ({"min": 5}, 0), (True, 0), (-3, 0), (float("nan"), 0), (float("inf"), 10_000), ("9" * 400, 10_000)):
            self.assertEqual(brain.minutes(said), want, said)

    def test_wrong_types_make_a_dish_that_can_be_kept(self):
        step = {"do": "Boil", "look_for": None, "warn_if": ["x"], "minutes": "5-7"}
        for data, want in (({"name": 5, "steps": [step], "ingredients": "salt", "missing": None}, ("5", ["salt"], ["Boil"])),
                           ({"steps": ["Boil", 7, None, {"do": ""}, {"do": "Fry"}], "ingredients": [{"name": "salt", "amount": "1 tsp"}, 3, None]}, ("My recipe", ["salt, 1 tsp", "3"], ["Boil", "Fry"])),
                           ({"name": ["x"], "steps": {"do": "y" * 5000}, "ingredients": ["i"] * 500}, ("My recipe", ["i"] * 200, ["y" * 2000])),
                           ({"steps": "Boil it"}, ("My recipe", [], ["Boil it"]))):
            with answers(json.dumps(data)):
                r = quiet.post("/api/import", data={"text": "boil water and add the tea leaves"})
            made = r.json()["recipe"]
            self.assertEqual((made["name"], made["ingredients"], [s["do"] for s in made["steps"]]), want)
            self.assertEqual(c.post("/api/recipes/restore", json={"recipe": made}).status_code, 200)       # as the browser sends it back
            self.assertEqual(c.get("/api/recipes/" + made["id"]).status_code, 200)
        for data in ({}, {"steps": None}, {"steps": 4}, {"steps": [[]]}):
            with answers(json.dumps(data)):
                self.assertIn("could not find any steps", quiet.post("/api/import", data={"text": "boil water and add the tea leaves"}).json()["error"])

    def test_the_connector_survives_wrong_types(self):
        for sent in ({"id": 1, "method": "tools/call", "params": [1]}, {"id": 1, "method": "tools/call", "params": {"name": "shopping_list", "arguments": {"ids": 5}}},
                     {"id": 1, "method": "tools/call", "params": {"name": "search_recipes", "arguments": "x"}}, [[[1]]], 5):
            self.assertLess(quiet.post("/mcp", json=sent).status_code, 300, sent)
        self.assertEqual(len(c.post("/mcp", json=[{"id": n, "method": "ping"} for n in range(500)]).json()), 20)


class UploadTest(Fresh):
    def pieces(self, start, n):
        yield start
        for _ in range(n):
            yield b"x" * 1_000_000

    def test_an_upload_without_a_length_is_stopped_at_the_limit(self):
        base.SEEN.clear()
        form = {"content-type": "multipart/form-data; boundary=b"}
        part = b'--b\r\nContent-Disposition: form-data; name="%s"; filename="a"\r\n\r\n'
        for path, start, head, most in (("/api/dictate", part % b"audio", form, 10), ("/api/import", part % b"file", form, 10), ("/api/dub", part % b"video", form, 60),
                                        ("/api/speak", b'{"lang":"en-IN","text":"', {"content-type": "application/json"}, 10), ("/mcp", b'["', {}, 10),
                                        ("/api/reviews", b'{"words":"', {"content-type": "application/json", "x-review-key": "k" * 32}, 0)):
            r = quiet.post(path, content=self.pieces(start, most + 3), headers=head)
            self.assertEqual((r.status_code, r.json()), (413, main.TOO_LARGE), path)
            self.assertEqual(r.headers["x-content-type-options"], "nosniff")
        self.assertEqual(base.SEEN, [])                         # and nobody was asked anything

    def test_one_that_fits_is_taken(self):
        def whole():
            yield b'--b\r\nContent-Disposition: form-data; name="audio"; filename="a.wav"\r\n\r\n'
            yield b"RIFF" * 1000
            yield b"\r\n--b--\r\n"
        self.assertEqual(c.post("/api/dictate", content=whole(), headers={"content-type": "multipart/form-data; boundary=b"}).status_code, 200)

    def test_what_was_wrong_is_not_sent_back(self):
        for path, body in (("/api/speak", {"lang": "en-IN", "text": "secret " * 9000}), ("/api/recipes/restore", {"recipe": {"secret" * 9000: 1}}), ("/api/watch", {**WATCH, "frames": ["secret" * 9000]})):
            r = c.post(path, json=body)
            self.assertEqual((r.status_code, r.json()["error"]), (422, FAILED))
            self.assertLess(len(r.content), 3000)
        self.assertNotIn("secret ", c.post("/api/speak", json={"lang": "en-IN", "text": "secret " * 9000}).text)


class LimitTest(Fresh):
    head = lambda self, n=0, address="198.51.100.7": {"X-Session": f"page-{n}", "X-Forwarded-For": address}

    def test_cooks_on_one_wifi_do_not_share_the_limit(self):
        go = lambda n, address="198.51.100.7": c.get("/api/config", headers=self.head(n, address))
        with mock.patch.object(config, "RATE_LIMIT", 3), mock.patch.object(config, "ADDRESS_LIMIT", 10):
            self.assertEqual([go(n).status_code for n in (1, 1, 1, 1, 2, 2, 2, 2)], [200, 200, 200, 429] * 2)
            r = go(1)
            self.assertEqual(r.json(), {"error": "Too many requests. Wait a minute.", "why": "many"})
            self.assertTrue(1 <= int(r.headers["retry-after"]) <= 61)
            self.assertEqual([go(n).status_code for n in range(10, 16)], [200] * 4 + [429] * 2)          # new sessions do not help
            self.assertEqual(go(1, "198.51.100.8").status_code, 200)

    def test_the_usual_budgets_let_ten_judges_cook(self):
        usual = {"watch": (1800, 7200, 60000), "talk": (900, 3600, 20000), "rupees": (50, 200, 1000)}
        self.budget(**usual)
        hour = 1_900_000_000 // 86400 * 86400
        with mock.patch.object(meter.time, "time", return_value=hour + 5):
            for judge in range(10):
                meter.visitor.set(("wifi", f"judge {judge}"))
                for _ in range(24 * 60):                       # an hour with the camera on, without a pause
                    meter.take("watch")
                for _ in range(300):
                    meter.take("talk")
                    meter._count("rupees", .15)
            for _ in range(1800):
                meter.visitor.set(("wifi", "someone else")); meter.take("watch")
            with self.assertRaises(meter.OverBudget):
                meter.take("watch")
        meter.visitor.set(())

    def test_a_visitor_an_address_and_the_site_each_have_a_budget(self):
        self.budget(people=2, watch=(3, 4, 20))
        look = lambda n, address="198.51.100.7": quiet.post("/api/watch", json=WATCH, headers=self.head(n, address))
        self.assertEqual([look(1).status_code for _ in range(4)], [200, 200, 200, 429])
        r = look(1)
        self.assertEqual(r.json(), {"error": RESTING, "why": "many"})
        self.assertTrue(1 <= int(r.headers["retry-after"]) <= 3601)
        self.assertEqual([look(n).status_code for n in range(10, 14)], [200, 200, 200, 429])             # new sessions: six for the address
        self.assertEqual(look(1, "198.51.100.8").status_code, 200)
        codes = [look(n, f"203.0.113.{n}").status_code for n in range(20)]
        self.assertEqual(codes, [200] * 13 + [429] * 7)                                                  # twenty for everybody
        later = time.time() + 86400
        with mock.patch.object(meter.time, "time", return_value=later):
            self.assertEqual(look(1).status_code, 200)

    def test_the_hour_ends(self):
        self.budget(watch=(1, 2, 20))
        now = int(time.time()) // 86400 * 86400 + 10
        with mock.patch.object(meter.time, "time", return_value=now) as clock:
            meter.visitor.set(("a", "b"))
            for hour, ok in ((0, True), (0, False), (1, True), (2, False), (24, True)):
                clock.return_value = now + hour * 3600
                if ok:
                    meter.take("watch")
                else:
                    self.assertRaises(meter.OverBudget, meter.take, "watch")
            meter.visitor.set(())
            meter.take("watch")                                                                          # a script has no visitor and no limit

    def test_talking_too_much_stops_neither_watching_nor_warnings_nor_reading(self):
        self.budget(rupees=(1, 1, 1))
        head = self.head()
        speak = lambda text, **more: quiet.post("/api/speak", json={"lang": "en-IN", "text": text, **more}, headers=head)
        self.assertEqual([speak("a" * 400 + str(n)).status_code for n in range(3)], [200, 200, 429])     # two rupees for a thousand letters
        self.assertEqual(quiet.post("/api/listen", data={"lang": "en-IN"}, files={"audio": ("a.wav", b"RIFF")}, headers=head).status_code, 429)
        with mock.patch.dict(base.VISION, warning="listed"):
            for lang in ("en-IN", "gu-IN"):
                out = quiet.post("/api/watch", json={**WATCH, "lang": lang}, headers=head).json()
                self.assertEqual((out["warning"], out["say_lang"]), (True, lang))
                self.assertTrue(quiet.post("/api/speak", json={"lang": lang, "text": out["say"]}, headers=head).json()["audio"])
        self.assertEqual(speak("a" * 400 + "0").status_code, 200)                                        # said before: from the cache
        for path in ("/", "/app/tea", "/api/config", "/api/strings?lang=bn-IN", "/api/recipes?lang=bn-IN", "/api/recipes/tea?lang=bn-IN", "/api/usage"):
            self.assertEqual(quiet.get(path, headers=head).status_code, 200, path)

    def test_warnings_have_a_limit_too(self):
        self.budget(urgent=(2, 2, 2))
        brain.WARNED.append("Careful.")
        head = self.head()
        said = []
        for lang in ("en-IN", "hi-IN", "ta-IN"):
            said.append(quiet.post("/api/speak", json={"lang": lang, "text": "Careful."}, headers=head).status_code)
        self.assertEqual(said, [200, 200, 429])

    def test_heavy_ones_are_few(self):
        self.budget(**{"import": (2, 9, 9), "scan": (1, 9, 9), "dub": (1, 9, 9)})
        head, text = self.head(), {"text": "Boil the water and then add salt to it."}
        self.assertEqual([quiet.post("/api/import", data=text, headers=head).status_code for _ in range(3)], [200, 200, 429])
        jpeg = "data:image/jpeg;base64,/9j/AAAA"
        self.assertEqual([quiet.post("/api/inventory/scan", json={"images": [jpeg]}, headers=head).status_code for _ in range(2)], [200, 429])
        with mock.patch.object(sv, "dub_start", return_value="job"):
            dub = lambda: quiet.post("/api/dub", data={"lang": "hi-IN", "rights": "true"}, files={"video": ("a.mp4", b"x")}, headers=head).status_code
            self.assertEqual([dub(), dub()], [200, 429])
        self.assertFalse(main._dubbing.locked())

    def test_the_settings(self):
        for said, want in (("5/6/7", (5, 6, 7)), ("", (1, 2, 3)), ("many", (1, 2, 3)), ("5", (1, 2, 3))):
            with mock.patch.dict("os.environ", BUDGET_X=said):
                self.assertEqual(config._budget("X", "1/2/3"), want)


class HeadersTest(Fresh):
    def test_a_monitor_can_keep_the_server_awake(self):
        with mock.patch.object(config, "RATE_LIMIT", 1), mock.patch.object(config, "ADDRESS_LIMIT", 1), mock.patch.object(store, "db", side_effect=AssertionError("no work")):
            self.assertEqual({c.get("/healthz").text for _ in range(5)}, {"ok"})
            self.assertEqual(c.head("/healthz").status_code, 200)
        for path in ("/", "/app", "/api/config"):
            self.assertEqual(c.head(path).status_code, 200, path)

    def test_pictures_are_kept_for_a_day_and_code_is_not(self):
        kept = "public, max-age=86400, stale-while-revalidate=604800"
        for path, want in (("/static/demo/tea.mp4", kept), ("/static/xr/kitchen.jpg", kept), ("/static/app.js", "no-cache"), ("/static/strings.json", "no-cache"),
                           ("/static/xr/xr.css", "no-cache"), ("/", "no-cache"), ("/app", "no-cache"), ("/static/none.webp", "no-cache")):
            self.assertEqual(c.get(path).headers["cache-control"], want, path)

    def test_every_answer_has_the_safety_headers(self):
        with mock.patch.object(brain, "judge", side_effect=RuntimeError):
            broken = quiet.post("/api/watch", json=WATCH)
        self.assertEqual(broken.status_code, 502)
        with mock.patch.object(config, "RATE_LIMIT", 0):
            refused = c.get("/api/config")
        self.assertEqual(refused.status_code, 429)
        for r in (c.get("/"), c.get("/static/app.js"), c.get("/nothing"), broken, refused):
            self.assertEqual((r.headers["x-content-type-options"], r.headers["referrer-policy"], r.headers["content-security-policy"], r.headers["permissions-policy"]),
                             ("nosniff", "strict-origin-when-cross-origin", "frame-ancestors 'self'", "camera=(self), microphone=(self)"))

    def test_the_list_of_all_addresses_is_not_public(self):
        for path in ("/docs", "/redoc", "/openapi.json"):
            self.assertEqual(c.get(path).status_code, 404)


if __name__ == "__main__":
    unittest.main()
