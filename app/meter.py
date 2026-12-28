"""Counts what each Sarvam call used, so the app can say what a dish cost and at most how much credit is left.

Sarvam has no call that returns the balance. The owner copies it from the dashboard once (CREDITS_START), and the known
prices of the calls made since are taken off. Amounts are kept, not rupees, so a corrected price also corrects the past.
Only calls that Sarvam answered are counted. A call whose price or size is unknown is counted as unpriced, never as free.
"""
import atexit, io, json, threading, time, wave
from collections import Counter, OrderedDict
from contextlib import contextmanager
from contextvars import ContextVar
from . import config, store, trace

UNITS = {"per_1000_characters": ("characters", 1000), "per_minute": ("seconds", 60), "per_image": ("images", 1),
         "per_million_tokens_in": ("tokens_in", 1e6), "per_million_tokens_cached": ("tokens_cached", 1e6),
         "per_million_tokens_out": ("tokens_out", 1e6), "per_page": ("pages", 1), "per_call": ("calls", 1)}
PRICES = json.loads((config.ROOT / "app" / "prices.json").read_text(encoding="utf-8"))["models"]
SAVE_EVERY = 5  # seconds. Calls are written together, away from the request, so counting never slows an answer

_lock = threading.RLock()
_sessions: "OrderedDict[str, Counter]" = OrderedDict()  # Counter keys are (model, unit)
_total: Counter | None = None                           # since CREDITS_START was copied; read from the database once
_unsaved: Counter = Counter()
_timer = None
_ran_out = 0.0                                          # when Sarvam last said there is no credit, or 0


class Told(RuntimeError):
    """The one kind of error whose words are written for the person in front of the screen. Every other one is only logged."""
    status_code, why, wait = 400, "", 0  # wait: seconds after which trying again makes sense


class NoCredits(Told):
    status_code = 402

    def __init__(self):
        super().__init__("The Sarvam credits have run out. The buttons still work.")


class Busy(Told):
    status_code, why, wait = 503, "busy", 5

    def __init__(self):
        super().__init__("A service did not respond. Please try again.")


class OverBudget(Told):
    status_code, why = 429, "many"

    def __init__(self, wait: float):
        super().__init__("This was used a lot, so it is resting for now. The buttons still work.")
        self.wait = int(wait) + 1


@contextmanager
def paid():
    """Around every request that Sarvam charges for: notices when the credits run out, and when they are back."""
    global _ran_out
    began = time.monotonic()
    try:
        yield
    except Exception as e:
        if getattr(e, "status_code", None) == 402 or "insufficient_quota" in str(getattr(e, "body", "")):
            _ran_out = time.monotonic()
            raise NoCredits() from e
        raise
    if began > _ran_out:  # an older request that ends late proves nothing
        _ran_out = 0.0


def exhausted() -> bool:
    return bool(_ran_out)


def seconds(wav: bytes) -> float | None:
    try:
        with wave.open(io.BytesIO(wav)) as w:  # the header can promise more sound than there is
            return min(w.getnframes(), len(wav) / (w.getsampwidth() * w.getnchannels())) / w.getframerate()
    except (wave.Error, EOFError, ZeroDivisionError):
        return None


def tokens(usage) -> dict:
    """From the usage part of a chat answer, if there is one."""
    sent = getattr(usage, "prompt_tokens", None)
    cached = getattr(getattr(usage, "prompt_tokens_details", None), "cached_tokens", None) or 0
    return {"tokens_in": None if sent is None else max(sent - cached, 0), "tokens_cached": cached,
            "tokens_out": getattr(usage, "completion_tokens", None)}


def add(model: str, **amounts):
    """One answered call. An amount of None means Sarvam did not say how much it was, so the call has no known price."""
    global _total, _timer
    used = Counter({(model, unit): n for unit, n in amounts.items() if n is not None})
    used[model, "calls"] = 1
    used[model, "unmeasured"] = int(None in amounts.values())
    sid = trace.session.get()
    with _lock:
        _load().update(used)
        _unsaved.update(used)
        if not _urgent.get():
            _count("rupees", bill(used)["rupees"])
        if sid:
            _sessions.setdefault(sid, Counter()).update(used)
            _sessions.move_to_end(sid)
            while len(_sessions) > 200:
                _sessions.popitem(last=False)
        if not _timer:
            _timer = threading.Timer(SAVE_EVERY, save)
            _timer.daemon = True
            _timer.start()


