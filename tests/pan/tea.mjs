// A tea pan (a small saucepan with one long handle) as a Quest 3's left camera would see it, rendered in Blender: three pans, four views each.
// The vision model's box is a little wrong each time, and in half of the runs the handle has slipped into it. Is the ring still on the rim?
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../../static/xr/panfind.js', import.meta.url), 'utf8'), F = await import('data:text/javascript,' + encodeURIComponent(src));
const views = JSON.parse(readFileSync(new URL('truth.json', import.meta.url))), t = views[0], out = {};
for (const [name, r, angle] of [['a', 0.07, -10], ['b', 0.06, 200], ['c', 0.09, -80]]) {
  const pictures = views.map((_, i) => { const g = readFileSync(new URL(`tea/${name}${i}.gray`, import.meta.url)), px = new Uint8Array(g.length * 4); g.forEach((v, k) => px.fill(v, k * 4, k * 4 + 3)); return F.edges(px, 320, 240); });
  const a = angle * Math.PI / 180, rim = Array.from({ length: 60 }, (_, i) => [t.x + r * Math.cos(i * 0.10472), t.y, t.z + r * Math.sin(i * 0.10472)]), tip = [t.x + 2.2 * r * Math.cos(a), t.y, t.z - 2.2 * r * Math.sin(a)];
  for (const handle of [false, true]) for (const seed of [7, 11, 23]) {
    let wob = seed; const wobble = () => { wob = wob * 16807 % 2147483647; return (wob / 2147483647 - 0.5) * 0.016; };
    const boxes = views.map((h, i) => { const c = F.cameraOf(h, 320, 240), p = [...rim, ...(handle && i !== 2 ? [tip] : [])].map(q => F.project(c, q)), u = p.map(q => q[0] / 320), v = p.map(q => q[1] / 240); return [Math.min(...v), Math.min(...u), Math.max(...v), Math.max(...u)].map(k => k + wobble()); });
    let y = t.y - 0.05, off = [0.8, -0.6], g; for (let k = 0; k < 3; k++) { const ls = views.map((h, i) => { const cam = F.cameraOf(h, 320, 240, { off }), c = process.argv[2] ? (b => b && F.snap(pictures[i], cam, b))(F.fromBox(cam, boxes[i], y)) : F.told(pictures[i], cam, boxes[i], y); return c && { ...c, cam: cam.p, head: h }; }).filter(Boolean); g = F.gather(ls, y, off); if (!g) break; off = g.off; y = g.y; }
    const e = g ? { place: Math.hypot(g.x - t.x, g.y - t.y, g.z - t.z), size: Math.abs(g.r - r) } : { place: 9, size: 9 }, key = name + (handle ? ' handle' : ''); out[key] = { place: Math.max(e.place, out[key]?.place || 0), size: Math.max(e.size, out[key]?.size || 0) };
  }
  const cam = F.cameraOf(t, 320, 240), f = F.follow(pictures[0], cam, { x: t.x + 0.03, y: t.y, z: t.z - 0.02, r }); out[name + ' followed'] = { place: Math.hypot(f.x - t.x, f.z - t.z), size: 0 };
}
console.log(JSON.stringify(out));
