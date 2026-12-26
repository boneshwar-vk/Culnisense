"""One looping state of a saucepan making tea, seen from above like a phone camera. Usage: python scene.py STATE"""
import bpy, math, random, sys
from pathlib import Path
OUT = Path(__file__).resolve().parent / "out"
(OUT / "f").mkdir(parents=True, exist_ok=True)
STATE = sys.argv[-1]
# liquid colour, transmission, bubbles, bubble size, surface roughness, steam, leaves, froth, flame
P = {
 "still":   dict(col=(200, 205, 210), tr=1.0, bub=0,   bs=0,    wave=.004, steam=0,  leaves=0,  froth=0,   flame=1.0, level=.20),
 "simmer":  dict(col=(200, 205, 210), tr=1.0, bub=45,  bs=.025, wave=.010, steam=0,  leaves=0,  froth=0,   flame=1.0, level=.20),
 "boil":    dict(col=(200, 205, 210), tr=1.0, bub=150, bs=.070, wave=.045, steam=0, leaves=0,  froth=0,   flame=1.0, level=.20),
 "leaves":  dict(col=(150, 82, 34),   tr=.15, bub=110, bs=.060, wave=.040, steam=0,  leaves=90, froth=0,   flame=1.0, level=.20),
 "brown":   dict(col=(38, 16, 5),     tr=0, bub=140, bs=.070, wave=.045, steam=0, leaves=45, froth=0,   flame=1.0, level=.20),
 "milk":    dict(col=(176, 118, 74),  tr=0,   bub=12,  bs=.030, wave=.008, steam=0,  leaves=10, froth=0,   flame=1.0, level=.27),
 "froth":   dict(col=(196, 146, 102), tr=0,   bub=60,  bs=.050, wave=.030, steam=0, leaves=4,  froth=1.0, flame=1.0, level=.36),
 "low":     dict(col=(170, 116, 76),  tr=0,   bub=20,  bs=.030, wave=.012, steam=0,  leaves=6,  froth=.25, flame=.45, level=.28),
}[STATE]
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
N = 16                                                     # frames in one seamless loop
lin = lambda c: tuple(((v/255)/12.92 if v/255 <= .04045 else (((v/255)+.055)/1.055)**2.4) for v in c) + (1,)
def mat(name, col, rough=.5, metal=0, emit=None, es=0, alpha=1, tr=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(col); b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal; b.inputs["Alpha"].default_value = alpha
    b.inputs["Transmission Weight"].default_value = tr; b.inputs["IOR"].default_value = 1.33
    if emit:
        b.inputs["Emission Color"].default_value = lin(emit); b.inputs["Emission Strength"].default_value = es
    return m
def smooth(o):
    for p in o.data.polygons: p.use_smooth = True
    return o
def add(o, m): o.data.materials.append(m); return smooth(o)

steel = mat("steel", (150, 152, 158), .22, 1); dark = mat("dark", (22, 22, 22), .5, .3)
counter = mat("counter", (58, 52, 46), .7); grate = mat("grate", (15, 15, 15), .4, .6)
flame = mat("flame", (90, 170, 255), .4, emit=(90, 170, 255), es=6)
liquid = mat("liquid", P["col"], .12 if P["tr"] < .5 else .05, tr=P["tr"])
leafm = mat("leaf", (30, 18, 8), .6); froth_m = mat("froth", (214, 176, 132), .6)
bubm = mat("bubble", (240, 240, 240), .05, tr=.9)
steamm = mat("steam", (255, 255, 255), 1, alpha=.012)
for m in (steamm,): m.blend_method = "BLEND" if hasattr(m, "blend_method") else None

bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, -.32)); add(bpy.context.object, counter)
bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=1.7, depth=.06, location=(0, 0, -.28)); add(bpy.context.object, dark)
for a in range(4):                                         # pan support
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -.2), rotation=(0, 0, a * math.pi / 4))
    o = bpy.context.object; o.scale = (3.0, .07, .07); add(o, grate)
for i in range(28):                                        # flame ring, peeking out round the pan
    a = i / 28 * 2 * math.pi; r = 1.08
    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=.06, depth=.32 * P["flame"], location=(r * math.cos(a), r * math.sin(a), -.18))
    f = add(bpy.context.object, flame); f.rotation_euler = (-math.sin(a) * .35, math.cos(a) * .35, 0)
    for k in range(5):
        f.scale = (1, 1, 1 + .25 * math.sin(2 * math.pi * k / 4 + i)); f.keyframe_insert("scale", frame=1 + k * N // 4)
# saucepan
bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=1.0, depth=.04, location=(0, 0, -.08)); add(bpy.context.object, steel)
bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=1.0, depth=.62, end_fill_type='NOTHING', location=(0, 0, .23))
w = bpy.context.object; w.modifiers.new("s", "SOLIDIFY").thickness = .035; add(w, steel)
bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=.022, major_segments=128, location=(0, 0, .54)); add(bpy.context.object, steel)
bpy.ops.mesh.primitive_cube_add(size=1, location=(1.75, -.45, .42), rotation=(0, -.12, -.25))
h = bpy.context.object; h.scale = (1.4, .16, .07); add(h, dark)

