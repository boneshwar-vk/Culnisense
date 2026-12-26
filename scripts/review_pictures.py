"""Tick the public pictures whose label is plainly true. Run from the repo folder:
    python -m scripts.review_pictures
Opens a page on this computer only. Save writes your choices to bench/public/candidates.csv and stops."""
import html, sys, threading, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs
from scripts import fetch_public as fp

PORT = int(__import__("os").environ.get("REVIEW_PORT", "8765"))


def page(error: str = "") -> str:
    out = ["<!doctype html><meta charset=utf-8><title>Check the labels</title>",
           "<style>body{font:15px sans-serif;margin:16px}form>div{display:inline-block;width:420px;margin:8px;vertical-align:top}img{width:420px}"
           "button{position:fixed;right:20px;bottom:20px;font-size:18px;padding:12px 24px}</style>",
           "<h2>Tick a picture only if its label is plainly true from the picture alone</h2>",
           "<p>Leave it unticked if the pan or food is out of view, a face can be recognised, the licence is <b>?</b>, or you are unsure. "
           "Tick at most one picture of each set.</p>", f"<p style=color:red>{html.escape(error)}</p>", "<form method=post>"]
    for n, r in enumerate(fp.rows()):
        label = html.escape(r["label"])
        if r["label"] == "?" or r["source"] == "commons":
            choices = ["?", "danger:other", "danger:listed", "safe:"]
            options = "".join(f"<option{' selected' if c == r['label'] else ''}>{c}</option>" for c in choices)
            label = f"<select name=label{n}>{options}</select>"
        step = r["step"].split(" | ")
        asked = f"Step: {step[1]} Done when: {step[2]}." if len(step) > 2 else ""
        out.append(f"<div><img loading=lazy src='/cand/{html.escape(r['file'], True)}'><br>"
                   f"<label><input type=checkbox name=keep{n}{' checked' if r['keep'] == 'y' else ''}> <b>keep</b></label> "
                   f"{label} <small>set {html.escape(r['one_of'])}, licence {html.escape(r['licence'])}</small><br>"
                   f"<small>{html.escape(asked)} {html.escape(r['note'])}</small></div>")
    return "\n".join(out) + "<button>Save and continue</button></form>"


def apply(form: dict) -> str:
    """Write the ticks and labels back. Returns what is wrong, or an empty string."""
    rows = fp.rows()
    for n, r in enumerate(rows):
        r["keep"] = "y" if f"keep{n}" in form else ""
        r["label"] = form.get(f"label{n}", [r["label"]])[0]
    fp.write(rows)
    kept, seen = [r for r in rows if r["keep"]], set()
    for r in kept:
        if r["label"] == "?":
            return f"{r['file']} is ticked but its label is still ?"
        if r["one_of"] in seen:
            return f"Two pictures ticked in set {r['one_of']}. Keep one."
        seen.add(r["one_of"])
    return "" if kept else "Nothing is ticked."


class Handler(BaseHTTPRequestHandler):
    def send(self, body: bytes, kind: str = "text/html; charset=utf-8"):
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/":
            return self.send(page().encode())
        picture = Path(fp.D) / "cand" / Path(self.path).name
        if self.path.startswith("/cand/") and picture.is_file():
            return self.send(picture.read_bytes(), "image/jpeg")
        self.send_error(404)

    def do_POST(self):
        origin = self.headers.get("Origin")
        if origin and origin not in (f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}"):
            return self.send_error(403)
        error = apply(parse_qs(self.rfile.read(int(self.headers["Content-Length"])).decode()))
        self.send(page(error).encode() if error else b"<p>Saved. Go back to the terminal.")
        if not error:
            threading.Thread(target=self.server.shutdown).start()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    if not fp.rows():
        sys.exit("No pictures yet. Run: python scripts/fetch_public.py fetch commons")
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    url = f"http://127.0.0.1:{PORT}/"
    print(f"Check the pictures at {url}")
    webbrowser.open(url)
    server.serve_forever()
