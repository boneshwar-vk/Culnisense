// Finds a round pan in a picture from the headset's camera, and says where its rim is in the room. No library, no network.
//
// The rim is a level circle in the room: x, y, z and a radius. We draw that circle into the picture as the camera would see it and ask how
// well it lies on edges that run the same way. The best circle wins. Turning the head shows it from two sides, and that gives the height.
//
// What the browser does not tell us about the camera was measured by others on a Quest 3 (facts, not their code):
//   73.9 degrees wide and tilted 11.8 degrees down: github.com/maximekduval/quest-room-lab
//   where each camera sits from the middle of the head: github.com/CravApp/quest-face-masks; how late the picture is: github.com/bquast/birdar
export const QUEST3 = { wide: 73.9, tilt: -11.8, left: [-0.032, -0.017, -0.062], right: [0.032, -0.017, -0.062], late: 60 };

const rot = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];

// The camera of a picture w by h: where it is, which way it looks. off: a small correction in degrees [sideways, up], learnt when the cook marks the pan.
export function cameraOf(head, w, h, { eye = 'left', off = [0, 0], rig = QUEST3 } = {}) {
  const s = Math.sin((rig.tilt + off[1]) * Math.PI / 360), c = Math.cos((rig.tilt + off[1]) * Math.PI / 360), s2 = Math.sin(off[0] * Math.PI / 360), c2 = Math.cos(off[0] * Math.PI / 360);
  const p = rot(head.q, rig[eye]); return { p: [head.p[0] + p[0], head.p[1] + p[1], head.p[2] + p[2]], q: mul(head.q, mul([0, s2, 0, c2], [s, 0, 0, c])), f: w / 2 / Math.tan(rig.wide * Math.PI / 360), w, h };
}
export function project(cam, P) {
  const [x, y, z, w] = cam.q, v = rot([-x, -y, -z, w], [P[0] - cam.p[0], P[1] - cam.p[1], P[2] - cam.p[2]]); if (v[2] > -0.05) return null;
  return [cam.w / 2 - cam.f * v[0] / v[2], cam.h / 2 + cam.f * v[1] / v[2]];
}
export const rayOf = (cam, u, v) => { const d = [(u - cam.w / 2) / cam.f, -(v - cam.h / 2) / cam.f, -1], l = Math.hypot(...d); return rot(cam.q, d.map(a => a / l)); };

// Edges at three sizes: the coarse one is forgiving, the fine one is exact.
export function edges(rgba, w, h) {
  let g = new Float32Array(w * h); for (let i = 0; i < g.length; i++) g[i] = 0.35 * rgba[i * 4] + 0.5 * rgba[i * 4 + 1] + 0.15 * rgba[i * 4 + 2];
  const levels = []; let W = w, H = h;
  for (let l = 0; l < 3; l++) {
    const b = new Float32Array(W * H), t = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) t[y * W + x] = (g[y * W + Math.max(0, x - 1)] + 2 * g[y * W + x] + g[y * W + Math.min(W - 1, x + 1)]) / 4;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) b[y * W + x] = (t[Math.max(0, y - 1) * W + x] + 2 * t[y * W + x] + t[Math.min(H - 1, y + 1) * W + x]) / 4;
    const gx = new Float32Array(W * H), gy = new Float32Array(W * H);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; gx[i] = b[i + 1] - b[i - 1]; gy[i] = b[i + W] - b[i - W]; }
    levels.push({ gx, gy, W, H, k: W / w }); if (l === 2) break;
    const W2 = W >> 1, H2 = H >> 1, n = new Float32Array(W2 * H2); for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) n[y * W2 + x] = b[y * 2 * W + x * 2]; g = n; W = W2; H = H2;
  }
  return levels;
}