# liquid surface, gently moving in a loop
lvl = P["level"]
bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=.965, depth=lvl + .06, location=(0, 0, (lvl - .06) / 2 - .06))
liq = add(bpy.context.object, liquid)
bpy.ops.mesh.primitive_circle_add(vertices=128, radius=.965, fill_type='NGON', location=(0, 0, lvl - .03))
top = bpy.context.object
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=40); bpy.ops.object.mode_set(mode='OBJECT')
add(top, liquid)
tex = bpy.data.textures.new("n", "CLOUDS"); tex.noise_scale = .25
emp = bpy.data.objects.new("drift", None); S.collection.objects.link(emp)
d = top.modifiers.new("d", "DISPLACE"); d.texture = tex; d.strength = P["wave"]; d.texture_coords = 'OBJECT'; d.texture_coords_object = emp
for k in range(N + 1):
    t = 2 * math.pi * k / N; emp.location = (.35 * math.cos(t), .35 * math.sin(t), 0); emp.keyframe_insert("location", frame=1 + k)
surf = lvl - .03

def cyc(o, prop, values, phase):
    """Keyframe a property through one loop, starting at a random point, so the loop is seamless."""
    for k in range(N + 1):
        setattr(o, prop, values((k / N + phase) % 1)); o.keyframe_insert(prop, frame=1 + k)
    for fc in (o.animation_data.action.fcurves if hasattr(o.animation_data.action, "fcurves") else []):
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'

for i in range(P["bub"]):                                  # bubbles that grow and burst
    r = .9 * math.sqrt(random.random()); a = random.random() * 2 * math.pi
    size = P["bs"] * random.uniform(.5, 1.3)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=1, location=(r * math.cos(a), r * math.sin(a), surf))
    b = add(bpy.context.object, bubm)
    cyc(b, "scale", lambda u, s=size: (s * math.sin(math.pi * u),) * 2 + (s * .7 * math.sin(math.pi * u),), random.random())
for i in range(P["leaves"]):                               # tea leaves swirling on the surface
    r0 = .85 * math.sqrt(random.random()); a0 = random.random() * 2 * math.pi
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, surf + .01)); l = add(bpy.context.object, leafm)
    l.scale = (random.uniform(.02, .05), random.uniform(.01, .025), .006); l.rotation_euler = (0, 0, random.random() * 6)
    cyc(l, "location", lambda u, r0=r0, a0=a0: (r0 * math.cos(a0 + 2 * math.pi * u), r0 * math.sin(a0 + 2 * math.pi * u), surf + .012), 0)
if P["froth"]:                                             # a foam layer that heaves up toward the rim
    for i in range(int(1500 * P["froth"])):
        r = .95 * math.sqrt(random.random()); a = random.random() * 2 * math.pi
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=1, location=(r * math.cos(a), r * math.sin(a), surf))
        f = add(bpy.context.object, froth_m); s = random.uniform(.018, .035) * (1.3 if r > .7 else 1)
        f.scale = (s, s, s * .6)
        cyc(f, "location", lambda u, x=r * math.cos(a), y=r * math.sin(a), ph=random.random(): (x, y, surf + .02 + .03 * math.sin(2 * math.pi * (u + ph))), 0)
for i in range(P["steam"]):                                # wisps drifting up
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=1, location=(0, 0, 0)); st = add(bpy.context.object, steamm)
    x0, y0, ph = random.uniform(-.6, .6), random.uniform(-.6, .6), random.random()
    cyc(st, "location", lambda u, x0=x0, y0=y0: (x0 + .2 * u, y0 - .1 * u, surf + .1 + 1.2 * u), ph)
    cyc(st, "scale", lambda u: (.25 + .4 * u,) * 3, ph)

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); S.collection.objects.link(cam)
cam.location = (0, -2.35, 3.3); cam.rotation_euler = (math.radians(35), 0, 0); cam.data.lens = 30; S.camera = cam
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "AREA")); S.collection.objects.link(sun)
sun.data.energy = 900; sun.data.size = 4; sun.location = (1.5, -1, 4); sun.rotation_euler = (math.radians(20), math.radians(15), 0)
fill = bpy.data.objects.new("fill", bpy.data.lights.new("fill", "AREA")); S.collection.objects.link(fill)
fill.data.energy = 300; fill.data.size = 5; fill.location = (-3, 2, 3); fill.rotation_euler = (math.radians(-40), math.radians(-30), 0)
wd = bpy.data.worlds.new("w"); S.world = wd; wd.use_nodes = True; wd.node_tree.nodes["Background"].inputs[1].default_value = .3

S.render.engine = "CYCLES"; S.cycles.samples = 8; S.cycles.use_denoising = True; S.cycles.device = "CPU"
S.render.resolution_x, S.render.resolution_y = 640, 480; S.render.image_settings.file_format = "JPEG"
S.render.image_settings.quality = 92; S.view_settings.view_transform = "AgX"; S.render.use_persistent_data = True
S.cycles.max_bounces = 6; S.cycles.transmission_bounces = 6
frames = [int(sys.argv[-2])] if sys.argv[-2].isdigit() else range(1, N + 1)
for fr in frames:
    S.frame_set(fr); S.render.filepath = str(OUT / "f" / f"{STATE}_{fr:02d}.jpg"); bpy.ops.render.render(write_still=True)
