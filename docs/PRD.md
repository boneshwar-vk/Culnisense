# Culnisense: product requirements (summary)

**Core promise:** you don't have to keep asking or looking. It tells you when to act, and says so when it can't tell.

**Users:** any home cook, new cooks, and blind or low-vision cooks.

**Non-goals:** declaring food safe or meat cooked; detecting gas or fire; judging taste or smell; controlling appliances; Meta glasses.

## Requirements and status

| ID | Requirement | Priority | Built in | Still to verify |
|---|---|---|---|---|
| F1 | Voice recipe request and step plan | Must | `/api/listen`, `brain.make_recipe` | With a live key |
| F1a | Answer in the language the user speaks, with no setting | Must | `brain.spoken_language`, `app.js: setLanguage` | Detection on real speech |
| F1b | Friendly spoken steps that react to what the camera saw | Must | `brain.guide`, `app/prompts/` | Tone in each language |
| F1c | Recipes and tips from text files | Must | `app/notes.py`, `recipes/` | With your own files |
| F2 | Frame checks: ready, not yet, unsure | Must | `brain.judge` | Accuracy on real food |
| F3 | Proactive spoken alerts | Must | `app.js: watch` (two agreeing checks; warnings at once) | Delay under 8 s |
| F4 | Interrupt, repeat, next by voice | Must | `app.js: heard` | In a noisy kitchen |
| F5 | Timer and question when unclear | Must | `app.js: watch` | Timings |
| F6 | Spoken camera placement help | Must | `/api/camera-check` | On a real stand |
| F7 | Feedback button | Should | `/api/feedback` | |
| F8 | Read an expiry date | Could | "read the expiry date" voice request | Accuracy |
| F9 | Non-cooking task | Could | Paste any task's steps as your own recipe | Try one |

## Recipe input
Pasted text, .txt/.srt/.vtt, PDF, scanned PDF or photo, a pasted video transcript, or dictation. Missing quantities are listed, not invented. The app reads back the dish and ingredients before starting.

## Safety and accessibility
Never guess. Say clearly when the camera or connection is lost. State at the start that it does not replace care around heat. Usable by voice after one tap.

## Success targets (proposed, to measure on your own clips)
At least 80% correct "ready" calls; at most 1 false alert per session; change to alert under 8 s; question to reply under 4 s.
