"""The search page: its shelves, its reels, and that every file it needs is there. The page itself is static/explore.js."""
import json, re, unittest
from app import config
from app.recipes_data import RECIPES

STATIC = config.ROOT / "static"
DISHES = {r["id"]: r for r in RECIPES}


def read(name):
    return json.loads((STATIC / name).read_text(encoding="utf-8"))


def there(src):
    return src.startswith("/static/") and (config.ROOT / src[1:]).is_file()


class ExploreTests(unittest.TestCase):
    def test_every_shelf_holds_recipes_once_and_has_a_title(self):
        shelves, texts = read("explore.json")["shelves"], read("strings.json")["en"]
        self.assertEqual([s["key"] for s in shelves[:2]], ["trending", "protein"])
        self.assertEqual(len({s["key"] for s in shelves}), len(shelves))
        for s in shelves:
            self.assertTrue(texts.get(s["title"]), s["title"])
            self.assertEqual(len(s["ids"]), len(set(s["ids"])), s["key"])
            self.assertLessEqual(set(s["ids"]), set(DISHES), s["key"])
            self.assertGreaterEqual(len(s["ids"]), 3, s["key"])       # the page leaves out a shorter one

    def test_protein_is_whole_grams_a_meal_can_have(self):
        book = read("explore.json")
        for rid, grams in book["protein"].items():
            self.assertIn(rid, DISHES)
            self.assertIs(type(grams), int, rid)
            self.assertTrue(0 <= grams <= 60, f"{rid}: {grams}")
        strong = next(s for s in book["shelves"] if s["key"] == "protein")["ids"]
        self.assertLessEqual({rid for rid in strong if rid not in book["protein"]}, set(), "a high protein meal without its number")
        self.assertGreaterEqual(min(book["protein"][rid] for rid in strong), 8)

    def test_every_reel_and_its_poster_exist(self):
        for rid, reel in read("reels.json").items():
            self.assertIn(rid, DISHES)
            self.assertTrue(there(reel["src"]), reel["src"])
            self.assertTrue(there(reel["poster"]), reel["poster"])
            self.assertTrue(1 <= reel["seconds"] <= 120, rid)

    def test_every_picture_and_video_of_a_dish_exists(self):
        for rid, m in read("media.json").items():
            for src in [m.get("image"), *(v.get("src") for v in m.get("videos", []))]:
                self.assertTrue(not src or there(src), f"{rid}: {src}")

    def test_the_page_loads_the_search_and_every_text_it_uses_exists(self):
        page, code = (STATIC / "index.html").read_text(encoding="utf-8"), (STATIC / "explore.js").read_text(encoding="utf-8")
        self.assertIn('href="/static/explore.css"', page)
        order = [page.index(f'src="/static/{n}.js"') for n in ("records", "app", "kitchens", "home", "explore")]
        self.assertEqual(order, sorted(order))
        texts = read("strings.json")["en"]
        for key in set(re.findall(r"S\.t\.(\w+)", code)) | {"expgprotein", "expserving"}:
            self.assertIn(key, texts)
        for symbol in set(re.findall(r"icon\('(i-\w+)'\)", code)):
            self.assertIn(f'id="{symbol}"', page)

    def test_nothing_is_sent_while_typing_and_the_history_is_erased_with_the_rest(self):
        code, records = (STATIC / "explore.js").read_text(encoding="utf-8"), (STATIC / "records.js").read_text(encoding="utf-8")
        self.assertNotIn("api(", code)
        self.assertEqual(code.count("fetch("), 1)                    # the two lists; a recipe is fetched by app.js when its picture is opened
        self.assertRegex(records, r"const KEYS = \{.*\bsearches: \[\]")      # Records.clear() goes through KEYS


if __name__ == "__main__":
    unittest.main()
