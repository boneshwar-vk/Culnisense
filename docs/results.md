# Results

What we measured, how to repeat it, and what we have not measured yet.

## Live measurements

These run against the deployed app, with the same Sarvam models it uses in a kitchen.

<!-- live -->
*Not run yet on the current version.* To fill this in, deploy and run `python -m scripts.eval_live`. It needs no key on your
machine, because the server has it.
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
