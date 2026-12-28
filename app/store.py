"""SQLite store for recipes, translation cache, feedback and reviews."""
import hashlib, json, re, sqlite3, threading
from contextlib import contextmanager
from . import config
from .recipes_data import RECIPES

_lock = threading.Lock()


@contextmanager
def db():
    config.DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(config.DB_PATH, timeout=10)
    con.execute("CREATE TABLE IF NOT EXISTS recipes(id TEXT PRIMARY KEY, name TEXT, search TEXT, builtin INT, body TEXT)")
    con.execute("CREATE TABLE IF NOT EXISTS cache(key TEXT PRIMARY KEY, value TEXT)")
    con.execute("CREATE TABLE IF NOT EXISTS feedback(at TEXT DEFAULT CURRENT_TIMESTAMP, lang TEXT, kind TEXT, text TEXT)")
    con.execute("CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),"
                " dish TEXT, stars INT, words TEXT, name TEXT, lang TEXT, session TEXT, UNIQUE(session, dish))")
    con.execute("CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, email TEXT, name TEXT, since TEXT DEFAULT CURRENT_TIMESTAMP, last TEXT DEFAULT CURRENT_TIMESTAMP)")
    try:
        with con:  # commits, or rolls back on error
            yield con
    finally:
        con.close()


def save_recipe(recipe: dict, builtin: bool = False) -> dict:
    search = " ".join([recipe["name"], recipe.get("region", ""), recipe.get("diet", ""),
                       " ".join(recipe.get("ingredients", []))]).lower()
    with _lock, db() as con:
        con.execute("INSERT OR REPLACE INTO recipes VALUES(?,?,?,?,?)",
                    (recipe["id"], recipe["name"], search, int(builtin), json.dumps(recipe, ensure_ascii=False)))
    return recipe


def seed():
    for r in RECIPES:
        save_recipe(r, builtin=True)
    load_files()
    if config.TRANSLATIONS.exists():  # made by scripts/translate_all.py, so a language is ready the first time it is spoken
        shipped = json.loads(config.TRANSLATIONS.read_text(encoding="utf-8"))
        with _lock, db() as con:
            con.executemany("INSERT OR REPLACE INTO cache VALUES(?,?)",
                            [(f"tr|{lang}|{text}", value) for lang, lines in shipped.items() for text, value in lines.items()])


def load_files():
    """Each .txt in recipes/ is a dish. Its steps are made the first time it is opened (brain.ready)."""
    ids = set()
    for path in sorted(config.RECIPE_FILES.glob("*.txt")):
        source = path.read_text(encoding="utf-8", errors="ignore").strip()[:20000]
        if not source:
            continue
        rid = "txt-" + re.sub(r"[^\w-]+", "-", path.stem.lower())
        ids.add(rid)
        old = get(rid)
        if not old or old["source"] != source:
            save_recipe({"id": rid, "name": source.splitlines()[0].strip("# ")[:80], "ingredients": [], "steps": [],
                         "source": source}, builtin=True)
    with _lock, db() as con:
        for (rid,) in con.execute("SELECT id FROM recipes WHERE id LIKE 'txt-%'").fetchall():
            if rid not in ids:
                con.execute("DELETE FROM recipes WHERE id=?", (rid,))


def files() -> list[dict]:
    with db() as con:
        rows = con.execute("SELECT body FROM recipes WHERE id LIKE 'txt-%'").fetchall()
    return [json.loads(row[0]) for row in rows]


def get(recipe_id: str):
    with db() as con:
        row = con.execute("SELECT body FROM recipes WHERE id=?", (recipe_id,)).fetchone()
    return json.loads(row[0]) if row else None


def get_builtin(recipe_id: str):
    """A built-in recipe, or None. Custom recipes are private to whoever holds their id, so open tools use this."""
    with db() as con:
        row = con.execute("SELECT body FROM recipes WHERE id=? AND builtin=1", (recipe_id,)).fetchone()
    return json.loads(row[0]) if row else None


def search(query: str = "", limit: int = 20) -> list[dict]:
    words = re.findall(r"\w+", (query or "").lower())
    with db() as con:
        # Custom recipes are private to whoever holds their id, so only built-ins are listed.
        rows = con.execute("SELECT id, name, search FROM recipes WHERE builtin=1").fetchall()
    scored = [(sum((w in n.lower()) * 3 + (w in s) for w in words), i, n) for i, n, s in rows]
    if words:  # between two dishes that fit equally well, the user's own file comes first
        scored = sorted([x for x in scored if x[0]], key=lambda x: (-x[0], not x[1].startswith("txt-")))
    return [{"id": i, "name": n} for _, i, n in scored[:limit]]


