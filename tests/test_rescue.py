"""The button that loads the page again when something is stuck (static/rescue.js) must work when the rest of the app does not."""
import re, unittest
from app import config

STATIC = config.ROOT / "static"


class RescueTests(unittest.TestCase):
    def test_it_is_the_first_script_of_every_page(self):
        for page in ("index.html", "landing/index.html", "landing/dish.html", "landing/tea.html"):
            first = re.search(r"<script[^>]*>", (STATIC / page).read_text(encoding="utf-8"))[0]
            self.assertIn("/static/rescue.js", first, page)

    def test_it_waits_five_seconds_and_watching_the_pan_never_calls_it(self):
        self.assertIn("LATE = 5000", (STATIC / "rescue.js").read_text(encoding="utf-8"))
        loads = re.search(r"const LOADS = /(.+?)/;", (STATIC / "app.js").read_text(encoding="utf-8"))[1].replace("\\/", "/")
        for path, waits in (("/api/recipes/tea?lang=en-IN", True), ("/api/strings?lang=ta-IN", True), ("/api/listen", True),
                            ("/api/watch", False), ("/api/guide", False), ("/api/speak", False), ("/api/inventory/scan", False)):
            self.assertEqual(bool(re.match(loads, path)), waits, path)


if __name__ == "__main__":
    unittest.main()
