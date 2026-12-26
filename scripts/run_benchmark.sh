#!/usr/bin/env bash
# Runs every vision model in turn on the frozen items, then reports who is best at what.
#   bash scripts/run_benchmark.sh a100     # vLLM, part 2 of benchmark_vision.md (quality and speed)
#   bash scripts/run_benchmark.sh mac      # llama.cpp, part 1 (quality only)
# MODELS="gemma qwen" limits the run. "current" is today's gemma4 on Token Factory (needs the key in .env).
# A finished model is skipped and a stopped run resumes, so it is safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."
MACHINE="${1:-}"
case "$MACHINE" in
  a100) PART=2 ;;
  mac) PART=1 ;;
  *) echo "Use: bash scripts/run_benchmark.sh a100|mac"; exit 2 ;;
esac
MODELS="${MODELS:-gemma qwen muse minicpm current}"
PORT="${PORT:-8080}"; URL="http://localhost:$PORT/v1"
VLLM="${VLLM:-$HOME/vllm-env/bin/vllm}"; VLM="${VLM:-$HOME/vlm}"
LOGS="bench/results/part$PART/logs"; mkdir -p "$LOGS"
SERVER=""
stop_server() { if [ -n "$SERVER" ]; then kill "$SERVER" 2>/dev/null || true; wait "$SERVER" 2>/dev/null || true; SERVER=""; sleep 5; fi; }
trap stop_server EXIT

model_id() {
  case "$MACHINE:$1" in
    a100:gemma) echo google/gemma-4-26B-A4B-it ;;
    a100:qwen) echo Qwen/Qwen3.8-27B ;;
    a100:muse) echo meta-models/Muse-Glimmer-1.5-30B ;;
    a100:minicpm) echo openbmb/MiniCPM-V-4.7-35B-A3B ;;
    mac:gemma) echo gemma-4-26b ;;
    mac:qwen) echo qwen3.8-27b ;;
    mac:muse) echo muse-glimmer-1.5 ;;
    mac:minicpm) echo minicpm-v-4.7 ;;
    *) echo "Unknown model: $1" >&2; return 1 ;;
  esac
}

start_server() {   # the flags are the ones in benchmark_vision.md, sections 11 and 12
  local common
  if [ "$MACHINE" = a100 ]; then
    common=(--max-model-len 8192 --max-num-seqs 1 --gpu-memory-utilization 0.92 --port "$PORT")
    case "$1" in
      gemma) set -- --reasoning-parser gemma4 --limit-mm-per-prompt '{"image": 3, "audio": 0}' --mm-processor-kwargs '{"max_soft_tokens": 1120}' ;;
      qwen) set -- --reasoning-parser qwen3 --limit-mm-per-prompt '{"image": 3, "video": 0}' --mm-processor-kwargs '{"images_kwargs": {"min_pixels": 1048576, "max_pixels": 2097152}}' ;;
      muse) set -- --reasoning-parser muse_glimmer --generation-config auto --limit-mm-per-prompt '{"image": 3, "video": 0}' --mm-processor-kwargs '{"images_kwargs": {"max_image_tokens": 2048}}' --default-chat-template-kwargs '{"reasoning_effort": "low"}' ;;
      minicpm) set -- --limit-mm-per-prompt '{"image": 3, "video": 0}' --mm-processor-kwargs '{"downsample_mode": "4x"}' ;;
    esac
    "$VLLM" serve "$ID" "$@" "${common[@]}" >"$LOGS/$NAME.server.log" 2>&1 &
  else
    common=(--alias "$ID" -c 8192 -np 1 --cache-ram 0 -b 2048 -ub 2048 -ngl all --port "$PORT")
    case "$1" in
      gemma) set -- -m "$VLM/gemma/gemma-4-26B_q4_0-it.gguf" --mmproj "$VLM/gemma/gemma-4-26B-it-mmproj.gguf" --image-min-tokens 1000 --image-max-tokens 1120 ;;
      qwen) set -- -m "$VLM/qwen/Qwen3.8-27B-UD-Q3_K_XL.gguf" --mmproj "$VLM/qwen/mmproj-F16.gguf" --image-min-tokens 1024 --image-max-tokens 2048 ;;
      muse) set -- -m "$VLM/muse/Muse-Glimmer-1.5-30B-UD-IQ3_M.gguf" --mmproj "$VLM/muse/mmproj-Muse-Glimmer-1.5-30B-Q8_0.gguf" --image-max-tokens 2048 --chat-template-kwargs '{"reasoning_effort":"low"}' ;;
      minicpm) set -- -m "$VLM/minicpm/MiniCPM-V-4_7-35B-A3B-IQ3_M.gguf" --mmproj "$VLM/minicpm/mmproj-model-f16-4x.gguf" ;;
    esac
    llama-server "$@" "${common[@]}" >"$LOGS/$NAME.server.log" 2>&1 &
  fi
  SERVER=$!
}

wait_ready() {   # the first start downloads the weights, so allow up to an hour
  for _ in $(seq 1 720); do
    curl -sf "http://localhost:$PORT/health" >/dev/null 2>&1 && return 0
    kill -0 "$SERVER" 2>/dev/null || return 1
    sleep 5
  done
  return 1
}

python -m scripts.bench_vision selftest
if [ ! -f bench/items/items.jsonl ]; then
  if [ "$MACHINE" = a100 ] && [ "${BUILD:-}" != 1 ]; then
    echo "Copy bench/items/ from the Mac unchanged, so both parts use the same items."
    echo "If this machine is the only one, run again with BUILD=1."
    exit 1
  fi
  python -m scripts.bench_vision build
  echo; echo "Now open bench/items/contact.html, check every item by eye (drop wrong ones), and run this again."
  exit 0
fi
if curl -sf "http://localhost:$PORT/health" >/dev/null 2>&1; then
  echo "A server is already running on port $PORT. Stop it first, or set PORT."; exit 1
fi

FAILED=""
for NAME in $MODELS; do
  echo; echo "=== $NAME"
  if [ "$NAME" = current ]; then
    python -m scripts.bench_vision run --part "$PART" --name current --token-factory gemma4 || FAILED="$FAILED current"
    continue
  fi
  ID="$(model_id "$NAME")"
  start_server "$NAME"
  if ! wait_ready; then
    echo "$NAME did not start. See $LOGS/$NAME.server.log"; FAILED="$FAILED $NAME"; stop_server; continue
  fi
  if [ "$PART" = 2 ] && [ ! -f "bench/results/part2/$NAME.replay.jsonl" ]; then
    python -m scripts.bench_vision replay --name "$NAME" --url "$URL" --model "$ID" || FAILED="$FAILED $NAME(speed)"
  fi
  EXTRA=""; [ "$PART" = 2 ] && EXTRA="--extra"
  python -m scripts.bench_vision run --part "$PART" $EXTRA --name "$NAME" --url "$URL" --model "$ID" || FAILED="$FAILED $NAME"
  stop_server
done

[ -n "$FAILED" ] && echo "Did not finish:$FAILED. Fix and run again, or leave them out with MODELS=..."
python -m scripts.bench_vision score --part "$PART"
python -m scripts.bench_report --part "$PART"
