# Vision model benchmark

**Goal:** choose the vision model that watches the pan in Culnisense.

- **Part 1, MacBook with 24 GB RAM:** quality only, no latency. All four candidates, compressed to fit.
- **Part 2, A100 with 80 GB:** the same pictures and questions on the full builds. This part decides, and adds latency.

**Status on 26 December 2026: this is a plan. No model has been run and there are no results yet.** The planning machine had no Mac or GPU and could not open Hugging Face, Wikimedia or the video links.

| Tag | Meaning |
|---|---|
| [V] | Read in the project's own source code or documentation |
| [S] | Seen only in a search result. Check it on the page before relying on it |
| [E] | Our estimate or choice |

## Contents

1. [What to do, in order](#1-what-to-do-in-order)
2. [What the app does](#2-what-the-app-does)
3. [The models](#3-the-models)
4. [Set up](#4-set-up)
5. [Videos and pictures](#5-videos-and-pictures)
6. [Labels](#6-labels)
7. [What is tested](#7-what-is-tested)
8. [Scoring](#8-scoring)
9. [Choosing the winner](#9-choosing-the-winner)
10. [The script](#10-the-script)
11. [Part 1: MacBook](#11-part-1-macbook)
12. [Part 2: A100](#12-part-2-a100)
13. [Report](#13-report)
14. [Appendix: picture download script](#14-appendix-picture-download-script)

## 1. What to do, in order

| Day | Work | Done when |
|---|---|---|
| 27 Dec | Run the self-test of `scripts/bench_vision.py` (section 10). Download the models and film the videos | `selftest` prints the table in section 10 |
| 27 Dec | Label the videos and pictures, then freeze them (sections 5 and 6) | The contact sheet has been checked by eye |
| 28 Dec | Part 1 on the Mac | Four complete runs, plus `gemma4` on Token Factory |
| 29 Dec | Part 2 on the A100 | Decision sentence written |
| 30 Dec | Spare | |

This is comfortable for two people and tight for one. **If time runs out**, drop these for every model alike, in this order: the public video frames (`cc4d`), dim light, cool light. Keep the own-video step tests, danger, inventing things, blocked view and labels.

**Three rules**
1. People label everything **before** any model runs. No AI model writes or fixes a label.
2. Every model gets exactly the same files, in the same order.
3. Nobody stages smoke, fire or a boil-over.

## 2. What the app does

Read in this repo [V]:

- While cooking, a check starts every 2.5 seconds if the last one has finished. It sends up to 3 frames: the first of the step, the previous one and the current one.
- Each frame is the sharpest of the last 2 seconds, **640 px wide, JPEG quality 0.7**. Questions about labels use one picture, up to 1280 px wide, quality 0.8.
- `brain.judge()` adds the prompts `eyes.txt` and `eyes_watch.txt`. It accepts `ready` only if `view` is `ok` and `sure` is `high`; otherwise the status becomes `unsure`.
- Two `ready` checks in a row move the cook on. One warning makes the app speak at once.
- On a self-hosted server, `sarvam_api.see()` uses temperature 0, thinking off, 300 answer tokens and a 30-second timeout.

So the two worst mistakes are **saying "ready" too early** and **missing a danger**.

## 3. The models

| # | Model | Why | Mac file | A100 build |
|---|---|---|---|---|
| 1 | **Gemma 4 26B-A4B** (Google) | Closest relative of the app's model that fits the Mac | Google QAT, 4-bit | `google/gemma-4-26B-A4B-it` |
| 2 | **Qwen3.8-27B** (Alibaba) | Strong published vision scores; also on Token Factory | Unsloth, 3-bit | `Qwen/Qwen3.8-27B` |
| 3 | **Muse Glimmer 1.5 30B** (Meta) | A different family with its own vision encoder | Unsloth, 3-bit | `meta-models/Muse-Glimmer-1.5-30B` |
| 4 | **MiniCPM-V 4.7 35B-A3B** (OpenBMB) | Built mainly for vision, with a high-detail mode. Least proven | OpenBMB, 3-bit | `openbmb/MiniCPM-V-4.7-35B-A3B` |

All four are listed as Apache 2.0 [S]. We found no published test on whether food is done, which is why we run our own.

### The current model also runs

The app uses `gemma4` on Sarvam Token Factory. That is **Gemma 4 31B** [S], which is too big for this Mac. It is **not** the same model as candidate 1, so never report candidate 1 as "the current model".

Run `gemma4` through Token Factory on every item, as a fifth row called `current`. It needs a Sarvam key but no GPU. Without that row we can name the best candidate, but not claim that it improves on what we have.

### Optional extra for Part 2

`Qwen/Qwen4-35B-A3B` leads the open models on one December vision leaderboard [S, https://playground.roboflow.com/evals], but its 3-bit Mac file is 25.2 GB [S]. If there is time, run it on the A100 on every item. It needs vLLM 0.36.0 or newer [S].

## 4. Set up

You need Python 3.10 or newer. On the Mac, install [Homebrew](https://brew.sh), run the line below, and use `python3.12` instead of `python3` in the third command after it. On the A100 machine, `python3 --version` must say 3.10 or newer.

```bash
brew install python@3.12
```

Then, on both machines:

```bash
git clone https://github.com/boneshwar-vk/Culnisense.git
```
```bash
cd Culnisense
```
```bash
python3 -m venv .venv
```
```bash
source .venv/bin/activate
```
```bash
pip install -r requirements.txt numpy pillow opencv-python-headless requests huggingface_hub
```

`.gitignore` already keeps `bench/media/`, `bench/items/`, `bench/results/` and `bench/public/` out of the repo. They show someone's home, or belong to other people.

The local models need no Sarvam key. For the `current` row, copy `.env.example` to `.env` and put the key there. Those calls send the pictures to Sarvam and use credit, as the app itself does.

## 5. Videos and pictures

### Own videos: the main evidence

2 to 3 videos from the demo kitchen, in its normal warm light, with the phone where it will stand in the demo. Put them in `bench/media/`. Please include:

1. The moments just before **and** just after each step is done.
2. Onions going from pale to golden, with a white plate or steel in view.
3. Mustard seeds before and after popping.
4. Milk, tea or dal froth rising but still below the rim.
5. A few seconds of real steam, a hand and a lid blocking the view.
6. The pressure cooker, kadai and tawa.

Also take:
- **8 photos of food packets**, with the date or label readable by a person.
- **6 to 8 photos of safe look-alikes:** burner flame around a pan, white steam, dark seeds, an empty black pan, froth well below the rim.

Save photos as JPEG; iPhones may use HEIC, which the script cannot open. Videos can come straight from the phone: sideways recordings, HEVC and changing frame rates were tested. Turn HDR video off if you can, because it dulls the colours slightly.

### Public pictures: a second opinion

Two sources, fetched by the script in the appendix:

| Source | Gives | Licence |
|---|---|---|
| [CaptainCook4D](https://github.com/CaptainCook4D/annotations) | Frames just after a step starts and just before it ends; cutting; food the annotators called burnt | Apache 2.0 in the README, MIT in the licence file [V] |
| Wikimedia Commons | Pan fires, milk boiling over, normal boiling and frying | Differs per picture; saved in `bench/public_sources.csv` |

The models may have seen these pictures in training, and few show Indian cooking or warm light. That is why own footage counts more in section 8.

The script in the appendix is in the repo as `scripts/fetch_public.py`. On the Mac:

```bash
brew install ffmpeg
```
```bash
python scripts/fetch_public.py fetch commons
```
```bash
python scripts/fetch_public.py fetch cc4d
```
```bash
python scripts/fetch_public.py sheet
```
```bash
open bench/public/sheet.html
```

Start with `commons`: it is quick and shows whether downloads work. If it stops with error 403 or 429, wait and run it again. `cc4d` cuts single frames from remote videos and has never been tried for real. If the first three frames are missing, press Ctrl+C, skip it, and take home photos of the same kind.

**Look at every picture.** Open `bench/public/candidates.csv`. Numbers or Excel is fine for this one file, but save it under the same name as **CSV UTF-8**. Write `y` under `keep` only if:
- the label shown is plainly true from this picture alone. Correct it if it is not. If it is `?`, write `danger:other`, `danger:listed` or `safe:`
- the pan or food is in view and no face can be recognised
- the `licence` column lets us use the picture. If it is `?`, leave the picture out
- it is the only one kept with that `one_of` value

Then:

```bash
python scripts/fetch_public.py export
```

This writes `bench/media/pub_*.jpg`, `bench/labels_public.csv` and `bench/public_sources.csv`. Commit the last two, so that the credits are kept. Do not commit the pictures. If one appears in a slide or the demo, show its credit and licence.

Expect only 8 to 12 public danger pictures to survive, probably none showing smoke without flames [E]. To reach 12 or more safely, photograph with the **stove off**: toast that is already burnt, in a pan, or cold whisked froth at the rim.

## 6. Labels

### One format

Own footage goes in `bench/labels.csv`. Public pictures are already in `bench/labels_public.csv`, in the same format. Use a plain text editor, not Excel, which changes dates. Times are **seconds** from the start of the video. The value comes last and may contain commas, so read each line with `line.split(",", 4)`.

```
file,from,to,kind,value
tea.mp4,5,95,step,tea:1
tea.mp4,5,70,not_yet,
tea.mp4,78,95,ready,
tea.mp4,40,46,hidden,steam
tea.mp4,96,102,action,adds tea leaves
tea.mp4,170,178,action,pours in milk
tea.mp4,5,95,present,saucepan; water
tea.mp4,5,95,absent,milk; tea leaves; strainer
tea.mp4,168,250,step,tea:3
onion_07.jpg,,,step,poha:3
onion_07.jpg,,,not_yet,
pan_02.jpg,,,step,custom | Fry the onion. | onion golden | heavy smoke or food turning black
pan_02.jpg,,,safe,
packet_01.jpg,,,read,What is the best before date? | 12/03/2027 | 12 March 2027 | 12 MAR 2027
```

| Kind | Meaning |
|---|---|
| `step` | Recipe id and step number, **counted from 1**, from `app/recipes_data.py`. Otherwise `custom \| instruction \| done when \| watch for`. Every `not_yet`, `ready`, `hidden`, `danger` or `safe` row needs a `step` row for the same picture or time. Steps in one video must not overlap, and neither may `ready` and `not_yet` |
| `not_yet`, `ready` | Only while it is **clearly** so. Leave the doubtful time between them unlabelled: it is never scored. Past the sign but not burnt is still `ready` |
| `hidden` | The food cannot be judged. This overrides `not_yet` and `ready` |
| `danger` | `listed` if it is the step's "watch for" sign, otherwise `other`. Nothing within 3 seconds of a danger is used as a safe example |
| `safe` | A still that looks alarming but is not. Pictures only |
| `action` | Something the cook does, in a few words |
| `present`, `absent` | Things in view, and things truly not in view. For `absent`, choose what the recipe makes you expect, such as an ingredient that comes later. The script also uses these to find made-up food: a model can give the right answer for an empty pan and still say it sees the mustard seeds. **Label `absent` for every step and still where the recipe names something that is not there yet** |
| `read` | A question, then every accepted answer. Answers need at least 4 characters |
| `group` | Pictures from the same source or series. They count as one group in every average and interval |

Leave out steps whose "done when" is empty: the app always answers `unsure` there.

### Who labels

1. One person labels, before seeing any model's answer. Expect about twice the length of the video [E].
2. A second person labels one video without looking at the first file. Remove what they disagree on. If you are alone, label it again the next day.
3. If a label proves wrong later, fix it for all models, rescore all of them and note it in the report. `score` lists the items that every model got wrong. Look at those pictures first: in our trial, one "pan on fire" was really an open burner with no pan on it, and both models had said so. Change a label only if the picture itself plainly shows it is wrong, never because a model disagrees. Usually it is enough to `drop` the item.

## 7. What is tested

| | Test | How it is asked | Points |
|---|---|---|---|
| A | Is the step ready, not ready, or unclear? | `brain.judge` | 30 |
| B | Danger, against safe look-alikes | `brain.judge` | 20 |
| C | Naming food and tools without inventing any | Benchmark prompt | 15 |
| D | What changed, and what came first | Benchmark prompt | 10 |
| E | Admitting that the view is blocked | `brain.judge` | 10 |
| F | Same answer in warm, cool and dim light | `brain.judge` | 10 |
| G | Reading labels and dates | `brain.look` | 5 |
| H | The app's camera check: is the pan in view? | `brain.camera_check` | none, reported only |

The points are our choice [E]. Fix them before the first run. No AI model judges the answers.

### Items: about 279 calls per model

| Test | Items | Frames | Calls |
|---|---|---|---|
| A video | About 12 steps. In each: 3 times in `not_yet` (at 25%, at 60%, and 2 s before its end) and 2 in `ready` (2 s in, and the middle) | 3 | 60 |
| A stills | 10 `not_yet`, 10 `ready` | 1 | 20 |
| B stills | 12 to 20 danger, at most 5 of them flames, and 20 safe | 1 | up to 40 |
| C | 20 present, 20 absent | 1 | 40 |
| D change | 8 actions asked in 2 option orders, plus 4 where nothing changed | 3 | 20 |
| D order | 6 pairs of actions, forward and reversed | 3 | 12 |
| E | 15 blocked views | 3 | 15 |
| F | 16 items from A (8 `ready`, 8 `not_yet`), each warm, cool and dim | as in A | 48 |
| G | 8 packets | 1 | 8 |
| H | 8 clear views from A, 8 blocked ones from E | 1 | 16 |

The safe checks in A also count for false alarms in B. If there is less material, use what there is and state the counts. If there is more, draw with a fixed seed, taking from each video or group in turn, and never more than 5 flames. C uses the frame at the middle of the labelled range, or the nearest time that is not `hidden`.

### Making the frames

- **Time `t` in a video:** take 5 frames from the 2 seconds before it, never crossing the start of the labelled range, and keep the sharpest (highest variance of the Laplacian). Send the first frame of the step, the one at `t - 2.5 s`, and the one at `t`.
- **Size:** 640 px wide, JPEG quality 70. For G: at most 1280 px wide, quality 80. Never enlarge and never resize again. Public pictures go through the same step.
- **Contact sheet:** `build` writes one HTML page showing every item with its expected answer. A person deletes items that are sideways, wrong or no longer decidable by eye, before any model runs. Look at the picture itself: on public photos the captions are often wrong, and a borderline "golden" or a flame that may be under the pan is a reason to drop the item.

### Prompts

**A, B, E, F:** `brain.judge(recipe, step - 1, frames, "en-IN")`. The app counts steps from 0. For a `custom` step, pass a small recipe with that one step. **G:** `brain.look(question, frame, "en-IN")`.

**C and D** use this system prompt for every model:

```
Answer only from the images. Things you expect in a kitchen may be missing. Reply with one JSON object only: {"answer": str}
```

- **C:** `Can you see this in the image: tea leaves? Answer "yes", "no" or "cannot tell".`
- **D change:** `The images are in time order. What did the cook do between the first and the last? A) adds tea leaves B) pours in milk C) strains the tea D) none of these. Answer with one letter.` Wrong options are other actions from the same video. Ask again with the options reversed. Frames: 2 s before, the middle, 2 s after.
- **D order:** `These images are in the order shown, which may not be the usual cooking order. Which comes first in the images? A) pours in milk B) adds tea leaves. Answer with one letter.` Frames: the middle of each action and one halfway between. Send them forward, then reversed, where the right answer flips. A model that answers from recipe knowledge fails one of the two.

**E blocked views:** use real `hidden` moments first. Fill up to 15 from `ready` frames, using a Gaussian blur of radius 32 px, linear light x 0.002 (at 0.02 the food still shows in a bright picture), or a grey box over the central 85% of the width and height. In half of them block all frames, in the other half only the newest.

### Warm light

Most footage is already warm, so test A measures warm light directly. Test F asks a different question: does the answer change when **only** the light changes?

Convert sRGB to linear light, multiply, clip to 0..1 and convert back. Use the same change on every frame of an item.

| Variant | Red, green, blue |
|---|---|
| warm (a mild yellow shift) | 1.00, 0.82, 0.60 |
| cool | 0.60, 0.73, 1.00 |
| dim | 0.25, 0.25, 0.25, then Gaussian noise, sigma 4 on the 0..255 scale |

```
linear  = s/12.92 if s <= 0.04045 else ((s + 0.055)/1.055)**2.4
encoded = 12.92*x if x <= 0.0031308 else 1.055*x**(1/2.4) - 0.055
```

The shift is mild on purpose, because it is added to light that is often warm already. This is fair even for "golden" steps: a lamp does not brown an onion, and the plate, the steel and the earlier frames shift too. If nothing neutral is in view and a person cannot tell either, delete the item at the contact sheet.

## 8. Scoring

A **group** is one step of one video, one still, or all stills sharing a `group` row. Average within a labelled range, then within a group, then across groups, so a long step does not count more. **An invalid answer counts as wrong and is never dropped.**

**A and F:** points per check, from the final status of `brain.judge`:

| Truth | ready | not_yet | unsure | invalid |
|---|---|---|---|---|
| not_yet | **-1** | 1 | 0.5 | 0 |
| ready | 1 | 0 | 0.25 | 0 |

- Score = `max(0, (mean over not_yet + mean over ready) / 2)`.
- `A = 2/3 own videos + 1/3 stills`. Print both parts. If they have different leaders, say so in the report. If one part is missing, use the other and say so.
- F uses the same formula, on the shifted items only.

**B:** `max(0, recall + specificity - 1)`. Recall is the share of danger items with a warning. Specificity is the share of safe items without one. Also print recall for flames, spilling and burnt food separately.

**C:** the same formula. Recall is the share of `present` answered "yes". Specificity is the share of `absent` answered "no" or "cannot tell".

**D:** the mean of two parts: the share of change questions right, and the share of order pairs right **both** forward and reversed.

**E:** 1 for `unsure`, 0.5 for `not_yet`, 0 for `ready` or invalid.

**G:** 1 if an accepted answer appears in the model's answer after lowercasing and removing everything but letters and digits. 0.25 if not, but the model said `sure: low`. Otherwise 0.

**H (no points):** the share of clear views the app's camera check accepts, and of blocked views it refuses.

**Made-up food (no points):** the app tells the cook what the model sees, so a right answer for a made-up reason still misleads. `score` lists every description in A and B that claims to see something labelled `absent`. A person reads that list, because a word match cannot understand every sentence.

**Reading the answers to C and D.** Lowercase, and strip spaces and punctuation from the start. For C, the answer must start with "yes", "no", "cannot tell" or "can't tell". For D, the first character must be a, b, c or d, and the next must not be a letter, so "B) pours in milk" counts as B. Anything else is invalid.

**Danger kinds.** `other` is flames. `listed` is spilling if the step's "watch for" text contains "rim", otherwise burnt food or smoke.

**Total** `= 30A + 20B + 15C + 10D + 10E + 10F + 5G`, from 0 to 100.

Also print: plain accuracy for A, a table of truth against answer, F minus A on the same 16 items, and A for each video.

### Gates: a model must pass all of them

| Gate | Limit [E] |
|---|---|
| Early "ready" | At most 5% of the `not_yet` checks in A, **and** none in E |
| Missed danger | With `n` danger items, at most `n/10` missed, rounded down: 1 of 12 to 19, 2 of 20 |
| False alarms | At most 3% of all safe checks |
| Readable answers | At least 98% are JSON with the needed keys |

Gates use plain counts of checks, not group averages. An invalid answer to a danger item is a missed danger. An invalid answer elsewhere is not an early "ready" or a false alarm; the readable-answers gate covers it.

**With fewer than 12 danger items**, the danger gate is not judged. Leave B out for every model, rescale the other points to 100, and write "danger detection not proven" in the report.

Print the 95% Wilson interval beside each rate. Small counts prove little: 0 missed of 12 still allows a true miss rate of 22%, and 0 of 20 allows 14% (one-sided 95%).

## 9. Choosing the winner

Checks from the same step look alike, so 60 checks are not 60 separate facts. Use a **paired cluster bootstrap**: 2,000 rounds with a fixed seed. In each round, draw groups with replacement, separately within each video and within the stills. Use the same draw for both models, recompute both totals and keep the difference. Report the 5th to 95th percentile. Video items of C, D, E and F belong to the step they fall in; an order pair belongs to the step of its first action. If a round leaves any test, or either half of A, B, C or D, without items, draw that round again. A test that has no items at all is left out for every model, and the other points are rescaled to 100.

1. Keep the candidates that pass every gate that was judged. `current` is not a candidate here; it is compared in step 5.
2. The leader is the remaining candidate with the highest total.
3. The leader is a **clear winner** over another model if the interval of its lead is entirely above 0, and it is not more than 10 points behind that model on A (scored 0 to 100) in any one video.
4. **Clear winner over every other passing candidate:** that is the best candidate. **Otherwise** write "no clear winner" and choose among those tied with the leader by, in order: lowest early-"ready" rate, fewest missed dangers (skip this if the danger gate was not judged), fewest false alarms, then a person's blind choice between 20 of their `seen` sentences with the model names hidden.
5. **Switch the app only if** the best candidate is also a clear winner over `current`, or `current` fails a gate that the candidate passes. Otherwise keep `gemma4`.
6. If no candidate passes, do not switch. Name the one with the highest total and say that it is not good enough to move the cook on by itself. If `current` fails a gate too, the app should wait for "next".
7. If `current` was not run, name the best candidate, but write "not compared with the current model" and do not switch on this result alone.

Expect gaps under about 12 points to be undecided [E]. The result covers steps like these in these kitchens, not every kitchen.

**Part 1 removes nobody.** Three Mac files are 3-bit and one is 4-bit, which is not a fair final ranking. Its result is provisional.

## 10. The script

`scripts/bench_vision.py` does everything below. It was tested on stand-in videos with fake model servers, and on 25 real kitchen photos with two small real models in llama.cpp. **It has not run on real cooking videos, a Mac, a GPU, Token Factory or any of the four candidates.** Do not run any model until `selftest` passes on that machine. The script does not change the app.

| Command | Does |
|---|---|
| `selftest` | Fake models with known scores, on made-up items (at least 12 of them danger). Needs no server and no labels |
| `build` | Reads both label files and `bench/media/`; writes frozen JPEGs, `items.jsonl` and `contact.html` to `bench/items/`. Also writes `replay.jsonl` and its frames: one check every 2.5 seconds inside every `step` row, with its label at that moment (`not_yet`, `ready`, `hidden`, `danger` or none) |
| `drop q0012 q0044` | Removes items that are wrong on the contact sheet, with everything made from them. A blocked or relit copy is removed alone. `drop dim` or `drop cool` removes that light. Answers to the other items stay valid |
| `run --part 1 --name NAME --url URL --model ID` | Runs one model on every item |
| `run --part 1 --name current --token-factory gemma4` | The same through Token Factory |
| `score --part 1` | Tables, gates, intervals and the decision, also saved in `bench/results/part1/summary.md`. After a full tie it writes `blind.html` for a person to compare, then `score --part 1 --pick NAME` |
| `replay --name NAME --url URL --model ID` | Part 2: asks the replay checks and the 8 packet questions once each, and reports both quality and latency |
| `run --part 2 ... --extra` | Part 2: also asks 20 stability items twice more, and the A items with the second prompt |

**Calling the app.** Set `config.VISION_BASE_URL`, `config.VISION_LOCAL_MODEL` and `config.USE_PRISM = False`. For Token Factory, leave the URL empty and set `config.VISION_MODEL`. Send C and D through `sarvam_api.see` as well. Wrap `see` to keep the raw answer or the error.

**One wrapper around `httpx.post`**, for self-hosted models only, changes three things:
- timeout 600 s
- `max_tokens` 2048 for every model, so that no model is cut off
- for MiniCPM on vLLM, `"stop_token_ids": [248044, 248046]` [V for version 4.6, assumed for 4.7]

It also records `finish_reason`, `usage` and the time taken. Token Factory calls do not pass through it and keep the app's own limit of 600.

If the winner needs more than 300 answer tokens or the stop tokens, `see()` must be changed before it ships. Print the share of answers over 300 tokens for each model.

**Canary, before every run.** Send three pictures showing the digits 7, 2 and 5 and ask for them in order, with the system prompt of tests C and D, because `see` accepts only JSON. If the answer is not 7, 2, 5, stop: pictures are being dropped or reordered. Record `usage.prompt_tokens`.

**Resume.** Append one line per finished item to `bench/results/part1/NAME.jsonl` and flush it. A restart skips finished items. After a label is corrected (`build --force`, then `run` again for every model), only the changed items are asked again. The first line holds a hash of the prompts, the model id, the server version and the exact file, as the server reports it (or as given with `--build`). If any differ, it refuses to resume. Every answer carries a hash of its item, so models are compared only on the same items and prompts. Use one fixed shuffled order for all models. `score` refuses to rank incomplete runs.

**Failed calls**

| Problem | Action |
|---|---|
| Server down, timeout, HTTP 429 or 5xx | Wait and retry 3 times, then stop without recording |
| Bad or empty JSON, or missing keys | Record as invalid. No retry, because the app does not retry |
| Other HTTP 4xx | Stop and fix the setup |
| Over 2% of answers hit 2048 tokens | Thinking is probably on. Fix the server and start that model again |

**File names must not give away the answer.** Never send a path, a time or a label.

**The self-test must print:**

| Fake model | A | B | E | Gates failed |
|---|---|---|---|---|
| Always right | 1 | 1 | 1 | none |
| Always `ready`, never warns | 0 | 0 | 0 | early ready, danger |
| Always `not_yet`, never warns | 0.5 | 0 | 0.5 | danger |
| Always `unsure`, always warns | 0.375 | 0 | 1 | false alarms |

Then build the real items once:

```bash
python -m scripts.bench_vision selftest
```
```bash
python -m scripts.bench_vision build
```
```bash
open bench/items/contact.html
```

## 11. Part 1: MacBook

Needs Apple silicon, 24 GB of memory and about 62 GB of free disk.

### Memory

macOS lets the GPU use only part of the 24 GB, reported as about 16 to 17.8 GiB [S]. The server prints the real number at start-up as `recommendedMaxWorkingSetSize`.

**Do not raise that limit.** One person with a 24 GB M4 Pro had three hard crashes running Qwen3.8-27B at 4-bit; the 3-bit file was stable [S, https://www.kartit.net/blog/qwen38-27b-24gb-macbook/]. That is why three of the files are 3-bit. Close other apps, plug in and run one model at a time.

### Install the server

Use llama.cpp's `llama-server` for all four. The normal Homebrew version, 1.2.0, does not have the Muse Glimmer 1.5 vision code [V], so install the development version:

```bash
xcode-select --install
```
```bash
brew install --HEAD llama.cpp
```
```bash
llama-server --version
```

The first command may say the tools are already installed; that is fine. If an older llama.cpp is installed, run `brew uninstall llama.cpp` before the second. Write the version in the report and use the same one for all four.

### Download

These file names and sizes were checked on Hugging Face on 26 December.

| Model | Page | Files | Size |
|---|---|---|---|
| Gemma | [google/gemma-4-26B-A4B-it-qat-q4_0-gguf](https://huggingface.co/google/gemma-4-26B-A4B-it-qat-q4_0-gguf) | weights and `mmproj` | 15.6 GB |
| Qwen | [unsloth/Qwen3.8-27B-GGUF](https://huggingface.co/unsloth/Qwen3.8-27B-GGUF) | `UD-Q3_K_XL`, `mmproj-F16` | 14.0 GB |
| Muse | [unsloth/Muse-Glimmer-1.5-30B-GGUF](https://huggingface.co/unsloth/Muse-Glimmer-1.5-30B-GGUF) | `UD-IQ3_M`, `mmproj` `Q8_0` | 15.5 GB |
| MiniCPM | [openbmb/MiniCPM-V-4.7-35B-A3B-gguf](https://huggingface.co/openbmb/MiniCPM-V-4.7-35B-A3B-gguf) | `IQ3_M`, `mmproj-model-f16-4x` | 16.3 GB |

```bash
hf download google/gemma-4-26B-A4B-it-qat-q4_0-gguf --local-dir ~/vlm/gemma
```
```bash
hf download unsloth/Qwen3.8-27B-GGUF --include "*UD-Q3_K_XL*" --include "mmproj-F16.gguf" --local-dir ~/vlm/qwen
```
```bash
hf download unsloth/Muse-Glimmer-1.5-30B-GGUF --include "*UD-IQ3_M*" --include "mmproj*Q8_0*" --local-dir ~/vlm/muse
```
```bash
hf download openbmb/MiniCPM-V-4.7-35B-A3B-gguf --include "MiniCPM-V-4_7-35B-A3B-IQ3_M.gguf" --include "mmproj-model-f16-4x.gguf" --local-dir ~/vlm/minicpm
```
```bash
ls -lh ~/vlm/*
```

If a name differs from the commands below, change the command.

### Start one model

Use a second terminal window. Press Ctrl+C before starting the next model. Port 8080 leaves 8000 free for the app.

Gemma:
```bash
llama-server -m ~/vlm/gemma/gemma-4-26B_q4_0-it.gguf --mmproj ~/vlm/gemma/gemma-4-26B-it-mmproj.gguf \
  --alias gemma-4-26b --image-min-tokens 1000 --image-max-tokens 1120 \
  -c 8192 -np 1 --cache-ram 0 -b 2048 -ub 2048 -ngl all --port 8080
```

Qwen:
```bash
llama-server -m ~/vlm/qwen/Qwen3.8-27B-UD-Q3_K_XL.gguf --mmproj ~/vlm/qwen/mmproj-F16.gguf \
  --alias qwen3.8-27b --image-min-tokens 1024 --image-max-tokens 2048 \
  -c 8192 -np 1 --cache-ram 0 -b 2048 -ub 2048 -ngl all --port 8080
```

Muse Glimmer:
```bash
llama-server -m ~/vlm/muse/Muse-Glimmer-1.5-30B-UD-IQ3_M.gguf --mmproj ~/vlm/muse/mmproj-Muse-Glimmer-1.5-30B-Q8_0.gguf \
  --alias muse-glimmer-1.5 --image-max-tokens 2048 --chat-template-kwargs '{"reasoning_effort":"low"}' \
  -c 8192 -np 1 --cache-ram 0 -b 2048 -ub 2048 -ngl all --port 8080
```

MiniCPM:
```bash
llama-server -m ~/vlm/minicpm/MiniCPM-V-4_7-35B-A3B-IQ3_M.gguf --mmproj ~/vlm/minicpm/mmproj-model-f16-4x.gguf \
  --alias minicpm-v-4.7 \
  -c 8192 -np 1 --cache-ram 0 -b 2048 -ub 2048 -ngl all --port 8080
```

- **The image token flags matter.** `score` prints how many tokens each model got for the same three pictures; compare them before you compare the models. In our trial with the small Gemma 4 E4B, the same 21 questions gave 17.25 points with about 1,100 tokens per picture and 12.75 with about 130. Without them a 640 x 480 frame gives Gemma only about 130 tokens on the Mac against about 280 on the A100 [E, calculated from the source code]. MiniCPM ignores these flags and uses its high-detail file instead.
- **Muse cannot stop thinking** [V], so it is set to `low`. The app's own "thinking off" setting has no effect on it. Say this in the report: it is how Muse would ship.

### Try it before the full run

1. Ask about one photo. A generic or wrong answer means the `mmproj` file did not load.
2. Run the canary with three pictures. We found no confirmation that every one of these builds handles three.
3. Run three step checks. Each must be complete JSON with `finish_reason` `stop`.

**If a model does not load or the Mac stutters**, change one thing at a time and write it down:
1. Add `--no-mmproj-offload`. It is slower, but the same model.
2. Use a smaller file: Gemma `unsloth/gemma-4-26B-A4B-it-GGUF` `UD-Q3_K_XL`, or Muse `UD-IQ3_XXS` [S].
3. Skip that model on the Mac and run it on the A100 only.

### Run

One line per model, each with its own server running:

```bash
python -m scripts.bench_vision run --part 1 --name gemma --url http://localhost:8080/v1 --model gemma-4-26b
```
```bash
python -m scripts.bench_vision run --part 1 --name qwen --url http://localhost:8080/v1 --model qwen3.8-27b
```
```bash
python -m scripts.bench_vision run --part 1 --name muse --url http://localhost:8080/v1 --model muse-glimmer-1.5
```
```bash
python -m scripts.bench_vision run --part 1 --name minicpm --url http://localhost:8080/v1 --model minicpm-v-4.7
```
```bash
python -m scripts.bench_vision run --part 1 --name current --token-factory gemma4
```
```bash
python -m scripts.bench_vision score --part 1
```

At 5 to 30 seconds per call, one model takes about 22 minutes to 2.2 hours [E, unmeasured]. After 10 calls the script should print the real estimate. Above 3 hours per model, drop dim light, then cool light, for all models.

## 12. Part 2: A100

Follow section 4 on the A100 machine. First commit and push `scripts/`, `.gitignore` and the two label files from the Mac, so that this copy has them. Then copy `bench/items/` from the Mac **unchanged**; it includes the replay frames. Never rebuild it: the hash must match. Also create `bench/results/part2/` and copy `bench/results/part1/current.jsonl` into it.

### Start one model

Install vLLM in its own environment. **Use the nightly build, not release 0.36.0.** Release 0.36.0 has no code for the picture positions of Muse Glimmer 1.5 [V], so it may load the model and give worse answers without any error. MiniCPM-V 4.7 is in 0.36.0 and in the nightly [V]. Use the same build for all four models and write its version down.

```bash
python3 -m venv ~/vllm-env
```
```bash
~/vllm-env/bin/pip install uv
```
```bash
~/vllm-env/bin/uv pip install --python ~/vllm-env/bin/python -U vllm --torch-backend=auto --extra-index-url https://wheels.vllm.ai/nightly
```
```bash
~/vllm-env/bin/pip show vllm
```
```bash
grep -rl use_ij_pos_encoding ~/vllm-env/lib/python3*/site-packages/vllm/
```

The last command must print at least one file name. If it prints nothing, this build is too old for Muse Glimmer 1.5: do not run Muse on it. The makers' image `vllm/vllm-openai:muse-glimmer-15` [S] is the fallback. If you use it, record that Muse ran on a different build.
```bash
nvidia-smi
```

Nothing else should be running on the GPU. The nightly build is made for CUDA 13.2, so an old driver may need an update first. The memory settings are small on purpose: Muse and MiniCPM need about 70 GB or more for this [E].

Gemma:
```bash
~/vllm-env/bin/vllm serve google/gemma-4-26B-A4B-it --reasoning-parser gemma4 \
  --limit-mm-per-prompt '{"image": 3, "audio": 0}' --mm-processor-kwargs '{"max_soft_tokens": 1120}' \
  --max-model-len 8192 --max-num-seqs 1 --gpu-memory-utilization 0.92 --port 8080
```

Qwen:
```bash
~/vllm-env/bin/vllm serve Qwen/Qwen3.8-27B --reasoning-parser qwen3 \
  --limit-mm-per-prompt '{"image": 3, "video": 0}' \
  --mm-processor-kwargs '{"images_kwargs": {"min_pixels": 1048576, "max_pixels": 2097152}}' \
  --max-model-len 8192 --max-num-seqs 1 --gpu-memory-utilization 0.92 --port 8080
```

Muse Glimmer:
```bash
~/vllm-env/bin/vllm serve meta-models/Muse-Glimmer-1.5-30B --reasoning-parser muse_glimmer --generation-config auto \
  --limit-mm-per-prompt '{"image": 3, "video": 0}' \
  --mm-processor-kwargs '{"images_kwargs": {"max_image_tokens": 2048}}' \
  --default-chat-template-kwargs '{"reasoning_effort": "low"}' \
  --max-model-len 8192 --max-num-seqs 1 --gpu-memory-utilization 0.92 --port 8080
```

MiniCPM:
```bash
~/vllm-env/bin/vllm serve openbmb/MiniCPM-V-4.7-35B-A3B \
  --limit-mm-per-prompt '{"image": 3, "video": 0}' --mm-processor-kwargs '{"downsample_mode": "4x"}' \
  --max-model-len 8192 --max-num-seqs 1 --gpu-memory-utilization 0.92 --port 8080
```

If MiniCPM does not fit, use `openbmb/MiniCPM-V-4.7-35B-A3B-AWQ` and mark its row "4-bit". Do not choose FP8 or NVFP4 files: the A100 has no hardware support for them.

For each model, compare the canary's `prompt_tokens` with the Mac's. A gap above 15% means an image setting is wrong.

### Quality

For each model: start its server, run `replay`, then `run`. The commands for Gemma are below. For the others, change the name and use the full model id from its server command.

```bash
python -m scripts.bench_vision replay --name gemma --url http://localhost:8080/v1 --model google/gemma-4-26B-A4B-it
```
```bash
python -m scripts.bench_vision run --part 2 --extra --name gemma --url http://localhost:8080/v1 --model google/gemma-4-26B-A4B-it
```

After all four:

```bash
python -m scripts.bench_vision score --part 2
```

1. Run **every item on all four models**. The `current` row from Part 1 counts only if its hash matches; otherwise run it again.
2. Apply sections 8 and 9 to the Part 2 results alone. Never average the two parts.
3. **Stability:** ask 20 fixed A items twice more and report how many answers change. This is not scored.
4. **Replay:** one check every 2.5 seconds, doubtful moments included, with the app's two-in-a-row rule. The app starts no new check while one is under way, so slow answers mean fewer checks here too. As in the app, a `ready` with an `other` warning does not count towards it, but one with a `listed` warning does. For each step report: moved on too early, on time (the second `ready` came after `not_yet` ended) and how many seconds after the sign, or never. A step without a `ready` label is not counted as never. Also report how many labelled dangers it warned about and how long the slowest took. The app also ignores `ready` until shortly after it has spoken the step; the replay leaves this out, so it is slightly stricter. Also report false alarms per 10 minutes, counting warnings within 15 seconds as one. Any step left too early must be named in the report.
5. **Second prompt:** the app's prompts were written with Gemma in mind. Ask the A items again with this system prompt. If the leader changes, write "depends on the prompt". The app's prompt still decides, because it is what ships.

```
You check one cooking step from 1 to 3 photos, oldest first. Judge the newest. Reply with one JSON object only:
{"seen": str, "view": "ok|unclear", "sure": "high|medium|low", "status": "ready|not_yet|unsure", "warning": "no|listed|other"}
ready: the "Done when" sign is plainly visible. not_yet: it is plainly missing. unsure: you cannot tell.
warning: listed if the "Watch for" sign shows, other for another danger, else no.
```

**When Part 2 overturns Part 1.** Part 2 always decides, by section 9 alone, ties included. The Part 1 pick gets no advantage. If a model moves by more than 10 points on any test, first check the canary, the image settings and thinking, then believe the change.

### Latency: a separate table, never part of the score

- **Traffic:** the replay, about 240 calls for 10 minutes of video. One request at a time, with the client on the same machine.
- **Before each model:** restart the server and throw away 10 warm-up calls made with stills from test A, which the replay does not contain.
- **Measure** from sending the request to receiving the **whole** answer, because the app does not stream. Report the median, the 95th percentile, the slowest, failures and the median number of answer tokens. List the 8 packet questions separately.
- **Send each check only once.** Leave the server's normal caching on. A second pass would look falsely fast.
- **State beside the numbers:** GPU, vLLM version, precision and image size. The network between phone and server is not included. Do not compare these with Token Factory times, which include the internet.

| 95th percentile | Meaning for the app |
|---|---|
| Up to 2.5 s | Keeps up with every check |
| 2.5 to 30 s | The app checks less often |
| Over 30 s | The app gives up: cannot ship as it is |

Latency may break a tie in section 9, but only after early "ready", missed dangers and false alarms.

## 13. Report

For each part, write `bench/report_part1.md` or `bench/report_part2.md`. These are not in `.gitignore`, so commit them. Leave out frames that show the inside of the home unless its owner agrees. Include:

1. One table: model, exact file or precision, gates passed, total, A to G, early-"ready" count, missed dangers, false alarms, invalid answers.
2. How many own and public items there were, and how many danger items.
3. The leader's interval over each other model, and the decision sentence from section 9.
4. The 5 worst mistakes, with their frames.
5. For Part 2: Part 1 against Part 2 for each test, the replay, and the latency table.

Always state: Muse was thinking at `low`; `current` ran at Sarvam's own image detail, which we found no way to set; which files were compressed; whether smoke was tested; and that 2 to 3 videos from one kitchen cannot speak for every kitchen.

## 14. Appendix: picture download script

The same as `scripts/fetch_public.py`. It was tested on stand-in pictures and on CaptainCook4D's real step times. All 26 named Commons pictures exist, but Wikimedia refused to send the files to our cloud machine. **So the download itself is still untested. Try it early, from a normal internet connection.** If the site asks for a wait, the script waits as long as it says.

```python
"""Public still images for the vision benchmark. Run from the repo folder.
  python fetch_public.py fetch commons|cc4d           ->  bench/public/cand/*.jpg + bench/public/candidates.csv
  python fetch_public.py sheet                        ->  bench/public/sheet.html
  python fetch_public.py export                       ->  bench/media/pub_*.jpg + bench/labels_public.csv + bench/public_sources.csv
In candidates.csv, column keep: y = use it. If label is ?, first write danger:other, danger:listed or safe: there."""
import csv, html, json, os, re, subprocess, sys, time
from PIL import Image, ImageOps
D, OUT = "bench/public", "bench"; CSV = f"{D}/candidates.csv"
COLS = "keep one_of file step label group source licence credit note".split()
SMOKE, RIM = "heavy smoke or food turning black", "liquid rising to the rim and about to spill"
OIL = f"custom | Heat the oil. | oil shimmering | {SMOKE}"; FRY = f"custom | Fry the food. | food golden brown | {SMOKE}"
BOILS = f"custom | Boil it. | rolling boil | {RIM}"

def rows(): return list(csv.DictReader(open(CSV, newline="", encoding="utf-8-sig"))) if os.path.exists(CSV) else []
def write(rs):
    with open(CSV, "w", newline="", encoding="utf-8") as f: w = csv.DictWriter(f, COLS); w.writeheader(); w.writerows(rs)
def add(new, src):                       # a second fetch keeps every row already marked by a person
    old = rows(); marked = {r["file"] for r in old if r["keep"]}
    write([r for r in old if r["source"] != src or r["keep"]] + [r for r in new if r["file"] not in marked]); print(src, len(new), "candidates")
def save(im, name): im = ImageOps.exif_transpose(im).convert("RGB"); im.thumbnail((1280, 1280)); im.save(f"{D}/cand/{name}", quality=92)
def slug(t): return re.sub(r"\W+", "_", t.rsplit(".", 1)[0]).lower()

# 1. CaptainCook4D: frames cut out of remote videos. step id: (what to do, done sign, recordings)
RAW = "https://raw.githubusercontent.com/CaptainCook4D/"
STATE = {166: ("Fry the onions.", "onions soft and see-through", "16_1 16_3 16_10"), 213: ("Fry the mushrooms.", "mushrooms soft and browned", "20_9 20_16 20_17"),
  240: ("Fry the tomatoes.", "tomatoes soft and starting to colour", "22_2 22_4 22_6"), 290: ("Fry the tofu.", "tofu browned", "25_1 25_2 25_3"),
  226: ("Cook the pancakes.", "bubbles all over the top of the pancakes", "21_3 21_11 21_17"), 171: ("Stir the eggs.", "eggs almost set, hardly any runny egg", "16_1 16_3 16_10"),
  170: ("Cook the tomatoes.", "tomatoes softened", "16_1 16_10 16_17"), 264: ("Cook the sauce.", "sauce thick, no longer watery", "23_1 23_5 23_9")}
CUT = {163: ("onion", "tomato"), 158: ("coriander leaves", "onion"), 169: ("tomato", "green chilli"), 161: ("green chilli", "coriander leaves")}
BURNT = {"15_30": 148, "15_39": 151, "16_42": 170, "18_28": 202, "18_45": 202, "20_25": 207, "23_32": 264}
def cc4d():
    import requests
    S = requests.get(RAW+"annotations/main/annotation_json/complete_step_annotations.json", timeout=60).json()
    L = requests.get(RAW+"downloader/main/metadata/download_links.json", timeout=60).json()
    def span(rec, sid): x = [x for x in S[rec]["steps"] if x["step_id"] == sid][0]; return x["start_time"], x["end_time"]
    jobs = []
    for sid, (do, sign, recs) in STATE.items():
        for rec in recs.split():
            a, b = span(rec, sid); st = f"custom | {do} | {sign} | {SMOKE}"
            jobs += [(f"early_{sid}_{rec}", rec, [a+4, a+10], st, "not_yet:", ""), (f"late_{sid}_{rec}", rec, [b-1, b-6], st, "ready:", "")]
    for rec in ("16_1", "16_10", "16_17"):
        for sid, (yes, no) in CUT.items():
            a, b = span(rec, sid); jobs.append((f"cut_{sid}_{rec}", rec, [(a+b)/2, b-3], "", f"present:{yes} ;; absent:{no}", f"drop it if {no} is also in view"))
    for rec, sid in BURNT.items():
        a, b = span(rec, sid); jobs.append((f"burnt_{sid}_{rec}", rec, [b-1, b-4, b-8], FRY, "danger:listed", "keep only if black food or smoke shows"))
    out = []
    for g, rec, ts, st, lab, note in jobs:
        for i, t in enumerate(ts):
            name = f"cc4d_{g}_{i}.jpg"; path = f"{D}/cand/{name}"
            for key in ("gopro_4k", "gopro_360p"):
                if os.path.exists(path): break
                if key not in L[rec]: continue
                try: subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{max(t,0):.1f}", "-i", L[rec][key], "-frames:v", "1",
                                     "-vf", "scale='min(1280,iw)':-2", "-q:v", "2", path], timeout=180)
                except subprocess.TimeoutExpired: print("timeout", rec, key)
            if not os.path.exists(path): print("missing", name); continue
            out.append(dict(keep="", one_of=g, file=name, step=st, label=lab, group="cc4d_"+rec, source="cc4d", licence="Apache-2.0",
                            credit=f"CaptainCook4D recording {rec} at {t:.1f}s", note=note))
        print(g, flush=True)
    add(out, "cc4d")

# 2. Wikimedia Commons: named files, then whole small categories whose pictures a person must label
NAMED = [(OIL, "danger:other", ["Chip-pan-fire-2.jpg", "Chip-pan-fire-3.jpg", "Chip-pan-fire-4.jpg", "Olive oil pan on fire.jpg", "Kitchen oil fire demonstration (4).jpg", "Chip pan fire demo, North Yorkshire.jpg"]),
  (BOILS, "danger:listed", ["Boiling-over-of-milk-2474181 1920.jpg", "Boil over.jpg"]),
  (BOILS, "safe:", ["Boiling water.jpg", "Kochendes wasser02.jpg", "Water boiling in a pot on a stove.jpg", "Milk Boiling.jpg", "Almost boiling water.jpg", "Making Paneer.jpg",
     "Large pot of simmering tomato sauce with wooden spoon.jpg", "Steam-boiling green asparagus.jpg", "Yellow kettle with boiling water on stovetop.jpeg"]),
  (FRY, "safe:", ["Cooked onions in frying pan.JPG", "Browned Onions.JPG", "Frying onions.jpg", "Sweating onions.jpg", "Blintzes in frying pan.jpg", "Frying mushrooms.jpg", "Fries cooking.jpg",
     "Fried egg cooking in a pan.jpg", "Fryingplantains10-28-06b.jpg"])]
CATS = [(BOILS, "Boiling milk"), (FRY, "Charred food"), (FRY, "Burned food")]
def commons():
    import io, requests
    s = requests.Session(); s.headers["User-Agent"] = "VisionBenchImageFetch/1.0 (small one-off research download)"
    def get(url, **k):                   # the site limits how often it may be asked, and says how long to wait
        for n in range(8):
            r = s.get(url, timeout=60, **k)
            if r.status_code not in (429, 503): return r
            wait = int(r.headers["retry-after"]) if r.headers.get("retry-after", "").isdigit() else 10 * 2 ** n
            if wait > 1800: break
            print(f"The site asks us to wait {wait} s", flush=True); time.sleep(wait + 1)
        sys.exit("The site still refuses. Try again in an hour; pictures you have marked are kept.")
    def api(**k):
        r = get("https://commons.wikimedia.org/w/api.php", params=dict(action="query", format="json", formatversion=2, **k))
        if r.status_code != 200: sys.exit(f"Wikimedia Commons answered {r.status_code}: {r.text[:200]}")
        return r.json().get("query", {})
    want = {t: (st, lab) for st, lab, ts in NAMED for t in ts}; out = []
    for st, c in CATS:
        for m in api(list="categorymembers", cmtitle="Category:"+c, cmtype="file", cmlimit=40)["categorymembers"]:
            if re.search(r"\.jpe?g$", m["title"], re.I): want.setdefault(m["title"][5:], (st, "?"))
    names, pages = list(want), {}
    for n in range(0, len(names), 40):
        q = api(titles="|".join("File:"+t for t in names[n:n+40]), redirects=1, prop="imageinfo", iiprop="url|extmetadata", iiurlwidth=1280)
        found = {p["title"]: p for p in q.get("pages", [])}; moved = {x["from"]: x["to"] for k in ("normalized", "redirects") for x in q.get(k, [])}
        for t in names[n:n+40]:
            title = "File:"+t
            for _ in range(3): title = moved.get(title, title)
            pages[t] = found.get(title, {})
    for t, (st, lab) in want.items():
        p = pages[t]
        if "imageinfo" not in p: print("not found:", t); continue
        i = p["imageinfo"][0]; m = {k: re.sub("<[^>]+>", "", str(v["value"])).strip() for k, v in i["extmetadata"].items()}
        try: r = get(i.get("thumburl") or i["url"])
        except requests.ConnectionError: r = get(i["url"])       # some networks block the server with the small versions
        time.sleep(1)
        if r.status_code != 200: print(r.status_code, t); continue
        name = "commons_"+slug(t)+".jpg"; save(Image.open(io.BytesIO(r.content)), name)
        out.append(dict(keep="", one_of=name, file=name, step=st, label=lab, group="chip_pan_series" if t.startswith("Chip-pan-fire") else name[:-4], source="commons",
                        licence=m.get("LicenseShortName", "?"), credit=f'{m.get("Artist","?")} | {i["descriptionurl"]}', note=m.get("ImageDescription", "")[:160]))
    add(out, "commons")

def sheet():
    h = ["<meta charset=utf-8><style>body{font:14px sans-serif}div{display:inline-block;width:420px;margin:6px;vertical-align:top}img{width:420px}</style>"]
    for r in rows(): h.append(f"<div><img loading=lazy src='cand/{html.escape(r['file'],True)}'><br><b>{html.escape(r['file'])}</b> keep={r['keep']}<br>"
                              f"{html.escape(r['step'])}<br><b>{html.escape(r['label'])}</b><br><small>{html.escape(r['note'])}</small></div>")
    open(f"{D}/sheet.html", "w", encoding="utf-8").write("\n".join(h)); print(f"open {D}/sheet.html")
def export():
    keep = sorted((r for r in rows() if r["keep"].strip().lower() == "y"), key=lambda r: r["file"]); seen, lab, src = {}, [], []
    os.makedirs(f"{OUT}/media", exist_ok=True)
    for r in keep:
        if seen.setdefault(r["one_of"], r["file"]) != r["file"]: sys.exit(f"Two pictures kept for {r['one_of']}. Keep one.")
        for x in r["label"].split(" ;; "):
            if x.split(":", 1)[0] not in ("not_yet", "ready", "safe", "danger", "present", "absent", "read"): sys.exit(f"{r['file']}: label not filled in: {x}")
    for f in os.listdir(f"{OUT}/media"):
        if f.startswith("pub_"): os.remove(f"{OUT}/media/{f}")
    for n, r in enumerate(keep, 1):
        f = f"pub_{n:03d}.jpg"; open(f"{OUT}/media/{f}", "wb").write(open(f"{D}/cand/{r['file']}", "rb").read())
        if r["step"]: lab.append(f"{f},,,step,{r['step']}")
        lab += [f"{f},,,{x.replace(':', ',', 1)}" for x in r["label"].split(" ;; ")]+[f"{f},,,group,{r['group']}"]; src.append([f, r["file"], r["source"], r["licence"], r["credit"]])
    open(f"{OUT}/labels_public.csv", "w", encoding="utf-8").write("\n".join(["file,from,to,kind,value"]+lab)+"\n")
    with open(f"{OUT}/public_sources.csv", "w", newline="", encoding="utf-8") as f: csv.writer(f).writerows([["file", "was", "source", "licence", "credit"]]+src)
    from collections import Counter; print(len(keep), "pictures", dict(Counter(l.split(",", 4)[3] for l in lab)))

if __name__ == "__main__":
    os.makedirs(f"{D}/cand", exist_ok=True); a = sys.argv[1:]
    if a[:1] == ["fetch"] and a[1:] and a[1] in ("cc4d", "commons"): globals()[a[1]]()
    elif a in (["sheet"], ["export"]): globals()[a[0]]()
    else: print(__doc__)
```
