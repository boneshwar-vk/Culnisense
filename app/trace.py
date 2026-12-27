"""A live record of every model call, shown in the app's "Under the hood" panel.

Kept in memory only, per browser session, so one visitor never sees another's words.
"""
import functools, inspect, time
from collections import OrderedDict, deque
from contextlib import contextmanager
from contextvars import ContextVar

session: ContextVar[str] = ContextVar("session", default="")
_private: ContextVar[str] = ContextVar("private", default="")
_logs: "OrderedDict[str, deque]" = OrderedDict()
_count = 0


def short(value, limit=600) -> str:
    """Readable summary: audio and images become sizes, long text is cut."""
    if isinstance(value, bytes):
        return f"<{len(value) // 1024} KB file>"
    if isinstance(value, str):
        if value.startswith("data:image/"):
            return f"<image {len(value) * 3 // 4096} KB>"
        return value if len(value) <= limit else value[:limit] + "…"
    if isinstance(value, (list, tuple)):
        return ", ".join(short(v, limit) for v in value)
    return short(str(value), limit)


def add(product: str, model: str, sent: str, got: str, ms: int | None = None, ok: bool = True):
    global _count
    sid = session.get()
    if not sid:
        return
    _count += 1
    log = _logs.setdefault(sid, deque(maxlen=80))
    _logs.move_to_end(sid)
    while len(_logs) > 200:
        _logs.popitem(last=False)
    log.append({"id": _count, "product": product, "model": model, "sent": sent, "got": got, "ms": ms, "ok": ok})


@contextmanager
def private(what: str):
    """Calls made in here are recorded with their model and time only, and with these words in place of what went in and came back."""
    token = _private.set(what)
    try:
        yield
    finally:
        _private.reset(token)


def after(sid: str, last: int) -> list[dict]:
    return [e for e in list(_logs.get(sid, ())) if e["id"] > last]


def traced(product: str, model):
    """Wrap a Sarvam call: record what went in, what came back and how long it took."""
    def wrap(fn):
        names = list(inspect.signature(fn).parameters)

        def record(args, kwargs, got, start, ok=True):
            if what := _private.get():
                add(product, model() if callable(model) else model, what, "Not kept here." if ok else got.split(":")[0], int((time.time() - start) * 1000), ok)
                return
            sent = "\n".join(f"{n}: {short(v)}" for n, v in [*zip(names, args), *kwargs.items()])
            add(product, model() if callable(model) else model, sent, got, int((time.time() - start) * 1000), ok)

        def failed(e):
            return f"{type(e).__name__}: {short(str(getattr(e, 'body', '') or e), 200)}"

        if inspect.iscoroutinefunction(fn):
            @functools.wraps(fn)
            async def run(*args, **kwargs):
                start = time.time()
                try:
                    out = await fn(*args, **kwargs)
                except Exception as e:
                    record(args, kwargs, failed(e), start, False)
                    raise
                record(args, kwargs, short(out), start)
                return out
        else:
            @functools.wraps(fn)
            def run(*args, **kwargs):
                start = time.time()
                try:
                    out = fn(*args, **kwargs)
                except Exception as e:
                    record(args, kwargs, failed(e), start, False)
                    raise
                record(args, kwargs, short(out), start)
                return out
        return run
    return wrap
