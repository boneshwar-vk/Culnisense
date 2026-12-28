"""Sign in with Google (app/accounts.py), and that the app works without it."""
import json
import sqlite3
import unittest
from pathlib import Path
from unittest import mock

from tests.test_app import c  # first: it says which database and which key the app gets
from app import accounts, config

STATIC = Path(__file__).parent.parent / "static"
WHO = {"sub": "10769150350006150715113082367", "email": "cook@example.com", "email_verified": True, "name": "A Cook"}
TOKEN = {"credential": "header.payload.signature"}


def rows():
    con = sqlite3.connect(config.DB_PATH)
    try:
        return con.execute("SELECT id, email, name FROM accounts").fetchall()
    finally:
        con.close()


@mock.patch.object(config, "GOOGLE_CLIENT_ID", "ours.apps.googleusercontent.com")
class Google(unittest.TestCase):
    def test_a_confirmed_account_is_kept_once(self):
        with mock.patch.object(accounts.id_token, "verify_oauth2_token", return_value=WHO) as check:
            r = c.post("/api/signin", json=TOKEN)
            c.post("/api/signin", json=TOKEN)
        self.assertEqual((r.status_code, r.json()), (200, {"name": "A Cook", "email": "cook@example.com"}))
        self.assertEqual(check.call_args.args[2], "ours.apps.googleusercontent.com")     # a token made for another site does not count
        self.assertEqual(rows().count((WHO["sub"], WHO["email"], WHO["name"])), 1)

    def test_nobody_gets_in_with_a_made_up_token(self):
        before = rows() if config.DB_PATH.exists() else []
        with mock.patch.object(accounts.id_token, "verify_oauth2_token", side_effect=ValueError("Token used too late")):
            self.assertEqual(c.post("/api/signin", json=TOKEN).status_code, 401)
        with mock.patch.object(accounts.id_token, "verify_oauth2_token", return_value={**WHO, "sub": "2", "email_verified": False}):
            self.assertEqual(c.post("/api/signin", json=TOKEN).status_code, 401)
        self.assertEqual(c.post("/api/signin", json={"credential": "x" * 6000}).status_code, 422)
        self.assertEqual([r for r in rows() if r not in before and r[0] == "2"], [])

    def test_the_page_learns_the_client_id(self):
        self.assertEqual(c.get("/api/config").json()["google"], "ours.apps.googleusercontent.com")


class Without(unittest.TestCase):
    def test_no_google_no_route(self):
        with mock.patch.object(config, "GOOGLE_CLIENT_ID", ""):
            self.assertEqual(c.get("/api/config").json()["google"], "")
            self.assertEqual(c.post("/api/signin", json=TOKEN).status_code, 404)

    def test_the_page(self):
        page, code = (STATIC / "index.html").read_text(encoding="utf-8"), (STATIC / "signin.js").read_text(encoding="utf-8")
        texts = json.loads((STATIC / "strings.json").read_text(encoding="utf-8"))["en"]
        for part in ('id="signin"', 'id="google"', 'id="guest"', 'src="/static/signin.js"'):
            self.assertIn(part, page)
        self.assertRegex(page, r'<section id="signin"[^>]* hidden>')            # the app opens without it
        self.assertNotIn('type="password"', page + code)                   # never asked for
        for key in ("signin", "signwhy", "youremail", "signlocal", "signguest", "signwait", "signfail", "account", "signedout", "signout"):
            self.assertIn(key, texts)