// How well a circle lies on edges, 0 to 1. A quarter of it may be hidden (a hand, a spoon, steam) and is not counted against it.
export const LEAST = 0.55; const N = 60, RING = Array.from({ length: N }, (_, i) => [Math.cos(i * 6.28318 / N), Math.sin(i * 6.28318 / N)]), got = new Float32Array(N);
export function fit(level, cam, c, every = 1) {
  const { gx, gy, W, H, k } = level; let n = 0, all = 0;
  for (let i = 0; i < N; i += every) {
    all++; const [a, b] = RING[i], p = project(cam, [c.x + c.r * a, c.y, c.z + c.r * b]), o = p && project(cam, [c.x + c.r * 1.05 * a, c.y, c.z + c.r * 1.05 * b]); if (!o) continue;
    const u = p[0] * k, v = p[1] * k, iu = Math.round(u), iv = Math.round(v); if (iu < 2 || iv < 2 || iu > W - 3 || iv > H - 3) continue;
    let nx = o[0] - p[0], ny = o[1] - p[1]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const j = iv * W + iu, ex = gx[j], ey = gy[j], m = Math.hypot(ex, ey); got[n++] = Math.abs(ex * nx + ey * ny) / (m + 4) * Math.min(1, m / 14);
  }
  if (n < all * 0.6) return 0; const s = got.subarray(0, n).sort(); let t = 0; const from = Math.floor(n * 0.25); for (let i = from; i < n; i++) t += s[i]; return t / (n - from) * (0.7 + 0.3 * n / all);
}
function climb(level, cam, c, step, score = fit(level, cam, c)) {                // walk uphill in x, z and radius with ever smaller steps
  for (; step > 0.0008; step *= 0.6) for (let again = true, k = 0; again && k < 8; k++) { again = false; for (const [a, b, d] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, 1, 1], [0, -1, -1]]) { const t = { ...c, x: c.x + a * step, z: c.z + b * step, r: c.r + d * step }; if (t.r < 0.045 || t.r > 0.24) continue; const s = fit(level, cam, t); if (s > score) { score = s; c = t; again = true; } } }
  return { ...c, score };
}

