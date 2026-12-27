# Blender sources for the dish showcase

- `paneer_butter_masala_showcase.blend`: Blender 5.3. Scene `PBM_Photoreal` is the dish in Cycles; `PBM_Site` is the
  copy the showcase is rendered from (the hammered copper kadhai, gravy, paneer, onion, cashews, tomatoes, butter, spoon and dust).
- `pbm_h.py`: the shapes of the kadhai and the gravy surface (used to place things on the inside of the pan).
- `pbm_site.py`: builds `PBM_Site`, sets each frame of the five steps (`state(i)`, 0 to 120) and renders them (`render_seq`).

To render the frames again, open the file, put both scripts in Blender's temporary folder (or on `sys.path`), then in the
Python console:

```python
import pbm_site
pbm_site.seq_setup()
pbm_site.render_seq(0, 120, "/path/to/frames/")
```

The page uses the frames as WebP at quality 70 (`static/showcase/paneer-butter-masala/frames/`) and the cut-outs as WebP with
transparency (`assets/`).