def bill(used: Counter) -> dict:
    """An unpriced call may still have a part with a known price, and that part is in the rupees."""
    out = {"rupees": 0.0, "unpriced": 0, "calls": 0}
    for model in {m for m, _ in used}:
        prices = {name: p for name, p in PRICES.get(model, {}).items() if name.startswith("per_")}
        known = any(p is not None for p in prices.values())
        for name, price in prices.items():
            unit, size = UNITS.get(name, ("", 1))
            amount = used.get((model, unit))
            if amount is None or (amount and price is None):
                known = False
            elif price is not None:
                out["rupees"] += amount * price / size
        out["calls"] += used[model, "calls"]
        out["unpriced"] += used[model, "unmeasured"] if known else used[model, "calls"]
    return {"rupees": round(out["rupees"], 4), "unpriced": int(out["unpriced"]), "calls": int(out["calls"])}


def session_bill(sid: str) -> dict:
    with _lock:
        return bill(Counter(_sessions.get(sid, {})))


def balance() -> dict | None:
    """The most that can be left: calls without a price, or forgotten with the server's disk, only make it less."""
    if not config.CREDITS_START:
        return None
    with _lock:
        spent = bill(_load())["rupees"]
    return {"left": round(max(config.CREDITS_START - spent, 0), 2), "start": config.CREDITS_START, "date": config.CREDITS_DATE}


# ---- the budget: nobody can spend the owner's credit by calling the server again and again ----
visitor: ContextVar[tuple] = ContextVar("visitor", default=())  # (address, session). Empty outside a request, such as in scripts/: no limit
_urgent: ContextVar[bool] = ContextVar("urgent", default=False)
HOUR, DAY = 3600, 86400
_windows: dict[int, tuple[int, Counter]] = {}  # length: (which hour or day it is, what was used in it), in memory only


def _used(length: int) -> Counter:
    now = int(time.time() // length)
    if _windows.get(length, (None,))[0] != now:
        _windows[length] = now, Counter()
    return _windows[length][1]


def _shares(kind: str):
    """Whose budgets a call comes out of. A new session has a new one, but the address and the site do not."""
    if not visitor.get():
        return
    address, session = visitor.get()
    hour, day, site = config.BUDGETS[kind]
    yield HOUR, (kind, address, session), hour
    yield DAY, (kind, address, session), day
    yield HOUR, (kind, address), hour * config.PEOPLE
    yield DAY, (kind, address), min(day * config.PEOPLE, max(site // 2, day))  # so one address cannot use up everybody's day
    yield DAY, (kind,), site


def _count(kind: str, amount: float = 1):
    for length, whose, _ in _shares(kind):
        _used(length)[whose] += amount


def take(kind: str):
    """Before a call that costs credit. Looking has a budget of its own, so talking a lot never stops the watching."""
    if _urgent.get():
        kind = "urgent"
    with _lock:
        for each in (kind, "rupees") if kind == "talk" else (kind,):
            for length, whose, most in _shares(each):
                if _used(length)[whose] >= most:
                    raise OverBudget(length - time.time() % length)
        _count(kind)


@contextmanager
def urgent(on: bool = True):
    """What is said in here is a warning, which must be heard however much was said before."""
    token = _urgent.set(on)
    try:
        yield
    finally:
        _urgent.reset(token)


# ---- kept in the app's database, so a restart on the same disk forgets nothing ----
def _since() -> str:
    return f"{config.CREDITS_DATE}|{config.CREDITS_START or ''}"  # a newly copied balance starts a new count


@contextmanager
def _db():
    with store.db() as con:
        con.execute("CREATE TABLE IF NOT EXISTS spent(since TEXT, model TEXT, unit TEXT, amount REAL, PRIMARY KEY(since, model, unit))")
        yield con


def _load() -> Counter:
    global _total
    if _total is None:
        _total = Counter()
        try:
            with _db() as con:
                _total.update({(m, u): n for m, u, n in con.execute("SELECT model, unit, amount FROM spent WHERE since=?", (_since(),))})
        except Exception as e:  # counting must never stop the cooking
            print("Credits not read:", type(e).__name__)
    return _total


def save():
    global _timer
    with _lock:
        rows, _timer = dict(_unsaved), None
        _unsaved.clear()
    if not rows:
        return
    try:
        with store._lock, _db() as con:
            con.executemany("INSERT INTO spent VALUES(?,?,?,?) ON CONFLICT DO UPDATE SET amount = amount + excluded.amount",
                            [(_since(), m, u, n) for (m, u), n in rows.items()])
    except Exception as e:
        print("Credits not saved:", type(e).__name__)
        with _lock:
            _unsaved.update(rows)  # goes with the next call


atexit.register(save)
