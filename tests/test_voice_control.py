"""Everything by voice: a button by its name, a dish by its name in every language, and what the page sends and gets."""
import json
import shutil
import subprocess
import unittest
from unittest.mock import patch

from tests.test_app import c  # noqa: F401  first: it says which database and which key the app gets

from app import brain, config, places, store


def said(text, lang="en-IN", page="browse", buttons=None, model=None):
    with patch.object(brain.sv, "chat_json", side_effect=lambda *a, **k: model or (_ for _ in ()).throw(AssertionError("the model was asked: " + text))):
        return brain.understand(text, lang, None, 0, page=page, current=lang, buttons=buttons)


class Buttons(unittest.TestCase):
    NAMES = ["Scan a product", "Add by hand", "Milk", "Paneer", "Remove", "Milk products"]

    def test_the_whole_name_and_only_an_order(self):
        for text, page, n in (("press add by hand", "inventory:dairy", 1), ("open the milk", "inventory:dairy", 2), ("milk", "inventory:dairy", 2), ("remove it", "inventory:item", 4),
                              ("milk products", "inventory", 5), ("how much milk is left", "inventory:dairy", -1), ("milk", "browse", -1), ("don't remove the milk", "inventory:dairy", -1)):
            self.assertEqual(places.button(text, self.NAMES, page), n, text)

    def test_needs_no_model(self):
        out = said("open the milk", page="inventory:dairy", buttons=self.NAMES)
        self.assertEqual((out["intent"], out["button"]), ("press", 2))

    def test_the_model_names_a_number_of_the_list(self):
        for place, intent in (("2", "press"), ("9", "ignore"), ("", "ignore"), ("0", "ignore")):
            self.assertEqual(said("I would rather type it", buttons=self.NAMES, model={"intent": "press", "place": place, "reply": ""})["intent"], intent, place)

    def test_write_in_by_hand_from_any_page(self):
        for text in ("add by hand", "press add by hand"):
            self.assertEqual(said(text)["place"], "inventory:add", text)


class Dishes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        real = patch.object(config, "TRANSLATIONS", config.ROOT / "app" / "translations.json")
        real.start(); cls.addClassCleanup(brain.dish_names.cache_clear); cls.addClassCleanup(real.stop)
        store.seed(); brain.dish_names.cache_clear()

    def test_tea_in_every_language(self):
        for lang, text in {"en-IN": "make tea", "hi-IN": "चाय बनाओ", "mr-IN": "चहा बनवूया", "ta-IN": "டீ போடலாம்", "te-IN": "టీ పెడదాం", "kn-IN": "ಚಹಾ ಮಾಡೋಣ", "ml-IN": "ചായ ഉണ്ടാക്കാം",
                           "bn-IN": "চা বানাও", "gu-IN": "ચા બનાવો", "pa-IN": "ਚਾਹ ਬਣਾਓ"}.items():
            out = said(text, lang)
            self.assertEqual((out["intent"], store.search(out["dish"], 1)[0]["id"]), ("choose", "tea"), text)

    def test_every_dish_is_found_again(self):
        for r in store.search("", 10_000):
            dish, order = places.named_dish("cook " + r["name"], brain.dish_names())
            self.assertEqual((dish, order), (r["name"], True))
            self.assertEqual(store.search(dish, 1)[0]["name"], r["name"])

    def test_no_order(self):
        for text in ("don't make tea", "I made tea", "how do I make tea", "get the tea from the shelf", "tea"):
            self.assertFalse(places.named_dish(text, brain.dish_names())[1], text)

    def test_the_page_of_a_dish_and_the_packet(self):
        self.assertEqual(said("open the tea page")["intent"], "choose")
        self.assertEqual(said("open the tea", page="inventory")["intent"], "open")

    def test_the_words_win_over_the_model(self):
        self.assertEqual(said("could we have lemon rice tonight", model={"intent": "choose", "dish": "lemon poha", "reply": ""})["dish"], "Lemon rice")


YES_NO = {"en": ("yes", "no"), "hi": ("हाँ", "नहीं"), "mr": ("हो", "नाही"), "ta": ("ஆமாம்", "வேண்டாம்"), "te": ("అవును", "వద్దు"), "kn": ("ಹೌದು", "ಬೇಡ"), "ml": ("അതെ", "വേണ്ട"),
          "bn": ("হ্যাঁ", "না"), "gu": ("હા", "ના"), "pa": ("ਹਾਂ", "ਨਹੀਂ"), "od": ("ହଁ", "ନା")}


@unittest.skipUnless(shutil.which("node"), "needs node")
class YesOrNo(unittest.TestCase):
    def test_the_words_the_app_asks_for_in_every_language(self):
        """"Remove? Say yes or no.": the very words it names are understood without the model, and only a clear yes deletes."""
        asked = json.loads((config.ROOT / "static" / "strings.json").read_text(encoding="utf-8"))["en"]["saysure"]
        shown = json.loads((config.ROOT / "app" / "translations.json").read_text(encoding="utf-8"))
        words = [w for pair in YES_NO.values() for w in pair] + ["no, don't", "maybe", "the milk", "hmm", "yes no", "yes please", "yes, remove it"]
        code = f"const B = require({json.dumps(str(config.ROOT / 'static' / 'barge.js'))}); console.log(JSON.stringify({json.dumps(words)}.map(t => B.answer(t, 'Remove'))))"
        got = dict(zip(words, json.loads(subprocess.run(["node", "-"], input=code, capture_output=True, text=True, check=True, timeout=30).stdout)))
        for lang, (yes, no) in YES_NO.items():
            text = asked if lang == "en" else shown[lang + "-IN"][asked]
            self.assertIn(yes, text), self.assertIn(no, text)
            self.assertEqual((got[yes], got[no]), ("yes", "no"), lang)
        self.assertEqual([got[t] for t in words[-7:]], ["no", "", "", "", "no", "yes", "yes"])


