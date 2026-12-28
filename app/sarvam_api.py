"""Every call to Sarvam is in this file, so reviewers can see each product in one place."""
import base64, functools, io, json, re, threading, time
from contextlib import contextmanager
from contextvars import ContextVar
import httpx
from sarvamai import SarvamAI
from . import config, meter
from .meter import Busy, NoCredits, Told, paid
from .trace import traced

_client = None


class SetupError(Told):
    status_code = 503


class BadAnswer(ValueError):
    """The model wrote something that cannot be read."""


def client() -> SarvamAI:
    global _client
    if _client is None:
        if not config.HAS_KEY:
            raise SetupError("Add SARVAM_API_KEY to the .env file and restart the server.")
        # The connection is kept open between utterances, so each one does not start with a new handshake.
        _client = SarvamAI(api_subscription_key=config.API_KEY, timeout=45, httpx_client=httpx.Client(
            timeout=45, follow_redirects=True, limits=httpx.Limits(keepalive_expiry=300)))
    return _client


def parse_json(text: str) -> dict:
    """Models sometimes wrap JSON in prose or code fences."""
    text = re.sub(r"<think>.*?</think>", "", text or "", flags=re.S)
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end < start:
        raise BadAnswer("The model did not return JSON")
    try:
        return json.loads(text[start:end + 1])
    except ValueError as e:
        raise BadAnswer(f"The model returned broken JSON: {e}") from e


