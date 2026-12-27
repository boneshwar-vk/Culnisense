// Cook a dish in mixed reality (Meta Quest 3, in its own browser), or look at it in 3D on any screen.
// Table: a 3D pan on your table. Real pan: your own pan, with the ingredients floating behind it and the headset's cameras watching it.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createStage, RIM } from './stage.js';

const RECIPE = 'paneer-butter-masala', $ = s => document.querySelector(s), SESSION = crypto.randomUUID();
const { lerp, clamp, damp } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const GOLD = 0xffc04a, RED = 0xff2a14, GREEN = 0x9be36a;

// The five steps of the recipe, cut into moments. add: it drops in. stir: turns of the spoon. look: the pan is judged.
const BEATS = [
  { s: 0, add: 'butter', label: '1 tbsp butter', then: 'butter' }, { s: 0, add: 'onion', label: '1 onion, sliced', then: 'onion' }, { s: 0, add: 'cashew', label: '10 cashews', then: 'cashew' },
  { s: 0, stir: 2 }, { s: 0, look: 1, then: 'fried' },
  { s: 1, add: 'paste', label: '1 tsp ginger garlic paste', then: 'paste' }, { s: 1, add: 'tomato', label: '4 tomatoes', then: 'tomato' }, { s: 1, add: 'salt', label: 'Salt', then: 'salt', pour: 0xffffff },
  { s: 1, stir: 2 }, { s: 1, look: 1, then: 'soft' },
  { s: 2, blend: 1, then: 'lift' },
  { s: 3, add: 'butter2', label: '1 tbsp butter', then: 'butter' }, { s: 3, add: 'powder', label: '1 tsp Kashmiri chilli powder', then: 'powder', pour: 0xb3150a }, { s: 3, add: 'gravy', label: 'The blended gravy', then: 'gravy', pour: 0xb93c0a },
  { s: 3, stir: 2 }, { s: 3, look: 1, then: 'thick' },
  { s: 4, add: 'paneer', label: '200 g paneer', then: 'paneer' }, { s: 4, add: 'garam', label: 'Half tsp garam masala', then: 'garam', pour: 0x5a3418 }, { s: 4, add: 'cream', label: '3 tbsp cream', then: 'cream', pour: 0xfff3dc },
  { s: 4, stir: 1.5, then: 'mixed' }, { s: 4, look: 1 }, { s: 4, end: 1, then: 'serve' }
];
const X = window.culnisenseXR = { real: false, phase: 'preview', beat: 0, recipe: null, lang: 'en-IN', want: 'en-IN', paused: false, warn: null, turned: 0, watching: '', R: 0.16 };

// ---- the scene ----
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
renderer.xr.enabled = true; renderer.xr.setFramebufferScaleFactor(1.15); $('#stage').append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.01, 30), pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.75;
const key = new THREE.DirectionalLight(0xffe0b0, 2.2); key.position.set(-1, 2.2, 1.2); const rim = new THREE.DirectionalLight(0xffa060, 1.4); rim.position.set(1.2, 1, -1.6); scene.add(key, rim);
const root = new THREE.Group(), unit = new THREE.Group(); root.add(unit); scene.add(root);       // root: metres, at the foot of the pan. unit: pan radii
let stage;

// ---- the gold line on the rim: how far the stirring is, and red when something is wrong ----
class Circle extends THREE.Curve { getPoint(t, p = V()) { const a = t * 6.28318 + Math.PI / 2; return p.set(Math.cos(a), 0, Math.sin(a)); } }
const line = (r, color, opacity) => new THREE.Mesh(new THREE.TubeGeometry(new Circle(), 120, r, 8, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
const rimLine = line(0.007, GOLD, 0.35), rimDone = line(0.017, GOLD, 1), rimTotal = rimDone.geometry.index.count;
rimLine.position.y = rimDone.position.y = RIM + 0.03; rimDone.scale.setScalar(1.03); unit.add(rimLine, rimDone);
const dot = (color, size) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); return s; };
const comet = Array.from({ length: 14 }, (_, i) => { const s = dot(GOLD, 0.2 * (1 - i / 16)); s.material.opacity = 0.9 * (1 - i / 14); unit.add(s); return s; });
const halo = dot(GOLD, 1.2); halo.material.opacity = 0; unit.add(halo);

