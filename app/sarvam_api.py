"""Every call to Sarvam is in this file, so reviewers can see each product in one place."""
import base64, functools, io, json, re, time, zipfile
import httpx
from sarvamai import SarvamAI
from . import config, meter
from .meter import NoCredits, paid
from .trace import traced

_client = None


class SetupError(RuntimeError):
    pass


def client() -> SarvamAI:
    global _client
    if _client is None:
        if not config.HAS_KEY:
            raise SetupError("Add SARVAM_API_KEY to the .env file and restart the server.")
        # The connection is kept open between utterances, so each one does not start with a new handshake.
        _client = SarvamAI(api_subscription_key=config.API_KEY, timeout=90, httpx_client=httpx.Client(
            timeout=90, follow_redirects=True, limits=httpx.Limits(keepalive_expiry=300)))
    return _client


def parse_json(text: str) -> dict:
    """Models sometimes wrap JSON in prose or code fences."""
    text = re.sub(r"<think>.*?</think>", "", text or "", flags=re.S)
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end < start:
        raise ValueError("The model did not return JSON")
    return json.loads(text[start:end + 1])


# Product: Saaras (speech to text)
@traced('Saaras', "saaras:v4")
def transcribe(wav: bytes) -> dict:
    """Saaras works out the language itself. "tag" is its language code, or None if it heard no language."""
    with paid():
        res = client().speech_to_text.transcribe(
            file=("speech.wav", wav, "audio/wav"), model="saaras:v4",
            mode="codemix", language_code="unknown")
    meter.add("saaras:v4", seconds=meter.seconds(wav))
    return {"text": (res.transcript or "").strip(), "tag": res.language_code, "confidence": res.language_probability}


# Product: Sarvam 105B
@traced('Sarvam 105B', lambda: config.CHAT_MODEL + ", thinking off")
def chat_json(system: str, user: str, max_tokens: int = 700, temperature: float = 0.2) -> dict:
    with paid():
        res = client().chat.completions(
            model=config.CHAT_MODEL, temperature=temperature, max_tokens=max_tokens, reasoning_effort=None,
            messages=[{"role": "system", "content": system}, {"role": "user", "content": user}])
    meter.add(config.CHAT_MODEL, **meter.tokens(res.usage))  # before reading the answer: a bad answer costs the same
    return parse_json(res.choices[0].message.content)


# Product: Bulbul (text to speech)
@functools.lru_cache(maxsize=64)  # so a step prepared ahead, or repeated, is spoken at once
@traced('Bulbul', lambda: config.TTS_MODEL)
def speak(text: str, lang: str) -> bytes:
    """Returns one WAV clip per 500-character chunk, joined as a list by the caller."""
    with paid():
        res = client().text_to_speech.convert(
            text=text[:500], language_code=lang, model=config.TTS_MODEL,
            speaker=config.LANGUAGES[lang][1], output_audio_codec="wav")
    meter.add(config.TTS_MODEL, characters=len(text[:500]))  # not reached for a clip from the cache, which is free
    return base64.b64decode(res.audios[0])


# Product: Mayura / Sarvam Translate
@traced('Sarvam Translate', "sarvam-translate:v1")
def translate(text: str, target: str, source: str = "en-IN") -> str:
    if not text or target == source:
        return text
    for wait in (1, 3, None):
        try:
            with paid():
                res = client().text.translate(
                    input=text[:2000], source_language_code=source, target_language_code=target,
                    model="sarvam-translate:v1", request_options={"max_retries": 0})  # the loop above retries
            meter.add("sarvam-translate:v1", characters=len(text[:2000]))
            return res.translated_text
        except Exception as e:  # 429: too many requests, so wait and try again
            if wait is None or getattr(e, "status_code", None) != 429:
                raise
            time.sleep(wait)


