"""After the language is switched everything is in the new one: products, dish names, dates and amounts. Offline."""
import json, re, shutil, subprocess, threading, time, unittest
from unittest import mock
from tests import test_app as base
from app import brain, config, sarvam_api as sv, store

STATIC, c = config.ROOT / "static", base.c
NEED_NODE = unittest.skipUnless(shutil.which("node"), "needs node")
marked = lambda text, lang: "\n".join("ta " + line for line in text.split("\n"))


def run_js(code):
    return json.loads(subprocess.run(["node", "-"], input=code, capture_output=True, text=True, check=True, timeout=30).stdout)


def script(name):
    return (STATIC / name).read_text(encoding="utf-8")


class ServerTest(unittest.TestCase):
    def test_product_names_come_with_the_screen_texts(self):
        with mock.patch.object(brain, "tr_many", side_effect=lambda texts, lang: [f"<{t}>" for t in texts]):
            out = c.get("/api/strings?lang=ta-IN").json()
        self.assertEqual(out["names"]["Green chillies"], "<Green chillies>")
        self.assertEqual(out["inventory"], "<Inventory>")
        self.assertEqual(c.get("/api/strings?lang=en-IN").json()["names"]["Curd"], "Curd")
        self.assertEqual(brain.product_names(), re.findall(r'^    \["([^"]+)", "[a-z]+", "', script("stock.js"), re.M))
        self.assertGreater(len(brain.product_names()), 150)
        self.assertLessEqual({*brain.product_names(), *brain.ELSEWHERE}, set(brain.fixed_texts()))        # so they are shipped too

    def test_lines_from_elsewhere_are_written_the_same_there(self):
        there = "".join((config.ROOT / "app" / f).read_text(encoding="utf-8").split("ELSEWHERE = [")[0] for f in ("main.py", "meter.py", "brain.py")) + script("media.json")
        there += (config.ROOT / "app" / "brain.py").read_text(encoding="utf-8").split("ELSEWHERE = [")[1].split("]", 1)[1]
        for line in brain.ELSEWHERE:
            self.assertIn(line, there)

    def test_a_dish_has_both_names(self):
        with mock.patch.object(brain, "tr_many", side_effect=lambda texts, lang: [f"<{t}>" for t in texts]):
            dish = next(r for r in c.get("/api/recipes?lang=ta-IN").json() if r["id"] == "tea")
            store.save_recipe({"id": "custom-" + "a" * 32, "name": "My pickle", "ingredients": [], "missing": [], "steps": []})
            own = c.get(f"/api/recipes?lang=ta-IN&own=custom-{'a' * 32},custom-{'b' * 32},tea").json()
        self.assertEqual((dish["name"], dish["en"]), ("<Tea>", "Tea"))
        self.assertEqual(own, [{"id": "custom-" + "a" * 32, "name": "<My pickle>"}])       # only those that were asked for by their id


class ManyLinesTest(unittest.TestCase):
    def ask(self, translate, n=200):
        kept = {}
        with mock.patch.object(sv, "translate", translate), mock.patch.object(config, "HAS_KEY", True), \
                mock.patch.object(store, "peek", kept.get), \
                mock.patch.object(store, "cached", lambda key, make: kept[key] if key in kept else kept.setdefault(key, make())):
            return brain.tr_many([f"text {i}" for i in range(n)], "te-IN")

    def test_a_few_calls_at_a_time(self):
        now, most, lock = [0], [0], threading.Lock()

        def slow(text, lang):
            with lock:
                now[0] += 1
                most[0] = max(most[0], now[0])
            time.sleep(.03)
            with lock:
                now[0] -= 1
            return marked(text, lang)
        self.assertEqual(self.ask(slow), [f"ta text {i}" for i in range(200)])
        self.assertEqual(most[0], brain.AT_ONCE)

    def test_a_batch_that_was_too_much_is_asked_for_again(self):
        calls = []

        def busy(text, lang):
            calls.append(text)
            if len(calls) == 3:
                raise base_error(429)
            return marked(text, lang)
        self.assertEqual(self.ask(busy), [f"ta text {i}" for i in range(200)])
        self.assertEqual(len(calls), 11)

    def test_when_nobody_answers_the_page_stays_english_at_once(self):
        calls = []

        def dead(text, lang):
            calls.append(text)
            raise base_error(500)
        self.assertEqual(self.ask(dead), [f"text {i}" for i in range(200)])
        self.assertLessEqual(len(calls), 11)                       # not once more for every line


