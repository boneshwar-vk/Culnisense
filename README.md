# Culnisense: a hands-free cooking companion

**Try it now: https://culnisense.onrender.com** (on a phone or laptop, allow the camera and microphone, then say "tea"). The free server may take a minute to wake.

<img src="docs/home.png" alt="Culnisense home screen: language buttons, three steps to start, and the recipe list" width="300">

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
4. Switch to Tamil or Kannada, and open **Under the hood** to see every model call.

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

"Tomato rice", "start cooking", "next", "previous", "repeat", "wait", "resume", "stop", "what is in the pan?", "read the expiry date", or any cooking question. While the app is speaking, only "stop" and "wait" are acted on, so it does not obey its own voice.

## Sarvam products used

| Product | Feature | Code |
|---|---|---|
| Saaras v4 | Hears the cook, including code-mixed speech | `sarvam_api.transcribe` |
| Sarvam 105B | Turns text into steps, understands commands, answers questions | `brain.py` |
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

`python -m scripts.import_dataset data/recipes.csv --limit 500` imports a Kaggle CSV. Check the licence first and do not commit the file. Imported recipes have no hand-checked visual cues, so demo only the built-in 15.

## Privacy

Camera frames and speech go to Sarvam (or your GPU) to be processed. The app does not save them. It saves recipes you add, and the text of a reply when you press "That sounded wrong".

## Tests

`python -m unittest` runs offline with a fake Sarvam network. It proves the app's logic, **not** that the live APIs accept the requests or that the vision answers are right. Use `check_apis` and real cooking for that.

## Known limits

- Vision accuracy on real food is unmeasured. Test each demo dish.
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
