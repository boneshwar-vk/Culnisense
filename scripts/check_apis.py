"""Run this first: python -m scripts.check_apis
Calls each Sarvam product once and prints PASS or FAIL. Uses a small amount of credit."""
import base64, struct, zlib
from app import config, sarvam_api as sv


def png(size=64):
    raw = b"".join(b"\x00" + b"\xd0\x90\x30" * size for _ in range(size))
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))


def main():
    if not config.HAS_KEY:
        raise SystemExit("No key. Copy .env.example to .env and paste your SARVAM_API_KEY.")
    clip = {}
    uri = "data:image/png;base64," + base64.b64encode(png()).decode()

    def bulbul():
        clip["wav"] = sv.speak("Please add the tomatoes now.", "en-IN")
        return f"{len(clip['wav'])} bytes"

    checks = [
        ("Bulbul", bulbul),
        ("Saaras", lambda: sv.transcribe(clip["wav"], "en-IN")),
        ("Sarvam 105B", lambda: sv.chat_json('Reply with JSON only: {"ok": true}', "ping")),
        ("Sarvam Translate", lambda: sv.translate("Add the tomatoes now.", "kn-IN")),
        ("Token Factory vision", lambda: sv.see('What colour is this? JSON only: {"colour": str}', [uri])),
        ("Sarvam Prism", lambda: sv.step_done_probability("onions are golden brown", "onions golden")),
        ("Dictate", lambda: sv.dictate(clip["wav"], "en-IN")),
        ("Document AI", lambda: sv.read_document("test.png", png(256), "image/png") or "(job ran)"),
    ]
    for name, run in checks:
        try:
            print(f"PASS  {name}: {str(run())[:80]}")
        except Exception as e:
            print(f"FAIL  {name}: {type(e).__name__}: {str(e)[:250]}")
    print("Not checked here: Content Studio (test with a short video in the app), Voice Agents and Cowork "
          "(set up on the Sarvam dashboard, see README).")


if __name__ == "__main__":
    main()
