# Results

What we measured, how to repeat it, and what we have not measured yet.

## Live measurements

These run against the deployed app, with the same Sarvam models it uses in a kitchen.

<!-- live -->
Measured on 26 December 2026 against https://culnisense.onrender.com, with the models the app uses. Run `python -m scripts.eval_live` to repeat it.

**The camera on the sample tea video** (4 steps, a check every 2.5 s, as the app does it)

| Check | Result |
|---|---|
| Said "done" too early (the worst mistake) | 2/18 |
| Waited while the step was not done | 16/18 |
| Saw the step was done | 17/19 |
| Said it could not tell | 0/37 |
| Steps the app moved on from by itself | 4/4 |
| Step 1 moved on | 2.5 s after it was done |
| Step 2 moved on | 1.5 s after it was done |
| Step 3 moved on | 1.5 s after it was done |
| Step 4 moved on | 9.5 s after it was done |

The video is rendered on a computer, not filmed, so this shows the whole chain works. It does not measure real kitchens.

**Languages** (a question spoken by Bulbul in each language, heard by the app during an English conversation)

| Language | Heard as this language | Answer in its script | Time to answer |
|---|---|---|---|
| kn-IN | yes | no | 1.2 s |
| ta-IN | yes | no | 1.1 s |
| hi-IN | yes | no | 2.1 s |
| mr-IN | yes | no | 20.5 s |
| te-IN | yes | no | 1.2 s |
| ml-IN | yes | no | 1.2 s |
| bn-IN | yes | no | 7.7 s |
| gu-IN | yes | no | 8.1 s |
| pa-IN | yes | no | 1.1 s |
| od-IN | yes | no | 1.3 s |
| **All** | **10/10** | **0/10** | median 1.2 s |

Computer voices, not real speakers in a kitchen.

**Speed of each call**

| Call | Calls | Median | Slowest |
|---|---|---|---|
| `/api/config` | 1 | 0.3 s | 0.3 s |
| `/api/listen` | 10 | 1.2 s | 2.2 s |
| `/api/speak` | 10 | 0.6 s | 0.9 s |
| `/api/watch` | 37 | 0.8 s | 1.2 s |
| `/mcp` | 2 | 0.1 s | 0.2 s |

**Cowork connector**: tools search_recipes, get_recipe, shopping_list; recipe search works.
<!-- /live -->

## Checks on every push

GitHub Actions runs these on every push and pull request ([checks.yml](../.github/workflows/checks.yml)). They need no key:
the real Sarvam SDK runs against a fake network.

| What is checked | Tests |
|---|---|
| A step only moves on when the camera model is sure, twice in a row, and Prism does not veto it | `test_eyes_must_be_sure`, `test_watch_sends_images_and_prism_can_veto`, `test_unclear_view_is_never_ready` |
| A danger warning is spoken even when translation fails | `test_warning_is_given_in_english_when_translation_fails` |
| The language of each answer follows the cook, and "next" or "okay" never changes it | `test_detected_language_reaches_the_model_and_the_reply`, `test_every_voice_language_is_followed`, `test_commands_never_change_the_language`, and 3 more |
| Odd model answers (bad JSON, missing keys) never crash a step | `test_odd_model_answers_are_survived` |
| Your own recipe is private to its link, also through the Cowork connector | `test_own_recipe_is_private_to_its_id`, `test_cowork_connector_cannot_see_custom_recipes` |
| The Cowork connector makes no model call, so it costs no credits | `test_cowork_connector_is_open_and_free` |
| Many screen lines are translated in one call, in order | `test_many_lines_cost_one_call_and_keep_order` |
| Pages open at once while 40 looks at the pan hang, and talking too much stops neither the watching nor its warnings | `test_pages_come_at_once_while_forty_looks_hang`, `test_talking_too_much_stops_neither_watching_nor_warnings_nor_reading` |
| The vision benchmark scores fake models with known answers correctly | `python -m scripts.bench_vision selftest` |
| The sample video has one part per tea step, each showing "not yet" and then "done" | in `checks.yml` |

These prove the app's logic. They do not prove the live models give good answers. That is what the live measurements are for.

## Choosing the vision model

The plan is in [benchmark_vision.md](../benchmark_vision.md): Gemma 4, Qwen 3.8, Muse Glimmer 1.5 and MiniCPM-V 4.7 against the
model the app uses today, on hand-labelled cooking pictures. `bash scripts/mac_benchmark.sh` runs it on a Mac, and
`bash scripts/run_benchmark.sh a100` on a GPU. The results will be added here.

## Not measured yet

- Real kitchens: steam, a loud exhaust fan, poor light, a phone propped at an angle.
- Real people speaking each language. The language test uses computer voices.
- Phones on mobile data.
- Whether the spoken wording sounds natural to native speakers. Screen text for English, Hindi, Kannada and Tamil ships with the app; the other languages are machine translated, and no native speaker has checked them.
