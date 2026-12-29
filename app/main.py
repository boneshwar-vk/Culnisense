"""Culnisense web server. Run: uvicorn app.main:app --reload"""
import base64, functools, hmac, io, ipaddress, json, re, threading, time, unicodedata
from typing import Annotated
from collections import defaultdict, deque
from urllib.parse import quote
import anyio
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, PlainTextResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, field_validator
from pypdf import PdfReader
from starlette.exceptions import HTTPException as NotAllowed
from . import accounts, brain, colloquial, config, labels, mcp, meter, pages, sarvam_api as sv, store, trace, voice_agent
from .spoken import spoken

docs = {} if config.API_DOCS else {"docs_url": None, "redoc_url": None, "openapi_url": None}
app = FastAPI(title="Culnisense", **docs)
store.seed()
_hits: dict[str, deque] = defaultdict(deque)
MAX_UPLOAD, MAX_VIDEO, MAX_REVIEW = 10_000_000, 60_000_000, 20_000
REVIEW_CALLS = 60  # a minute for each visitor: reading and writing reviews, apart from everything else
_told = False


def visitor(request: Request) -> str:
    """Who to count a request for. Anyone can send X-Forwarded-For, but each proxy adds the address it sees at the end,
    so only the entries at the end can be believed, never the first."""
    global _told
    sent = [a.strip() for line in request.headers.getlist("x-forwarded-for") for a in line.split(",") if a.strip()]
    if sent and not _told:  # once, without addresses, so that the owner can check PROXY_HOPS on the real host
        _told = True
        print(f"X-Forwarded-For has {len(sent)} entries; entry {config.PROXY_HOPS} from the end counts as the visitor.")
    peer = request.client.host if request.client else "?"
    try:
        ip = ipaddress.ip_address(sent[-min(config.PROXY_HOPS, len(sent))] if sent else peer)
    except ValueError:
        return peer
    if ip.version == 6 and not ip.ipv4_mapped:  # one home has a whole /64
        return str(ipaddress.ip_network((ip, 64), strict=False))
    return str(getattr(ip, "ipv4_mapped", None) or ip)


def too_many(key: str, limit: int) -> float:
    """The seconds to wait, or 0 for a request that is let through."""
    now, q = time.time(), _hits[key]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= limit:
        return max(60 - (now - q[0]), 1) if q else 60
    q.append(now)
    if len(_hits) > 5000:  # forget who has been away for a minute
        for old in [k for k, v in list(_hits.items()) if not v or now - v[-1] > 60]:
            _hits.pop(old, None)
    return 0


def most_bytes(path: str) -> int:
    return MAX_REVIEW if path.startswith("/api/reviews") else MAX_VIDEO if path == "/api/dub" else MAX_UPLOAD


