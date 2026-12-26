# Culnisense: a hands-free cooking companion

**Try it now: https://culnisense.onrender.com** (on a phone or laptop, allow the camera and microphone, then say "tea"). The free server may take a minute to wake.

<img src="docs/home.png" alt="Culnisense home screen: three steps to start, and the recipe list" width="300">

**The resolution: "This year I will learn to cook."** A beginner cannot read a recipe, judge the pan and stir at the same time. A recipe says "fry for 6 minutes", but every stove is different.

Point a camera at the pan. Culnisense guides you step by step in your own Indian language, speaks up when it sees a step is done, and says so when it cannot tell. It is for anyone who wants help while cooking, including people who are blind or have low vision.

## What makes it different

- **It teaches by the eye, not the clock:** each step shows what "done" looks like. Ask "how should it look?"
- **It says when it is not sure**, instead of guessing.
- **Hands-free:** no button to hold, so it works with messy hands and with low vision.
- **You can see it work:** the "Under the hood" panel lists every model call and why the app decided what it did.

> It does not detect gas or fire, cannot judge whether food is safe to eat, and does not replace care around heat.

## Try it in one minute

1. Open the link and tap to start.
2. Say **"tea"**, then point the camera at your pan.
3. Ask **"how should it look?"**, then say **"next"**.
4. Ask something in Tamil, Kannada or Hindi. The app answers in the same language, with nothing to select. Open **Under the hood** to see the detected language and every model call.

## Set up (about 5 minutes)

