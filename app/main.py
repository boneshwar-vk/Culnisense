"""Culnisense web server. Run: uvicorn app.main:app --reload"""
import base64, hmac, io, json, re, time
from collections import defaultdict, deque
from fastapi import FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator
from pypdf import PdfReader
from . import brain, config, mcp, sarvam_api as sv, store, trace, voice_agent

app = FastAPI(title="Culnisense")
store.seed()
_hits: dict[str, deque] = defaultdict(deque)
MAX_UPLOAD, MAX_VIDEO = 10_000_000, 60_000_000


@app.middleware("http")
async def limits(request: Request, call_next):
    trace.session.set(request.headers.get("x-session", "")[:64])
    if request.url.path != "/api/trace" and request.url.path.startswith(("/api/", "/mcp")):
        now, q = time.time(), _hits[request.client.host if request.client else "?"]
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= config.RATE_LIMIT:
            return JSONResponse({"error": "Too many requests. Wait a minute."}, 429)
        q.append(now)
        size = int(request.headers.get("content-length") or 0)
        if size > (MAX_VIDEO if request.url.path == "/api/dub" else MAX_UPLOAD):
            return JSONResponse({"error": "That file is too large."}, 413)
    return await call_next(request)


@app.exception_handler(sv.SetupError)
async def no_key(_, exc):
    return JSONResponse({"error": str(exc)}, 503)


@app.exception_handler(Exception)
async def failed(_, exc):
    print("Error:", type(exc).__name__, exc)  # details stay in the server log
    msg = str(exc) if isinstance(exc, ValueError) else "A service did not respond. Please try again."
    return JSONResponse({"error": msg}, 502)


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


@app.get("/")
def home():
    return FileResponse(config.ROOT / "static" / "index.html")


@app.get("/api/config")
def app_config():
    return {"ready": config.HAS_KEY, "languages": {k: v[0] for k, v in config.LANGUAGES.items()}}


@app.get("/api/trace")
def model_calls(after: int = 0):
    return trace.after(trace.session.get(), after)


@app.get("/api/strings")
def strings(lang: str):
    """Screen text. Hand translations ship with the app; anything missing is translated once and cached."""
    table = json.loads((config.ROOT / "static" / "strings.json").read_text(encoding="utf-8"))
    built = table.get(lang_ok(lang)[:2], {})
    missing = [k for k in table["en"] if not built.get(k)]
    made = dict(zip(missing, brain.tr_many([table["en"][k] for k in missing], lang)))
    return {k: built.get(k) or made[k] for k in table["en"]}


@app.get("/api/recipes")
def recipes(lang: str = "en-IN", q: str = ""):
    found = store.search(q, 30)
    names = brain.tr_many([r["name"] for r in found], lang_ok(lang))
    return [{"id": r["id"], "name": name} for r, name in zip(found, names)]


@app.get("/api/recipes/{rid}")
def recipe(rid: str, lang: str = "en-IN"):
    return brain.localise(recipe_or_404(rid), lang_ok(lang))


@app.post("/api/speak")
def speak(body: Say):
    lang = lang_ok(body.lang)
    text = brain.tr(body.text, lang) if body.translate else body.text
    # Each line is its own clip, so a step is found in the cache whatever is said before it.
    parts = [p for line in text.split("\n") for p in re.findall(r".{1,480}(?:\s|$)|\S{1,480}", line)]
    audio = [base64.b64encode(sv.speak(p.strip(), lang)).decode() for p in parts if p.strip()]
    return {"text": text, "audio": audio}


@app.post("/api/listen")
async def listen(audio: UploadFile = File(...), lang: str = Form("en-IN"), recipe_id: str = Form(""), step: int = Form(0),
                 eyes: str = Form(""), eyes_sure: str = Form(""), eyes_age: int = Form(0), talk: str = Form("")):
    """lang is the language of the conversation so far. eyes is what the camera model saw last, talk the last few lines.
    The reply's "lang" is the language to answer in; "detected" is false when that is only the one passed in."""
    lang_ok(lang)
    data = await audio.read()

    def work():
        speech = sv.transcribe(data)
        text = speech["text"]
        if not text:
            return {"heard": "", "lang": lang, "detected": False, "intent": "ignore", "dish": "", "reply": ""}
        out = brain.converse(text, speech["tag"], speech["confidence"], lang,
                             store.get(recipe_id) if recipe_id else None, max(step, 0),
                             brain.eyes_line(eyes, eyes_sure, eyes_age), " / ".join(talk.split("\n"))[-900:])
        if out["intent"] == "choose":
            out["matches"] = store.search(out["dish"], 3)
        return {"heard": text, **out}

    return await run_in_threadpool(work)


class Step(BaseModel):
    lang: str
    recipe_id: str
    step: int
    eyes: str = Field("", max_length=600)  # how the step before was seen to finish