class CountBytes:
    """Stops an upload at its limit while it arrives. One sent in pieces does not say how long it is, so limits() cannot know."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        left, begun = most_bytes(scope["path"]), False

        async def counted():
            nonlocal left
            message = await receive()
            left -= len(message.get("body") or b"")
            if left < 0:
                raise HTTPException(413)
            return message

        async def answer(message):
            nonlocal begun
            if left >= 0 or begun:                 # after the limit only the 413 below is sent, whatever became of the exception
                begun = True
                await send(message)
        try:
            await self.app(scope, counted, answer)
        except Exception:
            if left >= 0 or begun:
                raise
        if left < 0 and not begun:
            await JSONResponse(TOO_LARGE, 413)(scope, receive, send)


app.add_middleware(CountBytes)
TOO_LARGE = {"error": "That file is too large.", "why": "large"}
MANY = {"error": "Too many requests. Wait a minute.", "why": "many"}
FAILED = "A service did not respond. Please try again."
SAFE = {"X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin",
        "Content-Security-Policy": "frame-ancestors 'self'", "Permissions-Policy": "camera=(self), microphone=(self)"}
STILL = (".webp", ".png", ".jpg", ".jpeg", ".svg", ".mp4", ".mp3")  # pictures, films and sounds hardly ever change


@app.middleware("http")
async def limits(request: Request, call_next):
    path = request.url.path
    response = refused(request, path) or await call_next(request)
    if path.startswith("/static/") and path.lower().endswith(STILL) and response.status_code < 400:
        response.headers["Cache-Control"] = "public, max-age=86400, stale-while-revalidate=604800"
    elif path.startswith("/static") or response.headers.get("content-type", "").startswith("text/html"):
        response.headers["Cache-Control"] = "no-cache"  # the browser asks if its copy is still good, so a new version is seen at once
    response.headers.update(SAFE)
    return response


def refused(request: Request, path: str) -> Response | None:
    session = request.headers.get("x-session", "")[:64]
    trace.session.set(session)
    if path in ("/api/trace", "/api/usage") or not path.startswith(("/api/", "/mcp")):
        return None
    address = visitor(request)
    meter.visitor.set((address, session))
    # Several cooks can be on one wifi, so each page is counted by itself. The address has a higher limit, which a new
    # session does not get around. Reviews have an allowance of their own, so they can never use up the one that watching the pan needs.
    kind, limit, together = ("reviews", REVIEW_CALLS, 5 * REVIEW_CALLS) if path.startswith("/api/reviews") else ("", config.RATE_LIMIT, config.ADDRESS_LIMIT)
    if wait := too_many(f"{kind} {address} {session}", limit) or too_many(f"{kind} {address}", together):
        return JSONResponse(MANY, 429, {"Retry-After": str(int(wait) + 1)})
    if int(request.headers.get("content-length") or 0) > most_bytes(path):
        return JSONResponse(TOO_LARGE, 413)
    return None


@app.exception_handler(meter.Told)
async def told(_, exc):
    return JSONResponse({"error": str(exc), **({"why": exc.why} if exc.why else {})}, exc.status_code,
                        {"Retry-After": str(exc.wait)} if exc.wait else None)


@app.exception_handler(RequestValidationError)
async def not_valid(_, exc):
    """What was sent is not repeated: it can be megabytes long, and it is private."""
    return JSONResponse({"error": FAILED, "detail": [{"type": e["type"], "loc": [str(x)[:40] for x in e["loc"]], "msg": e["msg"][:200]} for e in exc.errors()[:10]]}, 422)


@app.exception_handler(NotAllowed)
async def not_allowed(_, exc):
    return JSONResponse({"error": FAILED, "detail": exc.detail}, exc.status_code, exc.headers)


@app.exception_handler(Exception)
async def failed(_, exc):
    print("Error:", type(exc).__name__, exc)  # details stay in the server log
    return JSONResponse({"error": FAILED}, 502, SAFE)  # sent from outside limits(), so the headers are set here


# Requests that may wait for a model run on threads of their own. The ones that send pages, files and the reviews are
# left alone, so the site opens even when no model answers.
_slow = anyio.CapacityLimiter(60)


async def aside(work, *args):
    me = object()
    with anyio.move_on_after(3) as waiting:
        await _slow.acquire_on_behalf_of(me)
    if waiting.cancelled_caught:
        raise sv.Busy()
    try:
        return await anyio.to_thread.run_sync(work, *args, limiter=anyio.CapacityLimiter(1))
    finally:
        _slow.release_on_behalf_of(me)


def slow(route):
    """@slow(app.get("/x")) is @app.get("/x") for a function that may wait for a model."""
    def put(work):
        @functools.wraps(work)
        async def run(**given):
            return await aside(functools.partial(work, **given))
        route(run)
        return work
    return put


def lang_ok(lang: str) -> str:
    if lang not in config.LANGUAGES:
        raise HTTPException(400, "Unsupported language")
    return lang


def recipe_or_404(rid: str) -> dict:
    r = store.get(rid)
    if not r:
        raise HTTPException(404, "Recipe not found")
    return brain.ready(r)


class Frames(BaseModel):
    lang: str
    recipe_id: str = ""
    step: int = 0
    frames: list[str] = Field(default_factory=list, max_length=4)

    @field_validator("frames")
    @classmethod
    def data_uris_only(cls, v):
        if any(not f.startswith("data:image/") or len(f) > 1_500_000 for f in v):
            raise ValueError("Frames must be small data:image URIs")
        return v


class Say(BaseModel):
    lang: str
    text: str = Field(max_length=1200)
    translate: bool = False  # true when text is English app copy


@app.api_route("/healthz", methods=["GET", "HEAD"])
async def awake():
    """For a monitor that keeps a free server from going to sleep. It is not counted and touches nothing."""
    return PlainTextResponse("ok")


@app.api_route("/", methods=["GET", "HEAD"])
def welcome(dish: str = ""):
    """The landing page. A dish someone shared (/?dish=...) opens the app itself."""
    return _named("app", dish) if dish else FileResponse(config.ROOT / "static" / "landing" / "index.html")


@app.get("/dishes/{dish}")
def dish_page(dish: str):
    """One dish: what goes in, and the steps, moved by scrolling. A dish without such a page opens in the app."""
    if dish not in pages.dishes():
        return RedirectResponse(f"/app/{dish}" if dish.replace("-", "").isalnum() else "/")
    return HTMLResponse(pages.dish_page(dish))


# Every dish has the same address in three places: /dishes/tea, /app/tea and /ar/tea. The older ?dish= links lead there.
def _named(place: str, dish: str):
    return RedirectResponse(f"/{place}/{quote(dish, safe='')}")


@app.api_route("/app", methods=["GET", "HEAD"])
def home(dish: str = ""):
    return _named("app", dish) if dish else FileResponse(config.ROOT / "static" / "index.html")


@app.get("/app/{dish}")
def home_dish(dish: str):
    return FileResponse(config.ROOT / "static" / "index.html")


SHOWCASE = config.ROOT / "static" / "showcase"
PREVIEWS = ("paneer-butter-masala", "tea")             # dishes with a step-by-step preview; the rest go straight to cooking


@app.get("/demo")
def showcase():
    """Pick a dish: a sideways scroll of dishes rendered in Blender."""
    return FileResponse(SHOWCASE / "index.html")


AR_DISHES = ("paneer-butter-masala", "tea")


@app.get("/ar")
@app.get("/demo/xr")
def ar_first(dish: str = ""):
    return _named("ar", dish or AR_DISHES[0])


@app.get("/ar/{dish}")
def ar(dish: str):
    """A dish in AR on a Meta Quest 3; on any other screen, what it looks like through one. The other dishes open in the app."""
    if dish not in AR_DISHES:
        return _named("app", dish)
    return FileResponse(config.ROOT / "static" / "xr" / "index.html")


@app.get("/demo/{dish}")
def showcase_dish(dish: str):
    if dish not in PREVIEWS:
        return RedirectResponse(f"/app/{dish}" if dish.replace("-", "").isalnum() else "/demo")
    return FileResponse(SHOWCASE / dish / "index.html")


@app.api_route("/api/config", methods=["GET", "HEAD"])
def app_config():
    return {"ready": config.HAS_KEY, "google": config.GOOGLE_CLIENT_ID, "languages": {k: v[0] for k, v in config.LANGUAGES.items()},
            "models": {"ears": "saaras:v4", "eyes": (config.VISION_BASE_URL and config.VISION_LOCAL_MODEL) or config.VISION_MODEL,
                       "speech": config.CHAT_MODEL, "voice": config.TTS_MODEL, "translation": "sarvam-translate:v1"}}


class SignIn(BaseModel):
    credential: str = Field(min_length=20, max_length=5000)


@slow(app.post("/api/signin"))
def sign_in(body: SignIn):
    """What Google's button gave the browser. Answers with the name and the email, or 401."""
    if not config.GOOGLE_CLIENT_ID:
        raise HTTPException(404, "Google sign-in is not set up")
    try:
        return accounts.google(body.credential)
    except accounts.NotSignedIn:
        raise HTTPException(401, "Google did not confirm this account")