class Kitchen(unittest.TestCase):
    """What is at home is real for the app: it is told the whole list, also at the stove, and answers from it."""
    LIST = "Milk (பால்): 1 litre left, bought 29 December, use within 3 days\nRice: 2 kg 150 g left, bought 12 December, use within 320 days"

    def test_the_voice_model_gets_the_list(self):
        for page in ("browse", "cooking"):
            with patch.object(brain.sv, "chat_json", return_value={"intent": "question", "reply": "Yes, one litre."}) as ask:
                self.assertEqual(brain.understand("could you tell me about our milk", "en-IN", None, 0, page=page, current="en-IN", kitchen=self.LIST)["reply"], "Yes, one litre.")
            system, user = ask.call_args[0][:2]
            self.assertIn("Their kitchen:\nMilk", user)
            self.assertIn("It is real, complete", system)
            self.assertTrue(system.rstrip().endswith("}"))                      # the shape of the answer stays last

    def test_the_product_that_was_named(self):
        lines = "Fresh cream (फ़्रेश क्रीम): 160 ml left\nMilk (दूध): 1 litre left\nCoconut milk: 200 ml left\nOnions (प्याज़): 1 kg left"
        for text, names in (("चाय के लिए कितना दूध चाहिए", ["Milk (दूध)"]), ("one onion or two", ["Onions (प्याज़)"]), ("घर में प्याज कितना बचा है", ["Onions (प्याज़)"]), ("what can I cook", [])):
            self.assertEqual([x.split(":")[0] for x in brain.asked_about(text, lines)], names, text)

    def test_nothing_is_said_about_a_kitchen_that_was_not_sent(self):
        with patch.object(brain.sv, "chat_json", return_value={"intent": "ignore"}) as ask:
            brain.understand("could you tell me about our milk", "en-IN", None, 0, page="browse", current="en-IN")
        self.assertNotIn("It is real, complete", ask.call_args[0][0])

    def test_the_product_is_named_for_the_page(self):
        out = said("బియ్యం ఎంత ఉంది", "te-IN", "inventory:item", model={"intent": "open", "place": "inventory:grains", "dish": "Rice"})
        self.assertEqual((out["place"], out["item"], out["asks"]), ("inventory:grains", "Rice", True))

    def test_no_text_calls_it_an_example(self):
        texts = json.loads((config.ROOT / "static" / "strings.json").read_text(encoding="utf-8"))["en"]
        self.assertEqual([k for k, t in texts.items() if "example" in str(t).lower() and k not in ("invseeex", "invcleared")], [])

    @unittest.skipUnless(shutil.which("node"), "needs node")
    def test_the_dates_move_with_the_days(self):
        """Opened a week ago, the milk is still as fresh as on the first day; what the cook added stays, and a cleared kitchen stays empty."""
        code = """
const kept = {}, localStorage = { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v); }, removeItem: k => { delete kept[k]; } };
const window = { addEventListener() {}, dispatchEvent() {} }, addEventListener = () => {}, dispatchEvent = () => {}, document = { addEventListener() {} };
const Real = Date; let shift = 0; globalThis.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(Real.now() + shift); } static now() { return Real.now() + shift; } };
""" + (config.ROOT / "static" / "stock.js").read_text(encoding="utf-8") + """
const milk = () => Stock.state(Stock.get('example-milk')).days, out = [];
Stock.begin(); Stock.add({ name: 'Ragi flour', cat: 'grains', unit: 'g', size: 500 }); out.push(milk());
shift = 7 * 864e5; out.push(milk()); Stock.begin(); out.push(milk(), Stock.all().filter(i => i.name === 'Ragi flour').length);
Stock.clear(); shift = 8 * 864e5; Stock.begin(); out.push(Stock.all().length); console.log(JSON.stringify(out));
"""
        got = subprocess.run(["node", "-"], input=code, capture_output=True, text=True, timeout=30)
        self.assertEqual(got.returncode, 0, got.stderr[-600:])
        self.assertEqual(json.loads(got.stdout), [3, -4, 3, 1, 1])


class Page(unittest.TestCase):
    def test_one_switch_and_it_asks_before_deleting(self):
        html, steer = ((config.ROOT / "static" / f).read_text(encoding="utf-8") for f in ("index.html", "steer.js"))
        self.assertEqual(html.count('role="switch"'), 1)
        self.assertLess(html.index('id="byvoice"'), html.index("<main"))
        for key in ("remove", "clear", "bin-", "end-"):
            self.assertIn(key, steer.split("const RISKY = ")[1].split("\n")[0])


if __name__ == "__main__":
    unittest.main()
