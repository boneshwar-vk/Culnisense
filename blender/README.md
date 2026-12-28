# Blender sources for the dish showcase

- `paneer_butter_masala_showcase.blend`: Blender 5.3. Scene `PBM_Photoreal` is the paneer butter masala in Cycles; `PBM_Site` is
  the copy the paneer step preview is rendered from; `PBM_Menu` holds the lights and camera the other dishes are built under.
- `pbm_h.py`: the shapes of the kadhai and the gravy surface.
- `pbm_site.py`: builds `PBM_Site`, sets each frame of the five paneer steps (`state(i)`, 0 to 120) and renders them.
- `pbm_menu.py`: the vessels (bowl, plate, katori, cup, glass), 33 ingredients (`ING`) and the 10 other dishes (`DISHES`), each
  built from code and rendered with a transparent background (`render_ing`, `render_dish`).
- `static/xr/kitchen.glb`: the pan, spoon and ingredients of the mixed reality page, exported from these shapes with the pan's
  radius as 1; its materials are set in `static/xr/stage.js`.
- `pbm_tea.py`: the steel saucepan for tea and its four steps (`state(i)`, 0 to 96).
- `tea_pans.py`: the four liquids of tea for its dish page (boiling water, black tea, froth, finished tea), rendered with `bpy` alone;
  `tea_sheets.py` puts them into the copper pan and writes the picture sheets of `static/landing/tea/`.

Put the scripts on Blender's `sys.path` (or in its temporary folder), open the file, then in the Python console:

```python
import pbm_site, pbm_menu, pbm_tea
pbm_site.seq_setup(); pbm_site.render_seq(0, 120, "/path/paneer/")      # paneer steps
pbm_menu.setup(); pbm_menu.render_dish("dal-tadka"); pbm_menu.render_ing("tomato")
pbm_tea.setup(); pbm_tea.render(0, 96, "/path/tea/")                     # tea steps
```

`pbm_menu.OUT` is where the dishes and ingredients are written. The pages use the frames as WebP at quality 70 and the
cut-outs as WebP with transparency, in `static/showcase/`.
