"""The home page and the page of one dish: what they say must be what the app cooks, and every picture they name must exist."""
import json
import re
import unittest

from app import pages
from app.config import ROOT
from app.recipes_data import RECIPES

HERE = ROOT / "static" / "landing"
HOME = (HERE / "index.html").read_text(encoding="utf-8")
RECIPE = {r["id"]: r for r in RECIPES}
DISHES = pages.dishes()
TOGETHER = {"veg-biryani": [[0], [1], [2], [3], [4, 5, 6], [7]],
            "pav-bhaji": [[0], [1], [2], [3], [4, 5], [6]],
            "veg-thukpa": [[0], [1], [2, 3], [4, 5], [6]],
            "aloo-chaat": [[0, 1], [2, 3], [4], [5]]}      # recipe steps that share one step of the page


class Landing(unittest.TestCase):
    def test_it_leads_to_the_app(self):
        for dish in DISHES:
            self.assertIn(f'id="try" href="/app/{dish}"', pages.dish_page(dish))
            self.assertIn(f'href="/dishes/{dish}"', HOME)
        app = (ROOT / "static" / "app.js").read_text(encoding="utf-8")
        opened = re.search(r"\[([^\]]+)\]\.includes\(page\)", app).group(1)
        for page in re.findall(r"/app\?open=(\w+)", HOME):                      # each page the menu names can be opened
            self.assertIn(f"'{page}'", opened)

    def test_the_voice_switch(self):
        self.assertIn('<a id="voice" href="/app"', HOME.split("</header>")[0])
        key = "'culnisense.voice'"                                              # both pages write it the same way
        self.assertIn(f"sessionStorage.setItem({key}, 'on')", (HERE / "home.js").read_text(encoding="utf-8"))
        listen = (HERE / "listen.js").read_text(encoding="utf-8")                 # with a microphone it stays on this page
        self.assertIn(f"sessionStorage.setItem({key}, 'on')", listen)
        self.assertIn("sw.removeAttribute('href')", listen)
        self.assertLess(HOME.index("/static/audio.js"), HOME.index("/static/landing/listen.js"))
        app = (ROOT / "static" / "app.js").read_text(encoding="utf-8")
        self.assertIn("'culnisense.go'", listen); self.assertIn("'culnisense.go'", app)
        self.assertIn(f"KEY = {key}", (ROOT / "static" / "steer.js").read_text(encoding="utf-8"))

    def test_home_has_six_kitchens_and_the_makers(self):
        self.assertEqual(re.findall(r'<b class="go">(\w+)</b>', HOME), ["North", "South", "Jain", "Northeast", "West", "Chaat"])
        links = re.findall(r'href="/dishes/([^"]+)" aria-label="([^"]+)"', HOME)        # the name of a link says the dish it opens, and its kitchen
        self.assertEqual([d for d, _ in links], [d for d in DISHES if "kitchen" in DISHES[d]])
        for dish, name in links:
            self.assertTrue(name.startswith(DISHES[dish]["name"]), name)
            self.assertIn(DISHES[dish]["kitchen"].lower() + " kitchen", name.lower())
        for ring in re.findall(r'class="ring".*?</span>', HOME, re.S):          # six round every dish
            self.assertEqual(ring.count("<img"), 6)
            self.assertEqual(len(set(re.findall(r'src="([^"]+)"', ring))), 1)      # one strip of six pictures, so one file to fetch
        self.assertGreaterEqual(HOME.count("<details>"), 5)
        every = "".join(pages.dish_page(d) for d in DISHES)
        self.assertNotIn("{{", every)
        for name in ("Sethu Mathavan", "Boneshwar"):
            self.assertIn(name, HOME)
        for src in re.findall(r'/static/([^" ]+) \d+w', HOME) + re.findall(r'src="/static/([^"]+)"', HOME + every) + re.findall(r'href="/static/([^"]+)"', HOME + every):
            self.assertTrue((ROOT / "static" / src).exists(), src)
        for link in re.findall(r'href="#(\w+)"', HOME):
            self.assertIn(f'id="{link}"', HOME)

    def test_the_shelf_does_not_style_the_film(self):
        css = (HERE / "home.css").read_text(encoding="utf-8")
        self.assertNotRegex(css, r"(?m)^\.(on|in|tag)\b")                      # "on" is also a state of the film

    def test_the_steps_are_the_ones_in_the_app(self):
        for dish, d in DISHES.items():
            with self.subTest(dish):
                steps = RECIPE[dish]["steps"]
                groups = TOGETHER.get(dish) or [[i] for i in range(len(steps))]
                self.assertEqual(sum(groups, []), list(range(len(steps))))
                self.assertEqual([s["minutes"] for s in d["steps"]], [sum(steps[i]["minutes"] for i in g) for g in groups])
                self.assertEqual(d["name"], RECIPE[dish]["name"])
                self.assertEqual(len(d["stages"]), len(d["steps"]))
                self.assertLess(max(p["step"] for p in d["parts"]), len(d["steps"]))

    def test_the_ingredients_are_the_ones_in_the_app(self):
        short = lambda w: re.sub(r"(oes|es|s)$", "", w)
        words = lambda text: {short(w) for w in re.findall(r"[a-z]+", text.lower())}
        number = lambda text: re.findall(r"\d+|half|quarter", text.lower().replace("½", " half").replace("a half", "half"))
        for dish, d in DISHES.items():
            lines = RECIPE[dish]["ingredients"]
            for p in d["parts"]:
                with self.subTest(dish=dish, part=p["label"]):
                    mine = [x for x in lines if words(p["label"]) & words(x)]
                    self.assertTrue(mine)
                    self.assertLessEqual(set(number(p["amount"])), set(number(" ".join(mine))))
            shown = words(" ".join([p["label"] for p in d["parts"]] + [d["rest"]]))
            for line in lines:                                                      # nothing of the recipe is left out
                self.assertTrue(shown & words(line), f"{dish}: {line}")

    def test_every_piece_has_its_picture(self):
        script = (HERE / "dish.js").read_text(encoding="utf-8")
        kit = {k: re.findall(r"\['([a-z0-9]+)', ", v) for k, v in re.findall(r"^    (\w+): (\[\['.*\]\]),?$", script, re.M)}
        for dish, d in DISHES.items():
            with self.subTest(dish):
                cells = json.loads((HERE / dish / "pieces.json").read_text())
                need = {pic for p in d["parts"] for pic in kit[p["key"]]} | {a["pic"] for a in d.get("again", []) if "pic" in a}
                need |= {"empty", "bowl", d["drain"], *d["stages"]}
                self.assertFalse(need - set(cells))
                for sheet in {c["sheet"] for c in cells.values()}:
                    for end in (".webp", "-depth.webp"):
                        self.assertTrue((HERE / dish / (sheet + end)).exists(), sheet + end)

    def test_it_stays_light(self):
        weigh = lambda files: sum(f.stat().st_size for f in files if f.is_file())
        for dish in DISHES:
            self.assertLess(weigh((HERE / dish).iterdir()), 1_100_000, dish)
        self.assertLess(weigh(HERE.glob("*/ring.webp")) + weigh(HERE.glob("*/home-s.webp")), 280_000)      # what a phone fetches for the six kitchens

    def test_the_voice_is_switched_on_by_hand(self):
        every = HOME + "".join(pages.dish_page(d) for d in DISHES)
        for old in ("Only once, to begin", "You only talk to it", "you only listen", "hands free: it listens"):
            self.assertNotIn(old.lower(), every.lower())
        self.assertIn("tap the microphone", HOME)
        self.assertIn("switch on Voice control in the inventory", HOME)

    def test_every_page_says_what_it_cannot_see(self):
        for page in (HOME, *(pages.dish_page(d) for d in DISHES)):
            self.assertIn("Culnisense cannot detect gas or fire. Please stay with the stove.", page)