# ---- how long a call may take, and how many there are at once ----
_places = threading.BoundedSemaphore(config.AT_ONCE)
_others = threading.BoundedSemaphore(max(config.AT_ONCE * 3 // 4, 1))  # the rest of the places is kept for watching the pan
_hurry: ContextVar[float] = ContextVar("hurry", default=0)


@contextmanager
def hurry(seconds: float):
    """Calls in here get this long at most and are not tried again: a late answer about the pan is worth nothing."""
    token = _hurry.set(seconds)
    try:
        yield
    finally:
        _hurry.reset(token)


@contextmanager
def _place(watching: bool):
    got = []
    try:
        for places in (_places,) if watching else (_others, _places):
            if not places.acquire(timeout=2):
                raise Busy()
            got.append(places)
        yield
    finally:
        for places in got:
            places.release()


def _again(e: Exception) -> bool:
    """Whether asking once more can help. Not after a timeout: that has cost the time already, and perhaps the credit."""
    status = getattr(e, "status_code", None) or 0
    return not isinstance(e, Told) and (isinstance(e, BadAnswer) or status in (408, 409, 429) or status >= 500
                                        or isinstance(e, httpx.TransportError) and not isinstance(e, httpx.TimeoutException))


def _ask(kind: str, call, read=lambda res: res, wait: float = 15):
    """Every request to Sarvam: call(options) sends it, read(answer) takes out what is wanted and counts it. kind is the
    budget it comes out of, or "" if that was seen to before. It ends within wait seconds, a second try included."""
    quick = _hurry.get()
    wait = min(wait, quick or wait)
    ends, tries = time.monotonic() + wait, 1 if quick else 2
    while True:
        tries -= 1
        if kind:
            meter.take(kind)
        try:
            with _place(kind == "watch" or bool(quick)):
                # The SDK's own retries lose the form fields of an upload, so they are off.
                options = {"timeout_in_seconds": max(ends - time.monotonic(), 1), "max_retries": 0}
                with paid():
                    res = call(options)
            return read(res)
        except Exception as e:
            left = ends - time.monotonic()
            if not tries or not _again(e) or left < wait / 3:
                raise
            asked = (getattr(e, "headers", None) or {}).get("retry-after", "")
            pause = 0 if isinstance(e, BadAnswer) else min(float(asked) if asked.isdigit() else 1, left / 3)
        time.sleep(pause)


# Product: Saaras (speech to text)
@traced('Saaras', "saaras:v4")
def transcribe(wav: bytes) -> dict:
    """Saaras works out the language itself. "tag" is its language code, or None if it heard no language."""
    def read(res):
        meter.add("saaras:v4", seconds=meter.seconds(wav))
        return {"text": (res.transcript or "").strip(), "tag": res.language_code, "confidence": res.language_probability}

    return _ask("talk", lambda options: client().speech_to_text.transcribe(
        file=("speech.wav", wav, "audio/wav"), model="saaras:v4",
        mode="codemix", language_code="unknown", request_options=options), read, wait=12)


# Product: Sarvam 105B
@traced('Sarvam 105B', lambda: config.CHAT_MODEL + ", thinking off")
def chat_json(system: str, user: str, max_tokens: int = 700, temperature: float = 0.2, wait: float = 12, plain=None) -> dict:
    """plain(text) makes something of an answer that is not JSON, which is paid for all the same, or gives None: then it is asked once more."""
    def read(res):
        meter.add(config.CHAT_MODEL, **meter.tokens(res.usage))  # before reading the answer: a bad answer costs the same
        text = res.choices[0].message.content
        try:
            return parse_json(text)
        except BadAnswer:
            out = plain(text or "") if plain else None
            if out is None:
                raise
            return out

    return _ask("talk", lambda options: client().chat.completions(
        model=config.CHAT_MODEL, temperature=temperature, max_tokens=max_tokens, reasoning_effort=None, request_options=options,
        messages=[{"role": "system", "content": system}, {"role": "user", "content": user}]), read, wait)


# Product: Bulbul (text to speech)
@functools.lru_cache(maxsize=64)  # so a step prepared ahead, or repeated, is spoken at once
@traced('Bulbul', lambda: config.TTS_MODEL)
def speak(text: str, lang: str) -> bytes:
    """Returns one WAV clip per 500-character chunk, joined as a list by the caller."""
    res = _ask("talk", lambda options: client().text_to_speech.convert(
        text=text[:500], language_code=lang, model=config.TTS_MODEL,
        speaker=config.LANGUAGES[lang][1], output_audio_codec="wav", request_options=options))
    meter.add(config.TTS_MODEL, characters=len(text[:500]))  # not reached for a clip from the cache, which is free
    return base64.b64decode(res.audios[0])


# Product: Mayura / Sarvam Translate
@traced('Sarvam Translate', "sarvam-translate:v1")
def translate(text: str, target: str, source: str = "en-IN") -> str:
    if not text or target == source:
        return text
    res = _ask("talk", lambda options: client().text.translate(
        input=text[:2000], source_language_code=source, target_language_code=target,
        model="sarvam-translate:v1", request_options=options))
    meter.add("sarvam-translate:v1", characters=len(text[:2000]))
    return res.translated_text


# Product: Mayura, which can translate the way people talk. Sarvam Translate is formal only, so it does the page and this does what is said aloud.
@traced('Mayura', "mayura:v1, modern-colloquial")
def _talk(text: str, target: str) -> str:
    res = _ask("talk", lambda options: client().text.translate(
        input=text, source_language_code="en-IN", target_language_code=target, model="mayura:v1", mode="modern-colloquial",
        speaker_gender="Male" if target == "pa-IN" else "Female", request_options=options))
    meter.add("mayura:v1", characters=len(text))
    return res.translated_text


def translate_talk(text: str, target: str) -> str:
    """From English into everyday speech. If that model has no answer, the formal one is better than none."""
    if not text or target == "en-IN":
        return text
    if len(text) <= 1000:
        try:
            if out := _talk(text, target):
                return out
        except (Told, httpx.TimeoutException):
            raise
        except Exception as e:
            print("Mayura skipped:", type(e).__name__)
    return translate(text, target)


# Product: Token Factory (open-weight vision model on Sarvam infrastructure)
@traced('Vision', lambda: config.VISION_LOCAL_MODEL + " (own GPU)" if config.VISION_BASE_URL else config.VISION_MODEL + " on Token Factory")
def see(system: str, text: str, images: list[str], kind: str = "watch") -> dict:
    """images are data:image/jpeg;base64 URIs."""
    content = [{"type": "text", "text": text}]
    content += [{"type": "image_url", "image_url": {"url": u}} for u in images]
    messages = [{"role": "system", "content": system}, {"role": "user", "content": content}]
    if config.VISION_BASE_URL:  # self-hosted fallback (vLLM on an A100), which uses no Sarvam credit
        with _place(True):
            r = httpx.post(f"{config.VISION_BASE_URL}/chat/completions", timeout=_hurry.get() or 30, json={
                "model": config.VISION_LOCAL_MODEL, "messages": messages, "max_tokens": 300,
                "temperature": 0, "chat_template_kwargs": {"enable_thinking": False}})
        r.raise_for_status()
        return parse_json(r.json()["choices"][0]["message"]["content"])
    extra = {}
    if config.VISION_MODEL.startswith(("qwen", "deepseek")):
        extra["reasoning_effort"] = "none"

    def read(res):
        meter.add(config.VISION_MODEL, images=len(images), **meter.tokens(res.usage))
        return parse_json(res.choices[0].message.content)

    return _ask(kind, lambda options: client().chat.completions_v2(
        model=config.VISION_MODEL, messages=messages, temperature=0, max_tokens=600, request_options=options, **extra), read, wait=45)


# Product: Sarvam Prism (Decisions API)
@traced('Sarvam Prism', "sarvam-prism")
def step_done_probability(observation: str, condition: str) -> float:
    res = _ask("", lambda options: client().decisions.create(  # always after a look, which was counted
        model="sarvam-prism",
        state={"what_the_camera_shows": observation, "step_is_done_when": condition},
        questions={"done": {"type": "noul", "instructions": "Does the observation show the step is done?"}}, request_options=options))
    meter.add("sarvam-prism", tokens_in=res.usage.input_tokens)
    return float(res.answers["done"].noul)


# Product: Dictate
COOKING_WORDS = ["jeera", "hing", "haldi", "tadka", "rai", "urad dal", "curry leaves", "sambar powder",
                 "garam masala", "jaggery", "tamarind", "ghee", "paneer", "poha", "rava"]


@traced('Dictate', "dictate")
def dictate(wav: bytes) -> dict:
    """No language is sent, so Dictate detects it."""
    res = _ask("talk", lambda options: client().dictate.transcribe(
        file=("recipe.wav", wav, "audio/wav"),
        vocabulary=[{"word": w} for w in COOKING_WORDS], request_options=options), wait=45)
    meter.add("dictate", seconds=res.usage.audio_duration_s)
    return {"text": res.text, "tag": res.language_code}


# Product: Document AI
@traced('Document AI', "doc_ai.parse")
def read_document(name: str, data: bytes, mime: str) -> str:
    job = _ask("", lambda options: client().doc_ai.parse(file=[(name, data, mime)], output_format="md", request_options=options), wait=45)
    for _ in range(45):
        status = _ask("", lambda options: client().doc_ai.get_status(job.job_id, request_options=options)).status
        if status in ("completed", "partially_completed"):
            break
        if status in ("failed", "rejected"):
            raise RuntimeError(f"Document AI job {status}")
        time.sleep(2)
    else:
        meter.add("doc_ai.parse", pages=None)  # it may still finish, and be charged
        raise RuntimeError("Document AI took too long")
    out = _ask("", lambda options: client().doc_ai.get_results(job.job_id, format="json", request_options=options), wait=30)
    meter.add("doc_ai.parse", pages=out.usage.pages_succeeded)
    return "\n".join(b.text for d in out.documents for p in (d.pages or [])
                     for b in (p.blocks or []) if b.text)


# Product: Content Studio (dubbing)
@traced('Content Studio', "dubbing")
def dub_start(data: bytes, filename: str, mime: str, source: str, target: str) -> str:
    fix = lambda c: "or-IN" if c == "od-IN" else c  # dubbing spells Odia differently
    job = _ask("", lambda options: client().dubbing.create(
        source_language_code=fix(source), target_language_codes=[fix(target)], export_options=["video"], request_options=options), wait=30)
    client().dubbing.upload(job.data.upload_url, io.BytesIO(data), content_type=mime, timeout=120)
    _ask("", lambda options: client().dubbing.start(job_id=job.data.job_id, request_options=options), wait=30)
    meter.add("dubbing", seconds=None)  # the length of the video is not known here
    return job.data.job_id


def dub_status(job_id: str) -> dict:
    live = _ask("", lambda options: client().dubbing.get_live_status(job_id, request_options=options)).data
    out = {"status": str(live.status), "progress": live.progress, "url": None}
    if out["status"] in ("completed", "partial_failure"):
        exports = _ask("", lambda options: client().dubbing.get_export_status(job_id, request_options=options)).data.exports
        out["url"] = next((e.download_url for e in exports if e.download_url), None)
    return out
