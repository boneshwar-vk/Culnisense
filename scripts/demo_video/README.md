# The sample tea video

`static/demo/tea.mp4` is rendered in Blender, not filmed. It lets anyone try the whole recipe without a stove,
while the real vision model judges every frame.

```bash
pip install bpy                     # Blender as a Python module (Python 3.13)
for s in still simmer boil leaves brown milk froth low; do python scene.py all $s; done   # about 20 minutes on 2 cores
python assemble.py                  # needs ffmpeg; writes out/tea.mp4 and out/tea.json
```

Each state is a 2-second seamless loop. `assemble.py` joins them with crossfades and writes `tea.json`: one part per
step of the tea recipe, each showing the step not yet done and then done. While the app is on a step, only that part plays,
and its last seconds repeat until the app moves on.

To use real footage instead, film each step and write `tea.json` the same way.