class Film(unittest.TestCase):
    """The short film of the kitchen: its words stand in the page, its sound and pictures exist, and it says what the recipe says."""
    TALK = HERE / "talk"
    FILM = HOME[HOME.index('id="film"'):HOME.index('id="inventory"')]
    # language, step, who, what is said, and the same in English
    LINES = [(lang, int(step), who, said, english or said) for lang, step, who, said, english in re.findall(
        r'<div(?: class="you")? lang="(\w+)" data-step="(\d)"><dt lang="en">([^<]+)</dt><dd>([^<]+)</dd>(?:<dd class="en" lang="en">([^<]+)</dd>)?</div>', FILM)]
    ORDER = [("en", "English"), ("kn", "Kannada"), ("ta", "Tamil"), ("te", "Telugu"), ("hi", "Hindi"), ("bn", "Bengali")]

    def test_it_goes_through_six_languages(self):
        self.assertIn("<h2>How does the kitchen work?</h2>", HOME)
        self.assertEqual([(lang, who) for lang, _, who, _, _ in self.LINES], [(k, f"{who}, in {name}") for k, name in self.ORDER for who in ("You", "Culnisense")])
        for lang, _, _, said, english in self.LINES:
            self.assertEqual(said.isascii(), lang == "en", said)
            self.assertTrue(english.isascii(), english)

    def test_it_says_what_the_recipe_says(self):
        dish = RECIPE["paneer-butter-masala"]
        self.assertIn(f"<b>{dish['name']}</b>", self.FILM)
        self.assertIn(f"Step 1 of {len(dish['steps'])}<", self.FILM)
        self.assertEqual([step for _, step, *_ in self.LINES], [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5, 5])
        for step, words in enumerate((["light golden"], ["ginger", "garlic", "tomatoes", "salt"], ["Turn off the stove", "blend", "smooth"], ["low", "butter", "bay leaf", "chilli"], ["paneer", "garam masala", "kasuri methi", "cream"])):
            answer, recipe = self.LINES[step * 2 + 1][4], dish["steps"][step]
            for word in words:
                self.assertIn(word, answer)
                self.assertIn(word, recipe["do"] + recipe["look_for"])

    def test_sound_and_words_fit_together(self):
        scene = json.loads((self.TALK / "scene.json").read_text())
        self.assertEqual([len(x["words"]) for x in scene["lines"]], [len(said.split()) for _, _, _, said, _ in self.LINES])
        times = [t for x in scene["lines"] for t in (*x["words"], x["to"])]
        self.assertEqual(times, sorted(times))
        self.assertLess(times[-1], scene["long"])
        self.assertEqual(scene["long"], 30)
        for band in scene["bands"]:                                                  # silent before the first word, loud somewhere
            self.assertAlmostEqual(len(band) / scene["fps"], scene["long"], delta=.1)
            self.assertIn("9", band)
            self.assertFalse(band[:int(times[0] * scene["fps"]) - 1].strip("0"))
        size = (self.TALK / "scene.mp3").stat().st_size
        self.assertAlmostEqual(size * 8 / 64000, scene["long"], delta=.3)            # 64 kbit/s, and as long as the words say

    def test_its_pictures_exist_and_it_stays_light(self):
        script = (self.TALK / "talk.js").read_text(encoding="utf-8")
        named = re.findall(r"'(\w+)'", re.search(r"\[('kitchen'[^\]]+)\]", script).group(1))
        self.assertEqual({f"{n}.webp" for n in named}, {f.name for f in self.TALK.glob("*.webp")})
        self.assertLess(sum(f.stat().st_size for f in self.TALK.iterdir()), 650_000)
        self.assertNotIn("autoplay", script + self.FILM)