@app.get("/api/trace")
def model_calls(after: int = 0):
    return trace.after(trace.session.get(), after)


_guesses: deque = deque()  # times of wrong owner codes, from anyone


def owner(code: str) -> bool:
    """/api/usage is outside the rate limit, so wrong codes have their own: ten a minute, then even the right one must wait."""
    if not code or not config.OWNER_CODE:
        return False
    while _guesses and time.time() - _guesses[0] > 60:
        _guesses.popleft()
    if len(_guesses) >= 10:
        raise HTTPException(429, "Too many wrong codes. Wait a minute.")
    right = hmac.compare_digest(code.encode(), config.OWNER_CODE.encode())
    if not right:
        _guesses.append(time.time())
    return right


@app.get("/api/usage")
def usage(response: Response, x_owner_code: str = Header("")):
    """What this visit used and, for the owner or if SHOW_BALANCE is on, what can be left at most (app/meter.py)."""
    response.headers["Cache-Control"] = "no-store"
    balance = meter.balance()
    shown = bool(balance) and (config.SHOW_BALANCE or owner(x_owner_code))
    return {"dish": meter.session_bill(trace.session.get()), "balance": balance if shown else None,
            "locked": bool(balance and not shown and config.OWNER_CODE), "exhausted": meter.exhausted()}


