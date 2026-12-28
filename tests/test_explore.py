"""The search page: its shelves, its reels, and that every file it needs is there. The page itself is static/explore.js."""
import json, re, shutil, subprocess, unittest
from app import config
from app.main import recipes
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

    def test_every_dish_picture_has_its_small_copy(self):
        """python -m scripts.small_pictures"""
        for rid, m in read("media.json").items():
            if m.get("image", "").startswith("/static/dishes/"):
                name = m["image"].rsplit("/", 1)[1]
                small, full = STATIC / "dishes" / "small" / name, STATIC / "dishes" / name
                self.assertTrue(small.exists(), rid)
                self.assertLess(small.stat().st_size, min(full.stat().st_size, 120_000), rid)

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

    def part(self, name, start, end):
        code = (STATIC / name).read_text(encoding="utf-8")
        return code[code.index(start):code.index(end)]

    def run_js(self, code):
        return json.loads(subprocess.run(["node", "-"], input=code, capture_output=True, text=True, check=True, timeout=30).stdout)

    @unittest.skipUnless(shutil.which("node"), "needs node")
    def test_a_word_that_is_spelled_differently_still_finds_the_dish(self):
        asked = {"panner": "paneer-butter-masala", "biriyani": "veg-biryani", "dosai": "plain-dosa", "aloo gobhi": "aloo-gobi", "rajma chawal": "rajma-masala", "पनीर": "paneer-butter-masala",
                 "omlet": "omelette", "ice cream": "laban-bun", "tomato rice": "tomato-rice", "egg": "egg-bhurji", "palakpaneer": "palak-paneer", "xqzzk": None}
        out = self.run_js("const S = {}, Home = {}, Records = {}; const Stock = { usual: w => null }; const items = () => " + json.dumps(recipes()) + ";\n"
                          + self.part("explore.js", "  const low = s =>", "  function results()")
                          + f"\nconsole.log(JSON.stringify(Object.fromEntries({json.dumps(list(asked))}.map(t => [t, find(t.split(' '), () => '').map(x => x.r.id)]))))")
        for text, dish in asked.items():
            self.assertEqual(out[text][:1], [dish] if dish else [], text)
        self.assertIn("omelette", out["egg"])                        # by what is in it

    @unittest.skipUnless(shutil.which("node"), "needs node")
    def test_the_way_back_is_the_same_list_in_the_browser(self):
        """The part of app.js that keeps the browser's history, with a small browser around it."""
        out = self.run_js("""
let on = {}, entries = [null], at = 0, asked = 0, sure = false; const S = { screen: 'home', view: 'browse', arg: null, recipe: null };
const history = { get state() { return entries[at]; }, pushState(s) { entries = [...entries.slice(0, at + 1), JSON.parse(JSON.stringify(s))]; at++; }, replaceState(s) { entries[at] = JSON.parse(JSON.stringify(s)); },
  go(n) { setTimeout(() => { if (at + n < 0) return void (left = true); at += n; on.popstate({ state: entries[at] }); }); }, back() { this.go(-1); } };
let left = false; const addEventListener = (n, f) => { on[n] = f; }, main = { scrollTop: 0 }, document = { querySelector: () => main }, tell = () => {}, $ = () => ({});
const go = (b, act) => { if (S.screen !== 'cooking' || sure) { sure = false; act(); } else { asked++; sure = true; } };
const show = n => { Way.leave(); S.screen = n; if (n === 'home') { S.view = 'browse'; S.arg = null; S.recipe = null; } main.scrollTop = 0; Way.went(); };
const view = (v, a) => { Way.leave(); if (S.screen !== 'home') show('home'); S.view = v; S.arg = a ?? null; main.scrollTop = 0; Way.went(); };
const openRecipe = id => { S.recipe = { id }; show('confirm'); }, goCamera = () => show('camera'), toRecipe = () => show('confirm');
""" + self.part("app.js", "const Way = (() => {", "// From the pan back to the recipe page") + """
const place = () => [S.screen, S.screen === 'home' ? S.view + (S.arg ? '/' + S.arg : '') : S.recipe.id].join(' '), wait = () => new Promise(r => setTimeout(r, 15)), seen = [];
const step = async (name, act) => { act(); await wait(); seen.push([name, place(), at, entries[at].way.length]); }, back = () => history.back();
(async () => {
  await step('search', () => view('search')); main.scrollTop = 420;
  await step('dish', () => openRecipe('tea')); await step('pan', () => goCamera()); await step('step 1', () => show('cooking')); await step('step 2', () => show('cooking'));
  await step('back asks', back); await step('back', back); await step('back', back); seen.push(['top', main.scrollTop]);
  await step('cupboard', () => view('inventory')); await step('shelf', () => view('inventory', 'dals')); await step('product', () => view('inventory', 'item:1')); await step('form', () => view('inventory', 'edit:1'));
  await step('sent', () => view('inventory', 'item:1')); await step('back', back); await step('new', () => view('inventory', 'add')); await step('added', () => view('inventory', 'item:2')); await step('back', back); await step('back', back);
  await step('home', () => view('browse')); await step('back leaves', back);
  console.log(JSON.stringify({ seen, asked, left })); process.exit();
})();""")
        self.assertEqual([s[1] if len(s) == 4 else s for s in out["seen"]], [
            "home search", "confirm tea", "camera tea", "cooking tea", "cooking tea", "cooking tea", "confirm tea", "home search", ["top", 420],
            "home inventory", "home inventory/dals", "home inventory/item:1", "home inventory/edit:1", "home inventory/item:1", "home inventory/dals", "home inventory/add", "home inventory/item:2",
            "home inventory/dals", "home inventory", "home browse", "home browse"])
        for s in out["seen"]:
            self.assertTrue(len(s) == 2 or s[2] == s[3] - 1, s)     # the browser stands on the entry that says where we are
        self.assertEqual((out["asked"], out["left"], out["seen"][-2][2]), (1, True, 0))


if __name__ == "__main__":
    unittest.main()