export const KADHAI = [0.1, 0.2], SAUCEPAN = [0.05, 0.13];                      // radius of the rim in metres, smallest and largest
// Look for a pan near a point (x, z) at the height y. Without a point: near the middle of what the camera sees.
export function find(levels, cam, y, near, [least, most] = KADHAI, reach = 0.17) {
  if (!near) { const d = rayOf(cam, cam.w / 2, cam.h * 0.5), k = (y - cam.p[1]) / d[1]; if (!(k > 0.15 && k < 1.6)) return null; near = { x: cam.p[0] + d[0] * k, z: cam.p[2] + d[2] * k }; }
  const best = [], add = c => { best.push(c); best.sort((a, b) => b.score - a.score); if (best.length > 14) best.pop(); };
  for (let r = least; r <= most; r += 0.01) for (let x = -reach; x <= reach; x += 0.018) for (let z = -reach; z <= reach; z += 0.018) { const c = { x: near.x + x, y, z: near.z + z, r }, s = fit(levels[2], cam, c, 2); if (s > 0.2) add({ ...c, score: s }); }
  let top = null; for (const b of best) { const c = climb(levels[0], cam, climb(levels[1], cam, b, 0.008), 0.004); if (!top || c.score > top.score) top = c; }
  if (!top) return null;
  // The clearest circle can be the food, not the rim. The rim is outside it: take the largest good circle that holds it.
  let rim = null; const inside = top;
  for (let r = inside.r + 0.012; r <= Math.min(most * 1.1, inside.r + 0.095); r += 0.008) {
    let c = null; const go = Math.min(0.06, (r - inside.r) * 1.3); for (let x = -go; x <= go; x += 0.01) for (let z = -go; z <= go; z += 0.01) { const t = { x: inside.x + x, y, z: inside.z + z, r }, s = fit(levels[1], cam, t, 2); if (!c || s > c.score) c = { ...t, score: s }; }
    if (!c || c.score < 0.42) continue; c = climb(levels[0], cam, climb(levels[1], cam, c, 0.005), 0.003); if (c.r > inside.r + 0.008 && c.score > Math.max(0.7, inside.score * 0.75) && (!rim || c.score > rim.score - 0.06 && c.r > rim.r - 0.004)) rim = c;
  }
  const pan = rim || top; return pan.r > least * 0.98 ? pan : null;                              // a burner is smaller than any pan
}
// The vision model says where the rim is as a box in the picture: which level circle at the height y would fill that box? box: [top, left, bottom, right], 0 to 1.
// skip: sides of the box that are not believed (0 left, 1 top, 2 right, 3 bottom); r: the radius, if it is given. miss: how badly the other sides fit a level circle, as a part of its width.
export function fromBox(cam, box, y, skip = [], r0 = 0) {
  const want = [box[1] * cam.w, box[0] * cam.h, box[3] * cam.w, box[2] * cam.h], d = rayOf(cam, (want[0] + want[2]) / 2, (want[1] + want[3]) / 2), k = (y - cam.p[1]) / d[1]; if (!(k > 0.1 && k < 2.5)) return null;
  const filled = p => { const b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < N; i += 2) { const q = project(cam, [p[0] + p[2] * RING[i][0], y, p[1] + p[2] * RING[i][1]]); if (!q) return null; b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); } return b; };
  const off = p => { const b = filled(p); return b && [...b.map((v, i) => skip.includes(i) ? 0 : v - want[i]), r0 ? (p[2] - r0) * 1e4 : 0]; }; let p = [cam.p[0] + d[0] * k, cam.p[2] + d[2] * k, (want[2] - want[0]) / 2 / cam.f * k], r = off(p); if (!r) return null;
  for (let round = 0; round < 12; round++) {                              // least squares: four sides of a box, three things to find
    const J = [0, 1, 2].map(i => { const q = [...p]; q[i] += 1e-3; const m = off(q); return m ? m.map((v, n) => (v - r[n]) / 1e-3) : [0, 0, 0, 0, 0]; }), A = J.map((a, i) => [...J.map((b, j) => a.reduce((t, v, n) => t + v * b[n], 0) + (i === j ? 1e-6 : 0)), -a.reduce((t, v, n) => t + v * r[n], 0)]);
    for (let i = 0; i < 3; i++) for (let n = 0; n < 3; n++) if (n !== i) { const f = A[n][i] / A[i][i]; for (let j = i; j < 4; j++) A[n][j] -= f * A[i][j]; }
    const q = p.map((v, i) => v + A[i][3] / A[i][i]), m = off(q); if (!m || !q.every(Number.isFinite)) return null; const small = Math.hypot(...q.map((v, i) => v - p[i])) < 1e-5; p = q; r = m; if (small) break;
  }
  return p[2] > 0.04 && p[2] < 0.3 ? { x: p[0], y, z: p[1], r: p[2], score: 1, miss: Math.hypot(...r) / (want[2] - want[0]) } : null;
}
// The long handle of a tea pan can end up in the box, which is then no circle any more. Leave out one side at a time, or a
// corner, and take the circle that lies best on the edges.
export function told(levels, cam, box, y) {
  const all = fromBox(cam, box, y); if (all && all.miss < 0.05) return snap(levels, cam, all);
  let best = all && snap(levels, cam, all), most = best ? fit(levels[1], cam, best) + 0.12 : 0.4;       // another one must be clearly better
  const slack = 0.06 * (box[3] - box[1]), within = c => RING.every(([a, b]) => { const q = project(cam, [c.x + c.r * a, y, c.z + c.r * b]); return q && q[0] / cam.w > box[1] - slack && q[0] / cam.w < box[3] + slack && q[1] / cam.h > box[0] - slack * 1.4 && q[1] / cam.h < box[2] + slack * 1.4; });      // a round hob under the pan is outside the box
  const tries = [0, 2, 3, 1].map(side => fromBox(cam, box, y, [side])); for (const corner of [[2, 3], [0, 3], [0, 1], [1, 2]]) { let top = null; for (let r = 0.05; r < (all?.r ?? 0.2); r += 0.004) { const c = fromBox(cam, box, y, corner, r), v = c ? fit(levels[2], cam, c) + fit(levels[1], cam, c) : 0; if (v > (top?.v || 0)) top = { ...c, v }; } tries.push(top); }
  for (const c of tries) { const s = c && climb(levels[0], cam, climb(levels[1], cam, c, 0.01), 0.004), v = s && within(s) ? fit(levels[1], cam, s) : 0; if (v > most) { best = { ...s, score: 1 }; most = v; } }
  return best;
}
// From about where it is to exactly where it is, if there is a clear edge close by. Otherwise it is left as it was.
export function snap(levels, cam, c) {
  const before = fit(levels[1], cam, c), s = climb(levels[0], cam, climb(levels[1], cam, c, 0.006), 0.003);
  return s.score > Math.max(0.6, before + 0.03) && Math.hypot(s.x - c.x, s.z - c.z) < 0.02 && Math.abs(s.r - c.r) < 0.012 ? s : c;
}
// Looks that came from the model, together: the pan, its height and the camera's angle. A look that does not fit the others is left out.
export function gather(looks, y, off, size) {
  let use = [...looks], k = null;
  while (use.length > 1) {
    const s = settle(use, y) || { ...use[0], x: use.reduce((t, l) => t + l.x, 0) / use.length, z: use.reduce((t, l) => t + l.z, 0) / use.length, r: use.reduce((t, l) => t + l.r, 0) / use.length }; k = calibrate(use, s, off, size); if (!k) return null; if (k.miss < 1.4 || use.length < 4) break;
    const worst = use.map((_, i) => { const rest = use.filter((_, j) => j !== i), c = calibrate(rest, s, off, size); return c ? c.miss : 99; }); use.splice(worst.indexOf(Math.min(...worst)), 1);
  }
  if (!k) return null; const mid = [0, 1, 2].map(i => use.reduce((t, l) => t + l.cam[i], 0) / use.length); return { ...k, n: use.length, wide: Math.max(...use.map(l => Math.hypot(...l.cam.map((v, i) => v - mid[i])))) };
}
// Follow a pan we know: same size, not far from where it was.
export function follow(levels, cam, c, reach = 0.05) {
  let top = { ...c, score: fit(levels[1], cam, c) * 1.04 };
  for (let x = -reach; x <= reach; x += 0.01) for (let z = -reach; z <= reach; z += 0.01) { const t = { ...c, x: c.x + x, z: c.z + z }, s = fit(levels[1], cam, t); if (s > top.score) top = { ...t, score: s }; }
  for (let step = 0.005; step > 0.0008; step *= 0.6) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = { ...top, x: top.x + a * step, z: top.z + b * step }, s = fit(levels[0], cam, t); const now = fit(levels[0], cam, top); if (s > now) top = { ...t, score: s }; }
  return { ...top, score: fit(levels[0], cam, top) };
}