@slow(app.get("/api/strings"))
def strings(lang: str):
    """Screen text. Hand translations ship with the app; anything missing is translated once and cached.
    "names" is {English: translated} for what is kept in English and only shown in the cook's language, such as "Green chillies"."""
    table = json.loads((config.ROOT / "static" / "strings.json").read_text(encoding="utf-8"))
    built = table.get(lang_ok(lang)[:2], {})
    missing = [k for k in table["en"] if not built.get(k)]
    names = [*brain.product_names(), *brain.ELSEWHERE]
    made = brain.tr_many([table["en"][k] for k in missing] + names, lang)
    said = dict(zip(missing, made))
    return {**{k: built.get(k) or said[k] for k in table["en"]}, "names": {**dict(zip(names, made[len(missing):])), **({"Rice": raw} if (raw := brain.RAW_RICE.get(lang)) else {})}}


NOT_FOOD = set("""about aged and beaten big boil boiled broken chopped clove cloves coarsely cold cooked cooled crumbled crushed cubed cubes cup cups cut done drained dried dry
    dust eats extra family fast few fine finely five for fresh freshly from full fully grated green half handful hot hours inch into its just large little made marked middle minutes
    mixed more needed not one overnight packet packets patted peeled piece pieces pinch plain plenty quarter quarters raw red removed rinsed ripe roasted round sachets serve
    shredded sliced slices slit small soaked soaking soft stems stick strands strips tbsp tender thawed the their them then thick thin thinly third three times tsp two until very
    washed wet whisked with without your""".split())


@slow(app.get("/api/recipes"))
def recipes(lang: str = "en-IN", q: str = "", own: Annotated[str, Query(max_length=2000)] = ""):
    """The dishes everyone can see. own: ids of recipes that this browser has added, which are only listed for who knows them."""
    if own:
        mine = [r for rid in own.split(",") if rid.startswith("custom-") and (r := store.get(rid))]
        return [{"id": r["id"], "name": name} for r, name in zip(mine, brain.tr_many([r["name"] for r in mine], lang_ok(lang)))]
    with store.db() as con:
        full = {rid: json.loads(body) for rid, body in con.execute("SELECT id, body FROM recipes WHERE builtin=1")}
    found = [r for r in store.search(q, 60) if full[r["id"]]["steps"]]  # a recipe file is listed once it has its steps (recipes/README.md)
    names = brain.tr_many([r["name"] for r in found], lang_ok(lang))
    facts = lambda r: {"region": r.get("region", ""), "diet": r.get("diet", ""),  # in English, as fixed words the page can sort by
                       "minutes": round(sum(s["minutes"] for s in r["steps"])), "steps": len(r["steps"]),
                       "ahead": r.get("ahead", 0), "serves": r.get("serves"),  # ahead: minutes of soaking or boiling before the first step
                       "with": sorted(set(re.findall(r"[a-z]{3,}", " ".join(r.get("ingredients", [])).lower())) - NOT_FOOD)}  # so that the search finds "egg"
    # "en" is the English name, so that the search finds a dish by both
    return [{"id": r["id"], "name": name, "en": r["name"], **facts(full[r["id"]])} for r, name in zip(found, names)]


@slow(app.get("/api/recipes/{rid}"))
def recipe(rid: str, lang: str = "en-IN"):
    return brain.localise(recipe_or_404(rid), lang_ok(lang))


@slow(app.post("/api/speak"))
def speak(body: Say):
    lang = lang_ok(body.lang)
    with meter.urgent(body.text in brain.WARNED):
        return say(body.text, lang, body.translate)


def say(text: str, lang: str, translate: bool) -> dict:
    text = "\n".join(colloquial.talk(line, lang) for line in (brain.tr(text, lang) if translate else text).split("\n"))      # the last step before the voice. The page is told these words, to know its own echo
    # The voice says "tablespoons" where the page shows "tbsp".
    # Each line is its own clip, so a step is found in the cache whatever is said before it.
    parts = [p for line in text.split("\n") for p in re.findall(r".{1,480}(?:\s|$)|\S{1,480}", spoken(line, lang))]
    audio = [base64.b64encode(sv.speak(p.strip(), lang)).decode() for p in parts if p.strip()]
    return {"text": text, "audio": audio}


