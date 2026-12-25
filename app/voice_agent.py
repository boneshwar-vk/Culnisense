# Product: Voice Agents
"""Ask the cooking helpline agent a question in a text chat, using Sarvam's Conversational AI SDK.

The agent is created in the Sarvam dashboard. Give it the HTTPS tool /api/tools/recipe-helpline so it
answers from Culnisense recipes. Needs Python 3.11+ (the SDK's minimum).
"""
import asyncio, uuid
from . import config, sarvam_api as sv
from .trace import traced

GREETING_QUIET, REPLY_QUIET, TIMEOUT = 1.5, 2.5, 30.0
NAMES = {"kn-IN": "Kannada", "ta-IN": "Tamil", "hi-IN": "Hindi", "en-IN": "English", "te-IN": "Telugu",
         "ml-IN": "Malayalam", "mr-IN": "Marathi", "bn-IN": "Bengali", "gu-IN": "Gujarati",
         "pa-IN": "Punjabi", "od-IN": "Odia"}


@traced("Voice Agents", "your agent")
async def ask(question: str, lang: str = "en-IN") -> str:
    if not (config.HAS_KEY and config.AGENT_ORG_ID and config.AGENT_WORKSPACE_ID and config.AGENT_APP_ID):
        raise sv.SetupError("Set SARVAM_API_KEY, AGENT_ORG_ID, AGENT_WORKSPACE_ID and AGENT_APP_ID in .env")
    try:
        from pydantic import SecretStr
        from sarvam_conv_ai_sdk import AsyncSamvaadAgent, InteractionConfig, InteractionType
        from sarvam_conv_ai_sdk.messages.types import UserIdentifierType
        from sarvam_conv_ai_sdk.tool import SarvamToolLanguageName
    except ImportError:
        raise sv.SetupError("Voice Agents needs Python 3.11+ and: pip install -r requirements.txt")

    parts: list[str] = []
    heard = asyncio.Event()

    async def on_text(msg):
        chunk = hasattr(msg, "status")  # streamed pieces join as-is, whole messages get a space
        parts.append(msg.text if chunk or not parts else " " + msg.text)
        heard.set()

    async def quiet(seconds: float):
        while True:
            heard.clear()
            try:
                await asyncio.wait_for(heard.wait(), seconds)
            except asyncio.TimeoutError:
                return

    agent = AsyncSamvaadAgent(
        api_key=SecretStr(config.API_KEY), base_url=config.AGENT_BASE_URL, text_callback=on_text,
        config=InteractionConfig(
            user_identifier_type=UserIdentifierType.CUSTOM, user_identifier=f"culnisense-{uuid.uuid4().hex[:8]}",
            org_id=config.AGENT_ORG_ID, workspace_id=config.AGENT_WORKSPACE_ID, app_id=config.AGENT_APP_ID,
            interaction_type=InteractionType.CHAT, sample_rate=16000,
            initial_language_name=SarvamToolLanguageName(NAMES[lang])))

    async def talk() -> str:
        await agent.start()
        if not await agent.wait_for_connect(10):
            raise RuntimeError("Could not connect to the voice agent")
        await quiet(GREETING_QUIET)  # let the agent's opening line finish, then drop it
        parts.clear()
        heard.clear()
        await agent.send_text(question)
        await heard.wait()
        await quiet(REPLY_QUIET)
        return "".join(parts).strip()

    try:
        return await asyncio.wait_for(talk(), TIMEOUT)
    except asyncio.TimeoutError:
        raise RuntimeError("The voice agent did not reply in time")
    finally:
        await agent.stop()
