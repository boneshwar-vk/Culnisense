# Culnisense: a hands-free cooking companion

[![Checks](https://github.com/boneshwar-vk/Culnisense/actions/workflows/checks.yml/badge.svg)](https://github.com/boneshwar-vk/Culnisense/actions/workflows/checks.yml)

<a href="https://culnisense.onrender.com"><img src="docs/hero.webp" width="1600" alt="Culnisense. Talks you through Indian home cooking in your language, and watches the pan. On the left, Indian dishes in hammered copper pots, among them paneer butter masala, vegetable biryani, sev tameta, pav bhaji and aloo chaat. On the right, the app on a phone at step 3 of 4 of making tea. It shows the pan and says: Not yet. The liquid is light brown and still. It is not rising with froth."></a>

**Try it: https://culnisense.onrender.com** (no sign-in needed). No stove? Open the [app](https://culnisense.onrender.com/app) and tap
**No stove? Try it on a sample video of tea**. The free server can take a minute to wake.

**[Watch the demo on YouTube, 5:00](https://www.youtube.com/watch?v=YbUgWSBQidA)**, or the [short explainer, 1:07](docs/culnisense-explainer.mp4)

**Open source** under the [MIT licence](LICENSE): read it, use it, change it, run your own.

**The resolution: "This year I will learn to cook."** A beginner cannot read a recipe, judge the pan and stir at the same time.
A recipe says "fry for 6 minutes", but every stove is different.

Point a camera at the pan. Culnisense guides you step by step in your own Indian language, speaks up when it sees a step is
done, and says so when it cannot tell. It is for anyone who wants help while cooking, including people who are blind or have
low vision.

| See what goes in | See how it is cooked |
|---|---|
| <img src="docs/dish.webp" alt="The page for paneer butter masala: the finished dish in the middle, and around it each ingredient with its name and amount, such as 4 tomatoes and 200 g paneer"> | <img src="docs/step.webp" alt="The same page further down, at step 2: add ginger, garlic, tomatoes and salt, 10 minutes, with the ingredients falling into the pan"> |

<sub>The phone shows the app on its sample video. The words under the pan are what the vision model answered for that moment of the
video in our [recorded test](docs/results.md). The dish and ingredient pictures are computer made.</sub>

## Try it in one minute

1. Open https://culnisense.onrender.com and tap one of the six kitchens, such as **North**: scroll to see what goes
   into the dish and how it is cooked, then tap **Start cooking**. Or go straight to https://culnisense.onrender.com/app.
2. In the app, choose **Try without signing in**, open **New chat** and tap **No stove? Try it on a sample video of tea**, then **Start step 1**.
   The real vision model watches a rendered video of tea being made, and the app moves through all four steps by itself,
   speaking each one.
3. Ask something in your language, such as "पानी कब उबलेगा?". The answer comes back in Hindi, with nothing to select.
4. Open **Profile**, then **Under the hood**, to see every model call and why the app decided what it did.

With a real stove: say **"tea"** and point the camera at the pan.

## What it does

| | |
|---|---|
| **Watches the pan** | Says when a step is done by how it looks, not by the clock. Ask "how should it look?" at any step |
| **Says when it is not sure** | Only a sure "done", twice in a row, moves you on. Otherwise it asks you to stir or look |
| **Warns you** | Speaks up at once if it sees a boil-over, heavy smoke or flames in the pan, in your language or, if translation fails, in English |
| **Any Indian language, no setting** | Speak Tamil, and it answers in Tamil, and every dish, step and button changes with it. The words for ten languages ship with the app. "Next" or "okay" never switch the language |
| **Hands-free** | No button to hold, so it works with messy hands and with low vision. Interrupt it with "stop" or "wait". "Open the inventory", "South Indian food" or "go back" turns the pages too. The app starts by touch, and speaks as your chef; the **Voice control** switch at the top of every page, or a tap on the signal, turns the microphone on for the whole app |
| **Your own recipes** | Type, paste, speak, or upload a PDF or photo. It becomes a dish with steps |
| **Knows your kitchen** | **Inventory** is a kitchen cupboard with nine shelves: masalas, dals, milk products, vegetables and more. Open one and its doors swing shut and open again with what is on that shelf, how much is left and until when. A red sign means expired, a yellow one means use it soon. Photograph a pack, front, back and nutrition table, check what was read, and it keeps the amount, the made date, the expiry and the table. Every dish you finish is taken off, and it says about how long the rest will last. It opens with an example kitchen; what you add stays in your browser |
| **Remembers** | Every dish keeps its entire conversation, and an unfinished one can be continued. Kept in your browser only |
| **Never stuck** | If something takes longer than five seconds, or the app breaks, a small **Load again** button appears. It waits for the server to answer, then brings you back to the dish and step you were at |
| **Search in pictures** | Photos and short reels by what is trending, high in protein, quick or right for the day. It forgives spelling ("panner", "biriyani") and keeps your last searches |
| **A recipe site around it** | Browse 49 dishes by kitchen (South, North, East, West, Jain, vrat, street food, sweets), by meal and by time, or follow a week plan with its shopping list. Cooks can rate a dish and leave a tip |
| **Shows its work** | The **Under the hood** panel lists every model call, with what was sent, what came back and how long it took |

> Its warnings are a help, not a safety device. It cannot detect a gas leak, cannot judge whether food is safe to eat, and does not replace care around heat.

## How it works

```mermaid
flowchart LR
  C[Camera on the pan] --> P[Phone keeps the sharpest frame<br/>of the last 2 seconds]
  P --> E[Token Factory: open vision model<br/>what is in the pan? done yet?]
  E --> R{{Rules in brain.py<br/>sure and done twice in a row?}}
  R -->|done| PR[Sarvam Prism<br/>second opinion] --> R
  R -->|danger| W[Warning, spoken at once]
  M[Your voice, any language] --> S[Saaras v4<br/>words and language]
  S --> V[Sarvam 105B<br/>understands and answers]
  E -. what the eyes saw .-> V
  R -->|next step| V
  V --> B[Bulbul v4<br/>speaks in your language]
  W --> B
  F[Your recipe: text, PDF,<br/>photo or speech] --> D[Document AI or Dictate] --> V
  T[Screens and recipes] --> TR[Sarvam Translate]
```

**The eyes never talk, and the voice never judges the pan.** The vision model only reports what it sees and how sure it is.
Plain rules in [`app/brain.py`](app/brain.py) decide whether to move on, and Prism can veto a "done". Sarvam 105B is told what
the eyes saw and speaks like a friend cooking beside you. The recipe has the last word on amounts: an answer that names another amount is
not read out, the line of the recipe is ([`app/amounts.py`](app/amounts.py)). The words for the next step are made while you are still on the
current one, so there is no wait.

## Sarvam products used

Confirmed working against the live API with `python -m scripts.check_apis`:

| Product | Used for | Code |
|---|---|---|
| Saaras v4 | Hears the cook, including code-mixed speech, and detects the language | [`sarvam_api.transcribe`](app/sarvam_api.py) |
| Sarvam 105B | Speaks each step, understands commands, answers questions, turns recipe text into steps | [`brain.py`](app/brain.py), [`prompts/`](app/prompts) |
| Bulbul v4 Flash | Speaks every instruction and warning | [`sarvam_api.speak`](app/sarvam_api.py) |
| Token Factory | Watches the pan with an open-weight vision model | [`sarvam_api.see`](app/sarvam_api.py), [`prompts/eyes_watch.txt`](app/prompts/eyes_watch.txt) |
| Sarvam Prism | Second opinion before announcing that a step is done | [`brain.judge`](app/brain.py) |
| Sarvam Translate | Screens and recipes in 11 languages, many lines in one call | [`sarvam_api.translate`](app/sarvam_api.py) |
| Mayura | What is said aloud, in its colloquial mode. The last step before the voice turns written lines into the way people talk at home | [`sarvam_api.translate_talk`](app/sarvam_api.py), [`colloquial.py`](app/colloquial.py) |
| Dictate | Speak your own recipe, with cooking words | [`sarvam_api.dictate`](app/sarvam_api.py) |
| Document AI | Reads scanned PDF and photo recipes | [`sarvam_api.read_document`](app/sarvam_api.py) |

Also in the code, not yet tried against the live service:

| Product | Used for | Code |
|---|---|---|
| Content Studio | Dubs your own recipe video into another language | [`sarvam_api.dub_start`](app/sarvam_api.py) |
| Cowork | A connector with three recipe tools, no sign-in and no model calls | [`app/mcp.py`](app/mcp.py), [setup](cowork/README.md) |
| Voice Agents | A recipe helpline tool for a phone agent | [`/api/tools/recipe-helpline`](app/main.py), [`voice_agent.py`](app/voice_agent.py), [setup](#voice-agents-setup) |

## Results

Measured numbers, how to repeat them, and what is not measured yet: [docs/results.md](docs/results.md).
Every push to `main` and every pull request runs the offline tests in GitHub Actions; `python -m scripts.eval_live` measures the deployed app with the real models.

## Run it yourself (about 5 minutes)

Needs Python 3.10 or newer and a [Sarvam API key](https://dashboard.sarvam.ai).

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # then paste your key after SARVAM_API_KEY=
python -m scripts.check_apis       # PASS or FAIL for each Sarvam product
uvicorn app.main:app --reload
```

**Sign in with Google** (optional): in the [Google Cloud console](https://console.cloud.google.com/apis/credentials) create an OAuth client ID of the type
"Web application", add your address (such as `https://culnisense.onrender.com` and `http://localhost:8000`) under "Authorised JavaScript origins", and
put the client ID in `GOOGLE_CLIENT_ID`. Google's signed token is checked in [`app/accounts.py`](app/accounts.py). Without it, visitors give a name and an email that stay in their browser, or just try the app.

Open http://localhost:8000/app and tap once (http://localhost:8000 is the home page). **On a phone** the camera and mic need HTTPS: run
`cloudflared tunnel --url http://localhost:8000` and open the `https://` address it prints.

| Command | What it does |
|---|---|
| `python -m unittest` | Offline tests with a fake Sarvam network. No key needed |
| `python -m scripts.check_apis` | One live call to each Sarvam product |
| `python -m scripts.eval_live` | Measures the deployed app: the camera on the sample video, 10 languages, speed |
| `bash scripts/mac_benchmark.sh` | Compares four open vision models with today's, on a Mac ([details](benchmark_vision.md)) |
| `python -m scripts.small_pictures` | Makes the small copies of the dish pictures for the tiles, after a picture has changed |
| `python scripts/landing_film.py <folder>` | Joins new voices for the film on the home page, one WAV for each line. Needs ffmpeg and numpy |
| `python -m scripts.translate_all` | Translates what is new or changed in the screens and recipes into `app/translations.json` |

## Using it by voice

"Tomato rice", "start cooking", "next", "previous", "repeat", "wait", "resume", "stop", "what is in the pan?", "read the expiry
date", or any cooking question. While the app is speaking, only "stop", "wait" and questions ("it's burning!") are acted on, and
it ignores its own voice.

**Pages, too.** While nothing is on the stove: "open the inventory", "open the milk products", "what is expired", "show me South
Indian food", "open saved", "scroll down", "go back". Plain orders like these are recognised on the server without a model call
([`app/places.py`](app/places.py)), also by the names on the labels in the cook's language; anything put differently goes to the
voice model. The app starts by touch: the microphone
is asked for only when the cook turns on **Voice control** at the top of any page or taps the signal at the foot of it. It stays on for that visit.
The home page listens too: it scrolls to its parts and answers questions there, and a dish or the inventory opens the app, which goes on
with what was said ([`listen.js`](static/landing/listen.js)).

Short forms are written on the screen and said in full: "2 tbsp" is heard as "2 tablespoons" ([`app/spoken.py`](app/spoken.py)).

## How the language is chosen

There is no language setting. Every visit begins in English, and from then on each thing the cook says decides the language of the answer:

1. **Saaras** gets the audio with `language_code="unknown"` and returns the words, a language tag such as `ta-IN`, and a confidence.
2. **The router** (`brain.spoken_language`) accepts the tag, or keeps the conversation's language when there is no tag, the
   confidence is low, or Bulbul has no voice for it.
3. **Commands and fillers never change the language.** "Next" in a Marathi conversation stays Marathi. This goes by meaning, not a word list.
   While cooking, one question in another language is answered in that language and the steps keep theirs; three such sentences in a row change the steps too, and so
   does the first one of somebody who has not spoken the language of the page yet.
4. **Sarvam 105B** answers in that language, and **Bulbul** speaks it. Screens and steps follow through Sarvam Translate.

Choosing the language adds no model call: the tag comes back with the transcript. The texts of the app and the 49 recipes are in
[`app/translations.json`](app/translations.json) already, so a new language is there at once; only what is new, such as your own recipe, is
translated while you wait. Speakers are welcome to correct a line there.

## The screen

| Place | What is there |
|---|---|
| Left | New chat, Inventory, Search, Profile, Saved, BYOM (your recipes), your dishes with their conversations, Sarvam credits |
| Middle | The dish or the pan, the step and what to look for, the voice signal with Stop, Repeat and Next, the last two things said |
| Right | Share, then Recipe (ingredients, steps), Images and Videos of the dish |

Plain HTML, CSS and JavaScript, no build step. `static/app.js` holds cooking and voice; `home.js`,
`new.js`, `left.js`, `side.js`, `explore.js` (search), `pantry.js`, `reviews.js` and `credits.js` hold the pages and panels around it; `steer.js` opens them by voice; `records.js`
keeps the history and `stock.js` the kitchen inventory in the browser. The home page and the seven dish pages are in
`static/landing/`; their words are in `dishes.json`. The 30-second film under "How it works" cooks paneer butter masala in English, Kannada,
Tamil, Telugu, Hindi and Bengali. The page draws it live in time with the voices, which are Bulbul v4 Flash.

**Pictures and videos** are listed in `static/media.json`, by dish id: `image`; `focus` (the point that must stay in the frame); `cutout` (a see-through picture); `round` (cut to
a circle); `credit`; `videos`, each `{id, title}` for YouTube or `{src, label}` for a file in `static/`.

**Sarvam credits.** Sarvam has no documented call that returns the balance. Copy "Credits Left" from the dashboard into
`CREDITS_START` with its date in `CREDITS_DATE`; the app takes off what it uses, at the prices in `app/prices.json`, and says "at
most". Calls without a known price are counted and shown as such. `OWNER_CODE` lets you see the balance; `SHOW_BALANCE=1` shows it to everyone.

## Dish showcase

[`/demo`](static/showcase/index.html) opens with an endless circle of 11 dishes. Every dish and every ingredient on these
pages was modelled and rendered in Blender, nothing was generated or photographed.

- **Pick a dish.** Scroll, drag, swipe, use the arrows or the keyboard, or tap a small picture. The dish in front sets the
  colours of the page and its ingredients circle it. Choosing a dish lets its ingredients fall into it and opens the next page.
- **Step preview** for paneer butter masala (`/demo/paneer-butter-masala`) and tea (`/demo/tea`): the dish's real
  recipe steps, drawn from Blender frames as you scroll (121 and 97 frames). Scrolling up takes the steps apart again. Paneer
  also has a spoon lifting out a cube and a make-your-own-bowl toy.
- **Cooking.** "Start cooking" opens the app on that dish. Dishes without a preview go there straight away.

Plain HTML, CSS and JavaScript, with GSAP and Lenis from a CDN; without them the pages still work. Reduced motion turns off the
loader, the drifting, the circling and the smooth scroll. The Blender file and scripts are in [`blender/`](blender/README.md).

### Showing ingredients on the phone

While tea or paneer butter masala is cooked in the app, the things the step needs stand in a row under it. Hold each one up as you put it
in: it is recognised and ticked off, an unclear one is guessed from its looks among what the step still needs, and "no, this is butter"
puts a wrong name right, as in AR. A tap does it too. Nothing waits for it: only the pan decides when a step is done. Code:
[`static/added.js`](static/added.js).

### AR

Two dishes can be cooked in AR: paneer butter masala ([`/ar/paneer-butter-masala`](static/xr/index.html)) and tea (`/ar/tea`). Every dish
has the same address in each place: `/dishes/<dish>`, `/app/<dish>`, `/ar/<dish>`. From the home page you
open the dish, then choose: "Start cooking" is the app as always, "Cook in AR" is this. It is one page for every device (WebXR and three.js, nothing to install):

- **On any screen** you see what a headset shows: a kitchen rendered in Blender, a live 3D pan on the stove, the ingredients, the
  card and a hand that cooks by itself until you press "Let me try". Drag to look round.
- **"Switch to AR"** on a Meta Quest 3 shows your own room instead. On a device without AR it offers to send the page to a Quest.
  - *With my real pan:* look at your pan and move your head a little. The vision model points at the rim in a few pictures
    (`/api/pan`), geometry turns that into a ring in your room, and you are asked if it is right. If you say no, or no pan is seen, you
    get a circle: pinch the middle to move it, the edge or both hands to resize it. The ring follows if the pan is moved.
    Only what the step needs floats over the pan; the rest waits at the right. **Show each thing as you put it in**, in any order: it is
    recognised (`/api/added`), and what floated moves aside to "In the pan". If the model is not certain, it goes by colour, texture and
    form and guesses among the few things this step still needs; "no, this is butter" corrects a wrong name, also just after it went in. Only if nothing fits does it ask for the name
    (`/api/name`). A pinch or "next" works too. "How should it look?" brings a drawn pan beside yours, never over it, and hides it again.
    The headset's cameras send the same checks as the app (`/api/watch`), only while you look at the pan; two "ready"
    answers in a row move on, and a warning clears the view and is spoken. The card always says when nobody is watching.
  - *No pan here:* a copper kadhai stands on your table. Pinch the ingredient that is due and it drops in. A light leads the
    stirring, and if you stop too long the rim turns red and you are told to stir.
- **Tea** has its own tea pan: the finder takes openings from 10 to 26 cm wide and leaves the long handle out. Its warning is the milk that rises: lower the flame before it reaches the rim.
- **Under the hood** is a panel beside the card, open from the start with a real pan: the picture the vision model was sent, how sure
  the pan finder is, what each model answered and how long it took.
- **Finding the pan** ([`panfind.js`](static/xr/panfind.js)): a rim is a level circle in the room, so each box from the model says where that
  circle must be; looks from several places give the height and correct the camera's angle, which the browser does not tell. On nine
  rendered pans (copper, steel, black, some behind an arm), with boxes made 1% wrong on purpose, all nine were within 2 cm sideways and 3 cm
  in height. Without the model it looks for the edges of a rim by itself, which is much less sure in a real kitchen.
- **Voice** works in both: next, back, repeat, stop, "what does it look like", or a question, in the languages of the app.

Tested in an emulated Quest 3, and used on a real one to make tea, as the [demo](https://www.youtube.com/watch?v=YbUgWSBQidA) shows. A headset shows the room late and misjudges distance, and Meta advises against using one near a
stove, so take it off to lift, blend or carry anything hot, and never rely on the cameras alone. The hand model is the generic hand
of the WebXR input profiles ([licence](static/xr/hand-LICENSE.txt)).

## Recipes and prompts

- **Recipe files.** Put a `.txt` recipe in [`recipes/`](recipes/README.md) and it becomes a dish when you say its name. Sarvam follows the file for
  amounts, tips and swaps, and answers from its own knowledge when the file does not cover a question.
- **Prompts** are plain text in [`app/prompts/`](app/prompts): `voice.txt` and `eyes.txt` are the master prompts, and each other
  file adds one task. Keep the JSON keys and intent names, because the code depends on them.
- **The sample video** is [`static/demo/tea.mp4`](static/demo), rendered in Blender, with one part per step listed in
  `tea.json`. To use your own footage, replace both files: each part should show "not yet" first and "done" at the end.

## Put it online

Any host that runs a Dockerfile with HTTPS works (Render, Railway, Fly.io, Cloud Run). Set `SARVAM_API_KEY` as a secret, and
`TOOL_TOKEN` if you use the Voice Agents tool.

**What is forgotten.** On a free plan the disk is emptied whenever the server restarts: at every redeploy, and also each time it goes
to sleep, which on Render is after 15 minutes without a visitor. The cooks' reviews, the accounts, feedback, the cache and the credits
count are then gone. To keep them, give the host a disk and point `DB_PATH` at it. Each visitor's browser puts their own recipes back.

**Keep a free server awake.** Point a free uptime monitor (such as UptimeRobot or cron-job.org) at `https://YOUR-APP/healthz`, every 10 minutes.
It answers GET and HEAD with `ok`, does no work and is not counted.

**Your credits are protected** by a budget, so nobody can spend them by calling the server again and again. When it is used up, the server
answers 429 and says so; the pages, the recipes and cooking by touch go on, and watching the pan does not depend on how much was
said. The counts are kept in memory, so they start again when the server restarts.

| Setting | Usual value: a visitor in an hour / a visitor in a day / the whole site in a day | What it counts |
|---|---|---|
| `BUDGET_WATCH` | `1800/7200/60000` | Looks through the camera. A cook makes up to 24 a minute |
| `BUDGET_SHOW` | `2400/6000/30000` | Looks at an ingredient held up to the camera. They never use up the looks at the pan |
| `BUDGET_TALK` | `900/3600/20000` | Calls to hear, answer, speak and translate |
| `BUDGET_RUPEES` | `50/200/1000` | Rupees for the calls with a known price in `app/prices.json` |
| `BUDGET_URGENT` | `120/400/2000` | Warnings about the pan, which are spoken even when talking has used up its budget |
| `BUDGET_SCAN`, `BUDGET_IMPORT`, `BUDGET_DUB`, `BUDGET_AGENT` | `12/40/300`, `6/20/100`, `2/4/10`, `20/60/200` | Packs read, recipes added, videos dubbed, questions to the voice agent |
| `BUDGET_PEOPLE` | `10` | How many visitors one internet address may count for, such as people on one wifi, but never more than half of the site's day |
| `RATE_LIMIT_PER_MIN`, `ADDRESS_LIMIT_PER_MIN` | `120`, `600` | Requests in a minute from one open page, and from one address |
| `SARVAM_AT_ONCE` | `20` | Calls to Sarvam under way at the same time. Beyond that the answer is "busy", and pages still open |

`API_DOCS=1` switches on `/docs`, the list of all addresses of the server, which is off otherwise.

### Voice Agents setup

1. Set `TOOL_TOKEN` on the host to a long random string.
2. In Sarvam Voice Agents, create a cooking helpline agent and add an [HTTPS tool](https://docs.sarvam.ai/voice-agents/build/tools/https-tool.md):
   `POST https://YOUR-APP/api/tools/recipe-helpline`, header `Authorization: Bearer YOUR_TOOL_TOKEN`, body `{"question": "...", "language": "hi-IN"}`.
3. Put `AGENT_ORG_ID`, `AGENT_WORKSPACE_ID` and `AGENT_APP_ID` in `.env`, then try `python -m scripts.ask_agent "How do I make tomato rice?"`.

### Vision on your own GPU

Run any OpenAI-compatible vision server (such as `vllm serve`), then set `VISION_BASE_URL` and `VISION_LOCAL_MODEL`. Keep that
port private. While this is on, Token Factory is not used.

## Privacy and safety

- Camera frames, photos of packs and speech go to Sarvam (camera pictures to your own GPU, if you set one) to be processed. The app does not save them.
- Signing in is optional: you can go on without it, and nothing is held back. With Google, your name, email and Google's number for the account are kept in the server's database, nothing else; the app never sees a password. Without Google, the name and email stay in your browser.
- Your history, saved dishes, videos and kitchen inventory stay in your browser. When you talk to the app, the list of what is in the inventory is sent with your words, so that it can answer from it. It is not stored.
- The inventory starts with invented sample products, so that there is something to ask about. **Start my own** empties it.
- Your browser also asks other companies for parts of the page, and they see your internet address: Google Fonts for the letters on every page,
  cdn.jsdelivr.net (the AR page and the step previews) and cdnjs.cloudflare.com (the step previews) for code, Google if you sign in with it, and YouTube when you play one of its videos.
- It saves recipes you add, private to their link, the text of a reply when you press "That sounded wrong", and translations, so that no line is translated twice.
- A review (stars, words, and a name if you give one) is public. It is kept on the server with a hash of a random key that only your
  browser has, so you can change or remove it from the same browser. Links and phone numbers are refused, and the owner can delete any
  review with the owner code.
- The API key stays on the server.
- Every voice you hear is generated by Bulbul.
- The Cowork connector reads built-in recipes only, runs no model and stores nothing.
- Requests are limited for each visitor and each address, calls to Sarvam have a [budget](#put-it-online), and uploads are stopped at their
  size limit (10 MB, 60 MB for a video to dub). To count, the server keeps internet addresses in memory only. Behind a proxy the visitor is read from the end of
  `X-Forwarded-For`; set `PROXY_HOPS` if the host adds more than one entry (the server log says how many it sees).

## Limits

- Vision has not been measured in real kitchens yet: steam, poor light and odd angles may confuse it.
- Language detection has not been measured with real speakers. Very short phrases are the hardest.
- Saaras can detect more languages than Bulbul can speak; for those the app stays in the current language.
- The hands-free mic uses volume detection, so a loud exhaust fan can confuse it.
- A YouTube link is not fetched; paste the transcript.

More in [docs/results.md](docs/results.md#not-measured-yet). Requirements and where each is built: [docs/PRD.md](docs/PRD.md).

## License

[MIT](LICENSE)