@app.post("/api/listen")
async def listen(audio: UploadFile = File(...), lang: str = Form("en-IN"), recipe_id: str = Form(""), step: int = Form(0),
                 eyes: str = Form(""), eyes_sure: str = Form(""), eyes_age: int = Form(0), talk: str = Form(""), page: str = Form(""),
                 cooked: float | None = Form(None), put: str | None = Form(None), buttons: str = Form(""), kitchen: str = Form("")):
    """lang is the language of the conversation so far. eyes is what the camera model saw last, talk the last few lines, page where the cook is.
    cooked: how many seconds this step has been cooking. put: the ids of what went into the pan in it, with commas between them.
    buttons: the names of what can be pressed on the page, one in each line; "button" in the reply counts them from 0.
    kitchen: what they have at home, one product in each line.
    The reply's "lang" is the language to answer in; "detected" is false when that is only the one passed in."""
    lang_ok(lang)
    data = await audio.read()

    def work():
        speech = sv.transcribe(data)
        text = speech["text"][:1000]
        if not text:
            return {"heard": "", "lang": lang, "detected": False, "intent": "ignore", "dish": "", "reply": ""}
        r = store.get(recipe_id) if recipe_id else None
        out = brain.converse(text, speech["tag"], speech["confidence"], lang, r, max(step, 0),
                             brain.eyes_line(eyes, eyes_sure, min(max(eyes_age, 0), 999)), " / ".join(talk.split("\n"))[-1800:], page if re.fullmatch(r"[a-z]{1,12}(:[a-z0-9]{1,12})?", page) else "",
                             brain.stove_line(r, step, min(max(cooked, 0), 360_000) if cooked is not None and cooked == cooked else None, put.split(",")[:40] if put is not None else None),
                             [" ".join(b.split())[:60] for b in buttons.split("\n")[:60]] if buttons else None,
                             "\n".join(" ".join(k.split())[:160] for k in kitchen.split("\n")[:120] if k.strip()))
        if out["intent"] == "choose":
            out["matches"] = store.search(out["dish"], 3)
        return {"heard": text, **out}

    return await aside(work)


class Step(BaseModel):
    lang: str
    recipe_id: str
    step: int
    eyes: str = Field("", max_length=600)  # how the step before was seen to finish


@slow(app.post("/api/guide"))
def guide(body: Step):
    """The words for a step. The app asks ahead of time, so nobody waits for this."""
    r = recipe_or_404(body.recipe_id)
    if not 0 <= body.step < len(r["steps"]):
        raise HTTPException(400, "Bad step")
    return {"say": brain.guide(r, body.step, lang_ok(body.lang), brain.eyes_line(body.eyes, "high"))}


class Watching(Frames):
    cooked: float | None = Field(None, ge=0, le=1_000_000, allow_inf_nan=False)  # seconds that this step has been cooking, without the pauses


@slow(app.post("/api/watch"))
def watch(body: Watching):
    r = recipe_or_404(body.recipe_id)
    if not 0 <= body.step < len(r["steps"]) or not body.frames:
        raise HTTPException(400, "Bad step or no frames")
    return brain.judge(r, body.step, body.frames, lang_ok(body.lang), body.cooked)


class PanPicture(Frames):
    camera: str = Field("", max_length=160, pattern=r"^[\w .,:;()/+-]*$")  # size and name of the headset's camera, for the log


@slow(app.post("/api/pan"))
def pan(body: PanPicture):
    if not body.frames:
        raise HTTPException(400, "No frame")
    out = brain.find_pan(body.frames[-1])
    print("AR pan:", out["box"], "camera:", body.camera)  # no picture is kept
    return out


Food = Annotated[str, Field(pattern=r"^[a-z0-9]{1,16}$")]
Items = Annotated[dict[Food, Annotated[str, Field(max_length=120)]], Field(min_length=1, max_length=10)]


class Adding(Frames):
    """What the step still needs: the ids in left out of a recipe or, for AR, the things and what they look like."""
    items: Items | None = None
    left: list[Food] | None = Field(None, max_length=40)
    shown: str = Field("", pattern=r"^[a-z0-9]{0,16}$")


@slow(app.post("/api/added"))
def added(body: Adding):
    if not body.frames:
        raise HTTPException(400, "No frame")
    if body.items:
        return brain.see_added(body.frames, body.items, body.shown)
    r = recipe_or_404(body.recipe_id)
    if not 0 <= body.step < len(r["steps"]):
        raise HTTPException(400, "Bad step")
    now, others = brain.needs(r, body.step, body.left)
    return brain.see_added(body.frames, now, body.shown, others) if now else brain.NOTHING_ADDED