def base_error(status):
    e = RuntimeError("fake")
    e.status_code = status
    return e


HEAD = """const window = { addEventListener() {}, dispatchEvent() {} }, box = {}, localStorage = { getItem: k => box[k] ?? null, setItem: (k, v) => { box[k] = v; }, removeItem: k => delete box[k] };
globalThis.CustomEvent = class {}; const S = { lang: 'ta-IN', t: { names: { Curd: 'தயிர்', 'Green chillies': 'பச்சை மிளகாய்', 'Turmeric powder': 'மஞ்சள்தூள்' }, day1: 'திங்கள்' } };
"""


class PageTest(unittest.TestCase):
    @NEED_NODE
    def test_a_product_is_shown_translated_and_found_by_both_names(self):
        out = run_js(HEAD + script("stock.js") + """
const own = Stock.add({ name: 'மஞ்சள்தூள்', cat: 'masala', unit: 'g', size: 100 }).item, plain = Stock.add({ name: 'Curd', cat: 'dairy', unit: 'g', size: 400 }).item;
const small = Stock.add({ name: 'curd', cat: 'dairy', unit: 'g', size: 1 }).item.id === plain.id, one = Stock.add({ name: 'onion', cat: 'vegetables', unit: 'g', size: 500 }).item, typed = Stock.add({ name: 'Akka curd', cat: 'dairy', unit: 'g', size: 200, separate: true }).item, chilli = Stock.usual('பச்சை மிளகாய்'), more = Stock.match({ name: 'தயிர்', cat: 'dairy', unit: 'g', size: 1 });
const seen = [own, plain, typed].map(i => [i.name, i.kind, Stock.label(i)]); S.lang = 'hi-IN'; S.t = { names: { Curd: 'दही', 'Turmeric powder': 'हल्दी पाउडर' } };
console.log(JSON.stringify({ seen, small, one: Stock.label(one), chilli: chilli.name, more: more.item.id === plain.id, english: Stock.usual('curd').name, hindi: [own, plain, typed].map(Stock.label), found: Stock.usual('हल्दी पाउडर').name, gone: Stock.usual('மஞ்சள்தூள்') }))""")
        self.assertEqual(out["seen"], [["Turmeric powder", "Turmeric powder", "மஞ்சள்தூள்"], ["Curd", "Curd", "தயிர்"], ["Akka curd", "Curd", "Akka curd"]])
        self.assertEqual((out["small"], out["one"]), (True, "onion"))
        self.assertEqual(out["hindi"], ["हल्दी पाउडर", "दही", "Akka curd"])          # what the cook typed stays
        self.assertEqual([out["chilli"], out["more"], out["english"], out["found"], out["gone"]], ["Green chillies", True, "Curd", "Turmeric powder", None])

    @NEED_NODE
    def test_dates_and_amounts_in_every_language(self):
        """Also in Odia and Punjabi, which Chrome does not know: node does, so here the page's own words are checked for their form."""
        langs = [lang for lang in config.LANGUAGES if lang != "en-IN"]
        out = run_js("const S = { t: { day1: 'DAY1' } };\n" + script("records.js").split("// Everything the app remembers")[0] + """
const d = new Date(2026, 11, 28, 14, 5);
console.log(JSON.stringify(Object.fromEntries(""" + json.dumps(langs) + """.map(l => { S.lang = l; return [l, [Local.date(d), Local.date(d, { day: 'numeric', month: 'long', year: 'numeric' }),
  Local.near(0), Local.near(1), Local.near(-1), Local.near(3), Local.near(-3), Local.near(4, 'month'), Local.unit(1, 'week'), Local.unit(250, 'gram', 'short'), Local.unit(2, 'liter')]]; }))))""")
        for lang, lines in out.items():
            for line in lines:
                self.assertRegex(line, f"[{brain.SCRIPT_RANGE[lang]}]", lang)
                self.assertNotRegex(line, r"[A-Za-z]{2}|undefined|[^\x00-\x7f\W\D]", lang)            # no English, and the digits 0 to 9
            self.assertIn("2026", lines[1])
        self.assertEqual(out["od-IN"][5], "3 ଦିନରେ")
        self.assertEqual(out["pa-IN"][6], "3 ਦਿਨ ਪਹਿਲਾਂ")

    @NEED_NODE
    def test_a_dish_is_found_by_its_name_in_both_languages(self):
        code = script("explore.js")
        rows = [{"id": "curd-rice", "name": "தயிர் சாதம்", "en": "Curd rice", "with": ["curd"]}, {"id": "tea", "name": "தேநீர்", "en": "Tea", "with": ["milk"]}, {"id": "txt-7", "name": "ഉള്ളി", "en": "Onion rings", "with": []}]
        out = run_js("const Records = {}, Stock = { usual: w => null }, items = () => " + json.dumps(rows) + ";\n" + code[code.index("  const low = s =>"):code.index("  function results()")]
                     + "\nconsole.log(JSON.stringify(['தயிர்', 'curd', 'தேநீர்', 'onoin', 'തേ', 'ഉ\\u200dള്ളി'].map(t => find([low(t)], () => '').map(x => x.r.id))))")
        self.assertEqual(out, [["curd-rice"], ["curd-rice"], ["tea"], ["txt-7"], [], ["txt-7"]])

    @NEED_NODE
    def test_a_list_is_found_when_it_is_misspelt_or_called_otherwise(self):
        code = script("explore.js")
        kinds = [{"k": "protein", "text": "protein High protein meals"}, {"k": "breakfast", "text": "breakfast காலை உணவு"}, {"k": "curries", "text": "curries Curries and dal"}, {"k": "rice", "text": "rice Rice"}]
        out = run_js("const Records = {}, Stock = { usual: w => null }, items = () => [{ id: 'idli-x', name: 'Rava idli', with: [] }];\n" + code[code.index("  const low = s =>"):code.index("  function results()")]
                     + "\nconst begins = (w, text) => low(text).split(/[\\s()]+/).some(t => t.startsWith(w.replace(/y$/, 'i')) || t.startsWith(w));\nconsole.log(JSON.stringify(['protien', 'brekfast', 'dinner', 'high protien', 'உணவு', 'idli', 'samosa', 'rice'].map(t => listed("
                     + json.dumps(kinds) + ", t.split(' '), begins).map(g => g.k))))")
        self.assertEqual(out, [["protein"], ["breakfast"], ["curries"], ["protein"], ["breakfast"], [], [], ["rice"]])

    def test_nothing_in_the_pages_shows_a_raw_name(self):
        """Dates go through Local, products through Stock.label, dishes of old chats through Records.dishName."""
        for name in ("home.js", "explore.js", "left.js", "side.js", "new.js", "reviews.js", "credits.js", "pantry.js"):
            code = script(name)
            self.assertNotRegex(code, r"Intl\.(DateTimeFormat|RelativeTimeFormat)", name)
        self.assertNotRegex(script("pantry.js"), r"\bitem\.name\b")
        for name in ("home.js", "new.js", "explore.js", "side.js"):
            self.assertNotRegex(script(name), r"(?<!, )\bc(hat)?\.name \|\|", name)


if __name__ == "__main__":
    unittest.main()
