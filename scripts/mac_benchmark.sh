#!/usr/bin/env bash
# The whole vision benchmark on a Mac, with one command:
#     bash scripts/mac_benchmark.sh
# It installs what is missing, gets public cooking pictures, asks you to check their labels,
# downloads the models, runs them one at a time and opens the result. Safe to run again.
#     MODELS="gemma current" bash scripts/mac_benchmark.sh    # fewer models, less downloading
set -euo pipefail
cd "$(dirname "$0")/.."
VLM="${VLM:-$HOME/vlm}"
MODELS="${MODELS:-gemma qwen muse minicpm current}"
say() { echo; echo "=== $*"; }
stop() { echo "$*" >&2; exit 1; }

[ "$(uname -s)" = Darwin ] && [ "$(uname -m)" = arm64 ] || stop "This needs a Mac with Apple silicon."
GB=$(( $(sysctl -n hw.memsize) / 1073741824 ))
say "This Mac has $GB GB of memory"
if [ "$GB" -lt 24 ]; then
  echo "The four open models need 24 GB, so only the current model (through Sarvam) will be tested."
  MODELS=current
fi
if [[ " $MODELS " == *" current "* ]] && ! grep -qE '^SARVAM_API_KEY=.{8,}' .env 2>/dev/null && [ -z "${SARVAM_API_KEY:-}" ]; then
  echo "No SARVAM_API_KEY in .env, so the current model is left out."
  MODELS=$(echo " $MODELS " | sed 's/ current / /' | xargs)
fi
[ -n "$MODELS" ] || stop "Nothing to run. Put SARVAM_API_KEY in .env and run again."
LOCAL=$(echo " $MODELS " | sed 's/ current / /' | xargs)

say "Installing what is missing"
command -v brew >/dev/null || stop "Install Homebrew first, from https://brew.sh, then run this again."
command -v ffmpeg >/dev/null || brew install ffmpeg
if [ -n "$LOCAL" ] && ! command -v llama-server >/dev/null; then
  brew install --HEAD llama.cpp
fi
PY=""
for p in python3.13 python3.12 python3.11 python3.10 python3; do
  if command -v $p >/dev/null && $p -c 'import sys; sys.exit(sys.version_info < (3, 10))'; then PY=$p; break; fi
done
[ -n "$PY" ] || { brew install python@3.12; PY=python3.12; }
[ -d "$VLM/venv" ] || $PY -m venv "$VLM/venv"
# shellcheck disable=SC1091
source "$VLM/venv/bin/activate"
python -m pip install -q -r requirements.txt numpy pillow opencv-python-headless requests huggingface_hub
python -m scripts.bench_vision selftest

if [ ! -f bench/items/items.jsonl ]; then
  if [ ! -f bench/labels.csv ] && [ ! -f bench/labels_public.csv ]; then
    say "Getting public cooking pictures"
    python scripts/fetch_public.py fetch commons || echo "Wikimedia refused some pictures. Carrying on."
    python scripts/fetch_public.py fetch cc4d || echo "CaptainCook4D did not work. Carrying on."
    say "Your turn: check the labels in the browser, then press Save"
    python -m scripts.review_pictures
    python scripts/fetch_public.py export
  fi
  say "Building the test items"
  python -m scripts.bench_vision build
  open bench/items/contact.html
  echo "Check that every expected answer is plainly true."
  read -r -p "Type the ids of wrong items (like q0012 q0044), or just press Enter: " WRONG
  # shellcheck disable=SC2086
  [ -z "$WRONG" ] || python -m scripts.bench_vision drop $WRONG
fi

get() {   # folder, one file that must end up there, then hf download arguments
  [ -f "$VLM/$1/$2" ] && return 0
  local folder="$1"; shift 2
  hf download "$@" --local-dir "$VLM/$folder"
}
for m in $LOCAL; do
  say "Getting $m (14 to 17 GB the first time)"
  case "$m" in
    gemma) get gemma gemma-4-26B-it-mmproj.gguf google/gemma-4-26B-A4B-it-qat-q4_0-gguf ;;
    qwen) get qwen mmproj-F16.gguf unsloth/Qwen3.8-27B-GGUF --include "*UD-Q3_K_XL*" --include "mmproj-F16.gguf" ;;
    muse) get muse mmproj-Muse-Glimmer-1.5-30B-Q8_0.gguf unsloth/Muse-Glimmer-1.5-30B-GGUF --include "*UD-IQ3_M*" --include "mmproj*Q8_0*" ;;
    minicpm) get minicpm mmproj-model-f16-4x.gguf openbmb/MiniCPM-V-4.7-35B-A3B-gguf --include "MiniCPM-V-4_7-35B-A3B-IQ3_M.gguf" --include "mmproj-model-f16-4x.gguf" ;;
    *) stop "Unknown model: $m" ;;
  esac || echo "$m did not download."
done

say "Running the models. Plug the Mac in and close other apps."
MODELS="$MODELS" VLM="$VLM" caffeinate -i bash scripts/run_benchmark.sh mac
open bench/results/part1/winners.md 2>/dev/null || true
say "Done. The result is above and in bench/results/part1/winners.md"