class Named(BaseModel):
    heard: str = Field(max_length=300)
    items: Items


@slow(app.post("/api/name"))
def name(body: Named):
    return {"id": brain.name_added(body.heard, body.items)}


@slow(app.post("/api/camera-check"))
def camera_check(body: Frames):
    if not body.frames:
        raise HTTPException(400, "No frame")
    return brain.camera_check(body.frames[-1], lang_ok(body.lang))


class Question(Frames):
    question: str = Field(max_length=500)


@slow(app.post("/api/look"))
def look(body: Question):
    if not body.frames:
        raise HTTPException(400, "No frame")
    r = store.get(body.recipe_id) if body.recipe_id else None
    now = r["steps"][body.step]["do"] if r and 0 <= body.step < len(r["steps"]) else ""
    return {"reply": brain.look(body.question, body.frames[-1], lang_ok(body.lang), now)}


class Label(BaseModel):
    lang: str = "en-IN"
    images: list[str] = Field(min_length=1, max_length=4)

    @field_validator("images")
    @classmethod
    def small_jpegs_only(cls, v):
        out = []
        for image in v:
            code = image.removeprefix("data:image/jpeg;base64,")
            try:
                ok = 0 < len(code) <= 1_500_000 and base64.b64decode(code, validate=True).startswith(b"\xff\xd8\xff")
            except ValueError:
                ok = False
            if not ok:
                raise ValueError("Each image must be a small JPEG in base64")
            out.append("data:image/jpeg;base64," + code)
        return out


@slow(app.post("/api/inventory/scan"))
def scan_label(body: Label):
    """What is printed on a pack. The kitchen stock itself is only in the browser; nothing is kept here."""
    lang_ok(body.lang)
    meter.take("scan")
    return labels.scan(body.images)


KINDS = "Use a text, PDF, PNG or JPG file."


def document_text(name: str, data: bytes, mime: str) -> str:
    ext = name.lower().rsplit(".", 1)[-1]
    if ext in ("txt", "md", "srt", "vtt"):
        return data.decode("utf-8", errors="ignore")
    if ext == "pdf":
        try:
            text = "\n".join(p.extract_text() or "" for p in PdfReader(io.BytesIO(data)).pages[:20])
        except Exception as e:  # pypdf has many ways to say that this is not a PDF
            print("PDF not read:", type(e).__name__)
            raise sv.Told(KINDS)
        if len(text.strip()) > 80:
            return text
        return sv.read_document(name, data, "application/pdf")  # scanned PDF
    if ext in ("png", "jpg", "jpeg"):
        return sv.read_document(name, data, mime or "image/jpeg")
    raise sv.Told(KINDS)


@app.post("/api/import")
async def import_recipe(text: str = Form(""), file: UploadFile | None = File(None)):
    data = await file.read() if file else None

    def work():
        if file:
            meter.take("import")
        source = document_text(file.filename or "recipe.txt", data, file.content_type) if file else text
        if len(source.strip()) < 20:
            raise sv.Told("That is too short to be a recipe.")
        if not file:
            meter.take("import")
        made = brain.make_recipe(source)
        return {"id": made["id"], "recipe": made}  # the browser keeps a copy, because a free server loses its files

    return await aside(work)


Line = Annotated[str, Field(max_length=2000)]