// ---- words in the air ----
const FONT = '"Laila","Noto Sans","Noto Sans Devanagari","Noto Sans Tamil","Noto Sans Kannada",sans-serif';
function sign(w, h, px) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = 5;
  m.userData = { key: '', draw(k, paint) { if (this.key === k) return; this.key = k; const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); paint(g, c.width, c.height); t.needsUpdate = true; }, w, h }; return m;
}
const round = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
function wrap(g, text, width) { const out = []; let l = ''; for (const w of String(text).split(/\s+/)) { if (l && g.measureText(l + ' ' + w).width > width) { out.push(l); l = w; } else l = l ? l + ' ' + w : w; } if (l) out.push(l); return out; }
const card = sign(0.5, 0.25, 1280), tag = sign(0.24, 0.05, 640); root.add(card, tag);
const button = (name, text, w) => { const b = sign(w, 0.052, Math.round(w * 2600)); b.userData.name = name; b.userData.text = text; b.userData.hot = 0; root.add(b); return b; };
const buttons = [button('back', 'Back', 0.095), button('next', 'Next', 0.17), button('exit', 'Close', 0.095)];
function paintButton(b, text, main) {
  b.userData.draw([text, main, b.userData.hot > 0.5].join(), (g, w, h) => {
    round(g, 4, 4, w - 8, h - 8, h / 2); g.fillStyle = main ? (b.userData.hot > 0.5 ? '#ffd67a' : '#e3a93b') : b.userData.hot > 0.5 ? 'rgba(80,58,42,.96)' : 'rgba(30,22,17,.88)'; g.fill(); if (!main) { g.strokeStyle = 'rgba(243,230,211,.4)'; g.lineWidth = 3; g.stroke(); }
    g.fillStyle = main ? '#241507' : '#f3e6d3'; g.font = `600 ${h * 0.42}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
  });
}
function paintCard() {
  const b = BEATS[X.beat], step = X.recipe && X.recipe.steps[b.s], place = X.phase === 'place' || X.phase === 'size';
  let small = '', big = '', low = '', color = '#e3a93b';
  if (X.phase === 'place') { small = X.real ? 'Your pan' : 'Your table'; big = X.real ? 'Point at the middle of your pan and pinch' : 'Point at a clear spot on the table and pinch'; }
  else if (X.phase === 'size') { small = 'Your pan'; big = 'Now point at the rim of the pan and pinch'; }
  else if (X.near) { small = 'Too close'; big = 'Lean back from the pan'; color = '#ff6a4d'; }
  else if (X.warn) { small = 'Careful'; big = X.warn.text; low = X.warn.low || ''; color = '#ff6a4d'; }
  else if (X.paused) { small = 'Paused'; big = X.real ? 'Nobody is watching the pan' : 'Say resume, or press Next'; }
  else if (b.end) { small = X.recipe ? X.recipe.name : ''; big = 'Dinner is ready'; low = X.real ? 'Check that the stove is off.' : ''; }
  else {
    small = `Step ${b.s + 1} of 5`; big = step ? step.say : '';
    low = b.add ? (X.real ? `Add: ${b.label}` : renderer.xr.isPresenting ? 'Pinch it to drop it in' : 'Click it to drop it in') : b.stir ? (X.real ? 'Stir, and follow the light' : renderer.xr.isPresenting ? 'Move your hand round the pan to stir' : 'Drag in circles over the pan to stir') : b.blend ? (X.real ? 'Take the headset off to lift and blend. Never blend it boiling hot.' : 'Cooling and blending') : step && step.cue ? 'Look for: ' + step.cue : '';
  }
  const status = X.real && !place && !b.end ? X.watching : '';
  card.userData.draw([small, big, low, color, status, X.beat].join('|'), (g, w, h) => {
    round(g, 6, 6, w - 12, h - 12, 54); g.fillStyle = 'rgba(23,17,13,.86)'; g.fill(); g.strokeStyle = X.warn || X.near ? '#ff4a2e' : 'rgba(227,169,59,.35)'; g.lineWidth = X.warn || X.near ? 10 : 4; g.stroke();
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = color; g.font = `600 40px ${FONT}`; g.fillText(small, 64, 88);
    let size = 74, lines; do { g.font = `700 ${size}px ${FONT}`; lines = wrap(g, big, w - 128); size -= 6; } while (lines.length > 3 && size > 40);
    g.fillStyle = '#f7ead8'; lines.forEach((l, i) => g.fillText(l, 64, 170 + i * (size + 12))); let y = 170 + lines.length * (size + 12) + 6;
    g.font = `500 42px ${FONT}`; g.fillStyle = '#ffd38a'; wrap(g, low, w - 128).slice(0, 2).forEach(l => { g.fillText(l, 64, y); y += 52; });
    if (status) { g.font = `500 34px ${FONT}`; g.fillStyle = '#c3b29c'; g.fillText(status, 64, h - 74, w - 128); }
    if (!place) for (let i = 0; i < 5; i++) { round(g, 64 + i * 92, h - 48, 80, 10, 5); g.fillStyle = i < b.s || b.end ? '#e3a93b' : i === b.s ? '#ffd38a' : 'rgba(243,230,211,.2)'; g.fill(); }
  });
  paintButton(buttons[0], 'Back'); paintButton(buttons[2], 'Close');
  paintButton(buttons[1], X.warn ? 'It is fine now' : X.paused ? 'Resume' : b.end ? 'Again' : b.add ? (X.real ? 'Added' : 'Drop it in') : b.stir ? (X.real ? 'Stirred' : 'Stir for me') : 'Next', true);
  const t = $('#say2d'); if (t) { t.querySelector('small').textContent = small; t.querySelector('b').textContent = big; t.querySelector('span').textContent = low; $('#next').textContent = buttons[1].userData.key.split(',')[0]; }
}

// ---- small sounds, made here ----
const Sound = (() => {
  let c, sizzle; const quiet = 0.0001;
  const tone = (f, to, len, vol, type = 'sine', wait = 0) => { if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + wait; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(quiet, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len); };
  return {
    start() {
      if (c) return; c = new (window.AudioContext || window.webkitAudioContext)(); c.resume();
      const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.02 ? 1 : 0.35);
      const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = n; s.loop = true; f.type = 'highpass'; f.frequency.value = 3800; sizzle = c.createGain(); sizzle.gain.value = 0; s.connect(f).connect(sizzle).connect(c.destination); s.start();
    },
    fry(v) { if (c) sizzle.gain.setTargetAtTime(v, c.currentTime, 0.4); },
    plop() { tone(520, 140, 0.16, 0.12); }, tick() { tone(900, 700, 0.06, 0.04); }, good() { tone(660, 660, 0.25, 0.06); tone(990, 990, 0.4, 0.06, 'sine', 0.12); }
  };
})();

// ---- the server: the same calls as the app ----
async function api(path, opts = {}) {
  if (opts.json) opts = { ...opts, method: 'POST', body: JSON.stringify(opts.json), headers: { 'Content-Type': 'application/json' } };
  const res = await fetch(path, { ...opts, signal: AbortSignal.timeout(opts.wait || 20000), headers: { ...opts.headers, 'X-Session': SESSION } }), data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'No answer'), { status: res.status }); return data;
}
let voiceOn = false, turnOf = 0, saidLast = '';
async function say(text, { urgent = false, english = true } = {}) {      // english: app words, which the server translates
  if (!voiceOn || !text) return;
  const mine = ++turnOf; saidLast = text;
  try { const out = await api('/api/speak', { wait: urgent ? 6000 : 20000, json: { lang: X.lang, text, translate: english } }); if (mine !== turnOf) return; Voice.stop(); await Voice.play(out.audio); }
  catch (_) { if (urgent) Voice.alarm(); }                               // a warning is heard even when speech fails
}
async function speakLanguage(code) {
  X.want = code; if (code === X.lang && X.recipe) return;
  const r = await api(`/api/recipes/${RECIPE}?lang=${code}`, { wait: 60000 }).catch(() => null); if (r && X.want === code) { X.recipe = r; X.lang = code; }
}
async function heard(wav, whileSpeaking) {
  const f = new FormData(); f.append('audio', wav, 'speech.wav'); f.append('lang', X.want); f.append('step', BEATS[X.beat].s); f.append('recipe_id', RECIPE); f.append('eyes', X.eyes || ''); f.append('eyes_age', X.eyesAt ? Math.round((Date.now() - X.eyesAt) / 1000) : 99);
  const at = X.beat, out = await api('/api/listen', { method: 'POST', body: f, wait: 25000 }).catch(() => null); if (!out || out.intent === 'ignore') return;
  const i = out.intent; if (whileSpeaking && !['stop', 'wait', 'question'].includes(i)) return;
  if (out.detected) speakLanguage(out.lang);
  if (i === 'stop' || i === 'wait') { Voice.stop(); X.paused = true; return; }
  if (i === 'resume') { X.paused = false; return speakBeat(); }
  if (['next', 'yes', 'start'].includes(i)) { if (at === X.beat && X.phase === 'cook') next(); return; }
  if (i === 'previous') return back();
  if (i === 'repeat') return speakBeat(true);
  if (i === 'cue') return say(X.recipe?.steps[BEATS[X.beat].s].cue, { english: false });
  if (i === 'look') { const frame = grab(true); if (!frame) return say('I cannot see your pan.'); const l = await api('/api/look', { json: { lang: out.lang, question: out.heard, frames: [frame], recipe_id: RECIPE, step: BEATS[at].s } }).catch(() => null); return l && say(l.reply, { english: false }); }
  if (out.reply) say(out.reply, { english: false });
}

// ---- the moments of the recipe ----
let floating = [], active = null, held = null, falling = null, beatAt = 0, auto = false, lastStir = 0, handAngle = null, spoken = -1;
const T = () => performance.now() / 1000;
function setFloating() {                                                  // everything still to come floats; the one that is due comes forward
  const due = BEATS.map((b, i) => ({ ...b, i })).filter(b => b.add && b.i >= X.beat);
  floating.filter(f => !due.some(d => d.i === f.i)).forEach(f => { if (f !== falling) f.g.removeFromParent(); });
  floating = due.map(d => floating.find(f => f.i === d.i) || (() => { const g = stage.ingredient(d.add); g.position.set((Math.random() - 0.5) * 2, 4 + Math.random(), (Math.random() - 0.5) * 2); g.scale.setScalar(0.01); unit.add(g); return { i: d.i, b: d, g, a: d.i * 2.4, born: T() + (d.i % 6) * 0.09 }; })());
  active = floating.find(f => f.i === X.beat) || null;
}
function enter(i, quick) {
  const same = BEATS[X.beat].s; X.beat = clamp(i, 0, BEATS.length - 1); const b = BEATS[X.beat];
  X.turned = 0; X.warn = null; auto = false; held = null; falling = null; beatAt = lastStir = T(); ready = 0; handAngle = null; first = null; shots = [];
  setFloating(); if (!X.real) {
    if (b.blend || b.end) stage.happen(b.then);
    Sound.fry(b.s === 2 || b.end ? 0 : X.beat < 1 ? 0 : 0.012);
  }
  if (b.end) { Sound.good(); }
  if (!quick) speakBeat();
}
function speakBeat(again) {
  const b = BEATS[X.beat], step = X.recipe?.steps[b.s];
  if (b.end) return say(X.real ? 'Done. Please turn off the stove.' : 'Dinner is ready.');
  if (X.real && b.blend) return say('Take the headset off to lift the pan and blend. Let it cool first. Put it back on and say next.');
  if (spoken !== b.s || again || !b.add) { const first = spoken !== b.s; spoken = b.s; if (first || again) return say(step?.say, { english: false }); }
  if (b.add) return say(`Add ${b.label[0].toLowerCase() + b.label.slice(1)}.`); if (b.stir) return say('Now stir.'); if (b.look && step?.cue) return say(step.cue, { english: false });
}
function next() {
  if (X.phase !== 'cook') return; const b = BEATS[X.beat];
  if (X.warn) { X.warn = null; lastStir = T(); if (X.real) return; }
  if (X.paused) { X.paused = false; return; }
  if (b.end) { start(); return; }
  if (b.add && !falling) return X.real ? enter(X.beat + 1) : letGo();
  if (b.stir) { if (X.real) return enter(X.beat + 1); auto = true; return; }
  if (!X.real && b.then && !b.blend) stage.happen(b.then);
  enter(X.beat + 1);
}
function back() {
  if (X.phase !== 'cook') return; let i = X.beat - 1; while (i > 0 && !BEATS[i].add && !BEATS[i].stir) i--;
  stage.reset(); if (!X.real) for (let k = 0; k < i; k++) if (BEATS[k].then) stage.happen(BEATS[k].then, { quick: true });
  spoken = -1; X.paused = false; enter(Math.max(0, i));
}
function start() { stage.reset(); floating.forEach(f => f.g.removeFromParent()); floating = []; spoken = -1; X.paused = false; enter(0); }
function letGo() { if (!active || falling) return; falling = active; falling.t = 0; falling.from = active.g.position.clone(); held = null; Sound.tick(); }

function moveFloating(dt, t) {
  const m = 1 / X.R, far = X.real ? 1.1 + 0.13 * m : 1.75, high = X.real ? RIM + 0.14 * m : 0.95;
  const waiting = floating.filter(f => f !== active && f !== falling);
  waiting.forEach((f, n) => {
    // With a real pan they stay behind it, so nothing floats between the cook's hands and the food.
    const a = X.real ? -Math.PI / 2 + (waiting.length > 1 ? n / (waiting.length - 1) - 0.5 : 0) * 2.5 + Math.sin(t * 0.25) * 0.1 : n / waiting.length * 6.283 + t * 0.12;
    place(f, V(Math.cos(a) * far, high + Math.sin(t * 1.1 + f.a) * 0.06, Math.sin(a) * far), X.real ? 0.8 : 0.85, dt, t);
  });
  if (active && active !== falling) {
    const hover = X.real ? V(0, high + 0.05 * m + Math.sin(t * 1.4) * 0.05, -1.15) : V(0, 1.45 + Math.sin(t * 1.4) * 0.06, 0.12);
    place(active, held ? held.at : hover, held ? 1.15 : 1.5, held ? dt * 4 : dt, t);
    if (X.real) {                                                          // twice it shows what to do, then it leaves the pan clear
      const k = (t - beatAt - 1.2) / 2.2; if (k > 0 && k < 2) { const u = k % 1, g = active.g; g.position.set(0, u < 0.4 ? lerp(hover.y, RIM + 1.1, u / 0.4) : lerp(RIM + 1.1, RIM + 0.05, ((u - 0.4) / 0.6) ** 2), u < 0.4 ? lerp(-1.15, 0, u / 0.4) : 0); g.scale.setScalar(1.3 * (u > 0.92 ? 1 - (u - 0.92) / 0.08 : 1)); }
    }
  }
  const h = active && !falling && !X.warn && !X.near; halo.material.opacity = damp(halo.material.opacity, h ? 0.5 + Math.sin(t * 3) * 0.12 : 0, 6, dt); if (h) halo.position.copy(active.g.position);
  if (falling) {
    const f = falling; f.t += dt; const over = V(0, 1.35, 0), pour = f.b.pour;
    if (f.t < 0.45) f.g.position.lerpVectors(f.from, over, 1 - (1 - f.t / 0.45) ** 3);
    else if (f.b.add === 'gravy') { f.g.position.y = 1.35 - (f.t - 0.45) ** 2 * 7; if (f.t > 0.8) { stage.happen('gravy'); for (let i = 0; i < 4; i++) stage.splash((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, pour, 10); Sound.plop(); done(); } }
    else if (pour) {
      const u = f.t - 0.45; f.g.rotation.set(0, 0, Math.min(1.9, u * 5)); f.g.position.set(-0.22, 1.2, 0);
      if (u > 0.25 && u < 1.15) for (let i = 0; i < 4; i++) stage.drop(0.02 + (Math.random() - 0.5) * 0.2, 1.08, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.25, -0.6, (Math.random() - 0.5) * 0.25, f.b.add === 'cream' ? 0.022 : 0.009 + Math.random() * 0.006, pour, 1.4);
      if (u > 0.8 && !f.did) { f.did = true; stage.happen(f.b.then); Sound.plop(); }
      if (u > 1.5) done();
    } else { stage.happen(f.b.then, { at: f.g.position.clone() }); done(); }
  }
  function done() { f_remove(falling); falling = null; enter(X.beat + 1); }
}
const f_remove = f => { f.g.removeFromParent(); floating = floating.filter(x => x !== f); };
function place(f, to, size, dt, t) {
  const grow = clamp((t - f.born) * 1.6, 0, 1); f.g.position.set(damp(f.g.position.x, to.x, 5, dt), damp(f.g.position.y, to.y, 5, dt), damp(f.g.position.z, to.z, 5, dt));
  // hands come first: whatever a hand comes near shrinks out of the way
  const near = X.real ? clamp((hands.reduce((d, h) => Math.min(d, h.distanceTo(f.g.getWorldPosition(tmp))), 9) - 0.08) / 0.1, 0, 1) : 1;
  f.g.scale.setScalar(damp(f.g.scale.x, size * grow * near * (X.warn || X.near ? 0.001 : 1), 7, dt)); f.g.rotation.set(Math.sin(t * 0.7 + f.a) * 0.2, t * 0.6 + f.a, 0);
}

// ---- stirring: how far a hand (or the mouse) has gone round the pan ----
const tmp = V(), hands = [];
function stirring(dt, t) {
  const b = BEATS[X.beat], on = b.stir && !X.paused && !X.near; let moved = 0;
  if (on) {
    const p = stirrer(); if (p) { const r = Math.hypot(p.x, p.z); if (r > 0.12 && r < 1.5 && p.y > -0.2 && p.y < 2.6) { const a = Math.atan2(p.z, p.x); if (handAngle !== null) { moved = Math.atan2(Math.sin(a - handAngle), Math.cos(a - handAngle)); if (Math.abs(moved) > 1.2) moved = 0; } handAngle = a; } else handAngle = null; } else handAngle = null;
    if (auto) moved = dt * 6;
    if (Math.abs(moved) > 0.004) { X.turned += Math.abs(moved) / 6.283; lastStir = t; if (X.warn?.stir) X.warn = null; }
    if (!X.real) stage.stir(moved / Math.max(dt, 0.008));
    if (!X.warn && t - lastStir > (X.real ? 14 : 9)) { X.warn = { stir: true, text: 'Stir now, it can catch at the bottom' }; say('Stir now, or it will catch at the bottom.', { urgent: true }); }
    if (X.turned >= b.stir) { Sound.good(); if (b.then && !X.real) stage.happen(b.then); enter(X.beat + 1); return; }
  }
  // the light that leads the way round
  const a0 = handAngle !== null && !auto ? handAngle + 0.5 : t * 2.4;
  comet.forEach((s, i) => { s.visible = !!on; const a = a0 - i * 0.07, r = X.real ? 1.12 : 0.62; s.position.set(Math.cos(a) * r, X.real ? RIM + 0.08 : stage.level + 0.1, Math.sin(a) * r); });
  const sp = stage.spoon; sp.visible = !!on && !X.real; if (sp.visible) { const a = auto ? t * 6 : handAngle !== null ? handAngle : t * 2.4, r = 0.45; sp.position.set(Math.cos(a) * r, stage.level + 0.03, Math.sin(a) * r); sp.rotation.set(Math.sin(a) * 0.35, -a, -Math.cos(a) * 0.35); sp.material.opacity = handAngle !== null || auto ? 1 : 0.45; }
  const part = on ? clamp(X.turned / b.stir, 0, 1) : 0; rimDone.geometry.setDrawRange(0, Math.floor(rimTotal * part / 48) * 48); rimDone.visible = part > 0;
  const bad = X.warn || X.near, pulse = 0.5 + 0.5 * Math.sin(t * 7); rimLine.material.color.set(bad ? RED : X.good && t - X.good < 1.5 ? GREEN : GOLD); rimLine.material.opacity = bad ? 0.35 + 0.65 * pulse : b.look ? 0.4 + 0.3 * Math.sin(t * 2.2) : 0.35; rimLine.scale.setScalar(1.03 + (bad ? 0.05 * pulse : 0));
  stage.goal.smoke = X.warn && !X.real ? 0.8 : 0;
}

// ---- the headset's cameras on a real pan ----
const video = $('#eyes'); let stream = null, shots = [], first = null, busy = false, ready = 0, lastLook = 0, unseen = 0;
async function openCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } });
    const back = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && /back|environment/i.test(d.label))[0], used = stream.getVideoTracks()[0];
    if (back && !/back|environment/i.test(used.label)) { used.stop(); stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: back.deviceId }, width: { ideal: 1280 } } }); }
    video.srcObject = stream; await video.play(); return true;
  } catch (_) { stream = null; return false; }
}
function facing() {                                                       // is the head turned to the pan? The cameras look where the head looks
  const head = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera, p = V(0, RIM, 0).applyMatrix4(unit.matrixWorld), from = V().setFromMatrixPosition(head.matrixWorld), d = p.sub(from), away = d.length();
  return { angle: d.normalize().angleTo(V(0, 0, -1).transformDirection(head.matrixWorld)) * 57.3, away };
}
function grab(any) {
  if (!stream || !stream.active || !video.videoWidth) return null; const f = facing(); if (!any && f.angle > 32) return null;
  const k = f.angle < 14 ? 0.7 : 1, w = video.videoWidth * k, h = video.videoHeight * k, c = document.createElement('canvas'); c.width = 640; c.height = Math.round(640 * h / w);      // looked at straight, the middle of the picture is the pan
  c.getContext('2d').drawImage(video, (video.videoWidth - w) / 2, (video.videoHeight - h) / 2, w, h, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.7);
}
async function watch() {
  const b = BEATS[X.beat]; if (!X.real || X.phase !== 'cook' || X.paused || busy || b.blend || b.end) { if (X.real && (b.blend || X.paused)) X.watching = 'Not watching'; return; }
  const frame = grab();
  if (!frame) { ready = 0; X.watching = !stream || !stream.active ? 'Not watching: no headset camera. Say next when it is done.' : 'Not watching: look at the pan'; if (stream && T() - unseen > 40 && b.look) { unseen = T(); say('Look at the pan, so that I can see it.'); } return; }
  busy = true; first = first || frame; shots = [...shots.slice(-1), frame]; const at = X.beat;
  try {
    const out = await api('/api/watch', { wait: 15000, json: { lang: X.lang, recipe_id: RECIPE, step: b.s, frames: shots.length > 1 ? [first, ...shots] : [frame] } });
    if (at !== X.beat && !out.warning) return;
    X.eyes = out.seen || ''; X.eyesAt = Date.now(); X.watching = out.view === 'ok' ? 'Watching: ' + (out.seen || 'the pan') : 'Not a clear view of the pan';
    if (out.warning) { ready = 0; if (!X.warn || X.warn.stir || Date.now() - X.warn.at > 15000) { X.warn = { text: out.say || 'Something looks wrong. Turn off the flame.', low: 'Turn the flame off first', at: Date.now() }; say(out.say, { urgent: true, english: out.say_lang === 'en-IN' && X.lang !== 'en-IN' }); } return; }
    ready = b.look && out.status === 'ready' ? ready + 1 : 0;              // two sure looks in a row, as in the app
    if (ready >= 2) { X.good = T(); Sound.good(); enter(X.beat + 1); }
  } catch (e) { ready = 0; X.watching = e.status === 402 ? 'Not watching: no credit left. Watch it yourself.' : 'Not watching: no connection. Watch it yourself.'; }
  finally { busy = false; }
}
setInterval(watch, 2500);

// ---- hands, controllers and the mouse all do the same thing: point and press ----
const ray = new THREE.Raycaster(), pointers = [], ballAt = V(), poked = { t: 0 };
function hitsBall(r) { if (!active || falling) return false; active.g.getWorldPosition(ballAt); return r.ray.distanceToPoint(ballAt) < 0.42 * X.R; }
function press(p) {
  Sound.start(); aim(p);
  if (X.phase === 'place') return p.hit && placeAt(p.hit);
  if (X.phase === 'size') return p.hit && sizeAt(p.hit);
  const b = ray.intersectObjects(buttons, false)[0]; if (b) return tap(b.object.userData.name);
  if (X.phase === 'cook' && !X.real && BEATS[X.beat].add && (hitsBall(ray) || (p.grip && active && p.grip.distanceTo(active.g.getWorldPosition(ballAt)) < 0.1))) { if (p.mouse) return letGo(); active.g.getWorldPosition(ballAt); const near = p.grip && p.grip.distanceTo(ballAt) < 0.1; held = { p, t: T(), at: active.g.position.clone(), far: near ? 0 : ray.ray.origin.distanceTo(ballAt) }; p.busy = true; }
}
function release(p) {
  if (!held || held.p !== p) return; const at = held.at, quick = T() - held.t < 0.6; p.busy = false; held = null; if (quick || (Math.hypot(at.x, at.z) < 1.2 && at.y > 0.3)) letGo();
}
function tap(name) { Sound.tick(); if (name === 'next') next(); else if (name === 'back') back(); else if (name === 'exit') renderer.xr.getSession()?.end(); }
function aim(p) { if (p.mouse) ray.setFromCamera(p.mouse, camera); else { ray.ray.origin.setFromMatrixPosition(p.c.matrixWorld); ray.ray.direction.set(0, 0, -1).transformDirection(p.c.matrixWorld); } }
for (let i = 0; i < 2; i++) {
  const c = renderer.xr.getController(i), hand = renderer.xr.getHand(i), p = { c, hand, grip: null, hit: null, src: null };
  const beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, -0.03), V(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.45 })); beam.visible = false; c.add(beam); p.beam = beam;
  p.masks = Array.from({ length: 25 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ colorWrite: false })); m.renderOrder = -10; m.visible = false; scene.add(m); return m; });      // unseen, but it hides what is behind the real hand
  c.addEventListener('connected', e => { p.src = e.data; hitSource(p); }); c.addEventListener('disconnected', () => { release(p); p.src = null; p.hits?.cancel?.(); p.hits = null; p.grip = null; });
  c.addEventListener('selectstart', () => press(p)); c.addEventListener('selectend', () => release(p)); scene.add(c, hand); pointers.push(p);
}
function hitSource(p) { const s = renderer.xr.getSession(); if (!s?.requestHitTestSource || !p.src?.targetRaySpace) return; s.requestHitTestSource({ space: p.src.targetRaySpace }).then(h => { p.hits = h; }, () => {}); }
const inUnit = v => unit.worldToLocal(v.clone());
function stirrer() {
  if (mouse.stir) return mouse.stir; let best = null;
  for (const p of pointers) if (p.grip) { const u = inUnit(p.grip), r = Math.hypot(u.x, u.z); if (r < 1.6 && (!best || r < Math.hypot(best.x, best.z))) best = u; } return best;
}
function readHands(frame) {
  hands.length = 0; const space = renderer.xr.getReferenceSpace();
  for (const p of pointers) {
    if (!p.src) { p.masks.forEach(m => { m.visible = false; }); continue; }
    const j = p.src.hand ? p.hand.joints : null; let n = 0;
    if (j) for (const name in j) { const m = p.masks[n++], o = j[name]; if (!m) break; m.visible = o.visible; if (o.visible) { m.position.setFromMatrixPosition(o.matrixWorld); m.scale.setScalar((o.jointRadius || 0.01) * 1.25); } }
    for (; n < p.masks.length; n++) p.masks[n].visible = false;
    const tip = j?.['index-finger-tip'], palm = j?.['middle-finger-metacarpal'];
    if (palm?.visible) p.grip = (tip?.visible ? V().setFromMatrixPosition(tip.matrixWorld) : V().setFromMatrixPosition(palm.matrixWorld)); else p.grip = p.src.gripSpace && !p.src.hand ? V().setFromMatrixPosition(p.c.matrixWorld) : null;
    if (p.grip) { hands.push(p.grip); if (palm?.visible) hands.push(V().setFromMatrixPosition(palm.matrixWorld)); }
    if (tip?.visible && X.phase === 'cook' && T() - poked.t > 0.9) for (const b of buttons) { const l = b.worldToLocal(p.grip.clone()); if (Math.abs(l.x) < b.userData.w / 2 && Math.abs(l.y) < b.userData.h / 2 && Math.abs(l.z) < 0.012) { poked.t = T(); tap(b.userData.name); break; } }
    // where the pointer meets the real world: the depth sensor if it can, or a table at a usual height
    aim(p); p.hit = null;
    if (X.phase === 'place' || X.phase === 'size') {
      const r = p.hits && frame.getHitTestResults(p.hits)[0], pose = r && r.getPose(space);
      if (pose) p.hit = { at: V().copy(pose.transform.position), result: r };
      else { const head = renderer.xr.getCamera().position.y, y = X.phase === 'size' ? root.position.y : head - 0.6, k = (y - ray.ray.origin.y) / ray.ray.direction.y; if (k > 0 && k < 3) p.hit = { at: ray.ray.at(k, V()) }; }
    }
    const b = ray.intersectObjects(buttons, false)[0], place = X.phase === 'place' || X.phase === 'size', ball = !X.real && X.phase === 'cook' && !p.busy && hitsBall(ray); if (b) b.object.userData.want = 1;
    p.beam.visible = !!(b || ball || (place && p.hit)); p.beam.scale.z = b ? b.distance : ball ? ray.ray.origin.distanceTo(ballAt) : p.hit ? ray.ray.origin.distanceTo(p.hit.at) : 1;
  }
  // taken near the hand it sticks to the hand; taken from afar, to the beam
  if (held) { const p = held.p, u = !held.far && p.grip ? p.grip.clone() : (aim(p), ray.ray.at(held.far || 0.12, V())); held.at.copy(inUnit(u)); }
}
const reticle = new THREE.Group(); { const m = line(0.006, GOLD, 1); m.scale.setScalar(1); const g = dot(GOLD, 0.35); reticle.add(m, g); reticle.visible = false; scene.add(reticle); }

// ---- putting the pan down: one pinch on a table; on a real pan a second one at its rim ----
let anchor = null;
function turnTo(at) { const head = renderer.xr.getCamera().position; root.rotation.set(0, Math.atan2(head.x - at.x, head.z - at.z), 0); }
function placeAt(hit) {
  root.position.copy(hit.at); turnTo(hit.at); anchor = null; Sound.good();
  if (X.real) { X.phase = 'size'; root.visible = true; stage.real(true); stage.orb.visible = stage.spoon.visible = false; floating.forEach(f => f.g.removeFromParent()); floating = []; active = null; halo.material.opacity = 0; comet.forEach(s => { s.visible = false; }); rimDone.visible = false; return; }
  X.R = 0.16; begin(); hold(hit);
}
function sizeAt(hit) {
  const r = Math.hypot(hit.at.x - root.position.x, hit.at.z - root.position.z); if (r < 0.06 || r > 0.3) return;
  X.R = r; root.position.y = Math.max(hit.at.y, root.position.y) - RIM * r; begin();
}
function hold(hit) { hit.result?.createAnchor?.().then(a => { anchor = a; }, () => {}); }              // it stays there when the headset corrects itself
function begin() { unit.scale.setScalar(X.R); root.visible = true; X.phase = 'cook'; stage.real(X.real); born = T(); start(); }
let born = 0;

async function enterXR(real) {
  Sound.start(); X.real = real; $('#notice').textContent = '';
  try {
    const sessionP = navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local-floor'], optionalFeatures: ['hit-test', 'anchors', 'hand-tracking'] });
    const session = await sessionP; await renderer.xr.setSession(session); X.phase = 'place'; root.visible = false; pointers.forEach(p => { if (p.src) hitSource(p); });
    session.addEventListener('end', () => { X.phase = 'cook'; X.real = false; X.warn = null; X.paused = false; anchor = null; stream?.getTracks().forEach(t => t.stop()); stream = null; Voice.stop(); root.visible = true; root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); X.R = 0.16; begin(); size(); document.body.classList.remove('in'); });
    document.body.classList.add('in');
  } catch (e) { X.real = false; $('#notice').textContent = e.name === 'SecurityError' || e.name === 'NotAllowedError' ? 'Ready. Press the button once more to go in.' : 'The headset did not open mixed reality: ' + e.message; }      // the permission questions can use up the first press
}
async function permissions(real) {                                        // asked on the page, before the headset view opens
  if (!voiceOn) { try { await Voice.init(heard); } catch (_) { $('#notice').textContent = 'No microphone: pinch the buttons instead.'; } voiceOn = true; }
  if (real && !await openCamera()) X.watching = 'Not watching: no headset camera. Say next when it is done.';
}

// ---- every frame ----
const mouse = { down: false, x: 0, y: 0, yaw: 0.35, pitch: 0.55, stir: null }, clock = new THREE.Clock(), look = V();
function frame(_, xrFrame) {
  const dt = Math.min(0.05, clock.getDelta()), t = T(), xr = renderer.xr.isPresenting; if (!stage) return;
  buttons.forEach(b => { b.userData.want = 0; });
  if (xr && xrFrame) {
    readHands(xrFrame);
    if (anchor && xrFrame.trackedAnchors?.has(anchor)) { const p = xrFrame.getPose(anchor.anchorSpace, renderer.xr.getReferenceSpace()); if (p) root.position.copy(p.transform.position); }
    const spot = pointers.find(p => p.hit); reticle.visible = !!spot && (X.phase === 'place' || X.phase === 'size'); if (reticle.visible) { reticle.position.copy(spot.hit.at); reticle.scale.setScalar(X.phase === 'size' ? 0.02 : X.real ? 0.05 : 0.16); if (X.phase === 'size') { const r = clamp(Math.hypot(spot.hit.at.x - root.position.x, spot.hit.at.z - root.position.z), 0.05, 0.3); unit.scale.setScalar(r); } }
    const near = X.real && X.phase === 'cook' && facing().away < 0.36; if (near && !X.near) say('Too close. Lean back from the pan.', { urgent: true }); X.near = near;
  } else { reticle.visible = false; X.near = false; aim({ mouse: mouse.at || { x: 9, y: 9 } }); const b = ray.intersectObjects(buttons, false)[0]; if (b) b.object.userData.want = 1; }

  const cooking = X.phase === 'cook'; unit.visible = cooking || X.phase === 'size'; const grow = cooking ? 1 - (1 - clamp((t - born) / 0.9, 0, 1)) ** 4 : 1; if (cooking) unit.scale.setScalar(X.R * Math.max(0.01, grow));
  if (cooking) {
    if (!X.paused) { moveFloating(dt, t); stirring(dt, t); }
    const b = BEATS[X.beat];
    if (b.blend && !X.real) { const u = t - beatAt, o = stage.orb; o.position.set(0, 1.45 + Math.sin(t * 1.5) * 0.04, 0.05); stage.stir(6 * Math.exp(-Math.max(0, u - 4))); o.rotation.y = u * 9; if (u > 5) { enter(X.beat + 1); } }
    else { const g = floating.find(f => f.b.add === 'gravy'); if (g) { stage.orb.position.copy(g.g.position); stage.goal.orb = X.real && (X.warn || X.near) ? 0 : falling === g ? 0.3 : g === active ? 0.26 : 0.17; stage.goal.orbCol.set(0xb93c0a); } else if (X.real) stage.goal.orb = 0; }
    if (b.look && !X.real && !X.paused) { const u = t - beatAt; if (u > 0.4 && !b.did && b.then) { b.did = true; stage.happen(b.then); } if (u > 5) { b.did = false; X.good = t; Sound.good(); enter(X.beat + 1); } } else b.did = false;
  }
  stage.update(dt, t); if (X.phase === 'size') stage.orb.visible = false;

  // the card stands behind the pan and leans to the cook; while placing it hangs in front of the eyes
  const head = xr ? renderer.xr.getCamera() : camera; look.setFromMatrixPosition(head.matrixWorld);
  const placing = xr && !cooking; if (placing) { const at = V(0, -0.02, -0.75).applyMatrix4(head.matrixWorld); if (card.parent !== scene) { scene.add(card); card.position.copy(at); } card.position.lerp(at, 1 - Math.exp(-dt * 4)); card.quaternion.slerp(head.getWorldQuaternion(new THREE.Quaternion()), 1 - Math.exp(-dt * 6)); }
  else { if (card.parent !== root) root.add(card); const y = X.R * RIM + (X.real ? 0.34 : 0.33), z = -X.R - (X.real ? 0.2 : 0.16); card.position.set(0, y, z); card.lookAt(look); }
  card.visible = xr; buttons.forEach((b, i) => { b.visible = xr && cooking; b.position.set([-0.145, 0, 0.145][i], card.position.y - 0.165, card.position.z + 0.035); b.lookAt(look); b.userData.hot = damp(b.userData.hot, b.userData.want, 18, dt); });
  const show = active && !falling && !X.warn && !X.near && cooking; tag.visible = !!show; if (show) { tag.position.copy(active.g.position).multiplyScalar(X.R); tag.position.y -= 0.075; tag.lookAt(look); tag.userData.draw(active.b.label, (g, w, h) => { g.font = `600 ${h * 0.46}px ${FONT}`; const tw = Math.min(w - 20, g.measureText(active.b.label).width + 60); round(g, (w - tw) / 2, 8, tw, h - 16, h / 2); g.fillStyle = 'rgba(23,17,13,.8)'; g.fill(); g.fillStyle = '#ffd38a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(active.b.label, w / 2, h / 2 + 2, w - 50); }); }
  paintCard();
  if (!xr) { const d = innerWidth < 700 ? 1.15 : 1.12; camera.position.set(Math.sin(mouse.yaw) * Math.cos(mouse.pitch) * d, 0.13 + Math.sin(mouse.pitch) * d, Math.cos(mouse.yaw) * Math.cos(mouse.pitch) * d); camera.lookAt(0, 0.13, 0); }
  renderer.render(scene, camera);
}

// ---- on a normal screen: turn it, click the ingredient, stir by drawing circles over the pan ----
const canvas = renderer.domElement, ground = new THREE.Plane(V(0, 1, 0), 0);
const at = e => { const r = canvas.getBoundingClientRect(); return new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
canvas.addEventListener('pointerdown', e => { mouse.at = at(e); const n = BEATS[X.beat].stir; press({ mouse: mouse.at }); mouse.down = n ? 'stir' : 'turn'; mouse.x = e.clientX; mouse.y = e.clientY; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  mouse.at = at(e); if (!mouse.down) return;
  if (mouse.down === 'stir') { ray.setFromCamera(mouse.at, camera); ground.constant = -X.R * 0.4; const p = ray.ray.intersectPlane(ground, V()); mouse.stir = p ? inUnit(p) : null; }
  else { mouse.yaw -= (e.clientX - mouse.x) * 0.006; mouse.pitch = clamp(mouse.pitch + (e.clientY - mouse.y) * 0.004, 0.15, 1.35); } mouse.x = e.clientX; mouse.y = e.clientY;
});
addEventListener('pointerup', () => { mouse.down = false; mouse.stir = null; });
$('#next').onclick = () => { Sound.start(); next(); }; $('#prev').onclick = back;
function size() { if (renderer.xr.isPresenting) return; const b = $('#stage').getBoundingClientRect(); renderer.setSize(b.width, b.height); camera.aspect = b.width / b.height; camera.updateProjectionMatrix(); }
addEventListener('resize', size);

$('#table').onclick = async () => { await permissions(false); enterXR(false); };
$('#real').onclick = () => { $('#safe').hidden = false; $('#safe button').focus(); };
$('#safe-go').onclick = async () => { $('#safe').hidden = true; await permissions(true); enterXR(true); };
$('#safe-no').onclick = () => { $('#safe').hidden = true; };
(async () => {
  const xr = navigator.xr ? await navigator.xr.isSessionSupported('immersive-ar').catch(() => false) : false;
  document.body.classList.toggle('has-xr', xr); speakLanguage('en-IN');
  document.fonts?.load(`700 40px Laila`).then(() => { for (const s of [card, tag, ...buttons]) s.userData.key = ''; }).catch(() => {});
  const gltf = await new GLTFLoader().loadAsync('/static/xr/kitchen.glb'); stage = createStage(gltf); unit.add(stage.group); let soundAt = 0;
  stage.onLand(() => { if (T() - soundAt > 0.07) { soundAt = T(); Sound.plop(); } });
  size(); $('#wait').remove(); renderer.setAnimationLoop(frame); X.phase = 'cook'; begin(); X.stage = stage; X.next = next;
  X.where = () => active?.g.getWorldPosition(V()).toArray(); X.panAt = () => root.position.toArray();      // for tests
})().catch(e => { $('#wait').textContent = 'The 3D view could not start: ' + e.message; });
