// Four pictures of one pan, rendered in Blender as a Quest 3's left camera would see it from four places. Is the pan found where it stands?
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../../static/xr/panfind.js', import.meta.url), 'utf8'), F = await import('data:text/javascript,' + encodeURIComponent(src));
const truth = JSON.parse(readFileSync(new URL('truth.json', import.meta.url))), t = truth[0], looks = []; let y = t.p[1] - 0.5, near, best;
const pictures = truth.map((_, i) => { const g = readFileSync(new URL(i + '.gray', import.meta.url)), px = new Uint8Array(g.length * 4); g.forEach((v, k) => px.fill(v, k * 4, k * 4 + 3)); return F.edges(px, 320, 240); });
for (let round = 0; round < 3; round++) {
  looks.length = 0; truth.forEach((h, i) => { const cam = F.cameraOf(h, 320, 240), p = F.find(pictures[i], cam, y, near); if (p) looks.push({ ...p, cam: cam.p }); });
  best = F.agree(looks, y); if (!best) break; y = best.y; near = best;
}
const cam = F.cameraOf(t, 320, 240), back = F.follow(pictures[0], cam, { ...t, x: t.x + 0.03, z: t.z - 0.02 }), none = F.find(F.edges(new Uint8Array(320 * 240 * 4), 320, 240), cam, t.y);
// a camera that is not where we think: after the cook marks the pan, the error must be gone
let off = [2, -1.5]; for (let i = 0; i < 2; i++) { const c = F.cameraOf(t, 320, 240, { off }), d = F.correction(c, F.find(pictures[0], c, t.y, t), t); off = [off[0] + d[0], off[1] + d[1]]; }
// the same without anyone marking it: several looks give the pan and the angle of the camera together
let bad = [1.5, -1.5], cal; { let y = t.p[1] - 0.5, near; for (let k = 0; k < 3; k++) { const ls = truth.map((h, i) => { const cam = F.cameraOf(h, 320, 240, { off: bad }), p = F.find(pictures[i], cam, y, near); return p && { ...p, cam: cam.p, head: h }; }).filter(Boolean), a = F.agree(ls, y) || { x: ls[0].x, y, z: ls[0].z, r: ls[0].r }; cal = F.calibrate(ls, a, bad); bad = cal.off; y = cal.y; near = cal; } }
// the vision model gives a rough box round the rim in each picture, a little wrong each time, and the camera is not quite where we think
let wob = 7; const wobble = () => { wob = wob * 16807 % 2147483647; return (wob / 2147483647 - 0.5) * 0.024 }, boxes = truth.map(h => { const c = F.cameraOf(h, 320, 240), p = Array.from({ length: 60 }, (_, i) => F.project(c, [t.x + t.r * Math.cos(i * 0.10472), t.y, t.z + t.r * Math.sin(i * 0.10472)])), u = p.map(q => q[0] / 320), v = p.map(q => q[1] / 240); return [Math.min(...v), Math.min(...u), Math.max(...v), Math.max(...u)].map(a => a + wobble()); });
let told, o = [1.5, -1]; { let y = t.y - 0.08; for (let k = 0; k < 4; k++) { const ls = truth.map((h, i) => { const cam = F.cameraOf(h, 320, 240, { off: o }), c = F.fromBox(cam, boxes[i], y); return { ...F.snap(pictures[i], cam, c), cam: cam.p, head: h }; }); told = F.gather(ls, y, o); o = told.off; y = told.y; } }
console.log(JSON.stringify({ pointed: Math.hypot(told.x - t.x, told.y - t.y, told.z - t.z), pointedSize: Math.abs(told.r - t.r), calibrated: Math.hypot(cal.x - t.x, cal.z - t.z), angle: Math.hypot(...cal.off), miss: cal.miss, found: best && Math.hypot(best.x - t.x, best.z - t.z), height: best && Math.abs(best.y - t.y), size: best && Math.abs(best.r - t.r), followed: Math.hypot(back.x - t.x, back.z - t.z), learnt: Math.hypot(...off), nothing: none === null }));