class OwnStep(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    do: str = Field(min_length=1, max_length=2000)
    look_for: Line
    warn_if: Line
    minutes: float = Field(ge=0, le=100_000, allow_inf_nan=False)


class OwnRecipe(BaseModel):
    """Exactly what brain.make_recipe saves for a visitor. The id cannot be one of a built-in dish or a recipe file."""
    model_config = ConfigDict(strict=True, extra="forbid")
    id: str = Field(pattern=r"^custom-[0-9a-f]{32}$")
    name: str = Field(min_length=1, max_length=500)
    source: str = Field(max_length=brain.MAX_SOURCE)
    ingredients: list[Line] = Field(max_length=200)
    missing: list[Line] = Field(max_length=200)
    steps: list[OwnStep] = Field(min_length=1, max_length=60)


MAX_OWN, KEEP_OWN = 100_000, 500  # bytes of one own recipe, and how many are kept


class Restore(BaseModel):
    recipe: OwnRecipe


@app.post("/api/recipes/restore")
def restore(body: Restore):
    """Puts back an own recipe that a restart lost. One that is still here is never changed."""
    r = body.recipe.model_dump()
    saved = json.dumps(r, ensure_ascii=False)
    if len(saved.encode()) > MAX_OWN:
        raise HTTPException(413, "That recipe is too long.")
    with store._lock, store.db() as con:
        con.execute("INSERT OR IGNORE INTO recipes VALUES(?,?,?,0,?)",
                    (r["id"], r["name"], r["name"].lower(), saved))
        # The oldest make room, so nobody can fill the disk; their owners' browsers put them back when needed.
        con.execute("DELETE FROM recipes WHERE id LIKE 'custom-%' AND rowid NOT IN"
                    " (SELECT rowid FROM recipes WHERE id LIKE 'custom-%' ORDER BY rowid DESC LIMIT ?)", (KEEP_OWN,))
    return {"id": r["id"]}


@app.post("/api/dictate")
async def dictate(audio: UploadFile = File(...), lang: str = Form("en-IN")):
    lang_ok(lang)
    out = await aside(sv.dictate, await audio.read())
    spoken, detected = brain.spoken_language(out["tag"], None, lang)
    return {"text": out["text"], "lang": spoken, "detected": detected}


_dubbing = threading.Lock()


@app.post("/api/dub")
async def dub(video: UploadFile = File(...), source: str = Form("auto"), lang: str = Form(...),
              rights: bool = Form(False)):
    if not rights:
        raise HTTPException(400, "Confirm you have the right to dub this video.")
    lang_ok(lang)
    if not _dubbing.acquire(blocking=False):  # a video is held in memory while it is sent on, and there is little
        raise sv.Busy()
    try:
        meter.take("dub")
        job = await aside(sv.dub_start, await video.read(), video.filename, video.content_type or "video/mp4", source, lang)
    finally:
        _dubbing.release()
    return {"job_id": job}


@slow(app.get("/api/dub/{job_id}"))
def dub_status(job_id: str):
    return sv.dub_status(job_id)


class Feedback(BaseModel):
    lang: str
    kind: str = Field(max_length=30)
    text: str = Field(max_length=500)


@app.post("/api/feedback")
def feedback(body: Feedback):
    store.add_feedback(body.lang, body.kind, body.text)
    return {"ok": True}


# ---- reviews: only what visitors wrote, about built-in dishes. Nothing is made up, translated or sent to a model ----
WRITES, ALL_WRITES = 20, 200  # reviews taken in an hour: from one address, and from everybody together
_wrote: deque = deque()  # (time, address) of the reviews taken in the last hour, in memory only
_writing = threading.Lock()
KEY = re.compile(r"[\w-]{20,100}", re.A)
# Checked on the text without joiners and with wide letters made plain. "Cook it well.Top with ghee" is not a link, so an
# ending that is also a kitchen word counts only with a / after it.
ENDING = r"com|net|org|info|biz|xyz|io|ru|cn|co\.in"
LINK = re.compile(rf"://|\bwww\.|\w@\w+\.\w|\w\.({ENDING})\b|\w\.({ENDING}|in|me|co|ly|be|gl|gg|app|shop|store|site|online|link|top|club|page|dev|ai)/", re.I)
PHONE = re.compile(r"\d([\s().+-]*\d){7}")


def plain(text: str) -> str:
    """One line without control characters. The two joiners stay, because Malayalam, Marathi and others are written with them."""
    text = re.sub(r"\s+", " ", unicodedata.normalize("NFC", text))
    out, marks = [], 0
    for ch in text:
        kind = unicodedata.category(ch)
        if ch not in "\u200c\u200d" and kind in ("Cc", "Cf", "Cs", "Co"):
            continue
        marks = marks + 1 if kind[0] == "M" else marks if ch in "\u200c\u200d" else 0
        if marks <= 4:  # no script needs more on one letter; a pile of them covers the lines above
            out.append(ch)
    return "".join(out).strip()


def letters(text: str) -> int:
    """As a person counts them: vowel signs and joiners belong to their letter."""
    return sum(ch not in "\u200c\u200d" and unicodedata.category(ch)[0] != "M" for ch in text)


def bare(text: str) -> str:
    return unicodedata.normalize("NFKC", re.sub("[\u200c\u200d]", "", text))


class Review(BaseModel):
    dish: str = Field(min_length=1, max_length=200)
    stars: int = Field(ge=1, le=5, strict=True)
    words: str = Field("", max_length=2000)  # code points; refusal() counts letters
    name: str = Field("", max_length=200)
    lang: str = "en-IN"


def refusal(words: str, name: str):
    """(why, which field, what to say), or None. The page shows its own translated line for each reason."""
    for field, text, most in (("words", words, 400), ("name", name, 40)):
        if letters(text) > most:
            return "long", field, "That is a little too long. Please keep it to 400 letters, and the name to 40."
        if LINK.search(bare(text)):
            return "link", field, "Please leave out links and addresses. Just tell us about the dish."
        if PHONE.search(bare(text)):
            return "phone", field, "Please leave out phone numbers, because everyone can read this."
    if "culnisense" in "".join(ch for ch in bare(name).casefold() if ch.isalnum()):
        return "name", "name", "Please use your own name, or leave it empty."
    return None


# The key is made by the browser of the one who writes and only comes with reviews. It is kept as a hash.
def review_key(x_review_key: str = Header("")) -> str:
    return x_review_key if KEY.fullmatch(x_review_key) else ""


@app.get("/api/reviews")
def reviews(response: Response, dish: str = "", key: str = Depends(review_key)):
    response.headers["Cache-Control"] = "no-store"
    return store.dish_reviews(dish, key) if dish else store.all_reviews()


@app.post("/api/reviews")
def write_review(body: Review, request: Request, key: str = Depends(review_key)):
    words, name, lang = plain(body.words), plain(body.name), lang_ok(body.lang)
    no = lambda status, why, text, field="": JSONResponse({"error": text, "why": why, "field": field}, status)
    if not key:
        return no(400, "key", "Please open the page again, then send your review.")
    if not store.get_builtin(body.dish):
        return no(404, "dish", "Only the dishes of Culnisense can be reviewed.")
    if bad := refusal(words, name):
        return no(400, bad[0], bad[2], bad[1])
    with _writing:
        now, who = time.time(), visitor(request)
        while _wrote and now - _wrote[0][0] > 3600:
            _wrote.popleft()
        if len(_wrote) >= ALL_WRITES or sum(w == who for _, w in _wrote) >= WRITES:
            return no(429, "many", "That is a lot of reviews in one hour. Please send this one later.")
        store.add_review(key, body.dish, body.stars, words, name, lang)
        _wrote.append((now, who))
    return store.dish_reviews(body.dish, key)


@app.delete("/api/reviews/{rid}")
def remove_review(rid: int, x_owner_code: str = Header(""), key: str = Depends(review_key)):
    """The owner can delete any review, and a cook their own."""
    if owner(x_owner_code):
        gone = store.delete_review(rid)
    elif key:
        gone = store.delete_review(rid, key)
    else:
        return JSONResponse({"error": "Only the owner, or the one who wrote it, can delete a review."}, 403)
    return {"ok": True} if gone else JSONResponse({"error": "There is no such review of yours."}, 404)


# ---- Product: Voice Agents (HTTPS tool, needs TOOL_TOKEN) and Cowork (MCP connector, no sign-in) ----
def require_token(authorization: str):
    if not config.TOOL_TOKEN or not hmac.compare_digest(authorization.encode(), f"Bearer {config.TOOL_TOKEN}".encode()):
        raise HTTPException(401, "Set TOOL_TOKEN and send it as a Bearer token")


class Ask(BaseModel):
    question: str = Field(max_length=500)
    language: str = "en-IN"


@slow(app.post("/api/tools/recipe-helpline"))
def recipe_helpline(body: Ask, authorization: str = Header("")):
    require_token(authorization)
    return {"answer": brain.helpline(body.question, lang_ok(body.language))}


@app.post("/api/agent/ask")
async def ask_agent(body: Ask):
    lang_ok(body.language)
    meter.take("agent")
    answer = await voice_agent.ask(body.question, body.language)
    meter.add("voice-agent", seconds=None)
    return {"answer": answer}


@app.post("/mcp")
async def mcp_endpoint(request: Request):
    """Cowork connector, no sign-in: the tools only read built-in recipes and run no model (app/mcp.py)."""
    try:
        msg = await request.json()
    except ValueError:
        return JSONResponse({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}, 400)
    reply = await anyio.to_thread.run_sync(mcp.handle, msg)
    return Response(status_code=202) if reply is None else JSONResponse(reply)


@app.get("/mcp")
def mcp_no_stream():
    return Response(status_code=405, headers={"Allow": "POST"})


app.mount("/static", StaticFiles(directory=config.ROOT / "static"), name="static")
