"""Reviews: what is taken, what is refused, who may delete, and what is never shown. Offline."""
import json, unittest
from unittest import mock
from tests import test_app as base  # sets up the fake Sarvam network first
from app import config, main, store

c = base.c


def key(cook):
    return f"key-of-{cook}-".ljust(32, "x")


class ReviewTests(unittest.TestCase):
    def setUp(self):
        main._wrote.clear(); main._hits.clear(); main._guesses.clear()
        self.addCleanup(main._hits.clear)
        with store._lock, store.db() as con:
            con.execute("DELETE FROM reviews")
        patch = mock.patch.object(config, "OWNER_CODE", "")
        patch.start(); self.addCleanup(patch.stop)

    def post(self, cook="cook-one", via="", **body):
        main._hits.clear()
        if not via:
            main._wrote.clear()
        head = {"X-Review-Key": key(cook)} if cook else {}
        return c.post("/api/reviews", headers={**head, **({"X-Forwarded-For": via} if via else {})},
                      json={"dish": "tea", "stars": 5, "words": "Good and strong.", "name": "Meena", "lang": "en-IN", **body})

    def test_there_are_none_until_somebody_writes_one(self):
        self.assertEqual(c.get("/api/reviews").json(), {"dishes": {}, "latest": []})
        self.assertEqual(c.get("/api/reviews?dish=tea").json(), {"stars": 0, "count": 0, "reviews": [], "mine": None})

    def test_a_review_is_kept_counted_and_shown(self):
        out = self.post(words="  Good\n and   strong. ").json()
        self.post("cook-two", stars=4, words="", name="")
        self.assertEqual((out["stars"], out["count"]), (5, 1))
        all_ = c.get("/api/reviews").json()
        self.assertEqual(all_["dishes"], {"tea": {"stars": 4.5, "count": 2}})
        second, first = c.get("/api/reviews?dish=tea").json()["reviews"]
        self.assertEqual([first[k] for k in ("dish", "stars", "words", "name", "lang")], ["tea", 5, "Good and strong.", "Meena", "en-IN"])
        self.assertRegex(first["at"], r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$")
        self.assertEqual((second["words"], second["name"]), ("", ""))
        self.assertEqual(all_["latest"], [second, first])

    def test_the_key_is_hashed_and_never_shown(self):
        self.post()
        with store.db() as con:
            kept = con.execute("SELECT session FROM reviews").fetchone()[0]
        self.assertNotIn(key("cook-one"), kept)
        for r in (self.post(), c.get("/api/reviews"), c.get("/api/reviews?dish=tea", headers={"X-Review-Key": key("cook-one")})):
            self.assertNotIn(kept, r.text); self.assertNotIn("session", r.text); self.assertNotIn(key("cook-one"), r.text)

    def test_a_cook_finds_changes_and_removes_their_own_and_nobody_elses(self):
        self.post("other", words="Theirs")
        rid = self.post(words="Mine").json()["mine"]["id"]
        see = lambda cook: c.get("/api/reviews?dish=tea", headers={"X-Review-Key": key(cook)}).json()
        self.assertEqual((see("cook-one")["mine"]["words"], see("other")["mine"]["words"], see("nobody")["mine"]), ("Mine", "Theirs", None))
        remove = lambda cook: c.delete(f"/api/reviews/{rid}", headers={"X-Review-Key": key(cook)} if cook else {})
        self.assertEqual([remove("other").status_code, remove("").status_code], [404, 403])
        self.assertEqual(c.delete(f"/api/reviews/{rid}", headers={"X-Session": key("cook-one")}).status_code, 403)
        self.assertEqual(see("")["count"], 2)
        self.assertEqual([remove("cook-one").status_code, remove("cook-one").status_code], [200, 404])
        self.assertEqual([r["words"] for r in see("cook-one")["reviews"]], ["Theirs"])

    def test_a_key_that_can_be_guessed_is_refused(self):
        for bad in ("", "short", "a b" * 10, "x" * 101):
            r = c.post("/api/reviews", headers={"X-Review-Key": bad}, json={"dish": "tea", "stars": 5})
            self.assertEqual((r.status_code, r.json()["why"]), (400, "key"), bad)

    def test_a_new_one_replaces_the_old_one_of_the_same_cook_and_dish(self):
        self.post(stars=1, words="Too weak")
        self.assertEqual(self.post(stars=4, words="Better with more leaves").json()["count"], 1)
        self.post(dish="masala-chai")
        self.assertEqual(c.get("/api/reviews").json()["dishes"], {"tea": {"stars": 4, "count": 1}, "masala-chai": {"stars": 5, "count": 1}})

    def test_only_builtin_dishes(self):
        mine = c.post("/api/import", data={"text": "Boil the water and then add salt to it."}).json()["id"]
        for dish in (mine, "no-such-dish"):
            self.assertEqual(self.post(dish=dish).status_code, 404, dish)
        self.assertEqual(self.post(dish="txt-lemon-poha").status_code, 200)

    def test_a_dish_that_was_taken_away_takes_its_reviews_along(self):
        store.save_recipe({"id": "txt-old", "name": "Old", "ingredients": [], "steps": [], "source": "x"}, builtin=True)
        self.post(dish="txt-old")
        store.load_files()
        self.assertEqual(c.get("/api/reviews").json(), {"dishes": {}, "latest": []})
        self.assertEqual(c.get("/api/reviews?dish=txt-old").json()["count"], 0)

    def test_stars_and_lengths(self):
        for stars in (0, 6, 4.5, "5", True, None):
            self.assertEqual(self.post(stars=stars).status_code, 422, stars)
        self.assertEqual(self.post(words="க" * 400, name="ம" * 40).status_code, 200)
        self.assertEqual(self.post(words="x" * 401).status_code, 400)
        self.assertEqual(self.post(name="x" * 41).status_code, 400)
        self.assertEqual(self.post(words="x" * 5000).status_code, 422)
        self.assertEqual(self.post(lang="xx").status_code, 400)
        self.assertEqual(self.post(cook="").status_code, 400)

    def test_letters_are_counted_as_people_count_them(self):
        for one in ("कि", "ড়ি", "க்", "ക്\u200d", "e\u0301"):
            self.assertEqual(self.post(words=one * 400).status_code, 200, one)
            r = self.post(words=one * 401)
            self.assertEqual((r.status_code, r.json()["why"], r.json()["field"]), (400, "long", "words"), one)
        self.assertEqual(self.post(name="কি" * 41).json()["field"], "name")
        self.assertLessEqual(len(self.post(words="a" + "\u0301\u0302" * 300).json()["mine"]["words"]), 5)    # a pile of marks

    def test_control_characters_go_and_joiners_stay(self):
        out = self.post(words="a\x00b\x1b[31m \u202egood\u202c\ufeff", name="Ra\x07vi\nK").json()["reviews"][0]
        self.assertEqual((out["words"], out["name"]), ("ab[31m good", "Ravi K"))
        self.assertEqual(self.post(words="നല്ല ചായ അവന്\u200d").json()["reviews"][0]["words"], "നല്ല ചായ അവന്\u200d")

    def test_links_are_refused_kindly_and_ordinary_dots_are_not(self):
        for words in ("see https://example.com", "www.example.in", "Example.COM", "mail me a@b.in", "bit.ly/abc", "culni.app/x", "kitchen.co.in", "ｅｘａｍｐｌｅ．ｃｏｍ", "exam\u200dple.com"):
            r = self.post(words=words)
            self.assertEqual((r.status_code, r.json()["why"]), (400, "link"), words)
            self.assertIn("Please", r.json()["error"])
        self.assertEqual(self.post(name="shop.com").json()["why"], "link")
        for words in ("Very nice.I will make it again", "Used 1.5 cups.Then 2/3 more", "roti/sabzi both good...", "अच्छा बना।फिर बनाऊंगी",
                      "Cook it well.Top with ghee.", "Good for guests.Store the rest in the fridge", "Good with rice.roti/chapati also",
                      "Nice.Link it with raita", "Better than the shop.Online ones are dry", "Hot.Club it with papad", "Good.App is nice", "Tasty.Site is nice"):
            self.assertEqual(self.post(words=words).status_code, 200, words)

    def test_phone_numbers_and_the_name_of_the_app_are_refused(self):
        for text in ("9876543210", "+91 98765 43210", "98765-43210", "(080) 2345 6789", "९८७६५४३२१०"):
            for field in ("words", "name"):
                r = self.post(**{field: text}).json()
                self.assertEqual((r["why"], r["field"]), ("phone", field), text)
        self.assertEqual(self.post(words="Used 1.5 cups of milk, 2 spoons of sugar, 10 minutes, 3 people").status_code, 200)
        for name in ("Culnisense", "CULNI SENSE", "Culnisense-Team", "ｃｕｌｎｉｓｅｎｓｅ"):
            self.assertEqual(self.post(name=name).json()["why"], "name", name)
        self.assertEqual(self.post(words="Culnisense told me when to turn it.").status_code, 200)

    def test_html_and_sql_are_only_words(self):
        for words in ("<img src=x onerror=alert(1)>", "'); DROP TABLE reviews;--"):
            r = self.post(words=words)
            self.assertEqual(r.json()["reviews"][0]["words"], words)
            self.assertTrue(r.headers["content-type"].startswith("application/json"))
        self.assertEqual(c.get("/api/reviews", params={"dish": "tea' OR '1'='1"}).json()["count"], 0)

    def test_how_many_are_shown(self):
        for n in range(55):
            self.post(f"cook-{n}", words=str(n))
        out = c.get("/api/reviews?dish=tea").json()
        self.assertEqual((out["count"], len(out["reviews"]), out["reviews"][0]["words"]), (55, 50, "54"))
        self.assertEqual([r["words"] for r in c.get("/api/reviews").json()["latest"]], ["54", "53", "52", "51", "50", "49"])

    def test_only_the_newest_of_a_dish_are_kept(self):
        self.post("elsewhere", dish="masala-chai")
        with mock.patch.object(store, "KEEP", 3):
            for n in range(5):
                self.post(f"cook-{n}", words=str(n))
        self.assertEqual([r["words"] for r in c.get("/api/reviews?dish=tea").json()["reviews"]], ["4", "3", "2"])
        self.assertEqual(c.get("/api/reviews?dish=masala-chai").json()["count"], 1)

    def test_new_keys_and_invented_addresses_do_not_get_around_the_hourly_limit(self):
        codes = [self.post(f"cook-{n}", via=f"10.0.0.{n}, 198.51.100.7").status_code for n in range(main.WRITES + 1)]
        self.assertEqual(codes, [200] * main.WRITES + [429])
        self.assertEqual(self.post("neighbour", via="198.51.100.7, 198.51.100.8").status_code, 200)
        late = main.time.time() + 3601
        with mock.patch.object(main.time, "time", return_value=late):
            self.assertEqual(self.post(via="198.51.100.7").status_code, 200)

    def test_everybody_together_has_an_hourly_limit(self):
        with mock.patch.object(main, "ALL_WRITES", 3):
            r = [self.post(f"cook-{n}", via=f"198.51.100.{n}") for n in range(4)]
        self.assertEqual(([x.status_code for x in r], r[3].json()["why"]), ([200, 200, 200, 429], "many"))

    def test_reviews_never_use_up_what_watching_needs(self):
        with mock.patch.object(config, "RATE_LIMIT", 2), mock.patch.object(main, "REVIEW_CALLS", 3):
            self.assertEqual([c.get("/api/reviews").status_code for _ in range(4)], [200, 200, 200, 429])
            self.assertEqual([c.get("/api/config").status_code for _ in range(3)], [200, 200, 429])

    def test_one_visitor_cannot_stop_another(self):
        go = lambda via: c.get("/api/config", headers={"X-Forwarded-For": via}).status_code
        with mock.patch.object(config, "RATE_LIMIT", 2):
            self.assertEqual([go(f"192.0.2.{n}, 198.51.100.7") for n in range(3)], [200, 200, 429])    # the first entry is invented
            self.assertEqual(go("198.51.100.7, 198.51.100.8"), 200)
            self.assertEqual([go(f"2001:db8:1:2::{n}") for n in range(3)], [200, 200, 429])            # one home
            self.assertEqual([go("nonsense") for _ in range(3)], [200, 200, 429])
            with mock.patch.object(config, "PROXY_HOPS", 2):
                main._hits.clear()
                self.assertEqual([go(f"203.0.113.{n}, 10.1.1.1") for n in range(3)], [200] * 3)

    def test_the_owner_can_delete_any(self):
        rid = self.post().json()["reviews"][0]["id"]
        self.assertEqual(c.delete(f"/api/reviews/{rid}", headers={"X-Owner-Code": "abc"}).status_code, 403)   # no code is set
        with mock.patch.object(config, "OWNER_CODE", "abc"):
            self.assertEqual(c.delete(f"/api/reviews/{rid}").status_code, 403)
            self.assertEqual(c.delete(f"/api/reviews/{rid}", headers={"X-Owner-Code": "abd"}).status_code, 403)
            self.assertEqual(c.get("/api/reviews?dish=tea").json()["count"], 1)
            self.assertEqual(c.delete(f"/api/reviews/{rid}", headers={"X-Owner-Code": "abc"}).json(), {"ok": True})
            self.assertEqual(c.delete(f"/api/reviews/{rid}", headers={"X-Owner-Code": "abc"}).status_code, 404)
        self.assertEqual(c.get("/api/reviews").json(), {"dishes": {}, "latest": []})

    def test_no_model_is_called(self):
        base.SEEN.clear()
        self.post(words="बहुत अच्छा", lang="hi-IN"); c.get("/api/reviews"); c.get("/api/reviews?dish=tea")
        self.assertEqual(base.SEEN, [])


if __name__ == "__main__":
    unittest.main()