def peek(key: str):
    with db() as con:
        row = con.execute("SELECT value FROM cache WHERE key=?", (key,)).fetchone()
    return row[0] if row else None


def cached(key: str, make):
    with db() as con:
        row = con.execute("SELECT value FROM cache WHERE key=?", (key,)).fetchone()
    if row:
        return row[0]
    value = make()
    with _lock, db() as con:
        con.execute("INSERT OR REPLACE INTO cache VALUES(?,?)", (key, value))
    return value


def add_feedback(lang: str, kind: str, text: str):
    with _lock, db() as con:
        con.execute("INSERT INTO feedback(lang, kind, text) VALUES(?,?,?)", (lang, kind, text))


def save_account(sub: str, email: str, name: str):
    """Someone who signed in with Google. sub is Google's number for them; an email can change."""
    with _lock, db() as con:
        con.execute("INSERT INTO accounts(id, email, name) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET email = excluded.email,"
                    " name = excluded.name, last = CURRENT_TIMESTAMP", (sub, email, name))


# ---- reviews: written by visitors about built-in dishes. The column "session" holds the hash of the writer's key, which
# never leaves this file ----
SHOWN = "SELECT v.id, v.at, v.dish, v.stars, v.words, v.name, v.lang FROM reviews v JOIN recipes r ON r.id = v.dish AND r.builtin = 1"
LATEST, PER_DISH, KEEP = 6, 50, 200


def _writer(key: str) -> str:
    return hashlib.sha256(key.encode("utf-8", "replace")).hexdigest()


def _reviews(con, more: str, args: tuple) -> list[dict]:
    keys = ("id", "at", "dish", "stars", "words", "name", "lang")
    return [dict(zip(keys, row)) for row in con.execute(f"{SHOWN} {more}", args)]


def _count(row) -> dict:
    return {"stars": round(row[0] or 0, 1), "count": row[1]}


def add_review(key: str, dish: str, stars: int, words: str, name: str, lang: str):
    """One for each writer and dish: a new one takes the place of the old one. The newest of a dish are kept."""
    with _lock, db() as con:
        con.execute("INSERT OR REPLACE INTO reviews(dish, stars, words, name, lang, session) VALUES(?,?,?,?,?,?)",
                    (dish, stars, words, name, lang, _writer(key)))
        con.execute("DELETE FROM reviews WHERE dish = ? AND id NOT IN (SELECT id FROM reviews WHERE dish = ? ORDER BY id DESC LIMIT ?)",
                    (dish, dish, KEEP))


def dish_reviews(dish: str, key: str = "") -> dict:
    """mine is the review of whoever holds this key, so that they can change or remove it."""
    with db() as con:
        rows = _reviews(con, "WHERE v.dish = ? ORDER BY v.id DESC LIMIT ?", (dish, PER_DISH))
        # counted only for a dish that is shown, so a dish that was taken away has no reviews either
        total = con.execute("SELECT AVG(stars), COUNT(*) FROM reviews WHERE dish = ?", (dish,)).fetchone() if rows else (0, 0)
        mine = _reviews(con, "WHERE v.dish = ? AND v.session = ?", (dish, _writer(key))) if key else []
    return {**_count(total), "reviews": rows, "mine": mine[0] if mine else None}


def all_reviews() -> dict:
    with db() as con:
        dishes = con.execute("SELECT v.dish, AVG(v.stars), COUNT(*) FROM reviews v JOIN recipes r ON r.id = v.dish AND r.builtin = 1"
                             " GROUP BY v.dish").fetchall()
        return {"dishes": {d[0]: _count(d[1:]) for d in dishes}, "latest": _reviews(con, "ORDER BY v.id DESC LIMIT ?", (LATEST,))}


def delete_review(rid: int, key: str = "") -> bool:
    """With a key only the review written with it."""
    with _lock, db() as con:
        if key:
            return con.execute("DELETE FROM reviews WHERE id = ? AND session = ?", (rid, _writer(key))).rowcount > 0
        return con.execute("DELETE FROM reviews WHERE id = ?", (rid,)).rowcount > 0