# Product: Token Factory (open-weight vision model on Sarvam infrastructure)
@traced('Vision', lambda: config.VISION_LOCAL_MODEL + " (own GPU)" if config.VISION_BASE_URL else config.VISION_MODEL + " on Token Factory")
def see(system: str, text: str, images: list[str]) -> dict:
    """images are data:image/jpeg;base64 URIs."""
    content = [{"type": "text", "text": text}]
    content += [{"type": "image_url", "image_url": {"url": u}} for u in images]
    messages = [{"role": "system", "content": system}, {"role": "user", "content": content}]
    if config.VISION_BASE_URL:  # self-hosted fallback (vLLM on an A100), which uses no Sarvam credit
        r = httpx.post(f"{config.VISION_BASE_URL}/chat/completions", timeout=30, json={
            "model": config.VISION_LOCAL_MODEL, "messages": messages, "max_tokens": 300,
            "temperature": 0, "chat_template_kwargs": {"enable_thinking": False}})
        r.raise_for_status()
        return parse_json(r.json()["choices"][0]["message"]["content"])
    extra = {}
    if config.VISION_MODEL.startswith(("qwen", "deepseek")):
        extra["reasoning_effort"] = "none"
    with paid():
        res = client().chat.completions_v2(
            model=config.VISION_MODEL, messages=messages, temperature=0, max_tokens=600, **extra)
    meter.add(config.VISION_MODEL, images=len(images), **meter.tokens(res.usage))
    return parse_json(res.choices[0].message.content)


# Product: Sarvam Prism (Decisions API)
@traced('Sarvam Prism', "sarvam-prism")
def step_done_probability(observation: str, condition: str) -> float:
    with paid():
        res = client().decisions.create(
            model="sarvam-prism",
            state={"what_the_camera_shows": observation, "step_is_done_when": condition},
            questions={"done": {"type": "noul", "instructions": "Does the observation show the step is done?"}})
    meter.add("sarvam-prism", tokens_in=res.usage.input_tokens)
    return float(res.answers["done"].noul)


# Product: Dictate
COOKING_WORDS = ["jeera", "hing", "haldi", "tadka", "rai", "urad dal", "curry leaves", "sambar powder",
                 "garam masala", "jaggery", "tamarind", "ghee", "paneer", "poha", "rava"]


@traced('Dictate', "dictate")
def dictate(wav: bytes) -> dict:
    """No language is sent, so Dictate detects it."""
    with paid():
        res = client().dictate.transcribe(
            file=("recipe.wav", wav, "audio/wav"),
            vocabulary=[{"word": w} for w in COOKING_WORDS])
    meter.add("dictate", seconds=res.usage.audio_duration_s)
    return {"text": res.text, "tag": res.language_code}


# Product: Document AI
@traced('Document AI', "doc_ai.parse")
def read_document(name: str, data: bytes, mime: str) -> str:
    with paid():
        job = client().doc_ai.parse(file=[(name, data, mime)], output_format="md")
    for _ in range(60):
        status = client().doc_ai.get_status(job.job_id).status
        if status in ("completed", "partially_completed"):
            break
        if status in ("failed", "rejected"):
            raise RuntimeError(f"Document AI job {status}")
        time.sleep(2)
    else:
        meter.add("doc_ai.parse", pages=None)  # it may still finish, and be charged
        raise RuntimeError("Document AI took too long")
    out = client().doc_ai.get_results(job.job_id, format="json")
    meter.add("doc_ai.parse", pages=out.usage.pages_succeeded)
    return "\n".join(b.text for d in out.documents for p in (d.pages or [])
                     for b in (p.blocks or []) if b.text)


# Product: Content Studio (dubbing)
@traced('Content Studio', "dubbing")
def dub_start(data: bytes, filename: str, mime: str, source: str, target: str) -> str:
    fix = lambda c: "or-IN" if c == "od-IN" else c  # dubbing spells Odia differently
    with paid():
        job = client().dubbing.create(source_language_code=fix(source), target_language_codes=[fix(target)],
                                      export_options=["video"])
        client().dubbing.upload(job.data.upload_url, io.BytesIO(data), content_type=mime)
        client().dubbing.start(job_id=job.data.job_id)
    meter.add("dubbing", seconds=None)  # the length of the video is not known here
    return job.data.job_id


def dub_status(job_id: str) -> dict:
    live = client().dubbing.get_live_status(job_id).data
    out = {"status": str(live.status), "progress": live.progress, "url": None}
    if out["status"] in ("completed", "partial_failure"):
        exports = client().dubbing.get_export_status(job_id).data.exports
        out["url"] = next((e.download_url for e in exports if e.download_url), None)
    return out