Needs Python 3.10 or newer and a [Sarvam API key](https://dashboard.sarvam.ai).

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # then paste your key after SARVAM_API_KEY=
python -m scripts.check_apis       # shows PASS/FAIL for each Sarvam product
uvicorn app.main:app --reload
```

Open http://localhost:8000, tap once to allow the microphone, then say a dish name. The database and the built-in recipes are created on first start.

**On a phone** the camera and mic need HTTPS. The quickest way is a tunnel: `cloudflared tunnel --url http://localhost:8000`, then open the `https://` address it prints.

**No stove handy?** On the camera screen, choose "Use a cooking video".

## Using it by voice

"Tomato rice", "start cooking", "next", "previous", "repeat", "wait", "resume", "stop", "what is in the pan?", "read the expiry date", or any cooking question. While the app is speaking, only "stop", "wait" and questions ("it's burning!") are acted on, and words it has just said itself are ignored, so it does not answer its own voice.

## The eyes and the voice

- **Gemma is the eyes.** While you cook, the phone takes several pictures between checks and sends the sharpest, best lit one of the last two seconds. Gemma describes the food, says how sure it is, and only a sure "ready", twice in a row, moves you on.
- **Sarvam 105B is the voice.** It gets what the eyes saw, the step, the recipe file and the last few lines of talk, and speaks like a friend cooking beside you. The words for the next step are made while you are still on the current one, so there is no wait. If they are not ready, the recipe's own words are read instead.
- **Recipe files.** Put a `.txt` recipe in [`recipes/`](recipes/README.md) and it becomes a dish. Sarvam follows the file for amounts, tips and swaps, and answers from its own cooking knowledge when the file does not cover the question. The lookup is plain word matching (`app/notes.py`), with no extra model call.
- **Prompts** are plain text in `app/prompts/`: `voice.txt` and `eyes.txt` are the master prompts, and the other files add one task each. Edit them and restart. Keep the JSON keys and intent names, because the code depends on them.

## How the voice stack handles language

There is no language setting. Each thing the cook says decides the language of the answer:

1. **Saaras** gets the audio with `language_code="unknown"` and returns the words, a language tag (such as `ta-IN`) and a confidence.
2. **The language router** (`brain.spoken_language`) accepts the tag, or keeps the language of the conversation when there is no tag, confidence is below `LANG_MIN_CONFIDENCE`, or Bulbul has no voice for the language.
3. **Sarvam 105B** gets the tag with the words, and its prompt (`app/prompts/voice.txt`) tells it to reply in that language.
4. **Commands and fillers never change the language** (`brain.converse`). "Next", "yes" or "okay" in a Marathi conversation stays in Marathi, whatever the tag says, even if it is the first thing said. This goes by meaning, not by a list of words: only a dish, a question or a request to look can change the language.
5. **Bulbul** speaks the reply in the same language. The screen and recipe steps follow through Sarvam Translate.

The app opens in English, because nothing has been said yet.

Choosing the language adds no model call: the tag comes back with the transcript. The one slow moment is translating the screen and recipe the first time a language is used. To remove it, run `python -m scripts.translate_all` once with your key and commit `app/translations.json`.

## Sarvam products used

| Product | Feature | Code |
|---|---|---|
| Saaras v4 | Hears the cook, including code-mixed speech, and detects the language | `sarvam_api.transcribe` |
| Sarvam 105B | Speaks each step, understands commands, answers questions, turns text into steps | `brain.py` |
| Bulbul v4 Flash | Speaks every instruction | `sarvam_api.speak` |
| Sarvam Translate | Recipes and screens in 11 languages | `sarvam_api.translate` |
| Token Factory | Watches the pan with an open-weight vision model | `sarvam_api.see` |
| Sarvam Prism | Second opinion before announcing a step is done | `sarvam_api.step_done_probability` |
| Dictate | Speak your own recipe, with cooking vocabulary | `sarvam_api.dictate` |
| Document AI | Reads scanned PDF and photo recipes | `sarvam_api.read_document` |
| Content Studio | Dubs your own recipe video | `sarvam_api.dub_start` |
| Voice Agents | Recipe helpline tool (needs dashboard setup) | `/api/tools/recipe-helpline` |
| Cowork | Recipe search and shopping list over MCP (needs dashboard setup) | `app/mcp.py` |

Only tick a product on the submission form once you have seen it work.

### Voice Agents setup
1. Deploy the app and set `TOOL_TOKEN` to a long random string.
2. In Sarvam Voice Agents, create a cooking helpline agent and add an [HTTPS tool](https://docs.sarvam.ai/voice-agents/build/tools/https-tool.md).
3. Tool: `POST https://YOUR-APP/api/tools/recipe-helpline`, header `Authorization: Bearer YOUR_TOOL_TOKEN`, body `{"question": "...", "language": "hi-IN"}`.
4. Make a test call and keep a recording for the demo.
5. Put the agent's `AGENT_ORG_ID`, `AGENT_WORKSPACE_ID` and `AGENT_APP_ID` in `.env`, then run `python -m scripts.ask_agent "How do I make tomato rice?"`. The app can also reach the agent at `POST /api/agent/ask` with `{"question": "...", "language": "hi-IN"}` (`app/voice_agent.py`, Python 3.11+). There is no button for this on screen yet.

### Cowork setup
Add `https://YOUR-APP/mcp` as a custom MCP connector with the same Bearer token, then ask: "Find two tomato dishes and make one shopping list." Not tested: [Sarvam's connector docs](https://docs.sarvam.ai/cowork/build/connectors) describe OAuth sign-in and do not mention custom connectors with a Bearer token, so this may not be possible yet.

## Put it online (live link)

Any host that runs a Dockerfile with HTTPS works (Render, Railway, Fly.io, Cloud Run). Set `SARVAM_API_KEY` and `TOOL_TOKEN` as the host's secrets, never in the repo. The built-in rate limit protects your credits; keep an eye on usage, because a cooking session makes a vision call every few seconds. SQLite resets on most hosts at redeploy, which only loses custom recipes, cache and feedback.

## Optional: vision on your own A100

```bash
pip install vllm
vllm serve Qwen/QWEN_MODEL_ID --max-model-len 8192 --gpu-memory-utilization 0.9   # copy the exact id from Hugging Face
```
Then set `VISION_BASE_URL=http://YOUR-GPU-HOST:8000/v1` and `VISION_LOCAL_MODEL` to the same id. Keep that port private. While this is on, Token Factory is not being used.

## Optional: more recipes

`python -m scripts.import_dataset data/recipes.csv --limit 500` imports a Kaggle CSV. Check the licence first and do not commit the file. Imported recipes have no hand-checked visual cues, so demo only the built-in ones.

## Privacy

Camera frames and speech go to Sarvam (or your GPU) to be processed. The app does not save them. It saves recipes you add, and the text of a reply when you press "That sounded wrong".

## Tests

`python -m unittest` runs offline with a fake Sarvam network. It proves the app's logic, **not** that the live APIs accept the requests or that the vision answers are right. Use `check_apis` and real cooking for that.

## Known limits

- The prompts have been tested only against a fake model. How friendly, short and correct the live answers are still has to be judged by ear, in each language.
- Vision accuracy on real food is unmeasured. Test each demo dish.
- Language detection on real kitchen speech is unmeasured, and 0.5 for `LANG_MIN_CONFIDENCE` is a starting guess. Very short phrases, such as a dish name with an English name, are the hardest.
- Saaras can detect more languages than Bulbul can speak. For the others (Urdu, Assamese and so on) the app stays in the current language.
- The language follows questions and dish names, so someone using only buttons and commands stays in English.
- A dish name said in English ("tomato rice") can move the conversation to English, because it is content, not a filler.
- Malayalam and Odia use a fallback voice; set a better one in `app/config.py` after listening.
- The hands-free mic uses simple volume detection, so a loud exhaust fan can confuse it.
- Screen text beyond English, Kannada, Tamil and Hindi is machine translated. Have speakers check it.
- A YouTube link is not fetched; paste the transcript.

## Submission checklist (25 to 30 December)

- [ ] Public repo, `.env` not committed, `check_apis` passes, first commit today
- [ ] One real dish works from request to finish (core feature by 27 Dec)
- [ ] Each of 10 Indian languages tested from voice to spoken reply
- [ ] Live HTTPS link, tried on a phone
- [ ] Demo video, and this README checked on a clean machine
- [ ] A real commit each day, social posts, product feedback form
- [ ] Track chosen: Learn a New Skill

See [docs/PRD.md](docs/PRD.md) for requirements and where each one is built.
