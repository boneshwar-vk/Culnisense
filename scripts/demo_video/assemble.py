"""Join the rendered loops into the sample video, with a 1.5 s crossfade at each change, and write tea.json."""
import json, subprocess, sys
from pathlib import Path
OUT = Path(__file__).resolve().parent / "out"
(OUT / "f").mkdir(parents=True, exist_ok=True)
FADE = 1.5
D = str(OUT)
# state, the time it starts showing
PLAN = [("still", 0), ("simmer", 4), ("boil", 14), ("leaves", 26), ("brown", 36), ("milk", 48), ("froth", 58), ("low", 74)]
END = 92
cmd, filt, prev = ["ffmpeg", "-v", "error", "-y"], [], "0:v"
for k, (state, start) in enumerate(PLAN):
    stop = PLAN[k + 1][1] if k + 1 < len(PLAN) else END
    length = stop - start + (FADE if k + 1 < len(PLAN) else 0)
    cmd += ["-stream_loop", "-1", "-framerate", "8", "-i", f"{D}/f/{state}_%02d.jpg"]
    filt.append(f"[{k}:v]trim=duration={length},fps=24,format=yuv420p,setpts=PTS-STARTPTS[s{k}]")
for k in range(1, len(PLAN)):
    a = "s0" if k == 1 else f"x{k - 1}"
    filt.append(f"[{a}][s{k}]xfade=transition=fade:duration={FADE}:offset={PLAN[k][1]}[x{k}]")
cmd += ["-filter_complex", ";".join(filt), "-map", f"[x{len(PLAN) - 1}]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", f"{D}/tea.tmp.mp4"]
subprocess.run(cmd, check=True)
subprocess.run(["mv", f"{D}/tea.tmp.mp4", f"{D}/tea.mp4"], check=True)
demo = {"recipe": "tea", "video": "/static/demo/tea.mp4", "hold": 4, "check": [0, 3.7],
        "steps": [[0, 25.7], [26, 47.7], [48, 71.7], [72, 91.7]],
        "ready_from": [16, 38, 60, 76],
        "note": "Rendered in Blender. Each part shows the step not yet done, then done; ready_from is when 'done' is fully shown."}
json.dump(demo, open(f"{D}/tea.json", "w"), indent=1)
print(f"Copy {D}/tea.mp4 and {D}/tea.json to static/demo/")
print(json.dumps(demo))