// The height. Each look gives a line from the camera through the middle of the rim; seen from different places the lines meet at the pan.
export function settle(looks, y) {
  if (looks.length < 3) return null; const mid = [0, 1, 2].map(i => looks.reduce((s, l) => s + l.cam[i], 0) / looks.length), wide = Math.max(...looks.map(l => Math.hypot(...l.cam.map((v, i) => v - mid[i]))));
  const at = h => { let x = 0, z = 0, r = 0; const p = looks.map(l => { const k = (l.cam[1] - h) / (l.cam[1] - l.y), q = [l.cam[0] + (l.x - l.cam[0]) * k, l.cam[2] + (l.z - l.cam[2]) * k, l.r * k]; x += q[0]; z += q[1]; r += q[2]; return q; }), n = looks.length; x /= n; z /= n; r /= n; return { x, y: h, z, r, spread: Math.sqrt(p.reduce((s, q) => s + (q[0] - x) ** 2 + (q[1] - z) ** 2 + (q[2] - r) ** 2, 0) / n) }; };
  if (wide < 0.04) return { ...at(y), wide };
  let top = at(y); for (let h = y - 0.12; h <= y + 0.12; h += 0.002) { const c = at(h), cost = c.spread + Math.abs(h - y) * 0.006; if (cost < (top.cost ?? top.spread)) top = { ...c, cost }; }
  return { ...top, wide };
}
// The same, but looks that disagree with the rest (the food taken for the rim, a hand in the way) are left out. Nothing until enough agree.
export function agree(looks, y) {
  let best = null; for (let i = 0; i < looks.length; i++) for (let j = i + 1; j < looks.length; j++) for (let k = j + 1; k < looks.length; k++) {
    const c = settle([looks[i], looks[j], looks[k]], y); if (!c || c.spread > 0.01) continue;
    const with_ = looks.filter(l => { const f = (l.cam[1] - c.y) / (l.cam[1] - l.y); return Math.hypot(l.cam[0] + (l.x - l.cam[0]) * f - c.x, l.cam[2] + (l.z - l.cam[2]) * f - c.z) < 0.015 && Math.abs(l.r * f - c.r) < 0.012; }); if (!best || with_.length > best.length) best = with_;
  }
  if (!best || best.length < 4) return null; const c = settle(best, y); return c.spread < 0.012 ? { ...c, looks: best.length, of: best } : null;
}
// All the looks at once. If our idea of the camera's angle is a little wrong, each look puts the pan in a slightly different place; the one
// pan and the one angle that explain them all are both found here. looks: what find gave, with the head it was seen from. Least squares.
export function calibrate(looks, start, off = [0, 0], { w = 320, h = 240, eye = 'left' } = {}) {
  const at = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [Math.cos(i * 0.7854), Math.sin(i * 0.7854)]), rim = (cam, c) => at.map(([a, b]) => project(cam, [c[0] + c[3] * a, c[1], c[2] + c[3] * b]));
  const seen = looks.map(l => rim(cameraOf(l.head, w, h, { eye, off }), [l.x, l.y, l.z, l.r])); let p = [start.x, start.y, start.z, start.r, off[0], off[1]];
  const miss = p => { const out = []; looks.forEach((l, i) => { const now = rim(cameraOf(l.head, w, h, { eye, off: [p[4], p[5]] }), p); now.forEach((q, k) => { const o = seen[i][k]; for (const j of [0, 1]) { const d = q && o ? q[j] - o[j] : 20; out.push(d / Math.sqrt(1 + Math.abs(d) / 3)); } }); });
    out.push((p[4] - off[0]) * 1.5, (p[5] - off[1]) * 1.5, (p[1] - start.y) * 20); return out; };                       // without a reason to, the angle stays as it was
  const cost = r => r.reduce((a, v) => a + v * v, 0), step = [1e-3, 1e-3, 1e-3, 1e-3, 0.05, 0.05]; let r = miss(p), c = cost(r), damp = 1e-2;
  for (let round = 0; round < 25; round++) {
    const J = step.map((d, i) => { const q = [...p]; q[i] += d; const m = miss(q); return m.map((v, k) => (v - r[k]) / d); }), A = J.map((a, i) => [...J.map(b => a.reduce((t, v, k) => t + v * b[k], 0)), -a.reduce((t, v, k) => t + v * r[k], 0)]); A.forEach((a, i) => { a[i] *= 1 + damp; });
    for (let i = 0; i < 6; i++) { let m = i; for (let k = i + 1; k < 6; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k; [A[i], A[m]] = [A[m], A[i]]; if (Math.abs(A[i][i]) < 1e-12) return null; for (let k = 0; k < 6; k++) if (k !== i) { const f = A[k][i] / A[i][i]; for (let j = i; j < 7; j++) A[k][j] -= f * A[i][j]; } }
    const q = p.map((v, i) => v + A[i][6] / A[i][i]), rq = miss(q), cq = cost(rq); if (cq < c) { const small = c - cq < c * 1e-5; p = q; r = rq; c = cq; damp *= 0.3; if (small) break; } else { damp *= 8; if (damp > 1e6) break; }
  }
  return { x: p[0], y: p[1], z: p[2], r: p[3], off: [p[4], p[5]], miss: Math.sqrt(cost(r.slice(0, -3)) / (r.length - 3)) };       // miss: pixels, on average
}
// How far off our idea of the camera is, in degrees, once the cook has marked where the pan really is.
export function correction(cam, seen, marked) {
  const a = project(cam, [seen.x, seen.y, seen.z]), b = project(cam, [marked.x, marked.y, marked.z]); if (!a || !b) return [0, 0]; const d = 57.3 / cam.f, cap = v => Math.max(-6, Math.min(6, v)); return [cap((a[0] - b[0]) * d), cap((a[1] - b[1]) * d)];
}
