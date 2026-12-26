"""Translate every fixed line once, so no one waits for translation the first time a language is spoken.

    python -m scripts.translate_all              all languages
    python -m scripts.translate_all ta-IN hi-IN  only these

Uses Sarvam Translate credit. Writes app/translations.json; commit that file. Safe to run again: only missing lines
are translated. Have speakers check the result."""
import json, sys
from app import brain, config, store


def main():
    if not config.HAS_KEY:
        raise SystemExit("No key. Copy .env.example to .env and paste your SARVAM_API_KEY.")
    langs = sys.argv[1:] or [lang for lang in config.LANGUAGES if lang != "en-IN"]
    if bad := [lang for lang in langs if lang not in config.LANGUAGES]:
        raise SystemExit(f"Unknown language: {bad}")
    store.seed()
    texts = brain.fixed_texts()
    made = json.loads(config.TRANSLATIONS.read_text(encoding="utf-8")) if config.TRANSLATIONS.exists() else {}
    print(f"{len(texts)} lines, {sum(map(len, texts))} characters for each of {len(langs)} languages")
    for lang in langs:
        brain.tr_many(texts, lang)
        done = {t: store.peek(f"tr|{lang}|{t}") for t in texts}
        made[lang] = {t: v for t, v in done.items() if v}
        config.TRANSLATIONS.write_text(json.dumps(made, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"{lang}: {len(made[lang])} of {len(texts)} lines" + ("" if len(made[lang]) == len(texts) else ", run again for the rest"))


if __name__ == "__main__":
    main()