class Shelf(unittest.TestCase):
    """The inventory on the home page is the shelf of the app in small."""
    CUP = HOME[HOME.index('<a class="cup"'):HOME.index("</a>", HOME.index('<a class="cup"'))]

    def test_nine_places_with_the_names_of_the_app(self):
        texts = json.loads((ROOT / "static" / "strings.json").read_text(encoding="utf-8"))["en"].values()
        names = re.findall(r"<b>([^<]+)</b>", self.CUP)
        self.assertEqual(len(names), 9)
        for name in names:
            self.assertIn(name, texts)

    def test_it_warns_and_leads_to_the_inventory(self):
        self.assertIn('href="/app?open=inventory"', self.CUP)
        self.assertEqual(re.findall(r"</svg>([^<]+)<", self.CUP), ["2 to use soon", "1 expired"])
        self.assertIn("It warns you before something expires", HOME)
        self.assertEqual(self.CUP.count("<img"), self.CUP.count('loading="lazy"'))
        self.assertEqual(self.CUP.count("<img"), len(re.findall(r'width="\d+" height="\d+"', self.CUP)))


class Source(unittest.TestCase):
    """This is an open source project, and the pages say so and lead to the code."""
    REPO = "https://github.com/boneshwar-vk/Culnisense"

    def test_faqs(self):
        self.assertIn('<section id="faqs">\n    <h2>FAQs</h2>', HOME)
        self.assertIn('href="#faqs">FAQs<', HOME)
        self.assertNotIn(">Questions<", HOME)
        self.assertIn("<summary>Is it open source?</summary><p>Yes", HOME)

    def test_the_code_is_cited(self):
        for page in (HOME[HOME.index("<footer>"):], HOME[:HOME.index("</nav>")], (ROOT / "static" / "left.js").read_text(encoding="utf-8")):
            self.assertIn(self.REPO, page)
        files = re.findall(re.escape(self.REPO) + r'/blob/main/([^"]+)">([^<]+)<', HOME)
        self.assertGreaterEqual(len(files), 3)
        for path, shown in files:
            self.assertEqual(path, shown)
            self.assertTrue((ROOT / path).is_file(), path)
        self.assertTrue((ROOT / "LICENSE").read_text().startswith("MIT"))
        self.assertIn("(LICENSE)", (ROOT / "README.md").read_text(encoding="utf-8")[:2500])


class Tea(unittest.TestCase):
    """Tea has the page of the other dishes, and its own card on the home page: it belongs to no single kitchen."""
    PAGE = pages.dish_page("tea")

    def test_home_leads_to_it_and_it_leads_on(self):
        self.assertIn('class="tea" href="/dishes/tea"', HOME)
        self.assertIn('id="try" href="/app/tea"', self.PAGE)               # normal cooking
        for dish in ("tea", "paneer-butter-masala"):
            self.assertIn(f'href="/ar/{dish}"', pages.dish_page(dish))     # or in AR

    def test_glasses_are_poured_and_one_is_served(self):
        tea, cells = DISHES["tea"], json.loads((HERE / "tea" / "pieces.json").read_text())
        self.assertEqual({p["key"]: p["pour"] for p in tea["parts"] if "pour" in p}, {"water": "waterfall", "milk": "milkfall"})
        for pic in ("waterfall", "milkfall", tea["serve"]):
            self.assertIn(pic, cells)
        self.assertIn('"serve": "glass"', self.PAGE)


if __name__ == "__main__":
    unittest.main()