@app.post("/api/guide")
def guide(body: Step):
    """The words for a step. The app asks ahead of time, so nobody waits for this."""
    r = recipe_or_404(body.recipe_id)
    if not 0 <= body.step < len(r["steps"]):
        raise HTTPException(400, "Bad step")
    return {"say": brain.guide(r, body.step, lang_ok(body.lang), brain.eyes_line(body.eyes, "high"))}


@app.post("/api/watch")
def watch(body: Frames):
    r = recipe_or_404(body.recipe_id)
    if not 0 <= body.step < len(r["steps"]) or not body.frames:
        raise HTTPException(400, "Bad step or no frames")
    return brain.judge(r, body.step, body.frames, lang_ok(body.lang))


@app.post("/api/camera-check")
def camera_check(body: Frames):
    if not body.frames:
        raise HTTPException(400, "No frame")
    return brain.camera_check(body.frames[-1], lang_ok(body.lang))


class Question(Frames):
    question: str = Field(max_length=500)


@app.post("/api/look")
def look(body: Question):
    if not body.frames:
        raise HTTPException(400, "No frame")
    r = store.get(body.recipe_id) if body.recipe_id else None
    now = r["steps"][body.step]["do"] if r and 0 <= body.step < len(r["steps"]) else ""
    return {"reply": brain.look(body.question, body.frames[-1], lang_ok(body.lang), now)}


def document_text(name: str, data: bytes, mime: str) -> str:
    ext = name.lower().rsplit(".", 1)[-1]
    if ext in ("txt", "md", "srt", "vtt"):
        return data.decode("utf-8", errors="ignore")
    if ext == "pdf":
        text = "\n".join(p.extract_text() or "" for p in PdfReader(io.BytesIO(data)).pages[:20])
        if len(text.strip()) > 80:
            return text
        return sv.read_document(name, data, "application/pdf")  # scanned PDF
    if ext in ("png", "jpg", "jpeg"):
        return sv.read_document(name, data, mime or "image/jpeg")
    raise ValueError("Use a text, PDF, PNG or JPG file.")


@app.post("/api/import")
async def import_recipe(text: str = Form(""), file: UploadFile | None = File(None)):
    data = await file.read() if file else None

    def work():
        source = document_text(file.filename or "recipe.txt", data, file.content_type) if file else text
        if len(source.strip()) < 20:
            raise ValueError("That is too short to be a recipe.")
        return {"id": brain.make_recipe(source)["id"]}

    return await run_in_threadpool(work)


@app.post("/api/dictate")
async def dictate(audio: UploadFile = File(...), lang: str = Form("en-IN")):
    lang_ok(lang)
    out = await run_in_threadpool(sv.dictate, await audio.read())
    spoken, detected = brain.spoken_language(out["tag"], None, lang)
    return {"text": out["text"], "lang": spoken, "detected": detected}


@app.post("/api/dub")
async def dub(video: UploadFile = File(...), source: str = Form("auto"), lang: str = Form(...),
              rights: bool = Form(False)):
    if not rights:
        raise HTTPException(400, "Confirm you have the right to dub this video.")
    data = await video.read()
    job = await run_in_threadpool(sv.dub_start, data, video.filename, video.content_type or "video/mp4",
                                  source, lang_ok(lang))
    return {"job_id": job}


@app.get("/api/dub/{job_id}")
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


# ---- Product: Voice Agents (HTTPS tool, needs TOOL_TOKEN) and Cowork (MCP connector, no sign-in) ----
def require_token(authorization: str):
    if not config.TOOL_TOKEN or not hmac.compare_digest(authorization.encode(), f"Bearer {config.TOOL_TOKEN}".encode()):
        raise HTTPException(401, "Set TOOL_TOKEN and send it as a Bearer token")


class Ask(BaseModel):
    question: str = Field(max_length=500)
    language: str = "en-IN"


@app.post("/api/tools/recipe-helpline")
def recipe_helpline(body: Ask, authorization: str = Header("")):
    require_token(authorization)
    return {"answer": brain.helpline(body.question, lang_ok(body.language))}


@app.post("/api/agent/ask")
async def ask_agent(body: Ask):
    return {"answer": await voice_agent.ask(body.question, lang_ok(body.language))}


@app.post("/mcp")
async def mcp_endpoint(request: Request):
    """Cowork connector, no sign-in: the tools only read built-in recipes and run no model (app/mcp.py)."""
    try:
        msg = await request.json()
    except ValueError:
        return JSONResponse({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}, 400)
    reply = mcp.handle(msg)
    return Response(status_code=202) if reply is None else JSONResponse(reply)


@app.get("/mcp")
def mcp_no_stream():
    return Response(status_code=405, headers={"Allow": "POST"})


app.mount("/static", StaticFiles(directory=config.ROOT / "static"), name="static")
