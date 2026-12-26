"""The prompts, one plain text file each, so they can be tuned without touching code.

voice.txt is the master prompt for Sarvam (the voice) and eyes.txt the one for Gemma (the eyes).
Each is joined with the file for the task at hand, such as voice_listen.txt or eyes_watch.txt."""
from functools import lru_cache
from pathlib import Path


@lru_cache
def load(*names: str) -> str:
    return "\n\n".join((Path(__file__).parent / f"{name}.txt").read_text(encoding="utf-8").strip() for name in names)
