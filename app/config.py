"""Settings, read from .env. No secrets live in the code."""
import os
from pathlib import Path
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

API_KEY = os.getenv("SARVAM_API_KEY", "").strip()
HAS_KEY = bool(API_KEY) and not API_KEY.startswith("PASTE_")
CHAT_MODEL = os.getenv("CHAT_MODEL") or "sarvam-105b"
VISION_MODEL = os.getenv("VISION_MODEL", "gemma4")
VISION_BASE_URL = os.getenv("VISION_BASE_URL", "").rstrip("/")
VISION_LOCAL_MODEL = os.getenv("VISION_LOCAL_MODEL", "")
TTS_MODEL = os.getenv("TTS_MODEL", "bulbul:v4-flash")
USE_PRISM = os.getenv("USE_PRISM", "1") == "1"
TOOL_TOKEN = os.getenv("TOOL_TOKEN", "")
if TOOL_TOKEN.startswith("change-me"):
    TOOL_TOKEN = ""
# Voice Agents: copy these three ids from the Sarvam dashboard after creating the agent
AGENT_ORG_ID = os.getenv("AGENT_ORG_ID", "").strip()
AGENT_WORKSPACE_ID = os.getenv("AGENT_WORKSPACE_ID", "").strip()
AGENT_APP_ID = os.getenv("AGENT_APP_ID", "").strip()
AGENT_BASE_URL = os.getenv("AGENT_BASE_URL") or "https://apps.sarvam.ai/api/app-runtime/"
# Credits: Sarvam has no call that returns the balance, so it is copied here from the dashboard (app/meter.py)
try:
    CREDITS_START = max(float(os.getenv("CREDITS_START", "").replace(",", "").strip(" ₹") or 0), 0)  # rupees; 0 means not set
except ValueError:
    CREDITS_START = 0.0
    print("CREDITS_START is not a number, so no balance is shown.")
CREDITS_DATE = os.getenv("CREDITS_DATE", "").strip()[:40]
SHOW_BALANCE = os.getenv("SHOW_BALANCE", "") == "1"
OWNER_CODE = os.getenv("OWNER_CODE", "").strip()
# Sign in with Google: the client ID of a web application from https://console.cloud.google.com/apis/credentials (it is not a secret)
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "").strip()
RATE_LIMIT = int(os.getenv("RATE_LIMIT_PER_MIN", "120"))
ADDRESS_LIMIT = max(int(os.getenv("ADDRESS_LIMIT_PER_MIN") or 600), RATE_LIMIT)  # everybody on one wifi together


def _budget(name: str, usual: str) -> tuple[int, int, int]:
    """For one visitor in an hour, for one visitor in a day, for the whole site in a day."""
    try:
        hour, day, site = (max(int(n), 0) for n in (os.getenv("BUDGET_" + name) or usual).split("/"))
    except ValueError:
        print(f"BUDGET_{name} is not three numbers such as {usual}, so {usual} is used.")
        hour, day, site = map(int, usual.split("/"))
    return hour, day, site


# Calls that cost credit (app/meter.py). A cook with a camera makes up to 24 looks a minute.
BUDGETS = {"watch": _budget("WATCH", "1800/7200/60000"),  # looks at the pan through the camera
           "show": _budget("SHOW", "2400/6000/30000"),    # ingredients held up to the camera: apart, so that they never use up the looks at the pan
           "talk": _budget("TALK", "900/3600/20000"),     # hearing, answering, speaking and translating
           "rupees": _budget("RUPEES", "50/200/1000"),    # what the calls with a known price cost; when it is used up, talking rests
           "scan": _budget("SCAN", "12/40/300"), "import": _budget("IMPORT", "6/20/100"),
           "dub": _budget("DUB", "2/4/10"), "agent": _budget("AGENT", "20/60/200"),
           "urgent": _budget("URGENT", "120/400/2000")}   # warnings about the pan, translated and spoken: apart from all other talk
PEOPLE = max(int(os.getenv("BUDGET_PEOPLE") or 10), 1)  # how many visitors one address counts for, such as judges on one wifi
AT_ONCE = max(int(os.getenv("SARVAM_AT_ONCE") or 20), 2)  # calls to Sarvam under way together
API_DOCS = os.getenv("API_DOCS", "") == "1"  # /docs, /redoc and /openapi.json
# Which address in X-Forwarded-For is the visitor's, counted from the end: 1 is the one the nearest proxy added.
# Raise it only if the host is known to put more proxies of its own behind the first one (see the log line in main.py).
PROXY_HOPS = max(int(os.getenv("PROXY_HOPS") or 1), 1)
RECIPE_FILES = Path(os.getenv("RECIPE_FILES") or ROOT / "recipes")
TRANSLATIONS = ROOT / "app" / "translations.json"
DB_PATH = Path(os.getenv("DB_PATH", ROOT / "data" / "culnisense.db"))

# Below this confidence a detected language is not trusted and the conversation keeps its current one
LANG_MIN_CONFIDENCE = float(os.getenv("LANG_MIN_CONFIDENCE", "0.5"))

# Languages the app can answer in, which are the ones Bulbul can speak.
# code: (name in its own script, default Bulbul v4 voice)
# Only Indian voices made for conversation. Tamil, Malayalam and Odia have none with that name: theirs are the customer care and companion ones,
# never narration or stories. https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices
LANGUAGES = {
    "kn-IN": ("ಕನ್ನಡ", "chaitra_kn_conversation"),
    "ta-IN": ("தமிழ்", "nila_ta_customer"),
    "hi-IN": ("हिन्दी", "roopa_hi_conversational"),
    "en-IN": ("English", "roopa_en_conversational"),
    "te-IN": ("తెలుగు", "pooja_te_conversation"),
    "ml-IN": ("മലയാളം", "anagha_ml_companion"),
    "mr-IN": ("मराठी", "ishita_mr_conversational"),
    "bn-IN": ("বাংলা", "roopa_bn_conversational"),
    "gu-IN": ("ગુજરાતી", "pooja_gu_conversational"),
    "pa-IN": ("ਪੰਜਾਬੀ", "anand_pa_conversation"),
    "od-IN": ("ଓଡ଼ିଆ", "rashmita_or_companion"),
}
